import {
  computeBalance,
  parsePayoutAmount,
  resolvePayoutDestination,
} from './balance';

describe('computeBalance', () => {
  it('desconta taxa, saques concluídos e saques em andamento', () => {
    const b = computeBalance({
      grossRevenueCents: 100_000,
      platformFeeCents: 4_900,
      completedPayoutsCents: 30_000,
      pendingPayoutsCents: 10_000,
    });
    expect(b.netRevenueCents).toBe(95_100);
    expect(b.totalWithdrawnCents).toBe(30_000);
    expect(b.availableBalanceCents).toBe(55_100);
  });

  it('nunca fica negativo', () => {
    const b = computeBalance({
      grossRevenueCents: 1_000,
      platformFeeCents: 49,
      completedPayoutsCents: 5_000,
      pendingPayoutsCents: 0,
    });
    expect(b.availableBalanceCents).toBe(0);
  });
});

describe('parsePayoutAmount', () => {
  it('aceita vazio como "sacar tudo"', () => {
    expect(parsePayoutAmount(undefined)).toBeUndefined();
    expect(parsePayoutAmount(null)).toBeUndefined();
  });

  it('rejeita valores inválidos', () => {
    expect(() => parsePayoutAmount(0)).toThrow();
    expect(() => parsePayoutAmount(-5)).toThrow();
    expect(() => parsePayoutAmount(10.5)).toThrow();
    expect(() => parsePayoutAmount('abc')).toThrow();
  });

  it('aceita centavos inteiros', () => {
    expect(parsePayoutAmount(1500)).toBe(1500);
  });
});

describe('resolvePayoutDestination', () => {
  it('usa a chave e o tipo cadastrados', () => {
    expect(resolvePayoutDestination('a@b.com', 'email')).toEqual({
      pixKey: 'a@b.com',
      pixKeyType: 'email',
    });
  });

  it('aceita a mesma chave reenviada, ignorando espaços e maiúsculas', () => {
    expect(resolvePayoutDestination('a@b.com', 'email', '  A@B.com ')).toEqual({
      pixKey: 'a@b.com',
      pixKeyType: 'email',
    });
  });

  it('recusa chave diferente da cadastrada', () => {
    expect(() =>
      resolvePayoutDestination('a@b.com', 'email', 'ladrao@x.com'),
    ).toThrow(/cadastrada/);
  });

  it('exige chave cadastrada', () => {
    expect(() => resolvePayoutDestination(null, null, 'a@b.com')).toThrow(
      /Cadastre/,
    );
  });
});
