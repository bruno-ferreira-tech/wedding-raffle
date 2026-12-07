import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  lt,
  ne,
  sql,
} from 'drizzle-orm';
import { EventResolver } from '../common/event-resolver.service';
import { DB, type Db, type Tx } from '../db/db.module';
import {
  bonusCredits,
  challengePhotos,
  challenges,
  events,
  moderationFeedback,
  orders,
} from '../db/schema';
import { EVENT_BUS, type EventBus } from '../realtime/bus';
import {
  DEFAULT_CHALLENGES,
  bonusCap,
  bonusUsable,
  generateBonusCode,
  isDuplicate,
  normalizeBonusCode,
  parseBonusCapPercent,
  parseChallengeList,
  parseImageData,
  parsePhotoUpload,
} from './challenge-rules';
import { usesCouplePhoto } from './couple-reference';
import {
  disagreesWithAi,
  effectiveMode,
  outcomeFor,
  parseModerationMode,
  type AiDecision,
  type ModerationMode,
  type PadrinhoAction,
} from './moderation-rules';
import { imageHash } from './photo-hash';
import { PHOTO_MODERATOR, type PhotoModerator } from './photo-moderator';
import {
  PHOTO_STORAGE,
  extensionFor,
  type PhotoStorage,
} from './photo-storage';

/** Envios por celular numa janela, contra quem dispara foto sem parar. */
const UPLOADS_PER_WINDOW = 10;
const UPLOAD_WINDOW_MS = 10 * 60_000;
/** Fotos são apagadas 30 dias depois da festa. */
const KEEP_PHOTOS_MS = 30 * 24 * 60 * 60_000;
const PURGE_INTERVAL_MS = 6 * 60 * 60_000;
const DELETED_KEY = '';
/** Chamadas simultâneas à IA. */
const MODERATION_CONCURRENCY = 3;
/** Fotos pendentes sem leitura (ex.: a API reiniciou) entram de novo na fila. */
const MODERATION_SWEEP_MS = 60_000;
const NO_READING_REASON = 'A IA não conseguiu ler a foto.';

function token(): string {
  return randomBytes(18).toString('base64url');
}

function tokensMatch(provided: unknown, expected: string): boolean {
  if (typeof provided !== 'string' || provided.length > 128) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function imagePath(id: number, viewToken: string): string {
  return `/challenges/photos/${id}/image?v=${viewToken}`;
}

function badRequest(fn: () => unknown) {
  try {
    return fn();
  } catch (err) {
    throw new BadRequestException(
      err instanceof Error ? err.message : 'Dados inválidos',
    );
  }
}

export type BonusCheck = { valid: boolean; creditId: number | null };

@Injectable()
export class ChallengesService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger('Desafios');
  private timer: NodeJS.Timeout | null = null;
  private sweepTimer: NodeJS.Timeout | null = null;
  private readonly moderationQueue: number[] = [];
  private readonly moderationQueued = new Set<number>();
  private moderationRunning = 0;

  constructor(
    @Inject(DB) private readonly db: Db,
    @Inject(EVENT_BUS) private readonly bus: EventBus,
    @Inject(PHOTO_STORAGE) private readonly storage: PhotoStorage,
    @Inject(PHOTO_MODERATOR) private readonly moderator: PhotoModerator,
    private readonly resolver: EventResolver,
  ) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(
      () => void this.purgeOldPhotos(),
      PURGE_INTERVAL_MS,
    );
    this.timer.unref();
    if (this.moderator.available) {
      this.sweepTimer = setInterval(
        () => void this.sweepUnmoderated(),
        MODERATION_SWEEP_MS,
      );
      this.sweepTimer.unref();
    }
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
    if (this.sweepTimer) clearInterval(this.sweepTimer);
  }

  // ---------------------------------------------------------------------------
  // Convidado
  // ---------------------------------------------------------------------------

  async listPublic(slug: string) {
    const eventId = await this.resolver.resolveId(slug);
    await this.ensureDefaults(eventId);
    const rows = await this.db
      .select({ id: challenges.id, text: challenges.text })
      .from(challenges)
      .where(and(eq(challenges.eventId, eventId), eq(challenges.active, true)))
      .orderBy(asc(challenges.position), asc(challenges.id));
    const bonus = await this.bonusSummary(this.db, eventId);
    return {
      challenges: rows,
      bonusOpen: bonus.open,
    };
  }

  async submitPhoto(slug: string, rawBody: unknown) {
    const eventId = await this.resolver.resolveId(slug);
    const input = badRequest(() => parsePhotoUpload(rawBody)) as ReturnType<
      typeof parsePhotoUpload
    >;

    const [challenge] = await this.db
      .select({ id: challenges.id })
      .from(challenges)
      .where(
        and(
          eq(challenges.id, input.challengeId),
          eq(challenges.eventId, eventId),
          eq(challenges.active, true),
        ),
      )
      .limit(1);
    if (!challenge) throw new NotFoundException('Desafio não encontrado.');

    const [{ recent }] = await this.db
      .select({ recent: count() })
      .from(challengePhotos)
      .where(
        and(
          eq(challengePhotos.eventId, eventId),
          eq(challengePhotos.deviceId, input.deviceId),
          gt(
            challengePhotos.createdAt,
            new Date(Date.now() - UPLOAD_WINDOW_MS),
          ),
        ),
      );
    if (Number(recent) >= UPLOADS_PER_WINDOW) {
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: 'Muitas fotos seguidas. Espere uns minutos e tente de novo.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // A mesma foto (ou quase) já entrou nesta festa? Recusa antes de guardar.
    const hash = await imageHash(input.bytes);
    if (hash) {
      const known = await this.db
        .select({ hash: challengePhotos.imageHash })
        .from(challengePhotos)
        .where(
          and(
            eq(challengePhotos.eventId, eventId),
            isNotNull(challengePhotos.imageHash),
          ),
        );
      if (
        isDuplicate(
          hash,
          known.map((k) => k.hash as string),
        )
      ) {
        throw new ConflictException(
          'Essa foto já foi enviada nesta festa. Tirem uma foto nova.',
        );
      }
    }

    const fileKey = `${eventId}/${token()}.${extensionFor(input.contentType)}`;
    await this.storage.put(fileKey, input.bytes);

    let created;
    try {
      [created] = await this.db
        .insert(challengePhotos)
        .values({
          eventId,
          challengeId: challenge.id,
          guestName: input.guestName,
          deviceId: input.deviceId,
          fileKey,
          contentType: input.contentType,
          source: input.source,
          imageHash: hash,
          publicToken: token(),
          viewToken: token(),
        })
        .returning();
    } catch (err) {
      await this.storage.remove(fileKey).catch(() => undefined);
      throw err;
    }

    this.bus.emit('challenge.submitted', {
      eventId,
      pending: await this.pendingCount(eventId),
    });
    // A IA lê depois; o convidado não espera por ela.
    this.enqueueModeration(created.id);

    return {
      id: created.id,
      token: created.publicToken,
      status: created.status,
    };
  }

  async photoStatus(id: number, providedToken: unknown) {
    const [row] = await this.db
      .select({
        id: challengePhotos.id,
        status: challengePhotos.status,
        publicToken: challengePhotos.publicToken,
        challengeText: challenges.text,
        bonusCode: bonusCredits.code,
        bonusStatus: bonusCredits.status,
        bonusOrderStatus: orders.status,
      })
      .from(challengePhotos)
      .innerJoin(challenges, eq(challenges.id, challengePhotos.challengeId))
      .leftJoin(bonusCredits, eq(bonusCredits.photoId, challengePhotos.id))
      .leftJoin(orders, eq(orders.id, bonusCredits.orderId))
      .where(eq(challengePhotos.id, id))
      .limit(1);

    if (!row || !tokensMatch(providedToken, row.publicToken)) {
      throw new NotFoundException('Foto não encontrada.');
    }

    let bonus: { code: string; usable: boolean; used: boolean } | null = null;
    if (row.bonusCode && row.bonusStatus) {
      bonus = {
        code: row.bonusCode,
        usable: bonusUsable({ status: row.bonusStatus }, row.bonusOrderStatus),
        used: row.bonusStatus === 'usado',
      };
    }
    return {
      id: row.id,
      // O convidado não sabe se quem barrou foi a IA ou o padrinho.
      status: row.status === 'barrada' ? 'recusada' : row.status,
      challengeText: row.challengeText,
      bonus,
    };
  }

  /** Imagem pela URL com segredo; quem tem o segredo é o padrinho e o telão. */
  async image(id: number, viewToken: unknown) {
    const [row] = await this.db
      .select({
        fileKey: challengePhotos.fileKey,
        contentType: challengePhotos.contentType,
        viewToken: challengePhotos.viewToken,
        status: challengePhotos.status,
      })
      .from(challengePhotos)
      .where(eq(challengePhotos.id, id))
      .limit(1);
    if (
      !row ||
      row.fileKey === DELETED_KEY ||
      row.status === 'recusada' ||
      !tokensMatch(viewToken, row.viewToken)
    ) {
      throw new NotFoundException();
    }
    const bytes = await this.storage.get(row.fileKey);
    if (!bytes) throw new NotFoundException();
    return { bytes, contentType: row.contentType };
  }

  /** Confere um código de bônus antes da compra. */
  async checkBonus(slug: string, rawCode: unknown) {
    const eventId = await this.resolver.resolveId(slug);
    const code = normalizeBonusCode(rawCode);
    if (!code) return { valid: false };
    const check = await this.findUsableBonus(this.db, eventId, code);
    return { valid: check.valid };
  }

  /** Telão: fotos aprovadas, da mais nova para a mais antiga. */
  async wall(slug: string) {
    const eventId = await this.resolver.resolveId(slug);
    const rows = await this.db
      .select({
        id: challengePhotos.id,
        guestName: challengePhotos.guestName,
        challengeText: challenges.text,
        viewToken: challengePhotos.viewToken,
        decidedAt: challengePhotos.decidedAt,
      })
      .from(challengePhotos)
      .innerJoin(challenges, eq(challenges.id, challengePhotos.challengeId))
      .where(
        and(
          eq(challengePhotos.eventId, eventId),
          eq(challengePhotos.status, 'aprovada'),
          ne(challengePhotos.fileKey, DELETED_KEY),
        ),
      )
      .orderBy(desc(challengePhotos.decidedAt))
      .limit(40);
    return rows.map((r) => ({
      id: r.id,
      guestName: r.guestName,
      challengeText: r.challengeText,
      imageUrl: imagePath(r.id, r.viewToken),
      approvedAt: r.decidedAt?.toISOString() ?? null,
    }));
  }

  // ---------------------------------------------------------------------------
  // Padrinho (o controller confere o PIN antes)
  // ---------------------------------------------------------------------------

  /**
   * O que o padrinho vê: a fila (pendentes, com a leitura da IA), as barradas
   * pela IA (pode liberar) e as que estão no telão (pode tirar).
   */
  async queue(eventId: number) {
    const fields = {
      id: challengePhotos.id,
      guestName: challengePhotos.guestName,
      challengeText: challenges.text,
      viewToken: challengePhotos.viewToken,
      createdAt: challengePhotos.createdAt,
      decidedAt: challengePhotos.decidedAt,
      aiDecision: challengePhotos.aiDecision,
      aiReason: challengePhotos.aiReason,
      aiChallenge: challengePhotos.aiChallenge,
      aiCheckedAt: challengePhotos.aiCheckedAt,
      source: challengePhotos.source,
    };
    const byStatus = (
      status: 'pendente' | 'barrada' | 'aprovada',
      newestFirst: boolean,
      limit: number,
    ) =>
      this.db
        .select(fields)
        .from(challengePhotos)
        .innerJoin(challenges, eq(challenges.id, challengePhotos.challengeId))
        .where(
          and(
            eq(challengePhotos.eventId, eventId),
            eq(challengePhotos.status, status),
            ne(challengePhotos.fileKey, DELETED_KEY),
          ),
        )
        .orderBy(
          newestFirst
            ? desc(challengePhotos.decidedAt)
            : asc(challengePhotos.createdAt),
        )
        .limit(limit);

    const [pendingRows, blockedRows, onScreenRows, mode] = await Promise.all([
      byStatus('pendente', false, 20),
      byStatus('barrada', true, 30),
      byStatus('aprovada', true, 30),
      this.modeFor(eventId),
    ]);

    const view = (r: (typeof pendingRows)[number]) => ({
      id: r.id,
      guestName: r.guestName,
      challengeText: r.challengeText,
      imageUrl: imagePath(r.id, r.viewToken),
      createdAt: r.createdAt.toISOString(),
      source: r.source,
      ai: r.aiCheckedAt
        ? {
            decision: r.aiDecision,
            reason: r.aiReason,
            challenge: r.aiChallenge,
          }
        : null,
    });

    return {
      moderationMode: mode,
      pending: await this.pendingCount(eventId),
      photos: pendingRows.map(view),
      blocked: blockedRows.map(view),
      onScreen: onScreenRows.map(view),
    };
  }

  /**
   * Padrinho decide. Aprovar vale para pendentes e para barradas pela IA
   * (liberar); recusar só para pendentes.
   */
  async decide(eventId: number, photoId: number, approve: unknown) {
    if (typeof approve !== 'boolean') {
      throw new BadRequestException('Diga se a foto vai para o telão.');
    }
    return approve
      ? this.transition(
          eventId,
          photoId,
          ['pendente', 'barrada'],
          'aprovada',
          'padrinho',
        )
      : this.transition(eventId, photoId, ['pendente'], 'recusada', 'padrinho');
  }

  /**
   * Tira do telão uma foto já aprovada. O bônus que ainda não foi usado
   * nem reservado volta para a festa.
   */
  async remove(eventId: number, photoId: number) {
    return this.transition(
      eventId,
      photoId,
      ['aprovada'],
      'recusada',
      'padrinho',
    );
  }

  /** Muda o status de uma foto, cuida do bônus, registra discordância e avisa. */
  private async transition(
    eventId: number,
    photoId: number,
    from: Array<'pendente' | 'barrada' | 'aprovada'>,
    to: 'aprovada' | 'recusada' | 'barrada',
    by: 'padrinho' | 'ia',
    ai?: {
      decision: AiDecision | null;
      reason: string | null;
      challenge: 'cumpre' | 'nao_cumpre' | 'nao_da_para_saber' | null;
    },
  ) {
    const result = await this.db.transaction(async (tx) => {
      // Trava o evento: duas aprovações ao mesmo tempo não passam do teto.
      await tx.execute(
        sql`select id from events where id = ${eventId} for update`,
      );

      const [before] = await tx
        .select({
          status: challengePhotos.status,
          aiDecision: challengePhotos.aiDecision,
          aiReason: challengePhotos.aiReason,
          challengeText: challenges.text,
        })
        .from(challengePhotos)
        .innerJoin(challenges, eq(challenges.id, challengePhotos.challengeId))
        .where(
          and(
            eq(challengePhotos.id, photoId),
            eq(challengePhotos.eventId, eventId),
          ),
        )
        .limit(1);

      const [photo] = await tx
        .update(challengePhotos)
        .set({
          status: to,
          decidedAt: new Date(),
          ...(ai
            ? {
                aiDecision: ai.decision,
                aiReason: ai.reason,
                aiChallenge: ai.challenge,
                aiCheckedAt: new Date(),
              }
            : {}),
        })
        .where(
          and(
            eq(challengePhotos.id, photoId),
            eq(challengePhotos.eventId, eventId),
            inArray(challengePhotos.status, from),
          ),
        )
        .returning();
      if (!photo || !before) {
        throw new ConflictException('Essa foto já foi decidida.');
      }

      let bonusGranted = false;
      if (to === 'aprovada') {
        bonusGranted = await this.grantBonus(tx, eventId, photo);
      } else if (before.status === 'aprovada') {
        // Saiu do telão: bônus livre volta para a festa.
        await tx
          .delete(bonusCredits)
          .where(
            and(
              eq(bonusCredits.photoId, photoId),
              eq(bonusCredits.status, 'livre'),
            ),
          );
      }

      if (by === 'padrinho') {
        const action: PadrinhoAction =
          before.status === 'aprovada'
            ? 'tirou'
            : before.status === 'barrada'
              ? 'liberou'
              : to === 'aprovada'
                ? 'aprovou'
                : 'recusou';
        if (before.aiDecision && disagreesWithAi(before.aiDecision, action)) {
          await tx.insert(moderationFeedback).values({
            eventId,
            challengeText: before.challengeText,
            aiDecision: before.aiDecision,
            aiReason: before.aiReason,
            padrinhoDecision: action,
          });
        }
      }

      return {
        status: photo.status,
        bonusGranted,
        wasOnScreen: before.status === 'aprovada',
      };
    });

    if (result.status === 'aprovada') {
      this.bus.emit('challenge.approved', { eventId, photoId });
    }
    if (result.wasOnScreen) {
      this.bus.emit('challenge.removed', { eventId, photoId });
    }
    this.bus.emit('challenge.submitted', {
      eventId,
      pending: await this.pendingCount(eventId),
    });
    return { status: result.status, bonusGranted: result.bonusGranted };
  }

  /** 1 bônus por celular em cada desafio, enquanto houver teto e vendas abertas. */
  private async grantBonus(
    tx: Tx,
    eventId: number,
    photo: typeof challengePhotos.$inferSelect,
  ): Promise<boolean> {
    const summary = await this.bonusSummary(tx, eventId);
    if (!summary.open) return false;

    const [{ already }] = await tx
      .select({ already: count() })
      .from(bonusCredits)
      .innerJoin(challengePhotos, eq(challengePhotos.id, bonusCredits.photoId))
      .where(
        and(
          eq(bonusCredits.eventId, eventId),
          eq(challengePhotos.deviceId, photo.deviceId),
          eq(challengePhotos.challengeId, photo.challengeId),
        ),
      );
    if (Number(already) > 0) return false;

    // Colisão de código é rara (24^6); tenta de novo algumas vezes.
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateBonusCode();
      const inserted = await tx
        .insert(bonusCredits)
        .values({ eventId, photoId: photo.id, code })
        .onConflictDoNothing()
        .returning({ id: bonusCredits.id });
      if (inserted.length > 0) return true;
    }
    this.logger.error(
      `não consegui gerar código de bônus para a foto ${photo.id}`,
    );
    return false;
  }

  // ---------------------------------------------------------------------------
  // Painel dos noivos (o controller confere o dono)
  // ---------------------------------------------------------------------------

  async dashboard(eventId: number) {
    await this.ensureDefaults(eventId);
    const list = await this.db
      .select({
        id: challenges.id,
        text: challenges.text,
        active: challenges.active,
      })
      .from(challenges)
      .where(eq(challenges.eventId, eventId))
      .orderBy(asc(challenges.position), asc(challenges.id));

    const byStatus = await this.db
      .select({ status: challengePhotos.status, total: count() })
      .from(challengePhotos)
      .where(eq(challengePhotos.eventId, eventId))
      .groupBy(challengePhotos.status);
    const photos = { pendente: 0, aprovada: 0, recusada: 0, barrada: 0 };
    for (const r of byStatus) photos[r.status] = Number(r.total);

    const bonus = await this.bonusSummary(this.db, eventId);
    const [event] = await this.db
      .select({
        mode: events.moderationMode,
        coupleNames: events.coupleNames,
        couplePhotoKey: events.couplePhotoKey,
        couplePhotoAt: events.couplePhotoAt,
      })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);
    const nomes = event?.coupleNames ?? '';
    return {
      challenges: list.map((c) => ({
        ...c,
        usesCouplePhoto: usesCouplePhoto(c.text, nomes),
      })),
      couplePhoto: {
        has: Boolean(event?.couplePhotoKey),
        updatedAt: event?.couplePhotoAt?.toISOString() ?? null,
      },
      moderationMode: event?.mode ?? 'ia_padrinho',
      aiAvailable: this.moderator.available,
      bonusCapPercent: bonus.percent,
      bonusCap: bonus.cap,
      bonusIssued: bonus.issued,
      bonusUsed: bonus.used,
      photos,
    };
  }

  async saveDashboard(eventId: number, rawBody: unknown) {
    const body = (rawBody ?? {}) as Record<string, unknown>;
    const list = badRequest(() =>
      parseChallengeList(body.challenges),
    ) as ReturnType<typeof parseChallengeList>;
    const percent =
      body.bonusCapPercent === undefined
        ? undefined
        : (badRequest(() =>
            parseBonusCapPercent(body.bonusCapPercent),
          ) as number);
    const mode =
      body.moderationMode === undefined
        ? undefined
        : (badRequest(() =>
            parseModerationMode(body.moderationMode),
          ) as ModerationMode);

    await this.db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: challenges.id })
        .from(challenges)
        .where(eq(challenges.eventId, eventId));
      const ownIds = new Set(existing.map((e) => e.id));
      const kept = new Set<number>();

      for (const item of list) {
        if (item.id !== undefined && ownIds.has(item.id)) {
          kept.add(item.id);
          await tx
            .update(challenges)
            .set({
              text: item.text,
              active: item.active,
              position: item.position,
            })
            .where(eq(challenges.id, item.id));
        } else {
          await tx.insert(challenges).values({
            eventId,
            text: item.text,
            active: item.active,
            position: item.position,
          });
        }
      }

      // Desafio que saiu da lista é desativado, não apagado: pode ter fotos.
      const removed = [...ownIds].filter((id) => !kept.has(id));
      if (removed.length > 0) {
        await tx
          .update(challenges)
          .set({ active: false, position: 999 })
          .where(inArray(challenges.id, removed));
      }

      if (percent !== undefined || mode !== undefined) {
        await tx
          .update(events)
          .set({
            ...(percent !== undefined ? { bonusCapPercent: percent } : {}),
            ...(mode !== undefined ? { moderationMode: mode } : {}),
            updatedAt: new Date(),
          })
          .where(eq(events.id, eventId));
      }
    });

    return this.dashboard(eventId);
  }

  // ---------------------------------------------------------------------------
  // Usado pelos pedidos
  // ---------------------------------------------------------------------------

  /**
   * Procura um bônus que ainda vale. Dentro de uma transação, trava a linha
   * do bônus para dois pedidos não usarem o mesmo código.
   */
  async findUsableBonus(
    tx: Db | Tx,
    eventId: number,
    code: string,
    lock = false,
  ): Promise<BonusCheck> {
    const query = tx
      .select({
        id: bonusCredits.id,
        status: bonusCredits.status,
        orderId: bonusCredits.orderId,
      })
      .from(bonusCredits)
      .where(
        and(eq(bonusCredits.eventId, eventId), eq(bonusCredits.code, code)),
      )
      .limit(1);
    const [credit] = lock ? await query.for('update') : await query;
    if (!credit) return { valid: false, creditId: null };

    let orderStatus: string | null = null;
    if (credit.orderId) {
      const [order] = await tx
        .select({ status: orders.status })
        .from(orders)
        .where(eq(orders.id, credit.orderId))
        .limit(1);
      orderStatus = order?.status ?? null;
    }
    const valid = bonusUsable({ status: credit.status }, orderStatus);
    return { valid, creditId: valid ? credit.id : null };
  }

  // ---------------------------------------------------------------------------
  // Internos
  // ---------------------------------------------------------------------------

  private async bonusSummary(tx: Db | Tx, eventId: number) {
    const [event] = await tx
      .select({
        totalNumbers: events.totalNumbers,
        percent: events.bonusCapPercent,
        salesStatus: events.salesStatus,
      })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);
    if (!event) throw new NotFoundException('Casamento não encontrado.');

    const rows = await tx
      .select({ status: bonusCredits.status, total: count() })
      .from(bonusCredits)
      .where(eq(bonusCredits.eventId, eventId))
      .groupBy(bonusCredits.status);
    let issued = 0;
    let used = 0;
    for (const r of rows) {
      issued += Number(r.total);
      if (r.status === 'usado') used += Number(r.total);
    }
    const cap = bonusCap(event.totalNumbers, event.percent);
    return {
      percent: event.percent,
      cap,
      issued,
      used,
      open: event.salesStatus === 'open' && issued < cap,
    };
  }

  // ---------------------------------------------------------------------------
  // Moderação por IA
  // ---------------------------------------------------------------------------

  private async modeFor(eventId: number): Promise<ModerationMode> {
    const [event] = await this.db
      .select({ mode: events.moderationMode })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);
    return effectiveMode(event?.mode ?? 'padrinho', this.moderator.available);
  }

  enqueueModeration(photoId: number): void {
    if (!this.moderator.available || this.moderationQueued.has(photoId)) return;
    this.moderationQueued.add(photoId);
    this.moderationQueue.push(photoId);
    this.pumpModeration();
  }

  private pumpModeration(): void {
    while (
      this.moderationRunning < MODERATION_CONCURRENCY &&
      this.moderationQueue.length > 0
    ) {
      const photoId = this.moderationQueue.shift()!;
      this.moderationRunning++;
      void this.moderatePhoto(photoId)
        .catch((err: unknown) =>
          this.logger.error(
            `moderação da foto ${photoId} falhou: ${String(err)}`,
          ),
        )
        .finally(() => {
          this.moderationRunning--;
          this.moderationQueued.delete(photoId);
          this.pumpModeration();
        });
    }
  }

  /** Lê a foto com a IA e aplica o modo da festa. Falha nunca aprova. */
  async moderatePhoto(photoId: number): Promise<void> {
    const [photo] = await this.db
      .select({
        id: challengePhotos.id,
        eventId: challengePhotos.eventId,
        status: challengePhotos.status,
        fileKey: challengePhotos.fileKey,
        contentType: challengePhotos.contentType,
        aiCheckedAt: challengePhotos.aiCheckedAt,
        challengeText: challenges.text,
        coupleNames: events.coupleNames,
        couplePhotoKey: events.couplePhotoKey,
        couplePhotoType: events.couplePhotoType,
      })
      .from(challengePhotos)
      .innerJoin(challenges, eq(challenges.id, challengePhotos.challengeId))
      .innerJoin(events, eq(events.id, challengePhotos.eventId))
      .where(eq(challengePhotos.id, photoId))
      .limit(1);
    if (!photo || photo.status !== 'pendente' || photo.aiCheckedAt) return;

    const mode = await this.modeFor(photo.eventId);
    if (mode === 'padrinho') return;

    const bytes = await this.storage.get(photo.fileKey);
    // Desafio que fala dos noivos: a foto de referência deles vai junto
    const reference = await this.referenceFor(photo);
    const started = Date.now();
    const verdict = bytes
      ? await this.moderator.moderate({
          bytes,
          contentType: photo.contentType,
          challengeText: photo.challengeText,
          reference,
        })
      : null;
    const outcome = outcomeFor(mode, verdict);
    // Uma linha por leitura: o que a IA disse, para onde a foto foi e quanto levou.
    this.logger.log(
      `foto ${photoId}${reference ? ' (com a foto dos noivos)' : ''}: IA ${verdict ? `${verdict.decision}, desafio ${verdict.challenge}` : 'sem leitura'} → ${outcome} (${Date.now() - started} ms)`,
    );
    const ai = {
      decision: verdict?.decision ?? null,
      reason: verdict?.reason ?? NO_READING_REASON,
      challenge: verdict?.challenge ?? null,
    };

    if (outcome === 'pendente') {
      // Fica com o padrinho, agora com a leitura (ou o aviso de que não leu).
      await this.db
        .update(challengePhotos)
        .set({
          aiDecision: ai.decision,
          aiReason: ai.reason,
          aiChallenge: ai.challenge,
          aiCheckedAt: new Date(),
        })
        .where(
          and(
            eq(challengePhotos.id, photoId),
            eq(challengePhotos.status, 'pendente'),
          ),
        );
      // Avisa o padrinho: a foto que ele vê agora tem a leitura da IA.
      this.bus.emit('challenge.submitted', {
        eventId: photo.eventId,
        pending: await this.pendingCount(photo.eventId),
      });
      return;
    }

    try {
      await this.transition(
        photo.eventId,
        photoId,
        ['pendente'],
        outcome,
        'ia',
        ai,
      );
    } catch (err) {
      // O padrinho decidiu antes da IA terminar: vale a decisão dele.
      if (!(err instanceof ConflictException)) throw err;
    }
  }

  /** Pendentes sem leitura (a API reiniciou no meio) voltam para a fila. */
  async sweepUnmoderated(now = new Date()): Promise<void> {
    const rows = await this.db
      .select({ id: challengePhotos.id })
      .from(challengePhotos)
      .innerJoin(events, eq(events.id, challengePhotos.eventId))
      .where(
        and(
          eq(challengePhotos.status, 'pendente'),
          sql`${challengePhotos.aiCheckedAt} is null`,
          ne(events.moderationMode, 'padrinho'),
          lt(challengePhotos.createdAt, new Date(now.getTime() - 30_000)),
        ),
      )
      .limit(20);
    for (const r of rows) this.enqueueModeration(r.id);
  }

  private async pendingCount(eventId: number): Promise<number> {
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(challengePhotos)
      .where(
        and(
          eq(challengePhotos.eventId, eventId),
          eq(challengePhotos.status, 'pendente'),
        ),
      );
    return Number(total);
  }

  /** Festa sem desafios ganha a lista padrão na primeira leitura. */
  private async ensureDefaults(eventId: number): Promise<void> {
    const [{ total }] = await this.db
      .select({ total: count() })
      .from(challenges)
      .where(eq(challenges.eventId, eventId));
    if (Number(total) > 0) return;

    await this.db.transaction(async (tx) => {
      await tx.execute(
        sql`select id from events where id = ${eventId} for update`,
      );
      const [{ again }] = await tx
        .select({ again: count() })
        .from(challenges)
        .where(eq(challenges.eventId, eventId));
      if (Number(again) > 0) return;
      await tx.insert(challenges).values(
        DEFAULT_CHALLENGES.map((c, position) => ({
          eventId,
          ...c,
          position,
        })),
      );
    });
  }

  /** Apaga os arquivos de fotos de festas que passaram de 30 dias. */
  async purgeOldPhotos(now = new Date()): Promise<number> {
    const limit = new Date(now.getTime() - KEEP_PHOTOS_MS);
    const old = await this.db
      .select({ id: challengePhotos.id, fileKey: challengePhotos.fileKey })
      .from(challengePhotos)
      .innerJoin(events, eq(events.id, challengePhotos.eventId))
      .where(
        and(
          ne(challengePhotos.fileKey, DELETED_KEY),
          lt(
            sql`coalesce(${events.eventDate}, ${challengePhotos.createdAt})`,
            limit,
          ),
        ),
      )
      .limit(500);

    for (const photo of old) {
      try {
        await this.storage.remove(photo.fileKey);
        await this.db
          .update(challengePhotos)
          .set({ fileKey: DELETED_KEY })
          .where(eq(challengePhotos.id, photo.id));
      } catch (err) {
        this.logger.warn(`não apaguei a foto ${photo.id}: ${String(err)}`);
      }
    }
    if (old.length > 0) this.logger.log(`${old.length} fotos antigas apagadas`);

    // A foto de referência dos noivos sai junto, pelo mesmo prazo
    const casais = await this.db
      .select({ id: events.id, key: events.couplePhotoKey })
      .from(events)
      .where(
        and(
          isNotNull(events.couplePhotoKey),
          lt(
            sql`coalesce(${events.eventDate}, ${events.couplePhotoAt})`,
            limit,
          ),
        ),
      )
      .limit(500);
    for (const casal of casais) {
      try {
        if (casal.key) await this.storage.remove(casal.key);
        await this.db
          .update(events)
          .set({
            couplePhotoKey: null,
            couplePhotoType: null,
            couplePhotoAt: null,
          })
          .where(eq(events.id, casal.id));
      } catch (err) {
        this.logger.warn(
          `não apaguei a foto dos noivos da festa ${casal.id}: ${String(err)}`,
        );
      }
    }
    return old.length;
  }

  // ---------------------------------------------------------------------------
  // Foto de referência dos noivos
  // ---------------------------------------------------------------------------

  /** A foto dos noivos, quando o desafio fala deles e a festa tem uma. */
  private async referenceFor(photo: {
    challengeText: string;
    coupleNames: string;
    couplePhotoKey: string | null;
    couplePhotoType: string | null;
  }): Promise<{ bytes: Buffer; contentType: string } | undefined> {
    const { couplePhotoKey: key, couplePhotoType: type } = photo;
    if (!key || !type) return undefined;
    if (!usesCouplePhoto(photo.challengeText, photo.coupleNames)) {
      return undefined;
    }
    const bytes = await this.storage.get(key).catch(() => null);
    return bytes ? { bytes, contentType: type } : undefined;
  }

  /** Guarda (ou troca) a foto dos noivos. Exige o aceite de uso pela IA. */
  async setCouplePhoto(eventId: number, rawBody: unknown) {
    const body = (rawBody ?? {}) as Record<string, unknown>;
    if (body.consent !== true) {
      throw new BadRequestException(
        'Confirmem que a foto pode ser usada pela IA para conferir os desafios.',
      );
    }
    const image = badRequest(() => parseImageData(body.image)) as ReturnType<
      typeof parseImageData
    >;
    const [antes] = await this.db
      .select({ key: events.couplePhotoKey })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);
    const fileKey = `${eventId}/casal-${token()}.${extensionFor(image.contentType)}`;
    await this.storage.put(fileKey, image.bytes);
    await this.db
      .update(events)
      .set({
        couplePhotoKey: fileKey,
        couplePhotoType: image.contentType,
        couplePhotoAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(events.id, eventId));
    if (antes?.key) await this.storage.remove(antes.key).catch(() => undefined);
    return this.dashboard(eventId);
  }

  /** Tira a foto dos noivos: os desafios voltam a ser conferidos só pelo que se vê. */
  async removeCouplePhoto(eventId: number) {
    const [antes] = await this.db
      .select({ key: events.couplePhotoKey })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);
    await this.db
      .update(events)
      .set({
        couplePhotoKey: null,
        couplePhotoType: null,
        couplePhotoAt: null,
        updatedAt: new Date(),
      })
      .where(eq(events.id, eventId));
    if (antes?.key) await this.storage.remove(antes.key).catch(() => undefined);
    return this.dashboard(eventId);
  }

  /** A imagem, só para o painel dos noivos (a rota confere o dono). */
  async couplePhotoImage(eventId: number) {
    const [row] = await this.db
      .select({ key: events.couplePhotoKey, type: events.couplePhotoType })
      .from(events)
      .where(eq(events.id, eventId))
      .limit(1);
    if (!row?.key || !row.type) {
      throw new NotFoundException('Sem foto dos noivos.');
    }
    const bytes = await this.storage.get(row.key);
    if (!bytes) throw new NotFoundException('Sem foto dos noivos.');
    return { bytes, contentType: row.type };
  }
}
