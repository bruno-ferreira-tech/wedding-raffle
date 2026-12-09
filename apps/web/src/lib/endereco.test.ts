import { describe, expect, it } from 'vitest';
import { paraEndereco } from './endereco';

describe('paraEndereco', () => {
  it('segue o formato da API', () => {
    expect(paraEndereco('Bruno & Cris')).toBe('bruno-e-cris');
    expect(paraEndereco('  João e Maria  ')).toBe('joao-e-maria');
    expect(paraEndereco('Ana!! -- Rui')).toBe('ana-rui');
    expect(paraEndereco('bruno-e-cris')).toBe('bruno-e-cris');
  });

  it('corta em 60 caracteres sem deixar hífen no fim', () => {
    const longo = paraEndereco('a'.repeat(59) + ' bcd');
    expect(longo.length).toBeLessThanOrEqual(60);
    expect(longo.endsWith('-')).toBe(false);
  });
});
