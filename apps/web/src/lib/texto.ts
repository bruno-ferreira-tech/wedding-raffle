/** "1 pedaço", "3 pedaços", "1.200 pedaços". Um lugar só, para as telas não divergirem. */
export function pedacos(n: number): string {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? 'pedaço' : 'pedaços'}`;
}

/** Data e hora de um pagamento no horário de Brasília, igual no servidor e no celular. */
export function dataHoraBrasilia(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  });
}
