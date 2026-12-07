/*
 * Fila de fotos dos desafios no telão (guia/telas/desafios.md).
 * - foto aprovada depois que o telão abriu entra na fila, uma por vez, 8 s cada;
 * - a mesma foto não volta em menos de 10 min;
 * - com o telão parado, uma foto antiga volta de vez em quando (o mural);
 * - venda nova tem prioridade: a foto sai e, se mal apareceu, volta para o começo da fila;
 * - foto tirada pelo padrinho sai da fila e da tela na hora.
 * Funções puras; o componente guarda o estado e chama em cada evento.
 */

export const FOTO_MS = 8000;
export const SEM_REPETIR_MS = 10 * 60_000;
/** Parado por esse tempo, o telão puxa uma foto antiga do mural. */
export const MURAL_OCIOSO_MS = 45_000;
/** Foto interrompida antes disso volta para a fila. */
const MINIMO_VISTA_MS = 3000;

export type Mural = {
  fila: number[];
  atual: { id: number; desde: number } | null;
  /** id → quando apareceu pela última vez */
  vistas: Record<number, number>;
  /** Fotos que já existiam quando o telão abriu: não entram como novidade. */
  conhecidas: number[];
};

export const muralVazio: Mural = { fila: [], atual: null, vistas: {}, conhecidas: [] };

/** Primeira leitura: guarda o que já estava aprovado, sem mostrar. */
export function abrir(ids: number[]): Mural {
  return { ...muralVazio, conhecidas: ids };
}

/** Leitura nova do mural: o que é novo entra no fim da fila. */
export function receber(m: Mural, ids: number[]): Mural {
  const novas = ids.filter(
    (id) => !m.conhecidas.includes(id) && !m.fila.includes(id) && m.atual?.id !== id && !(id in m.vistas),
  );
  if (novas.length === 0) return m;
  // A API devolve da mais nova para a mais antiga; a fila mostra na ordem em que chegaram.
  return { ...m, fila: [...m.fila, ...novas.reverse()], conhecidas: [...m.conhecidas, ...novas] };
}

/** Começa a próxima foto, se não houver nenhuma na tela. */
export function proxima(m: Mural, agora: number): Mural {
  if (m.atual) return m;
  const fila = [...m.fila];
  while (fila.length > 0) {
    const id = fila.shift()!;
    const ultima = m.vistas[id];
    if (ultima !== undefined && agora - ultima < SEM_REPETIR_MS) continue;
    return { ...m, fila, atual: { id, desde: agora } };
  }
  return { ...m, fila };
}

/** Telão parado: escolhe uma foto antiga que não apareceu nos últimos 10 min. */
export function puxarDoMural(m: Mural, ids: number[], agora: number, sorteio: () => number = Math.random): Mural {
  if (m.atual || m.fila.length > 0) return m;
  const livres = ids.filter((id) => {
    const ultima = m.vistas[id];
    return ultima === undefined || agora - ultima >= SEM_REPETIR_MS;
  });
  if (livres.length === 0) return m;
  const id = livres[Math.floor(sorteio() * livres.length)];
  return { ...m, atual: { id, desde: agora } };
}

/** A foto na tela terminou o tempo dela. */
export function terminar(m: Mural, agora: number): Mural {
  if (!m.atual) return m;
  return { ...m, atual: null, vistas: { ...m.vistas, [m.atual.id]: agora } };
}

/** Venda nova: a foto sai; se mal apareceu, volta para o começo da fila. */
export function interromper(m: Mural, agora: number): Mural {
  if (!m.atual) return m;
  if (agora - m.atual.desde < MINIMO_VISTA_MS) {
    return { ...m, atual: null, fila: [m.atual.id, ...m.fila] };
  }
  return terminar(m, agora);
}

/** O padrinho tirou a foto do telão. */
export function remover(m: Mural, id: number): Mural {
  return {
    ...m,
    fila: m.fila.filter((x) => x !== id),
    atual: m.atual?.id === id ? null : m.atual,
  };
}
