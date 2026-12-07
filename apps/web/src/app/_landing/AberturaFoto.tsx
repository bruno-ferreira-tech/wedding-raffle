import Image from 'next/image';
import Link from 'next/link';
import { Simbolo } from '../_herois/comum';
import estilo from './abertura-foto.module.css';

/*
 * Abertura sem 3D: tipografia, espaço e uma foto real. Nada aqui é interativo além
 * dos dois links. O corte da gravata volta numa segunda versão, sobre esta base.
 * Foto: Unsplash, HACA Wedding Film (unsplash.com/photos/7pKmkddgaXo).
 */
export function AberturaFoto() {
  return (
    <section aria-labelledby="abertura-titulo" className={estilo.abertura}>
      <header className={estilo.barra}>
        <Link href="/" className={estilo.marca} aria-label="Corta-Gravata, página inicial">
          <Simbolo className={estilo.simbolo} />
          <span>Corta-Gravata</span>
        </Link>
        <Link href="/login" className={estilo.entrar}>
          Entrar
        </Link>
      </header>

      <div className={estilo.palco}>
        <div className={estilo.bloco}>
          <p className={estilo.rotulo}>Rifa de casamento</p>
          <h1 id="abertura-titulo" className={estilo.titulo}>
            <span>Corte a</span> <span>gravata</span> <span>no PIX.</span>
          </h1>
          <p className={estilo.apoio}>
            Cada pedaço vira um número da rifa. Os convidados escolhem pelo celular, pagam no PIX e o
            telão da festa mostra cada compra.
          </p>
          <div className={estilo.acoes}>
            <Link href="/cadastro" className={estilo.botao}>
              Criar a rifa do casamento
            </Link>
            <Link href="/e/demo" className={estilo.link}>
              Ver uma festa de exemplo
            </Link>
          </div>
        </div>

        <figure className={estilo.foto}>
          <Image
            src="/landing/gravata-noivo.jpg"
            alt="Close de um noivo de terno preto, camisa branca e gravata azul marinho estampada."
            fill
            priority
            sizes="(min-width: 60rem) 30rem, 100vw"
          />
        </figure>
      </div>
    </section>
  );
}
