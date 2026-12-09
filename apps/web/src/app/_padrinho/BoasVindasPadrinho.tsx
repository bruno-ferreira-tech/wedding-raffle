'use client';

import { useRef, useState } from 'react';
import { DialogoPrimeiraVez, onboarding, usePrimeiraVez } from '../_convite/PrimeiraVez';

/**
 * Primeira vez do padrinho, logo depois do PIN: três telas que se passam com o dedo (ou com
 * "Próximo"), com "Pular" sempre à vista. Aparece uma vez por festa neste aparelho.
 */

const TELAS = [
  {
    titulo: 'Vocês são o caixa da festa.',
    texto:
      'Quem quiser pagar em dinheiro fala com vocês. Vocês recebem e registram aqui, e o nome da pessoa vai para o telão como qualquer PIX.',
  },
  {
    titulo: 'Três toques por venda.',
    texto:
      'Quantos pedaços, o nome de quem pagou e "Recebi o dinheiro". Os pedaços saem sozinhos entre os livres, e o recibo fica na tela para mostrar.',
  },
  {
    titulo: 'As fotos dos desafios passam por vocês.',
    texto:
      'Na aba Fotos ficam as que a IA não teve certeza. Aprovem ou recusem: o que vocês aprovarem aparece no telão.',
  },
];

const ARRASTE_MINIMO = 48;

export function BoasVindasPadrinho({ slug, ativo }: { slug: string; ativo: boolean }) {
  const { aberto, fechar } = usePrimeiraVez(`cg:padrinho-visto:${slug}`, ativo);
  const [atual, setAtual] = useState(0);
  const inicioX = useRef<number | null>(null);
  const ultima = atual === TELAS.length - 1;
  const tela = TELAS[atual];

  const avancar = () => (ultima ? fechar() : setAtual((a) => a + 1));
  const voltar = () => setAtual((a) => Math.max(0, a - 1));

  return (
    <DialogoPrimeiraVez aberto={aberto} aoFechar={fechar} rotulo="Como funciona o modo padrinho">
      <div
        className={onboarding.slide}
        aria-live="polite"
        onPointerDown={(e) => {
          inicioX.current = e.clientX;
        }}
        onPointerUp={(e) => {
          if (inicioX.current === null) return;
          const dx = e.clientX - inicioX.current;
          inicioX.current = null;
          if (dx <= -ARRASTE_MINIMO) avancar();
          else if (dx >= ARRASTE_MINIMO) voltar();
        }}
      >
        <p className={onboarding.sobrescrito}>modo padrinho</p>
        <p className={onboarding.slideNumero} aria-hidden="true">
          {atual + 1}
        </p>
        <h2 className={onboarding.slideTitulo}>{tela.titulo}</h2>
        <p className={onboarding.slideTexto}>{tela.texto}</p>
      </div>
      <div className={onboarding.pontos} aria-label={`Tela ${atual + 1} de ${TELAS.length}`}>
        {TELAS.map((t, i) => (
          <span key={t.titulo} data-atual={i === atual ? '' : undefined} />
        ))}
      </div>
      <button type="button" className={onboarding.botao} onClick={avancar} autoFocus>
        {ultima ? 'Começar' : 'Próximo'}
      </button>
      {!ultima ? (
        <button type="button" className={onboarding.pular} onClick={fechar}>
          Pular
        </button>
      ) : null}
    </DialogoPrimeiraVez>
  );
}
