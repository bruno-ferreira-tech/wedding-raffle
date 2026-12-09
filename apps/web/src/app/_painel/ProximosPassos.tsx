'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { fetchDashboardChallenges, type EventDetail } from '@/lib/api';
import { useCopiar } from '@/lib/useCopiar';
import { jaViu, marcarVisto } from '../_convite/PrimeiraVez';
import estilo from './proximos.module.css';

/**
 * Próximos passos dos noivos no topo da visão geral: o que falta para a festa estar pronta.
 * Os passos que dependem de dados se marcam sozinhos (prêmio, chave PIX, foto de vocês);
 * os que são gestos (mandar o link ao padrinho, testar o telão) se marcam neste aparelho
 * quando o casal usa o botão do próprio passo. Some quando tudo está feito, quando as vendas
 * fecham ou se o casal esconder.
 */

type Passo = {
  id: string;
  titulo: string;
  apoio: string;
  feito: boolean;
  acao: React.ReactNode;
};

export function ProximosPassos({ festa }: { festa: EventDetail }) {
  const chave = (id: string) => `cg:passo:${festa.id}:${id}`;
  const [fotoNoivos, setFotoNoivos] = useState<boolean | null>(null);
  const [gestos, setGestos] = useState<Record<string, boolean>>({});
  const [escondido, setEscondido] = useState(true);
  const { copiado, copiar } = useCopiar();

  // Lê o que só existe neste aparelho depois de montar, para não divergir do servidor
  useEffect(() => {
    setGestos({ padrinho: jaViu(chave('padrinho')), telao: jaViu(chave('telao')) });
    setEscondido(jaViu(chave('esconder')));
    fetchDashboardChallenges(festa.id)
      .then((d) => setFotoNoivos(d.couplePhoto.has))
      .catch(() => setFotoNoivos(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [festa.id]);

  const marcar = (id: string) => {
    marcarVisto(chave(id));
    setGestos((g) => ({ ...g, [id]: true }));
  };

  const origem = typeof window !== 'undefined' ? window.location.origin : '';
  const linkPadrinho = `${origem}/e/${festa.slug}/padrinho`;
  const linkTelao = `/e/${festa.slug}/telao`;

  async function copiarPadrinho() {
    const texto = `Modo padrinho do corte da gravata de ${festa.coupleNames}: ${linkPadrinho}. PIN: ${festa.padrinhoPin}`;
    const ok = await copiar(texto, 'padrinho', {
      sucesso: 'Link e PIN copiados. É só colar na conversa com os padrinhos.',
      falha: 'Não deu para copiar. O link do padrinho está na lista de links, mais abaixo.',
    });
    if (ok) marcar('padrinho');
  }

  const passos: Passo[] = [
    {
      id: 'premio',
      titulo: 'Cadastrar o prêmio do sorteio',
      apoio: 'Um prêmio anima os convidados a comprar mais pedaços.',
      feito: festa.prizes.length > 0,
      acao: <Link href="/dashboard/configurar">Cadastrar</Link>,
    },
    {
      id: 'pix',
      titulo: 'Informar a chave PIX do saque',
      apoio: 'É para onde vai o dinheiro quando vocês sacarem.',
      feito: Boolean(festa.pixKey),
      acao: <Link href="/dashboard/configurar">Informar</Link>,
    },
    {
      id: 'foto',
      titulo: 'Subir a foto de vocês dois',
      apoio: 'A IA usa para conferir os desafios que falam de vocês.',
      feito: fotoNoivos === true,
      acao: <Link href="/dashboard/desafios">Subir a foto</Link>,
    },
    {
      id: 'padrinho',
      titulo: 'Mandar o link e o PIN aos padrinhos',
      apoio: 'Eles registram quem paga em dinheiro.',
      feito: Boolean(gestos.padrinho),
      acao: (
        <button type="button" onClick={() => void copiarPadrinho()}>
          {copiado === 'padrinho' ? 'Copiado' : 'Copiar link e PIN'}
        </button>
      ),
    },
    {
      id: 'telao',
      titulo: 'Testar o telão no notebook',
      apoio: 'Abram o link no notebook ligado ao projetor, em tela cheia.',
      feito: Boolean(gestos.telao),
      acao: (
        <a href={linkTelao} target="_blank" rel="noopener noreferrer" onClick={() => marcar('telao')}>
          Abrir o telão
        </a>
      ),
    },
  ];

  const feitos = passos.filter((p) => p.feito).length;
  // Com as vendas fechadas a festa já aconteceu: a lista de preparo não faz mais sentido
  if (escondido || feitos === passos.length || festa.salesStatus === 'closed') return null;

  return (
    <section className={estilo.caixa} aria-labelledby="proximos-titulo">
      <div className={estilo.topo}>
        <div>
          <h2 id="proximos-titulo" className={estilo.titulo}>
            Próximos passos
          </h2>
          <p className={estilo.contagem}>
            {feitos} de {passos.length} prontos para a festa
          </p>
        </div>
        <button
          type="button"
          className={estilo.esconder}
          onClick={() => {
            marcarVisto(chave('esconder'));
            setEscondido(true);
          }}
        >
          Esconder
        </button>
      </div>
      <div className={estilo.barra} aria-hidden="true">
        <span style={{ width: `${(feitos / passos.length) * 100}%` }} />
      </div>
      <ol className={estilo.lista}>
        {passos.map((p) => (
          <li key={p.id} className={estilo.item} data-feito={p.feito ? '' : undefined}>
            <span className={estilo.marca} aria-hidden="true" />
            <div className={estilo.texto}>
              <p className={estilo.itemTitulo}>
                {p.titulo}
                <span className={estilo.somenteLeitor}>{p.feito ? ', feito' : ', falta'}</span>
              </p>
              <p className={estilo.itemApoio}>{p.apoio}</p>
            </div>
            {!p.feito ? <span className={estilo.acao}>{p.acao}</span> : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
