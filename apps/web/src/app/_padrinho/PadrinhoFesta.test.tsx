import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { EventPublicData } from '@/lib/api';

// API falsa: PIN aceito, gravata com pedaços livres, fotos vazias e a venda recusada
// com o mesmo 409 que a API devolve depois que os noivos encerram as vendas.
vi.mock('@/lib/api', async (original) => {
  const real = await original<typeof import('@/lib/api')>();
  return {
    ...real,
    verifyPadrinhoPin: vi.fn().mockResolvedValue({ ok: true }),
    fetchNumberBoard: vi.fn().mockResolvedValue([
      { id: 1, status: 'disponivel' },
      { id: 2, status: 'disponivel' },
    ]),
    fetchPadrinhoPhotos: vi.fn().mockResolvedValue({ pending: 0, photos: [] }),
    padrinhoMarkPaid: vi.fn().mockRejectedValue(new real.ApiError('Vendas encerradas', 409)),
    getEventsUrl: () => 'http://api.test/events',
  };
});

import { PadrinhoFesta } from './PadrinhoFesta';

let ultimoStream: { onmessage?: (m: { data: string }) => void } | null = null;

beforeAll(() => {
  window.matchMedia ??= vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  globalThis.EventSource = class {
    onopen?: () => void;
    onerror?: () => void;
    onmessage?: (m: { data: string }) => void;
    constructor() {
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      ultimoStream = this;
    }
    close() {}
  } as unknown as typeof EventSource;
});

afterEach(() => cleanup());

const festa = (salesStatus: 'open' | 'closed') =>
  ({ slug: 'demo', coupleNames: 'Bruno & Carol', ticketPriceCents: 2000, salesStatus }) as EventPublicData;

async function entrarComPin() {
  const campo = document.querySelector('input[inputmode="numeric"]') as HTMLInputElement;
  await act(async () => {
    fireEvent.change(campo, { target: { value: '1234' } });
  });
}

describe('modo padrinho com vendas encerradas', () => {
  it('mostra o aviso em vez da venda quando a festa já abre encerrada', async () => {
    render(<PadrinhoFesta event={festa('closed')} />);
    await entrarComPin();
    expect(await screen.findByText('As vendas foram encerradas.')).toBeTruthy();
    expect(screen.queryByText('Continuar')).toBeNull();
  });

  it('troca para o aviso quando os noivos encerram durante a festa', async () => {
    render(<PadrinhoFesta event={festa('open')} />);
    await entrarComPin();
    expect(await screen.findByText('Continuar')).toBeTruthy();
    await act(async () => {
      ultimoStream?.onmessage?.({ data: JSON.stringify({ type: 'sales.updated', salesStatus: 'closed' }) });
    });
    expect(await screen.findByText('As vendas foram encerradas.')).toBeTruthy();
  });

  it('não culpa "alguém que comprou" quando a API recusa por vendas encerradas', async () => {
    render(<PadrinhoFesta event={festa('open')} />);
    await entrarComPin();
    fireEvent.click(await screen.findByText('Continuar'));
    fireEvent.change(await screen.findByLabelText('Nome'), { target: { value: 'Teste' } });
    await act(async () => {
      fireEvent.click(screen.getByText('Recebi o dinheiro'));
    });
    expect(await screen.findByText('As vendas foram encerradas.')).toBeTruthy();
    expect(screen.getByText('A venda não foi registrada.')).toBeTruthy();
    expect(screen.queryByText(/Alguém comprou/)).toBeNull();
  });
});
