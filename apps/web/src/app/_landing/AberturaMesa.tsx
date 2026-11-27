import Image from 'next/image';
import Link from 'next/link';
import estilo from './abertura-mesa.module.css';

/*
 * Abertura da landing: uma cena parada. A mesa da festa com a gravata do noivo e a tesoura
 * dourada (public/landing/mesa.webp, foto inteira, sem camadas coladas) sobre o salão à noite.
 * Sem interação: o simulador logo abaixo é onde o visitante mexe nos números.
 * A entrada anima só transform, a partir de um estado já visível.
 */

/** Símbolo da marca (opção 4 do estudo): gravata em faixas picotadas, como canhotos picotados. */
export function SimboloFaixas({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 40" className={className} aria-hidden="true">
      <path d="M7 1h10l-1.6 5H8.6z" fill="var(--cg-ouro)" />
      <path d="M8.4 7.2h7.2l1.1 5.3H7.3z" fill="currentColor" />
      <path d="M7.1 14h9.8l1.2 6.2H5.9z" fill="currentColor" />
      <path d="M5.7 21.7h12.6l1 5.9H4.7z" fill="currentColor" />
      <path d="M4.6 29.1h14.8L12 39z" fill="currentColor" />
      <path d="M4.6 29.1h14.8l-2.5 3.3H7.1z" fill="var(--cg-ouro)" />
      <g stroke="currentColor" strokeWidth="0.7" strokeDasharray="1 0.9" opacity="0.7">
        <path d="M7.9 6.6h8.2M6.9 13.25h10.2M5.4 20.95h13.2M4.2 28.35h15.6" />
      </g>
    </svg>
  );
}

const LINHAS = ['A gravata', 'do noivo paga', 'a lua de mel.'];

export function AberturaMesa() {
  return (
    <section className={estilo.secao} aria-labelledby="abertura-titulo">
      <div className={estilo.fundo} aria-hidden="true">
        <Image src="/landing/fundo.webp" alt="" fill priority sizes="100vw" className={estilo.fundoImagem} />
      </div>
      <div className={estilo.veu} aria-hidden="true" />

      <div className={estilo.mesa}>
        <div className={estilo.sombra} aria-hidden="true" />
        <Image
          src="/landing/mesa.webp"
          alt="Mesa de festa de casamento com a gravata do noivo, uma tesoura dourada e a maquininha do PIX."
          width={1458}
          height={1410}
          priority
          sizes="(max-width: 48rem) 120vw, 56vw"
          className={estilo.mesaImagem}
        />
      </div>

      <header className={estilo.barra}>
        <Link href="/" className={estilo.marca} aria-label="Corta-Gravata, página inicial">
          <SimboloFaixas className={estilo.simbolo} />
          <span>Corta-Gravata</span>
        </Link>
        <nav className={estilo.nav} aria-label="Seções da página">
          <a href="#como-funciona" className={estilo.navOpcional}>
            Como funciona
          </a>
          <a href="#simulador" className={estilo.navOpcional}>
            Simulador
          </a>
          <Link href="/login" className={estilo.entrar}>
            Entrar
          </Link>
        </nav>
      </header>

      <div className={estilo.texto}>
        <h1 id="abertura-titulo" className={estilo.titulo}>
          {LINHAS.map((linha, i) => (
            <span key={linha} className={estilo.mascara}>
              <span className={estilo.linha} style={{ animationDelay: `${120 + i * 90}ms` }}>
                {linha}
              </span>
            </span>
          ))}
        </h1>
        <p className={estilo.apoio}>
          Vocês escolhem quanto vale cada pedaço. Os convidados pagam no PIX e o dinheiro cai direto na conta de
          vocês.
        </p>
        <div className={estilo.acoes}>
          <Link href="/cadastro" className={estilo.botao}>
            Criar a gravata de vocês
          </Link>
          <a href="#simulador" className={estilo.secundario}>
            Simular quanto vocês arrecadam <span aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </section>
  );
}
