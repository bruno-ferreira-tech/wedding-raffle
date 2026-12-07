import { Logger } from '@nestjs/common';
import { FinishReason, GoogleGenAI } from '@google/genai';
import {
  REFERENCE_LABEL,
  SYSTEM_INSTRUCTION,
  VERDICT_JSON_SCHEMA,
  buildUserPrompt,
  parseVerdict,
  type Verdict,
} from './moderation-rules';

export type ModerationInput = {
  bytes: Buffer;
  contentType: string;
  challengeText: string;
  /** Foto dos noivos, quando o desafio fala deles e a festa cadastrou uma. */
  reference?: { bytes: Buffer; contentType: string };
};

/**
 * Lê uma foto e devolve a leitura da IA, ou null quando não conseguiu ler
 * (erro, tempo esgotado, resposta fora do formato). Nunca lança.
 */
export interface PhotoModerator {
  readonly available: boolean;
  moderate(input: ModerationInput): Promise<Verdict | null>;
}

export const PHOTO_MODERATOR = Symbol('PHOTO_MODERATOR');
export const MODERATION_TIMEOUT_MS = 15_000;

/** Sem chave: a moderação fica desligada e o padrinho decide tudo. */
export class NoModerator implements PhotoModerator {
  readonly available = false;
  moderate(): Promise<Verdict | null> {
    return Promise.resolve(null);
  }
}

/**
 * Gemini. Use uma chave de um projeto com faturamento ativo: no nível
 * gratuito o Google pode usar as fotos para melhorar os produtos dele.
 */
export class GeminiModerator implements PhotoModerator {
  readonly available = true;
  private readonly logger = new Logger('ModeracaoIA');
  private readonly ai: GoogleGenAI;

  constructor(
    private readonly model: string,
    options: {
      apiKey?: string;
      vertexai: boolean;
      project?: string;
      location?: string;
    },
  ) {
    this.ai = new GoogleGenAI(options);
  }

  async moderate(input: ModerationInput): Promise<Verdict | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), MODERATION_TIMEOUT_MS);
    try {
      const response = await this.ai.models.generateContent({
        model: this.model,
        contents: [
          {
            role: 'user',
            parts: [
              // A referência dos noivos vem antes, identificada, para não ser
              // confundida com a foto do convidado
              ...(input.reference
                ? [
                    { text: REFERENCE_LABEL },
                    {
                      inlineData: {
                        mimeType: input.reference.contentType,
                        data: input.reference.bytes.toString('base64'),
                      },
                    },
                  ]
                : []),
              {
                text: buildUserPrompt(input.challengeText, !!input.reference),
              },
              {
                inlineData: {
                  mimeType: input.contentType,
                  data: input.bytes.toString('base64'),
                },
              },
            ],
          },
        ],
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseJsonSchema: VERDICT_JSON_SCHEMA,
          temperature: 0,
          // Folga para modelos que raciocinam antes (o 3.5-flash gasta ~300
          // tokens pensando); com 300 a resposta saía cortada.
          maxOutputTokens: 2048,
          abortSignal: controller.signal,
        },
      });

      // O filtro de segurança do próprio Google barrou: a foto é imprópria.
      const finish = response.candidates?.[0]?.finishReason;
      if (
        response.promptFeedback?.blockReason ||
        finish === FinishReason.SAFETY ||
        finish === FinishReason.PROHIBITED_CONTENT
      ) {
        return {
          decision: 'barrar',
          reason: 'Bloqueada pelo filtro de segurança do provedor.',
          challenge: 'nao_da_para_saber',
        };
      }

      const verdict = parseVerdict(response.text);
      if (!verdict)
        this.logger.warn(
          'resposta da IA fora do formato; foto vai para o padrinho',
        );
      return verdict;
    } catch (err) {
      // Sem detalhe da foto no log, só o motivo da falha.
      this.logger.warn(
        `IA não respondeu (${controller.signal.aborted ? 'tempo esgotado' : err instanceof Error ? err.message : String(err)}); foto vai para o padrinho`,
      );
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Para testes e desenvolvimento, sem chamar a IA. Decide pelo conteúdo do
 * arquivo: "BARRAR" barra, "DUVIDA" fica em dúvida, "NAOCUMPRE" não cumpre, "FALHA" simula a IA fora do
 * ar; o resto aprova.
 */
export class FakeModerator implements PhotoModerator {
  readonly available = true;
  moderate(input: ModerationInput): Promise<Verdict | null> {
    const text = input.bytes.toString('latin1');
    if (text.includes('FALHA')) return Promise.resolve(null);
    if (text.includes('BARRAR')) {
      return Promise.resolve({
        decision: 'barrar',
        reason: 'Simulação: barrada.',
        challenge: 'cumpre',
      });
    }
    if (text.includes('DUVIDA')) {
      return Promise.resolve({
        decision: 'duvida',
        reason: 'Simulação: dúvida.',
        challenge: 'cumpre',
      });
    }
    if (text.includes('NAOCUMPRE')) {
      return Promise.resolve({
        decision: 'aprovar',
        reason: 'Simulação: não cumpre.',
        challenge: 'nao_cumpre',
      });
    }
    return Promise.resolve({
      decision: 'aprovar',
      reason: 'Simulação: ok.',
      challenge: 'cumpre',
    });
  }
}

/** Modelo padrão: rápido, com visão e barato. Troque por GEMINI_MODEL. */
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

export function createModerator(
  env: NodeJS.ProcessEnv = process.env,
): PhotoModerator {
  const logger = new Logger('ModeracaoIA');
  if (env.MODERATION_PROVIDER === 'fake') {
    if (env.NODE_ENV === 'production') {
      throw new Error('MODERATION_PROVIDER=fake não pode rodar em produção');
    }
    logger.warn('moderação simulada (MODERATION_PROVIDER=fake)');
    return new FakeModerator();
  }
  if (env.MODERATION_PROVIDER === 'off') return new NoModerator();

  const vertexai = env.GOOGLE_GENAI_USE_VERTEXAI === 'true';
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey && !vertexai) {
    logger.log('sem GEMINI_API_KEY: fotos dos desafios só com o padrinho');
    return new NoModerator();
  }
  return new GeminiModerator(env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL, {
    apiKey,
    vertexai,
    project: env.GOOGLE_CLOUD_PROJECT,
    location: env.GOOGLE_CLOUD_LOCATION,
  });
}
