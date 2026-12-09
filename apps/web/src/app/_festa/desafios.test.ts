import { describe, expect, it } from 'vitest';
import {
  codigoNaMensagem,
  dimensoesReduzidas,
  motivoSemCamera,
  normalizarCodigo,
  situacaoDoDesafio,
  totalComBonus,
} from './desafios';

describe('dimensoesReduzidas', () => {
  it('reduz pelo lado maior e mantém a proporção', () => {
    expect(dimensoesReduzidas(4000, 3000)).toEqual({ largura: 1600, altura: 1200 });
    expect(dimensoesReduzidas(3024, 4032)).toEqual({ largura: 1200, altura: 1600 });
  });

  it('nunca aumenta uma foto pequena', () => {
    expect(dimensoesReduzidas(800, 600)).toEqual({ largura: 800, altura: 600 });
  });
});

describe('situacaoDoDesafio', () => {
  const minhas = [
    { id: 1, token: 'a', challengeId: 10 },
    { id: 2, token: 'b', challengeId: 10 },
    { id: 3, token: 'c', challengeId: 20 },
  ];

  it('sem foto: enviar', () => {
    expect(situacaoDoDesafio(30, minhas, {})).toBe('enviar');
  });

  it('uma aprovada vale mesmo com recusa depois', () => {
    expect(situacaoDoDesafio(10, minhas, { 1: 'aprovada', 2: 'recusada' })).toBe('telao');
  });

  it('a mais recente decide entre análise e recusa', () => {
    expect(situacaoDoDesafio(10, minhas, { 1: 'recusada', 2: 'pendente' })).toBe('analise');
    expect(situacaoDoDesafio(10, minhas, { 1: 'pendente', 2: 'recusada' })).toBe('recusada');
    expect(situacaoDoDesafio(20, minhas, {})).toBe('analise');
  });
});

describe('totalComBonus', () => {
  it('com 2 pedaços ou mais, um sai de graça', () => {
    expect(totalComBonus(3, 2000, true)).toEqual({ gratis: 1, centavos: 4000 });
  });

  it('com 1 pedaço o bônus ainda não vale', () => {
    expect(totalComBonus(1, 2000, true)).toEqual({ gratis: 0, centavos: 2000 });
  });

  it('com 2 bônus e 3 pedaços, só 1 é pago', () => {
    expect(totalComBonus(3, 2000, 2)).toEqual({ gratis: 2, centavos: 2000 });
  });

  it('com 2 bônus e 2 pedaços, 1 é sempre pago', () => {
    expect(totalComBonus(2, 2000, 2)).toEqual({ gratis: 1, centavos: 2000 });
  });

  it('sem bônus, preço cheio', () => {
    expect(totalComBonus(3, 2000, false)).toEqual({ gratis: 0, centavos: 6000 });
  });
});

describe('codigoNaMensagem', () => {
  it('acha o código citado pela API', () => {
    expect(codigoNaMensagem('O bônus ABCDEF já foi usado.')).toBe('ABCDEF');
    expect(codigoNaMensagem('Esse bônus já foi usado.')).toBeNull();
  });
});

describe('normalizarCodigo', () => {
  it('aceita o que o convidado digita', () => {
    expect(normalizarCodigo(' abc-def ')).toBe('ABCDEF');
    expect(normalizarCodigo('abc')).toBeNull();
  });
});

describe('motivoSemCamera', () => {
  const erro = (name: string) => Object.assign(new Error('x'), { name });

  it('explica a permissão negada, a falta de câmera e a câmera ocupada', () => {
    expect(motivoSemCamera(erro('NotAllowedError'))).toBe('O celular não deu acesso à câmera.');
    expect(motivoSemCamera(erro('SecurityError'))).toBe('O celular não deu acesso à câmera.');
    expect(motivoSemCamera(erro('NotFoundError'))).toBe('Não encontramos uma câmera neste aparelho.');
    expect(motivoSemCamera(erro('NotReadableError'))).toBe('A câmera está ocupada por outro aplicativo.');
  });

  it('qualquer outra falha tem uma frase genérica', () => {
    expect(motivoSemCamera(erro('TypeError'))).toBe('A câmera não abriu neste navegador.');
    expect(motivoSemCamera('estranho')).toBe('A câmera não abriu neste navegador.');
  });
});
