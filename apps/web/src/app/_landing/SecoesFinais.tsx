import Image from 'next/image';
import Link from 'next/link';
import { SimboloFaixas } from './AberturaMesa';

/*
 * Seções finais da landing da mesa (rota /abertura-mesa): a noite, dúvidas e fechamento.
 * Vocabulário do briefing: "pedaço", nunca "número"; a palavra proibida de jogo não aparece.
 * Estilos em src/styles/landing-nova.css (blocos cg-noite-*, cg-duv-*, cg-fim-*).
 */

const MOMENTOS = [
  {
    hora: '22:40',
    titulo: 'O DJ chama o corte',
    texto: 'O QR Code das mesas abre a gravata no celular de cada convidado. Ninguém baixa aplicativo.',
  },
  {
    hora: '22:45',
    titulo: 'Os convidados compram pedaços',
    texto: 'Pagam no PIX pelo navegador. Quem prefere dinheiro vivo compra com os padrinhos, que registram no celular.',
  },
  {
    hora: '23:00',
    titulo: 'O telão mostra cada PIX',
    texto: 'O nome de quem comprou aparece na hora, a gravata encolhe e o total sobe na frente de todo mundo.',
  },
  {
    hora: '23:30',
    titulo: 'Vocês fecham a gravata',
    texto: 'Travam as vendas no painel e o telão sorteia, entre os pedaços pagos, quem leva o prêmio que vocês escolheram.',
  },
] as const;

export function SecaoNoite() {
  return (
    <section id="como-funciona" aria-labelledby="cg-noite-titulo" className="cg-noite">
      <div className="cg-noite-grade">
        <h2 id="cg-noite-titulo" className="cg-noite-titulo">
          Uma hora de festa. A lua de mel paga.
        </h2>
        <ol className="cg-noite-lista">
          {MOMENTOS.map((m) => (
            <li key={m.hora} className="cg-noite-item">
              <time className="cg-noite-hora">{m.hora}</time>
              <h3 className="cg-noite-item-titulo">{m.titulo}</h3>
              <p className="cg-noite-texto">{m.texto}</p>
            </li>
          ))}
        </ol>
        <p className="cg-noite-depois">
          <strong>No dia seguinte,</strong> o saldo está no painel de vocês e sai por PIX para a chave cadastrada,
          quando quiserem.
        </p>
      </div>
    </section>
  );
}

const PERGUNTAS = [
  {
    p: 'Os convidados precisam baixar algum aplicativo?',
    r: 'Não. O convidado aponta a câmera para o QR Code da mesa, escolhe os pedaços e paga no PIX pelo navegador.',
  },
  {
    p: 'E quem quer pagar em dinheiro vivo?',
    r: 'Os padrinhos entram no modo padrinho com o PIN que vocês definem e registram a venda no celular. O pedaço sai na hora e o valor entra na conta da festa.',
  },
  {
    p: 'Quem decide quanto vale cada pedaço?',
    r: 'Vocês. O valor é escolhido na criação da gravata e pode ser ajustado até a festa começar.',
  },
  {
    p: 'Como funciona o telão?',
    r: 'É um link que abre em qualquer navegador ligado ao projetor ou à TV do salão. Ele mostra o total e os últimos pedaços pagos e conduz o sorteio ao vivo.',
  },
  {
    p: 'Quanto custa?',
    r: 'Criar a gravata não custa nada e não há mensalidade. O Corta-Gravata fica com 4,9% de cada pedaço pago.',
  },
  {
    p: 'Como sabemos que o sorteio é justo?',
    r: 'Antes do sorteio vocês travam as vendas no painel. O sorteio é eletrônico, só entre pedaços pagos, e fica registrado para conferência.',
  },
] as const;

export function SecaoDuvidas() {
  return (
    <section id="duvidas" aria-labelledby="cg-duv-titulo" className="cg-duv">
      <div className="cg-duv-grade">
        <h2 id="cg-duv-titulo" className="cg-duv-titulo">
          O que os noivos perguntam antes de criar.
        </h2>
        <div className="cg-duv-lista">
          {PERGUNTAS.map(({ p, r }) => (
            <details key={p} className="cg-duv-item">
              <summary className="cg-duv-pergunta">
                <span>{p}</span>
                <span className="cg-duv-sinal" aria-hidden="true" />
              </summary>
              <p className="cg-duv-resposta">{r}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SecaoFechamento() {
  return (
    <footer className="cg-fim">
      <div className="cg-fim-grade">
        <div className="cg-fim-texto">
          <h2 className="cg-fim-titulo">
            A gravata sai da festa em pedaços.
            <br />
            A lua de mel, paga.
          </h2>
          <div className="cg-fim-acoes">
            <Link href="/cadastro" className="cg-fim-botao">
              Criar a gravata de vocês
            </Link>
            <a href="#simulador" className="cg-fim-secundario">
              Simular quanto vocês arrecadam <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
        <div className="cg-fim-gravata" aria-hidden="true">
          <Image src="/landing/gravata.webp" alt="" width={453} height={2169} sizes="10rem" className="cg-fim-gravata-foto" />
        </div>
      </div>
      <div className="cg-fim-rodape">
        <span className="cg-fim-marca">
          <SimboloFaixas className="cg-fim-simbolo" />
          Corta-Gravata
        </span>
        <span>Pagamentos por PIX · 4,9% por pedaço pago, sem mensalidade</span>
        <nav aria-label="Rodapé" className="cg-fim-links">
          <Link href="/login">Entrar</Link>
          <a href="#duvidas">Dúvidas</a>
        </nav>
      </div>
    </footer>
  );
}
