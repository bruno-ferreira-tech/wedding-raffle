import { describe, expect, it } from 'vitest';
import { LADO_MAXIMO, dimensoesReduzidas, usaFotoDosNoivos } from './fotoNoivos';

describe('foto dos noivos no painel', () => {
  it('marca desafios com noiva, noivo, casal ou o nome de um dos dois', () => {
    expect(usaFotoDosNoivos('Uma foto com a noiva', 'Bruno & Carol')).toBe(true);
    expect(usaFotoDosNoivos('Abraço nos recém-casados', 'Bruno & Carol')).toBe(true);
    expect(usaFotoDosNoivos('Dance com a Carol', 'Bruno & Carol')).toBe(true);
    expect(usaFotoDosNoivos('Selfie com a Cristina', 'Sergio e Cristina')).toBe(true);
  });

  it('não marca os outros desafios', () => {
    expect(usaFotoDosNoivos('A pior dança da pista', 'Bruno & Carol')).toBe(false);
    expect(usaFotoDosNoivos('Foto com o Brunoso', 'Bruno & Carol')).toBe(false);
  });

  it('não marca quando a noiva ou o noivo só identificam outra pessoa', () => {
    expect(usaFotoDosNoivos('Uma foto com o pai da noiva', 'Bruno & Carol')).toBe(false);
    expect(usaFotoDosNoivos('Selfie com a avó do noivo', 'Bruno & Carol')).toBe(false);
    expect(usaFotoDosNoivos('Brinde com os amigos dos noivos', 'Bruno & Carol')).toBe(false);
    expect(usaFotoDosNoivos('Dance com a irmã da Carol', 'Bruno & Carol')).toBe(false);
  });

  it('marca quando os noivos aparecem além do parente', () => {
    expect(usaFotoDosNoivos('Foto com a mãe da noiva e a noiva', 'Bruno & Carol')).toBe(true);
    expect(usaFotoDosNoivos('Foto dos noivos dançando', 'Bruno & Carol')).toBe(true);
  });

  it('reduz só fotos maiores que o limite, mantendo a proporção', () => {
    expect(dimensoesReduzidas(1200, 800)).toEqual({ largura: 1200, altura: 800 });
    const r = dimensoesReduzidas(4000, 3000);
    expect(r.largura).toBe(LADO_MAXIMO);
    expect(r.altura).toBe(1200);
  });
});
