import { describe, expect, it } from 'vitest';
import { generoProvavel, realezaDoPix } from './realeza';

describe('generoProvavel', () => {
  it('reconhece nomes comuns, com ou sem acento e sobrenome', () => {
    expect(generoProvavel('Bruno Moreira')).toBe('m');
    expect(generoProvavel('JOÃO')).toBe('m');
    expect(generoProvavel('joao')).toBe('m');
    expect(generoProvavel('Letícia Souza')).toBe('f');
    expect(generoProvavel('  maria  ')).toBe('f');
  });

  it('usa o tratamento como pista', () => {
    expect(generoProvavel('Tia Marta')).toBe('f');
    expect(generoProvavel('Tio Darci')).toBe('m');
    expect(generoProvavel('Dona Juraci')).toBe('f');
    expect(generoProvavel('Vovó Cris')).toBe('f');
    expect(generoProvavel('Vovô Cris')).toBe('m');
  });

  it('não arrisca em nomes ambíguos, apelidos ou coletivos', () => {
    for (const nome of ['Darci', 'Juraci', 'Alex', 'Ariel', 'Cris', 'Dani', 'Gabi', 'Família Souza', 'Mesa 7', 'APRO', 'Padrinhos', '']) {
      expect(generoProvavel(nome)).toBeNull();
    }
  });
});

describe('realezaDoPix', () => {
  it('uma pessoa', () => {
    expect(realezaDoPix('Bruno')).toEqual({ titulo: 'Rei do PIX', novo: 'Novo Rei do PIX' });
    expect(realezaDoPix('Tia Marta')).toEqual({ titulo: 'Rainha do PIX', novo: 'Nova Rainha do PIX' });
    expect(realezaDoPix('Darci').titulo).toBe('Realeza do PIX');
  });

  it('casal ou grupo', () => {
    expect(realezaDoPix('João e Maria').titulo).toBe('Rei e Rainha do PIX');
    expect(realezaDoPix('Ana & Bia').titulo).toBe('Rainhas do PIX');
    expect(realezaDoPix('Pedro e Paulo').titulo).toBe('Reis do PIX');
    expect(realezaDoPix('João e Darci').titulo).toBe('Realeza do PIX');
    expect(realezaDoPix('Ana, Bia e Pedro').titulo).toBe('Realeza do PIX');
  });

  it('o "e" dentro do nome não separa pessoas', () => {
    expect(realezaDoPix('Helena').titulo).toBe('Rainha do PIX');
    expect(realezaDoPix('Ezequiel').titulo).toBe('Rei do PIX');
  });
});
