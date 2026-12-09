import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BoasVindasConvidado } from './BoasVindasConvidado';

const props = {
  slug: 'lia-e-davi',
  casal: 'Lia & Davi',
  valorCents: 2000,
  premio: 'um jantar',
  vendasAbertas: true,
};

describe('boas-vindas do convidado', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(cleanup);

  it('aparece na primeira visita com os três passos, o valor e o prêmio', () => {
    render(<BoasVindasConvidado {...props} />);
    expect(screen.getByRole('button', { name: 'Entendi, quero cortar' })).toBeTruthy();
    expect(screen.getByText('Escolha quantos pedaços quer cortar.')).toBeTruthy();
    expect(screen.getByText(/R\$\s?20,00/)).toBeTruthy();
    expect(screen.getByText(/sorteio de um jantar/)).toBeTruthy();
  });

  it('não volta depois de fechado, mas aparece em outra festa', () => {
    const { unmount } = render(<BoasVindasConvidado {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Entendi, quero cortar' }));
    unmount();

    render(<BoasVindasConvidado {...props} />);
    expect(screen.queryByRole('button', { name: 'Entendi, quero cortar' })).toBeNull();
    cleanup();

    render(<BoasVindasConvidado {...props} slug="outra-festa" />);
    expect(screen.getByRole('button', { name: 'Entendi, quero cortar' })).toBeTruthy();
  });

  it('não aparece com as vendas fechadas', () => {
    render(<BoasVindasConvidado {...props} vendasAbertas={false} />);
    expect(screen.queryByRole('button', { name: 'Entendi, quero cortar' })).toBeNull();
  });
});
