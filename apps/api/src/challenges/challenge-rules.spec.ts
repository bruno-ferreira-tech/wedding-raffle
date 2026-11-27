import {
  BONUS_CODE_ALPHABET,
  DEFAULT_CHALLENGES,
  bonusCap,
  bonusUsable,
  generateBonusCode,
  normalizeBonusCode,
  parseBonusCapPercent,
  parseChallengeList,
  parsePhotoUpload,
} from './challenge-rules';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0, 0, 0, 0]),
  Buffer.from('WEBP'),
]);

describe('bonusCap', () => {
  it('é a porcentagem do total de pedaços, arredondada para baixo', () => {
    expect(bonusCap(500, 5)).toBe(25);
    expect(bonusCap(1000, 5)).toBe(50);
    expect(bonusCap(30, 5)).toBe(1);
    expect(bonusCap(10, 5)).toBe(0);
  });

  it('zero desliga o bônus', () => {
    expect(bonusCap(500, 0)).toBe(0);
  });
});

describe('parseBonusCapPercent', () => {
  it('aceita inteiros de 0 a 20', () => {
    expect(parseBonusCapPercent(0)).toBe(0);
    expect(parseBonusCapPercent('10')).toBe(10);
    expect(parseBonusCapPercent(20)).toBe(20);
  });

  it('recusa fora da faixa ou quebrado', () => {
    expect(() => parseBonusCapPercent(21)).toThrow();
    expect(() => parseBonusCapPercent(-1)).toThrow();
    expect(() => parseBonusCapPercent(2.5)).toThrow();
    expect(() => parseBonusCapPercent('abc')).toThrow();
  });
});

describe('bonusUsable', () => {
  it('livre vale', () => {
    expect(bonusUsable({ status: 'livre' }, null)).toBe(true);
  });

  it('usado nunca vale', () => {
    expect(bonusUsable({ status: 'usado' }, 'paid')).toBe(false);
  });

  it('reservado volta a valer quando o pedido não foi pago', () => {
    expect(bonusUsable({ status: 'reservado' }, 'expired')).toBe(true);
    expect(bonusUsable({ status: 'reservado' }, 'cancelled')).toBe(true);
    expect(bonusUsable({ status: 'reservado' }, 'refund_required')).toBe(true);
    expect(bonusUsable({ status: 'reservado' }, null)).toBe(true);
  });

  it('reservado num pedido pendente ou pago não vale', () => {
    expect(bonusUsable({ status: 'reservado' }, 'pending')).toBe(false);
    expect(bonusUsable({ status: 'reservado' }, 'paid')).toBe(false);
  });
});

describe('código do bônus', () => {
  it('tem 6 letras de um alfabeto sem letras confusas', () => {
    for (let i = 0; i < 200; i++) {
      const code = generateBonusCode();
      expect(code).toMatch(/^[A-Z]{6}$/);
      for (const ch of code) expect(BONUS_CODE_ALPHABET).toContain(ch);
    }
    expect(BONUS_CODE_ALPHABET).not.toMatch(/[IO]/);
  });

  it('normaliza o que o convidado digita', () => {
    expect(normalizeBonusCode(' abc-def ')).toBe('ABCDEF');
    expect(normalizeBonusCode('abc')).toBeNull();
    expect(normalizeBonusCode(123)).toBeNull();
  });
});

describe('parseChallengeList', () => {
  it('limpa o texto e guarda a ordem', () => {
    const out = parseChallengeList([
      { text: '  Uma foto   com a noiva ', active: true },
      { id: 7, text: 'Brinde', active: false },
    ]);
    expect(out).toEqual([
      {
        id: undefined,
        text: 'Uma foto com a noiva',
        active: true,
        position: 0,
      },
      { id: 7, text: 'Brinde', active: false, position: 1 },
    ]);
  });

  it('recusa texto vazio, longo demais ou lista grande', () => {
    expect(() => parseChallengeList([{ text: '  ' }])).toThrow();
    expect(() => parseChallengeList([{ text: 'x'.repeat(61) }])).toThrow();
    expect(() =>
      parseChallengeList(Array.from({ length: 13 }, () => ({ text: 'a' }))),
    ).toThrow();
    expect(() => parseChallengeList('nada')).toThrow();
  });

  it('a lista padrão cabe nas próprias regras', () => {
    expect(() => parseChallengeList(DEFAULT_CHALLENGES)).not.toThrow();
  });
});

describe('parsePhotoUpload', () => {
  const base = {
    challengeId: 3,
    guestName: 'Tia Rosa',
    deviceId: 'a'.repeat(22),
  };

  it('aceita JPEG, PNG e WebP em base64 e descobre o tipo pelo conteúdo', () => {
    for (const [buf, type] of [
      [JPEG, 'image/jpeg'],
      [PNG, 'image/png'],
      [WEBP, 'image/webp'],
    ] as const) {
      const out = parsePhotoUpload({ ...base, image: buf.toString('base64') });
      expect(out.contentType).toBe(type);
      expect(out.bytes.equals(buf)).toBe(true);
    }
  });

  it('aceita o prefixo data: que o navegador gera', () => {
    const out = parsePhotoUpload({
      ...base,
      image: `data:image/jpeg;base64,${JPEG.toString('base64')}`,
    });
    expect(out.contentType).toBe('image/jpeg');
  });

  it('recusa o que não é imagem, imagem grande demais e campos faltando', () => {
    expect(() =>
      parsePhotoUpload({
        ...base,
        image: Buffer.from('<svg>').toString('base64'),
      }),
    ).toThrow(/imagem/i);
    expect(() =>
      parsePhotoUpload({
        ...base,
        image: Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]).toString(
          'base64',
        ),
      }),
    ).toThrow(/grande/i);
    expect(() =>
      parsePhotoUpload({
        ...base,
        guestName: ' ',
        image: JPEG.toString('base64'),
      }),
    ).toThrow();
    expect(() =>
      parsePhotoUpload({
        ...base,
        deviceId: 'x',
        image: JPEG.toString('base64'),
      }),
    ).toThrow();
    expect(() =>
      parsePhotoUpload({
        ...base,
        challengeId: 0,
        image: JPEG.toString('base64'),
      }),
    ).toThrow();
  });
});
