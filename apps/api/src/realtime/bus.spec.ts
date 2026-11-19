import { EventBus } from './bus';

describe('EventBus', () => {
  it('delivers sale.completed to subscribers', () => {
    const bus = new EventBus();
    const received: unknown[] = [];
    bus.on('sale.completed', (payload) => received.push(payload));

    bus.emit('sale.completed', { orderId: 1, numberIds: [10, 20], eventId: 1 });

    expect(received).toEqual([{ orderId: 1, numberIds: [10, 20], eventId: 1 }]);
  });

  it('delivers sales.updated to subscribers', () => {
    const bus = new EventBus();
    const received: unknown[] = [];
    bus.on('sales.updated', (payload) => received.push(payload));

    bus.emit('sales.updated', { salesStatus: 'closed', eventId: 1 });

    expect(received).toEqual([{ salesStatus: 'closed', eventId: 1 }]);
  });

  it('delivers draw.winner to subscribers', () => {
    const bus = new EventBus();
    const received: unknown[] = [];
    bus.on('draw.winner', (payload) => received.push(payload));

    bus.emit('draw.winner', {
      prizeIndex: 1,
      prizeLabel: 'Prêmio 1',
      numberId: 42,
      buyerName: 'Ana',
      eventId: 1,
    });

    expect(received).toEqual([
      {
        prizeIndex: 1,
        prizeLabel: 'Prêmio 1',
        numberId: 42,
        buyerName: 'Ana',
        eventId: 1,
      },
    ]);
  });

  it('unsubscribe stops delivery', () => {
    const bus = new EventBus();
    const received: unknown[] = [];
    const off = bus.on('order.reserved', (payload) => received.push(payload));

    off();
    bus.emit('order.reserved', { orderId: 2, numberIds: [3], eventId: 1 });

    expect(received).toEqual([]);
  });
});

describe('EventBus robustez', () => {
  it('um assinante que lança não impede os outros', () => {
    const bus = new EventBus();
    const received: number[] = [];
    bus.on('sale.completed', () => {
      throw new Error('boom');
    });
    bus.on('sale.completed', (p) => received.push(p.orderId));

    bus.emit('sale.completed', { orderId: 7, numberIds: [1], eventId: 1 });

    expect(received).toEqual([7]);
  });

  it('se o transporte falhar, entrega localmente', async () => {
    const bus = new EventBus();
    const received: number[] = [];
    bus.on('sale.completed', (p) => received.push(p.orderId));
    bus.setTransport(() => Promise.reject(new Error('pg fora')));

    bus.emit('sale.completed', { orderId: 9, numberIds: [1], eventId: 1 });
    await new Promise((r) => setImmediate(r));

    expect(received).toEqual([9]);
  });
});
