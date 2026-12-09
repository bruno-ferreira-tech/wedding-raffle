const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export type SalesStatus = 'open' | 'closed';

export type DrawResult = {
  prizeIndex: number;
  prizeLabel: string;
  numberId: number;
  buyerName: string;
  drawnAt: string;
};

export type RecentSale = {
  numberId: number;
  buyerName: string;
  updatedAt: string;
  /** Pedido do pedaço: o telão junta os pedaços de um pedido numa linha só. */
  orderId?: number | null;
  /** O que foi pago no pedido inteiro (com bônus, 1 pedaço sai de graça). */
  paidCents?: number | null;
  /** O pedido usou pedaço bônus de desafio. */
  bonus?: boolean;
  /** Quantos pedaços do pedido saíram de graça por bônus. */
  bonusCount?: number;
};

export type StateSnapshot = {
  salesStatus: SalesStatus;
  counts: {
    disponivel: number;
    reservado: number;
    pago: number;
  };
  arrecadadoCents: number;
  recentSales: RecentSale[];
  /** Maior pedido pago da noite; em empate fica quem pagou primeiro. */
  maiorCorte?: MaiorCorte | null;
  drawResults: DrawResult[];
};

export type MaiorCorte = {
  orderId: number;
  buyerName: string;
  totalCents: number;
  pedacos: number;
};

export type NumberCheck = {
  id: number;
  status: string;
};

export type NumberBoardStatus = 'disponivel' | 'reservado' | 'pago';

export type NumberBoardCell = {
  id: number;
  status: NumberBoardStatus;
};

export type OrderStatusValue =
  | 'pending'
  | 'paid'
  | 'expired'
  | 'cancelled';

export type OrderResponse = {
  id: number;
  status: OrderStatusValue;
  buyerName: string;
  source: string;
  totalCents: number;
  numberIds: number[];
  pixCopyPaste: string | null;
  pixQrBase64: string | null;
  expiresAt: string | null;
  paidAt: string | null;
  createdAt: string;
  /** Algum pedaço veio de graça, pelo bônus de um desafio. */
  bonus?: boolean;
  /** Quantos pedaços vieram de graça (1 por desafio cumprido). */
  bonusCount?: number;
  /** Segredo do pedido: só vem na criação. Sem ele a API não abre o pedido. */
  publicToken?: string;
  numbers: Array<{
    id: number;
    status: string;
    buyerName: string | null;
  }>;
};

export type EventPrize = {
  id?: number;
  prizeIndex: number;
  label: string;
};

export type EventPublicData = {
  id: number;
  slug: string;
  title: string;
  coupleNames: string;
  eventDate: string | null;
  coverImageUrl: string | null;
  welcomeMessage: string | null;
  themeId: string;
  totalNumbers: number;
  ticketPriceCents: number;
  salesStatus: SalesStatus;
  prizes: EventPrize[];
};

export type EventDetail = {
  id: number;
  userId: number;
  slug: string;
  title: string;
  coupleNames: string;
  eventDate: string | null;
  coverImageUrl: string | null;
  welcomeMessage: string | null;
  themeId: string;
  totalNumbers: number;
  ticketPriceCents: number;
  padrinhoPin: string;
  pixKey: string | null;
  pixKeyType: string | null;
  salesStatus: SalesStatus;
  prizes: EventPrize[];
  createdAt: string;
  updatedAt: string;
  /** O endereço (slug) só pode mudar antes da primeira venda. */
  slugEditable?: boolean;
};

export type EventSummary = {
  id: number;
  slug: string;
  title: string;
  coupleNames: string;
  eventDate: string | null;
  themeId: string;
  salesStatus: SalesStatus;
  totalNumbers: number;
  ticketPriceCents: number;
  createdAt: string;
};

export type BalanceSummary = {
  grossRevenueCents: number;
  platformFeeCents: number;
  platformFeePercent: number;
  netRevenueCents: number;
  totalWithdrawnCents: number;
  availableBalanceCents: number;
  pixKey: string | null;
  pixKeyType: string | null;
  lastPayoutAt: string | null;
};

export type Payout = {
  id: number;
  eventId: number;
  amountCents: number;
  pixKey: string;
  pixKeyType: string;
  status: string;
  transferId: string | null;
  createdAt: string;
  processedAt: string | null;
};

export type User = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  createdAt: string;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function parseError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) {
      return body.message.join(', ');
    }
    if (typeof body.message === 'string' && body.message.trim()) {
      return body.message;
    }
  } catch {
    // ignore JSON parse errors
  }
  return res.statusText || 'Erro na API';
}

type ApiFetchOptions = RequestInit & {
  /** Cookie auth for session routes */
  withCredentials?: boolean;
};

export async function apiFetch<T>(path: string, init?: ApiFetchOptions): Promise<T> {
  const { withCredentials, ...rest } = init ?? {};
  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    credentials: withCredentials !== false ? 'include' : 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(rest.headers ?? {}),
    },
  });

  if (!res.ok) {
    throw new ApiError(await parseError(res), res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export function getApiBase(): string {
  return API_BASE;
}

export function getEventsUrl(params?: { slug?: string; eventId?: number }): string {
  if (params?.slug) {
    return `${API_BASE}/events?slug=${encodeURIComponent(params.slug)}`;
  }
  if (params?.eventId) {
    return `${API_BASE}/events?eventId=${params.eventId}`;
  }
  return `${API_BASE}/events`;
}

export function fetchState(params?: { slug?: string; eventId?: number }): Promise<StateSnapshot> {
  const qs = new URLSearchParams();
  if (params?.slug) qs.set('slug', params.slug);
  if (params?.eventId) qs.set('eventId', String(params.eventId));
  const query = qs.toString() ? `?${qs.toString()}` : '';
  return apiFetch<StateSnapshot>(`/state${query}`);
}

export function checkNumbers(ids: number[], params?: { slug?: string; eventId?: number }): Promise<NumberCheck[]> {
  const qs = new URLSearchParams();
  qs.set('ids', ids.join(','));
  if (params?.slug) qs.set('slug', params.slug);
  if (params?.eventId) qs.set('eventId', String(params.eventId));
  return apiFetch<NumberCheck[]>(`/numbers/check?${qs.toString()}`);
}

export function fetchNumberBoard(params?: { slug?: string; eventId?: number }): Promise<NumberBoardCell[]> {
  const qs = new URLSearchParams();
  if (params?.slug) qs.set('slug', params.slug);
  if (params?.eventId) qs.set('eventId', String(params.eventId));
  const query = qs.toString() ? `?${qs.toString()}` : '';
  return apiFetch<NumberBoardCell[]>(`/numbers/board${query}`);
}

export function fetchPublicEvent(slug: string): Promise<EventPublicData> {
  return apiFetch<EventPublicData>(`/events/by-slug/${encodeURIComponent(slug)}`);
}

export function verifyPadrinhoPin(slug: string, pin: string): Promise<{ ok: true; eventId: number; slug: string; title: string }> {
  return apiFetch<{ ok: true; eventId: number; slug: string; title: string }>(
    `/events/by-slug/${encodeURIComponent(slug)}/verify-padrinho`,
    {
      method: 'POST',
      body: JSON.stringify({ pin }),
    },
  );
}

export function padrinhoMarkPaid(
  slug: string,
  input: {
    pin: string;
    buyerName: string;
    numberIds: number[];
    /** Códigos de 6 letras de desafios: cada um deixa 1 pedaço de graça; 1 pedaço é sempre pago. */
    bonusCodes?: string[];
  },
): Promise<OrderResponse> {
  return apiFetch<OrderResponse>(
    `/events/by-slug/${encodeURIComponent(slug)}/padrinho/mark-paid`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  );
}

// ---------------------------------------------------------------------------
// Desafios: fotos que o padrinho aprova (guia/telas/desafios.md)
// ---------------------------------------------------------------------------

export type ModerationMode = 'padrinho' | 'ia_padrinho' | 'ia';

export type ChallengePhoto = {
  id: number;
  guestName: string;
  challengeText: string;
  /** Caminho na API, com o segredo da imagem. Use photoSrc() para montar a URL. */
  imageUrl: string;
  createdAt: string;
  /** De onde veio: a câmera da página ou o seletor do celular. */
  source: 'camera' | 'galeria';
  ai: {
    decision: 'aprovar' | 'duvida' | 'barrar' | null;
    reason: string | null;
    challenge: 'cumpre' | 'nao_cumpre' | 'nao_da_para_saber' | null;
  } | null;
};

export type PadrinhoPhotos = {
  moderationMode: ModerationMode;
  pending: number;
  /** Fila: esperam o padrinho, da mais antiga para a mais nova. */
  photos: ChallengePhoto[];
  /** Barradas pela IA: o padrinho pode liberar. */
  blocked: ChallengePhoto[];
  /** No telão agora: o padrinho pode tirar. */
  onScreen: ChallengePhoto[];
};

export function photoSrc(imageUrl: string): string {
  return `${API_BASE}${imageUrl}`;
}

export function fetchPadrinhoPhotos(slug: string, pin: string): Promise<PadrinhoPhotos> {
  return apiFetch<PadrinhoPhotos>(`/events/by-slug/${encodeURIComponent(slug)}/padrinho/photos`, {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
}

export function decidePadrinhoPhoto(
  slug: string,
  photoId: number,
  input: { pin: string; approve: boolean },
): Promise<{ status: string; bonusGranted: boolean }> {
  return apiFetch(`/events/by-slug/${encodeURIComponent(slug)}/padrinho/photos/${photoId}/decision`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export type Challenge = { id: number; text: string };

export type DashboardChallenges = {
  /** usesCouplePhoto: o desafio fala dos noivos, então a foto deles vai junto para a IA. */
  challenges: Array<{ id: number; text: string; active: boolean; usesCouplePhoto: boolean }>;
  /** A foto de referência dos noivos, só para a IA conferir os desafios. */
  couplePhoto: { has: boolean; updatedAt: string | null };
  moderationMode: ModerationMode;
  /** O servidor tem a chave da IA configurada. */
  aiAvailable: boolean;
  bonusCapPercent: number;
  bonusCap: number;
  bonusIssued: number;
  bonusUsed: number;
  photos: { pendente: number; aprovada: number; recusada: number; barrada: number };
};

export function fetchDashboardChallenges(eventId: number): Promise<DashboardChallenges> {
  return apiFetch(`/dashboard/events/${eventId}/challenges`);
}

export function saveDashboardChallenges(
  eventId: number,
  input: {
    challenges: Array<{ id?: number; text: string; active: boolean }>;
    moderationMode: ModerationMode;
    bonusCapPercent: number;
  },
): Promise<DashboardChallenges> {
  return apiFetch(`/dashboard/events/${eventId}/challenges`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

/** Envia (ou troca) a foto dos noivos. consent: o casal autorizou o uso pela IA. */
export function uploadCouplePhoto(eventId: number, image: string): Promise<DashboardChallenges> {
  return apiFetch(`/dashboard/events/${eventId}/couple-photo`, {
    method: 'PUT',
    body: JSON.stringify({ image, consent: true }),
  });
}

export function removeCouplePhoto(eventId: number): Promise<DashboardChallenges> {
  return apiFetch(`/dashboard/events/${eventId}/couple-photo`, { method: 'DELETE' });
}

/** Endereço da imagem para o painel; a versão muda quando a foto é trocada. */
export function couplePhotoUrl(eventId: number, versao: string | null): string {
  return `${API_BASE}/dashboard/events/${eventId}/couple-photo?v=${encodeURIComponent(versao ?? '')}`;
}

export function fetchChallenges(slug: string): Promise<{ challenges: Challenge[]; bonusOpen: boolean }> {
  return apiFetch(`/events/by-slug/${encodeURIComponent(slug)}/challenges`, { withCredentials: false });
}

export type PhotoStatus = {
  id: number;
  /** "barrada" pela IA chega aqui como "recusada". */
  status: 'pendente' | 'aprovada' | 'recusada';
  challengeText: string;
  bonus: { code: string; usable: boolean; used: boolean } | null;
};

export function submitChallengePhoto(
  slug: string,
  input: {
    challengeId: number;
    guestName: string;
    deviceId: string;
    image: string;
    /** "camera": tirada na câmera da página; "galeria": escolhida no celular. */
    source: 'camera' | 'galeria';
  },
): Promise<{ id: number; token: string; status: string }> {
  return apiFetch(`/events/by-slug/${encodeURIComponent(slug)}/challenges/photos`, {
    method: 'POST',
    body: JSON.stringify(input),
    withCredentials: false,
  });
}

export function fetchPhotoStatus(id: number, token: string): Promise<PhotoStatus> {
  return apiFetch(`/challenges/photos/${id}?token=${encodeURIComponent(token)}`, { withCredentials: false });
}

export function checkBonusCode(slug: string, code: string): Promise<{ valid: boolean }> {
  return apiFetch(`/events/by-slug/${encodeURIComponent(slug)}/bonus/${encodeURIComponent(code)}`, {
    withCredentials: false,
  });
}

export type WallPhoto = {
  id: number;
  guestName: string;
  challengeText: string;
  imageUrl: string;
  approvedAt: string | null;
};

/** Fotos aprovadas para o telão, da mais nova para a mais antiga. */
export function fetchChallengeWall(slug: string): Promise<WallPhoto[]> {
  return apiFetch<WallPhoto[]>(`/events/by-slug/${encodeURIComponent(slug)}/challenges/wall`, {
    withCredentials: false,
  });
}

export function removePadrinhoPhoto(
  slug: string,
  photoId: number,
  pin: string,
): Promise<{ status: string; bonusGranted: boolean }> {
  return apiFetch(`/events/by-slug/${encodeURIComponent(slug)}/padrinho/photos/${photoId}/remove`, {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
}

export function createOrder(input: {
  buyerName: string;
  /** Quantos pedaços: a API sorteia os números livres. */
  quantity: number;
  slug?: string;
  eventId?: number;
  /** Códigos de pedaço bônus de desafios: cada um deixa 1 pedaço de graça; 1 é sempre pago. */
  bonusCodes?: string[];
}): Promise<OrderResponse> {
  return apiFetch<OrderResponse>('/orders', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

function orderQuery(token?: string | null, slug?: string): string {
  const qs = new URLSearchParams();
  if (token) qs.set('token', token);
  if (slug) qs.set('slug', slug);
  const s = qs.toString();
  return s ? `?${s}` : '';
}

/** Consulta o pedido: o token (segredo do dono) e o slug (isolamento entre festas) vão na query. */
export function fetchOrder(id: number, token?: string | null, slug?: string): Promise<OrderResponse> {
  return apiFetch<OrderResponse>(`/orders/${id}${orderQuery(token, slug)}`);
}

/** Consulta o pedido direto pelo token público (URL sem ID sequencial). */
export function fetchOrderByToken(token: string, slug?: string): Promise<OrderResponse> {
  const qs = slug ? `?slug=${encodeURIComponent(slug)}` : '';
  return apiFetch<OrderResponse>(`/orders/by-token/${encodeURIComponent(token)}${qs}`);
}

export function confirmFakePayment(id: number, token?: string | null, slug?: string): Promise<OrderResponse> {
  return apiFetch<OrderResponse>(`/orders/${id}/confirm-fake${orderQuery(token, slug)}`, {
    method: 'POST',
    body: '{}',
  });
}

export function confirmFakePaymentByToken(token: string, slug?: string): Promise<OrderResponse> {
  const qs = slug ? `?slug=${encodeURIComponent(slug)}` : '';
  return apiFetch<OrderResponse>(`/orders/by-token/${encodeURIComponent(token)}/confirm-fake${qs}`, {
    method: 'POST',
    body: '{}',
  });
}

// Couple authentication
export function registerCouple(input: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<{ user: User; sessionToken: string }> {
  return apiFetch<{ user: User; sessionToken: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function loginCouple(input: {
  email: string;
  password: string;
}): Promise<{ user: User; sessionToken: string }> {
  return apiFetch<{ user: User; sessionToken: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function fetchMe(): Promise<{ user: User }> {
  return apiFetch<{ user: User }>('/auth/me');
}

export function logoutCouple(): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>('/auth/logout', {
    method: 'POST',
    body: '{}',
  });
}

// Couple dashboard events
export function fetchDashboardEvents(): Promise<EventSummary[]> {
  return apiFetch<EventSummary[]>('/dashboard/events');
}

export function createDashboardEvent(dto: {
  title?: string;
  coupleNames: string;
  eventDate?: string;
  coverImageUrl?: string;
  welcomeMessage?: string;
  themeId?: string;
  totalNumbers?: number;
  ticketPriceCents?: number;
  padrinhoPin?: string;
  pixKey?: string;
  pixKeyType?: string;
  prizes?: Array<{ prizeIndex: number; label: string }>;
}): Promise<EventDetail> {
  return apiFetch<EventDetail>('/dashboard/events', {
    method: 'POST',
    body: JSON.stringify(dto),
  });
}

export function fetchDashboardEvent(id: number): Promise<EventDetail> {
  return apiFetch<EventDetail>(`/dashboard/events/${id}`);
}

export function updateDashboardEvent(
  id: number,
  dto: Partial<{
    title: string;
    /** Novo endereço da festa; a API recusa depois da primeira venda. */
    slug: string;
    coupleNames: string;
    eventDate: string | null;
    coverImageUrl: string | null;
    welcomeMessage: string | null;
    themeId: string;
    ticketPriceCents: number;
    padrinhoPin: string;
    pixKey: string | null;
    pixKeyType: string | null;
    prizes: Array<{ prizeIndex: number; label: string }>;
  }>,
): Promise<EventDetail> {
  return apiFetch<EventDetail>(`/dashboard/events/${id}`, {
    method: 'PUT',
    body: JSON.stringify(dto),
  });
}

export function setDashboardSalesStatus(
  id: number,
  status: SalesStatus,
): Promise<{ salesStatus: SalesStatus }> {
  return apiFetch<{ salesStatus: SalesStatus }>(`/dashboard/events/${id}/sales-status`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  });
}

export function drawDashboardEvent(
  id: number,
  prizeLabel?: string,
): Promise<DrawResult> {
  return apiFetch<DrawResult>(`/dashboard/events/${id}/draw`, {
    method: 'POST',
    body: JSON.stringify(prizeLabel ? { prizeLabel } : {}),
  });
}

// Digital wallet & Automated PIX Cashout
export function fetchEventBalance(id: number): Promise<BalanceSummary> {
  return apiFetch<BalanceSummary>(`/dashboard/events/${id}/balance`);
}

export function requestEventPayout(
  id: number,
  dto?: {
    amountCents?: number;
    pixKey?: string;
    pixKeyType?: string;
  },
): Promise<Payout> {
  return apiFetch<Payout>(`/dashboard/events/${id}/payouts`, {
    method: 'POST',
    body: JSON.stringify(dto ?? {}),
  });
}

export function listEventPayouts(id: number): Promise<Payout[]> {
  return apiFetch<Payout[]>(`/dashboard/events/${id}/payouts`);
}

// Legacy padrinho backward compatibility
export function loginPadrinho(password: string): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>('/auth/padrinho', {
    method: 'POST',
    body: JSON.stringify({ password }),
    withCredentials: true,
  });
}

export function markPaid(input: {
  buyerName: string;
  numberIds: number[];
}): Promise<OrderResponse> {
  return apiFetch<OrderResponse>('/padrinho/mark-paid', {
    method: 'POST',
    body: JSON.stringify(input),
    withCredentials: true,
  });
}

export function isFakePaymentProvider(pixCopyPaste: string | null): boolean {
  if (process.env.NEXT_PUBLIC_PAYMENT_PROVIDER === 'fake') {
    return true;
  }
  return Boolean(pixCopyPaste?.startsWith('FAKE'));
}
