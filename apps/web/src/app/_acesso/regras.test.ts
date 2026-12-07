import { describe, expect, it } from 'vitest';
import { erroDaSenha, erroDoEmail, erroDoPin, erroDoValor, mascararTelefone } from './regras';

describe('erroDoPin', () => {
  it('recusa o PIN padrão antigo e sequências', () => {
    for (const pin of ['1234', '4321', '0000', '1111', '6789', '3210']) {
      expect(erroDoPin(pin)).not.toBeNull();
    }
  });
  it('recusa tamanho ou caractere errado', () => {
    expect(erroDoPin('123')).toBe('O PIN tem 4 números.');
    expect(erroDoPin('12a4')).toBe('O PIN tem 4 números.');
  });
  it('aceita um PIN qualquer não óbvio', () => {
    expect(erroDoPin('2718')).toBeNull();
    expect(erroDoPin('9051')).toBeNull();
  });
});

describe('erroDaSenha', () => {
  it('pede pelo menos 10 caracteres', () => {
    expect(erroDaSenha('curta123')).not.toBeNull();
    expect(erroDaSenha('suficiente10')).toBeNull();
  });
});

describe('erroDoEmail', () => {
  it('pede e-mail completo', () => {
    expect(erroDoEmail('')).not.toBeNull();
    expect(erroDoEmail('noivos@')).not.toBeNull();
    expect(erroDoEmail(' noivos@exemplo.com ')).toBeNull();
  });
});

describe('erroDoValor', () => {
  it('fica entre 5 e 500 reais inteiros', () => {
    expect(erroDoValor(4)).not.toBeNull();
    expect(erroDoValor(501)).not.toBeNull();
    expect(erroDoValor(12.5)).not.toBeNull();
    expect(erroDoValor(35)).toBeNull();
  });
});

describe('mascararTelefone', () => {
  it('formata celular com DDD enquanto digita', () => {
    expect(mascararTelefone('11')).toBe('(11');
    expect(mascararTelefone('11987')).toBe('(11) 987');
    expect(mascararTelefone('11987654321')).toBe('(11) 98765-4321');
    expect(mascararTelefone('(11) 98765-43219999')).toBe('(11) 98765-4321');
  });
});
