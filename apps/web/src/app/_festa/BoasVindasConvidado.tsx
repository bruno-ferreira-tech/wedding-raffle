'use client';

import { formatBRL } from '@/lib/money';
import { DialogoPrimeiraVez, onboarding, usePrimeiraVez } from '../_convite/PrimeiraVez';

/**
 * Primeira visita do convidado à festa: um cartão só, com os três passos, e o botão para
 * começar. Aparece uma vez por festa neste celular e não aparece com as vendas fechadas.
 * Texto no singular ("você"), como o resto do fluxo do convidado.
 */
export function BoasVindasConvidado({
  slug,
  casal,
  valorCents,
  premio,
  vendasAbertas,
}: {
  slug: string;
  casal: string;
  valorCents: number;
  premio?: string;
  vendasAbertas: boolean;
}) {
  const { aberto, fechar } = usePrimeiraVez(`cg:convidado-visto:${slug}`, vendasAbertas);
  const partes = casal.split(/\s+(?:&|e)\s+/);

  return (
    <DialogoPrimeiraVez aberto={aberto} aoFechar={fechar} rotulo="Como funciona o corte da gravata">
      <p className={onboarding.sobrescrito}>bem-vindo ao corte da gravata de</p>
      <h2 className={onboarding.titulo}>
        {partes.length === 2 ? (
          <>
            {partes[0]} <span className={onboarding.e}>&amp;</span> {partes[1]}
          </>
        ) : (
          casal
        )}
      </h2>
      <ol className={onboarding.passos}>
        <li>
          <span className={onboarding.numero}>1</span>
          <div>
            <p className={onboarding.passoTitulo}>Escolha quantos pedaços quer cortar.</p>
            <p className={onboarding.passoApoio}>
              Cada pedaço custa <span className={onboarding.destaque}>{formatBRL(valorCents)}</span>.
            </p>
          </div>
        </li>
        <li>
          <span className={onboarding.numero}>2</span>
          <div>
            <p className={onboarding.passoTitulo}>Pague no PIX, direto do seu banco.</p>
            <p className={onboarding.passoApoio}>Leva menos de um minuto, e o dinheiro vai para os noivos.</p>
          </div>
        </li>
        <li>
          <span className={onboarding.numero}>3</span>
          <div>
            <p className={onboarding.passoTitulo}>Seu nome aparece no telão.</p>
            <p className={onboarding.passoApoio}>
              E cada pedaço concorre ao sorteio{premio ? ` de ${premio}` : ' da festa'}.
            </p>
          </div>
        </li>
      </ol>
      <button type="button" className={onboarding.botao} onClick={fechar} autoFocus>
        Entendi, quero cortar
      </button>
    </DialogoPrimeiraVez>
  );
}
