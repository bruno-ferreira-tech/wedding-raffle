import { render, fireEvent, cleanup, within } from '@testing-library/react';
import { describe, it, expect, afterEach, beforeAll, vi } from 'vitest';
import { Landing } from './Landing';

beforeAll(() => {
  window.matchMedia ??= vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  // jsdom não tem estes observadores
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  globalThis.IntersectionObserver ??= class {
    observe() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
});

afterEach(() => cleanup());

describe('Landing', () => {
  it('abre com o título, a gravata e uma ação principal', () => {
    const { container, getByRole } = render(<Landing />);
    expect(container.querySelector('.heroi-cena')).not.toBeNull();
    expect(getByRole('heading', { level: 1 }).textContent).toBe('Corta a gravata no PIX.');
    const heroi = getByRole('heading', { level: 1 }).closest('section')!;
    expect(within(heroi).getByRole('link', { name: /Criar a rifa do casamento/ }).getAttribute('href')).toBe(
      '/cadastro',
    );
    expect(within(heroi).getByRole('link', { name: 'Ver uma festa de exemplo' }).getAttribute('href')).toBe(
      '/e/demo',
    );
  });

  it('corta pedaços da gravata pelo botão, mesmo sem WebGL', () => {
    const { getByRole } = render(<Landing />);
    const { getByText } = within(getByRole('heading', { level: 1 }).closest('section')!);
    expect(getByText('Arraste ou toque na gravata')).toBeDefined();
    const cortar = getByRole('button', { name: 'Cortar um pedaço' });
    fireEvent.click(cortar);
    fireEvent.click(cortar);
    expect(getByText(/2 pedaços · R\$\s?40,00/)).toBeDefined();
  });

  it('oferece costurar de novo depois de cortar os 8 pedaços', () => {
    const { getByRole } = render(<Landing />);
    const { getByText } = within(getByRole('heading', { level: 1 }).closest('section')!);
    const cortar = getByRole('button', { name: 'Cortar um pedaço' });
    for (let i = 0; i < 8; i++) fireEvent.click(cortar);
    expect(getByText(/8 pedaços · R\$\s?160,00/)).toBeDefined();
    fireEvent.click(getByRole('button', { name: 'Costurar de novo' }));
    expect(getByRole('button', { name: 'Cortar um pedaço' })).toBeDefined();
    expect(getByText('Arraste ou toque na gravata')).toBeDefined();
  });

  it('simula um PIX no telão', () => {
    const { getByRole, getByLabelText } = render(<Landing />);
    const lista = getByLabelText('Últimos PIX');
    expect(lista.querySelectorAll('li')).toHaveLength(3);
    fireEvent.click(getByRole('button', { name: 'Simular um PIX' }));
    expect(lista.querySelectorAll('li')).toHaveLength(3);
    expect(lista.querySelector('li')?.textContent).not.toContain('Tio Carlos');
  });

  it('recalcula o simulador com a taxa de 4,9%', () => {
    const { getByLabelText, container } = render(<Landing />);
    fireEvent.change(getByLabelText('Convidados'), { target: { value: '200' } });
    fireEvent.change(getByLabelText('Valor de cada número'), { target: { value: '50' } });
    fireEvent.change(getByLabelText('Números por convidado'), { target: { value: '3' } });
    const simulador = container.querySelector('#simulador')!;
    expect(simulador.textContent).toContain('600 números vendidos');
    expect(simulador.textContent).toMatch(/R\$\s?30\.000,00/);
    expect(simulador.textContent).toMatch(/R\$\s?1\.470,00/);
  });

  it('lista as dúvidas com resposta sobre dinheiro vivo', () => {
    const { getByText } = render(<Landing />);
    expect(getByText('E quem quer pagar em dinheiro vivo?')).toBeDefined();
    expect(getByText(/modo padrinho com o PIN/)).toBeDefined();
  });
});
