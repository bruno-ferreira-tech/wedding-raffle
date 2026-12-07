import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { descreverFalha } from './falha';

describe('descreverFalha', () => {
  it('erro do servidor não vira "sem conexão"', () => {
    expect(descreverFalha(new ApiError('Erro interno. Tente de novo.', 500), 'A foto não foi enviada.')).toBe(
      'O servidor falhou agora. A foto não foi enviada. Tentem de novo em instantes.',
    );
    expect(descreverFalha(new ApiError('x', 503), 'Nada mudou.')).toContain('O servidor falhou agora.');
  });

  it('recusa do servidor usa a frase que ele mandou', () => {
    expect(descreverFalha(new ApiError('Desafio não encontrado.', 404), 'A foto não foi enviada.')).toBe(
      'Desafio não encontrado. A foto não foi enviada.',
    );
  });

  it('fetch que nem chegou ao servidor é falta de conexão', () => {
    expect(descreverFalha(new TypeError('Failed to fetch'), 'Nada foi registrado.')).toBe(
      'Sem conexão. Nada foi registrado. Tentem de novo.',
    );
  });
});
