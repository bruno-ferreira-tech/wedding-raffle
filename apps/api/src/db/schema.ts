import {
  boolean,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['couple', 'platform_admin']);

export const payoutStatusEnum = pgEnum('payout_status', [
  'pending',
  'completed',
  'failed',
]);

export const numberStatusEnum = pgEnum('number_status', [
  'disponivel',
  'reservado',
  'pago',
]);

export const orderStatusEnum = pgEnum('order_status', [
  'pending',
  'paid',
  'expired',
  'cancelled',
  // Pagamento chegou depois da reserva expirar e os números já tinham outro
  // dono (ou o sorteio já tinha começado). Exige estorno manual.
  'refund_required',
]);

export const orderSourceEnum = pgEnum('order_source', [
  'convidado',
  'padrinho',
]);

export const salesStatusEnum = pgEnum('sales_status', ['open', 'closed']);

export const moderationModeEnum = pgEnum('moderation_mode', [
  'padrinho',
  'ia_padrinho',
  'ia',
]);
export const aiDecisionEnum = pgEnum('ai_decision', [
  'aprovar',
  'duvida',
  'barrar',
]);
export const aiChallengeEnum = pgEnum('ai_challenge', [
  'cumpre',
  'nao_cumpre',
  'nao_da_para_saber',
]);

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  role: userRoleEnum('role').notNull().default('couple'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const events = pgTable(
  'events',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    coupleNames: text('couple_names').notNull(),
    eventDate: timestamp('event_date'),
    coverImageUrl: text('cover_image_url'),
    welcomeMessage: text('welcome_message'),
    themeId: text('theme_id').notNull().default('champagne-navy'),
    totalNumbers: integer('total_numbers').notNull().default(1000),
    ticketPriceCents: integer('ticket_price_cents').notNull().default(2000),
    padrinhoPin: text('padrinho_pin').notNull().default('1234'),
    pixKeyType: text('pix_key_type'),
    pixKey: text('pix_key'),
    salesStatus: salesStatusEnum('sales_status').notNull().default('open'),
    // Desafios: teto de pedaços bônus, em % do total de pedaços da gravata.
    bonusCapPercent: integer('bonus_cap_percent').notNull().default(5),
    // Quem decide as fotos dos desafios: padrinho, IA + padrinho, ou só IA.
    moderationMode: moderationModeEnum('moderation_mode')
      .notNull()
      .default('ia_padrinho'),
    // Foto de referência dos noivos para a IA conferir os desafios que falam
    // deles. Nunca aparece para os convidados; é apagada com as outras fotos.
    couplePhotoKey: text('couple_photo_key'),
    couplePhotoType: text('couple_photo_type'),
    couplePhotoAt: timestamp('couple_photo_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [index('events_user_id_idx').on(table.userId)],
);

export const eventPrizes = pgTable(
  'event_prizes',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .references(() => events.id)
      .notNull(),
    prizeIndex: integer('prize_index').notNull(),
    label: text('label').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('event_prizes_event_id_idx').on(table.eventId)],
);

export const payouts = pgTable(
  'payouts',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .references(() => events.id)
      .notNull(),
    amountCents: integer('amount_cents').notNull(),
    feeDeductedCents: integer('fee_deducted_cents').notNull().default(0),
    pixKey: text('pix_key').notNull(),
    pixKeyType: text('pix_key_type').notNull(),
    providerTransferId: text('provider_transfer_id'),
    status: payoutStatusEnum('status').notNull().default('pending'),
    failureReason: text('failure_reason'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    completedAt: timestamp('completed_at'),
  },
  (table) => [index('payouts_event_id_idx').on(table.eventId)],
);

export const raffleNumbers = pgTable(
  'raffle_numbers',
  {
    // Sem valor padrão: esquecer o casamento num insert tem que dar erro, e
    // não cair em silêncio no casamento 1.
    eventId: integer('event_id')
      .references(() => events.id)
      .notNull(),
    id: integer('id').notNull(), // raffle number (1..N) within the event
    status: numberStatusEnum('status').notNull().default('disponivel'),
    orderId: integer('order_id'),
    buyerName: text('buyer_name'),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.eventId, table.id] }),
    index('raffle_numbers_event_status_idx').on(table.eventId, table.status),
    index('raffle_numbers_order_id_idx').on(table.orderId),
    // O pedido que reserva o número tem que ser do MESMO casamento. Quem
    // garante é o banco, não só o código.
    foreignKey({
      name: 'raffle_numbers_order_event_fk',
      columns: [table.orderId, table.eventId],
      foreignColumns: [orders.id, orders.eventId],
    }),
  ],
);

export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .references(() => events.id)
      .notNull(),
    buyerName: text('buyer_name').notNull(),
    source: orderSourceEnum('source').notNull(),
    status: orderStatusEnum('status').notNull().default('pending'),
    totalCents: integer('total_cents').notNull(),
    feeCents: integer('fee_cents').notNull().default(0),
    numberIds: integer('number_ids').array().notNull(),
    provider: text('provider'),
    providerChargeId: text('provider_charge_id'),
    pixCopyPaste: text('pix_copy_paste'),
    pixQrBase64: text('pix_qr_base64'),
    expiresAt: timestamp('expires_at'),
    statusReason: text('status_reason'),
    // Segredo do pedido para o convidado acompanhar; o id é sequencial e
    // adivinhável, o token não.
    publicToken: text('public_token'),
    // Pedaço bônus de um desafio: o pedido leva 1 número a mais sem cobrar.
    bonusCreditId: integer('bonus_credit_id'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    paidAt: timestamp('paid_at'),
  },
  (table) => [
    index('orders_event_status_idx').on(table.eventId, table.status),
    index('orders_status_expires_idx').on(table.status, table.expiresAt),
    uniqueIndex('orders_provider_charge_id_uq').on(table.providerChargeId),
    uniqueIndex('orders_public_token_uq').on(table.publicToken),
    // Alvo das chaves compostas (pedido + casamento) das outras tabelas.
    unique('orders_id_event_uq').on(table.id, table.eventId),
  ],
);

/**
 * @deprecated Legado do modo de evento único. O status de vendas vive em
 * events.salesStatus. Mantida só para não apagar dados existentes.
 */
export const eventState = pgTable('event_state', {
  id: integer('id').primaryKey().default(1),
  salesStatus: salesStatusEnum('sales_status').notNull().default('open'),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const drawResults = pgTable(
  'draw_results',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .references(() => events.id)
      .notNull(),
    prizeIndex: integer('prize_index').notNull(),
    prizeLabel: text('prize_label').notNull(),
    numberId: integer('number_id').notNull(),
    buyerName: text('buyer_name').notNull(),
    drawnAt: timestamp('drawn_at').notNull().defaultNow(),
  },
  (table) => [
    // Impedem prêmio duplicado ou o mesmo número ganhar duas vezes, mesmo com
    // dois cliques simultâneos no botão de sortear.
    uniqueIndex('draw_results_event_prize_uq').on(
      table.eventId,
      table.prizeIndex,
    ),
    uniqueIndex('draw_results_event_number_uq').on(
      table.eventId,
      table.numberId,
    ),
    // O número sorteado tem que existir na cartela DESTE casamento.
    foreignKey({
      name: 'draw_results_number_event_fk',
      columns: [table.eventId, table.numberId],
      foreignColumns: [raffleNumbers.eventId, raffleNumbers.id],
    }),
  ],
);

// ---------------------------------------------------------------------------
// Desafios da festa (apps/web/guia/telas/desafios.md)
// ---------------------------------------------------------------------------

// De onde veio a foto: a câmera dentro do app ou o seletor do celular (galeria).
// É o que o celular declara; serve de aviso ao padrinho, não de prova.
export const photoSourceEnum = pgEnum('photo_source', ['camera', 'galeria']);

export const challengePhotoStatusEnum = pgEnum('challenge_photo_status', [
  'pendente',
  'aprovada',
  'recusada',
  // A IA barrou; o padrinho pode liberar.
  'barrada',
]);

/**
 * livre: pode ser usado; reservado: preso a um pedido pendente (volta a valer
 * se o pedido não for pago); usado: o pedido foi pago.
 */
export const bonusStatusEnum = pgEnum('bonus_status', [
  'livre',
  'reservado',
  'usado',
]);

export const challenges = pgTable(
  'challenges',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .references(() => events.id)
      .notNull(),
    text: text('text').notNull(),
    active: boolean('active').notNull().default(true),
    position: integer('position').notNull().default(0),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('challenges_event_idx').on(table.eventId)],
);

export const challengePhotos = pgTable(
  'challenge_photos',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .references(() => events.id)
      .notNull(),
    challengeId: integer('challenge_id')
      .references(() => challenges.id)
      .notNull(),
    guestName: text('guest_name').notNull(),
    // Identificador aleatório guardado no celular do convidado: 1 bônus por
    // celular em cada desafio. Não é identidade forte, só freio.
    deviceId: text('device_id').notNull(),
    fileKey: text('file_key').notNull(),
    contentType: text('content_type').notNull(),
    status: challengePhotoStatusEnum('status').notNull().default('pendente'),
    // Segredo do convidado para acompanhar a própria foto.
    publicToken: text('public_token').notNull(),
    // Segredo da URL da imagem (telão e padrinho).
    viewToken: text('view_token').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    decidedAt: timestamp('decided_at'),
    // Leitura da IA (null = ainda não leu ou não conseguiu ler).
    aiDecision: aiDecisionEnum('ai_decision'),
    aiReason: text('ai_reason'),
    aiChallenge: aiChallengeEnum('ai_challenge'),
    aiCheckedAt: timestamp('ai_checked_at'),
    source: photoSourceEnum('source').notNull().default('galeria'),
    // Impressão digital visual (dHash de 64 bits em hex): recusa a mesma foto
    // enviada de novo, mesmo recomprimida. null = não deu para calcular.
    imageHash: text('image_hash'),
  },
  (table) => [
    index('challenge_photos_event_status_idx').on(table.eventId, table.status),
    uniqueIndex('challenge_photos_public_token_uq').on(table.publicToken),
  ],
);

export const bonusCredits = pgTable(
  'bonus_credits',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .references(() => events.id)
      .notNull(),
    photoId: integer('photo_id')
      .references(() => challengePhotos.id)
      .notNull(),
    code: text('code').notNull(),
    status: bonusStatusEnum('status').notNull().default('livre'),
    orderId: integer('order_id'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    usedAt: timestamp('used_at'),
  },
  (table) => [
    uniqueIndex('bonus_credits_photo_uq').on(table.photoId),
    uniqueIndex('bonus_credits_event_code_uq').on(table.eventId, table.code),
  ],
);

/**
 * Quando o padrinho discorda da IA. Sem foto: só o motivo da IA e a decisão
 * dele, para reescrever os critérios entre uma festa e outra.
 */
export const moderationFeedback = pgTable(
  'moderation_feedback',
  {
    id: serial('id').primaryKey(),
    eventId: integer('event_id')
      .references(() => events.id)
      .notNull(),
    challengeText: text('challenge_text').notNull(),
    aiDecision: aiDecisionEnum('ai_decision').notNull(),
    aiReason: text('ai_reason'),
    padrinhoDecision: text('padrinho_decision').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('moderation_feedback_event_idx').on(table.eventId)],
);
