import { nomesDoCasal, normalizar, usesCouplePhoto } from './couple-reference';

describe('foto de referência dos noivos', () => {
  it('normaliza acento, caixa e pontuação', () => {
    expect(normalizar('Recém-Casados!')).toBe('recem casados');
  });

  it('pega os primeiros nomes do casal', () => {
    expect(nomesDoCasal('Bruno & Carol')).toEqual(['bruno', 'carol']);
    expect(nomesDoCasal('Sergio e Cristina')).toEqual(['sergio', 'cristina']);
    expect(nomesDoCasal('Ana Paula Souza & João')).toEqual(['ana', 'joao']);
  });

  it('marca desafios que falam da noiva, do noivo ou do casal', () => {
    expect(usesCouplePhoto('Uma foto com a noiva', 'Bruno & Carol')).toBe(true);
    expect(usesCouplePhoto('Selfie com o NOIVO', 'Bruno & Carol')).toBe(true);
    expect(
      usesCouplePhoto('Um abraço nos recém-casados', 'Bruno & Carol'),
    ).toBe(true);
  });

  it('marca desafios que citam o nome de um dos dois', () => {
    expect(usesCouplePhoto('Dance com a Carol', 'Bruno & Carol')).toBe(true);
    expect(usesCouplePhoto('Brinde com o João', 'Ana & João')).toBe(true);
  });

  it('não marca desafios que não envolvem os noivos', () => {
    expect(
      usesCouplePhoto(
        'Um brinde com alguém que você conheceu hoje',
        'Bruno & Carol',
      ),
    ).toBe(false);
    expect(usesCouplePhoto('A pior dança da pista', 'Bruno & Carol')).toBe(
      false,
    );
    // "brunoso" não é "bruno": compara palavras inteiras
    expect(usesCouplePhoto('Foto com o Brunoso', 'Bruno & Carol')).toBe(false);
  });
});
