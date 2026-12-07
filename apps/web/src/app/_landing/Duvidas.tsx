const PERGUNTAS = [
  {
    p: 'Os convidados precisam baixar algum aplicativo?',
    r: 'Não. O convidado aponta a câmera para o QR Code da mesa, escolhe os números na cartela e paga no PIX pelo navegador.',
  },
  {
    p: 'E quem quer pagar em dinheiro vivo?',
    r: 'Os padrinhos entram no modo padrinho com o PIN que vocês definem e registram a venda no celular. O número sai na hora e o valor entra na conta da festa.',
  },
  {
    p: 'Como funciona o telão?',
    r: 'É um link que abre em qualquer navegador ligado ao projetor ou à TV do salão. Ele mostra o total e os últimos números pagos e conduz o sorteio ao vivo.',
  },
  {
    p: 'Quando o dinheiro chega na nossa conta?',
    r: 'O saldo aparece no painel dos noivos e vocês sacam por PIX para a chave cadastrada, quando quiserem.',
  },
  {
    p: 'Quanto custa?',
    r: 'Criar a rifa não custa nada e não há mensalidade. A plataforma fica com 4,9% de cada número pago.',
  },
  {
    p: 'Como sabemos que o sorteio é justo?',
    r: 'Antes do sorteio vocês travam as vendas no painel. O sorteio é eletrônico, só entre números pagos, e fica registrado para conferência.',
  },
];

export function Duvidas() {
  return (
    <section id="duvidas" aria-labelledby="duvidas-titulo" className="py-section px-6 sm:px-12">
      <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-12">
        <h2 id="duvidas-titulo" className="titulo text-title max-w-header lg:col-span-4">
          O que os noivos perguntam antes de criar.
        </h2>
        <div className="border-t border-linha lg:col-span-8">
          {PERGUNTAS.map(({ p, r }) => (
            <details key={p} className="group border-b border-linha">
              <summary className="flex items-center justify-between gap-6 py-5 text-lead">
                <span>{p}</span>
                <span
                  aria-hidden="true"
                  className="sinal relative size-4 shrink-0 transition-transform duration-200 ease-(--ease-saida)"
                >
                  <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-tinta" />
                  <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-tinta" />
                </span>
              </summary>
              <p className="max-w-content pb-6 text-tinta-2">{r}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
