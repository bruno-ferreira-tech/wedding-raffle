/**
 * Título de quem fez o maior PIX da noite: Rei, Rainha ou, quando não dá para
 * ter certeza, Realeza. Errar o gênero no telão, na frente de todo mundo, é
 * pior que usar o neutro, então só arrisca com nomes que não deixam dúvida.
 *
 * As listas são de primeiros nomes comuns no Brasil usados quase só por um
 * sexo. Nomes que servem para os dois (Darci, Juraci, Alex, Ariel, Cris, Dani,
 * Gabi, Jo, Andrea...) ficam de fora de propósito.
 */

const MASCULINOS = new Set(
  `jose joao antonio francisco carlos paulo pedro lucas luiz luis marcos gabriel rafael daniel marcelo bruno eduardo felipe
  raimundo rodrigo manoel manuel mateus matheus andre fernando fabio leonardo gustavo guilherme leandro tiago thiago anderson
  ricardo marcio jorge sebastiao alexandre roberto edson diego vitor victor sergio claudio joaquim renato geraldo
  adriano luciano julio juliano severino samuel vinicius henrique benedito davi david caio cesar arthur artur miguel
  heitor bernardo enzo lorenzo theo teo otavio otto igor murilo nicolas samuel emanuel wellington wesley washington
  everton ederson jefferson robson nelson wilson gilberto gilson valdir waldir valter walter ronaldo reinaldo rogerio
  mauricio mauro mario marco luan kaique kaua joel josue jonas elias ezequiel isaque isaac abel ivan ivo
  hugo breno otavio ramon ruan raul rui tomas thomas augusto alberto alfredo armando arnaldo benjamin cicero
  danilo denis douglas edgar edilson edmilson edvaldo elton emerson erick erik evandro fabiano fabricio flavio
  francisco frederico geovane giovani giovanni hamilton helio heraldo humberto jair jaime jardel jeferson joaquim
  juan juarez kleber leonel lourival marcelino matias milton moises nathan natanael norberto orlando osmar oswaldo
  osvaldo patrick pablo reginaldo renan ricardo romulo rubens silvio sidney tadeu tales tarcisio ulisses valdemar
  vagner wagner wanderson william willian yuri zeca ze tonho toninho chico juca beto betinho dudu guto netinho`
    .split(/\s+/)
    .filter(Boolean),
);

const FEMININOS = new Set(
  `maria ana francisca antonia adriana juliana marcia fernanda patricia aline sandra camila amanda bruna jessica
  leticia julia luciana vanessa mariana gabriela vera vitoria larissa claudia beatriz rita luana sonia renata eliane
  josefa simone natalia cristiane carla debora rosangela jaqueline rosa daniela aparecida marlene terezinha raimunda
  andreia fabiana lucia isabel isabela isabella helena alice laura valentina sophia sofia manuela livia lorena
  heloisa cecilia clara rafaela carolina tatiana tais thais priscila paula paola regina rosana silvia solange
  tereza teresa vania viviane elaine eliana elisa elisangela fatima gisele glaucia graca ingrid iracema irene
  ivone janaina joana joyce karina katia keila kelly lais lara lidia lilian luiza luisa madalena marta marcela
  michele miriam monica nadia nair neide nilza olga pamela raquel rebeca roberta rosalia sabrina samara sara
  sarah sheila stella stefany susana tamires valeria veronica yasmin agatha agata alessandra alana alessandra
  anita barbara bianca catarina celia cintia denise diana edna elza emilia estela eva flavia gloria graziela
  ines iolanda irma jane judite juliane lena leila lucimara lurdes marina matilde nathalia odete rosilene
  sueli suely tania vilma zelia zilda zuleide marta martinha tina dora nina lia mel bia`
    .split(/\s+/)
    .filter(Boolean),
);

/** Tratamentos que já dizem o gênero ("Tia Marta", "Seu Zé"). Comparados com acento. */
const TRATAMENTO_MASCULINO = new Set(['tio', 'seu', 'sr', 'sr.', 'vô', 'vovô', 'padrinho', 'primo', 'dr', 'dr.', 'senhor']);
const TRATAMENTO_FEMININO = new Set([
  'tia',
  'dona',
  'sra',
  'sra.',
  'vó',
  'vovó',
  'madrinha',
  'prima',
  'dra',
  'dra.',
  'senhora',
]);

/** Nomes coletivos: sempre neutro. */
const COLETIVOS = new Set(['familia', 'turma', 'mesa', 'galera', 'padrinhos', 'madrinhas', 'amigos', 'amigas', 'time', 'equipe', 'pessoal']);

type Genero = 'm' | 'f' | null;

function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Gênero de uma pessoa pelo nome, ou null se não houver segurança. */
export function generoProvavel(nome: string): Genero {
  const palavras = nome
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (palavras.length === 0) return null;

  const primeira = palavras[0];
  if (TRATAMENTO_MASCULINO.has(primeira)) return 'm';
  if (TRATAMENTO_FEMININO.has(primeira)) return 'f';

  const base = semAcento(primeira).replace(/[^a-z]/g, '');
  if (COLETIVOS.has(base)) return null;
  if (MASCULINOS.has(base)) return 'm';
  if (FEMININOS.has(base)) return 'f';
  return null;
}

export type Realeza = {
  /** "Rei do PIX", "Rainha do PIX", "Reis do PIX"... */
  titulo: string;
  /** Para a faixa de troca: "Novo Rei do PIX", "Nova Rainha do PIX"... */
  novo: string;
};

/** Separa "João e Maria", "Ana & Rui", "Lia, Teo e Bia" em pessoas. */
function pessoas(nome: string): string[] {
  return nome
    .split(/\s*(?:,|&|\+|\be\b)\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function realezaDoPix(nome: string): Realeza {
  const partes = pessoas(nome);
  const generos = partes.map(generoProvavel);
  const certeza = generos.length > 0 && generos.every((g) => g !== null);

  if (!certeza) return { titulo: 'Realeza do PIX', novo: 'Nova Realeza do PIX' };

  if (generos.length === 1) {
    return generos[0] === 'm'
      ? { titulo: 'Rei do PIX', novo: 'Novo Rei do PIX' }
      : { titulo: 'Rainha do PIX', novo: 'Nova Rainha do PIX' };
  }
  if (generos.every((g) => g === 'f')) return { titulo: 'Rainhas do PIX', novo: 'Novas Rainhas do PIX' };
  if (generos.every((g) => g === 'm')) return { titulo: 'Reis do PIX', novo: 'Novos Reis do PIX' };
  if (generos.length === 2) return { titulo: 'Rei e Rainha do PIX', novo: 'Novos Rei e Rainha do PIX' };
  return { titulo: 'Realeza do PIX', novo: 'Nova Realeza do PIX' };
}
