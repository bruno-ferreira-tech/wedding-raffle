// Lista das heros de comparação. Fica fora de 'use client' para a página índice,
// que é componente de servidor, conseguir percorrer a lista.

export type Variante = { href: string; nome: string; descricao: string; rodada: 1 | 2 };

export const VARIANTES: Variante[] = [
  {
    href: '/herois/fita',
    nome: 'Fita',
    descricao: 'Mesa de corte do ateliê. A gravata deitada atravessa a tela como uma fita, e o título manda.',
    rodada: 2,
  },
  {
    href: '/herois/vitrine',
    nome: 'Vitrine',
    descricao: 'Tela dividida. De um lado o convite; do outro a gravata exposta num arco de joalheria.',
    rodada: 2,
  },
  {
    href: '/herois/capitulos',
    nome: 'Capítulos',
    descricao: 'A rolagem conta a festa: a cada capítulo, convidados cortam pedaços e o valor cresce.',
    rodada: 2,
  },
  { href: '/herois/atelie', nome: 'Ateliê', descricao: 'Rodada anterior: creme, verde garrafa e bronze.', rodada: 1 },
  { href: '/herois/gala', nome: 'Gala', descricao: 'Rodada anterior: esmeralda profundo e champanhe.', rodada: 1 },
  { href: '/herois/brinde', nome: 'Brinde', descricao: 'Rodada anterior: rosé creme e carmim.', rodada: 1 },
];
