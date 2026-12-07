# DIRECAO (página inicial)

## Briefing
Design Read: Lendo isto como: página de venda para noivos que estão montando a festa, com tom de convite impresso e um gesto de brincadeira (a tesoura).
Modo: Persuade
Premissas (usuário delegou tudo):
* O alvo é a página inicial (`/`), que vende a plataforma aos noivos. O fluxo do convidado (`/e/[slug]`) não muda nesta rodada.
* Não há fotos do cliente. Sem autorização para baixar banco de imagens, a estratégia é **objeto 3D único**: a gravata.
* Preço padrão da cota R$ 20 (seed da API), taxa 4,9% (`PLATFORM_FEE_PERCENT` do README), cartela de até 2.000 números.
* Nada de prova social inventada: o letreiro com casais fictícios saiu.

## Mecanismo e oposto previsível
Mecanismo: o convidado compra um número pelo celular no PIX e concorre a um prêmio no sorteio da festa; o dinheiro vai para os noivos.
O que a categoria entrega: casal sorrindo, alianças douradas, dourado sobre creme, "momento inesquecível". O oposto previsível: painel SaaS escuro com métricas. Os dois ficam fora.

Artefatos do mundo: gravata de seda listrada (repp), tesoura de alfaiate, canhoto picotado de rifa, convite em papel algodão com tipografia didone, telão do salão à noite, maquininha e envelope de dinheiro do padrinho, extrato de PIX.

## Escolhida
THESIS: **a gravata é a cartela.** Cada faixa da gravata é um número picotado como canhoto de rifa; vender um número é cortar um pedaço.
STORY: no topo a gravata inteira pendurada, que o visitante corta com um toque. No telão, ela encolhe a cada PIX. No simulador, os pedaços viram o valor da lua de mel. No fim, as dúvidas e a chamada.
FIRST VIEWPORT: gravata azul cobalto listrada, enorme, saindo da borda de cima, picotada em 12 faixas numeradas; título na base à esquerda. Uma hora depois: "a gravata que você corta com o dedo".
FORM: cena Three.js só no herói (um canvas). Toque ou botão cortam a faixa de baixo, que cai girando. O scroll leva a gravata para cima ao sair do herói.
Tema: claro, porque quem lê são os noivos no celular, de dia, entre orçamentos de buffet; o escuro aparece só no telão, que é a cena física da festa à noite.
Tokens: papel #f3f1ec, papel-2 #e9e6df, tinta #15161c, tinta-2 #55575f, cobalto #1d3fcf, cobalto-claro #c9d3ff, noite #0e1020, champanhe #d9b878, linha #d6d2c8.
Fontes: display Bodoni Moda 400 (a didone dos convites impressos), texto Hanken Grotesk 400/500/600. Sem mono.
Dials: variância 7, movimento 5, densidade 4.
Motivo 3D: gravata de seda listrada em 12 faixas picotadas e numeradas, sombra no papel atrás; a faixa de baixo cai ao ser cortada.

Referências da biblioteca (gramática, não execução):
* `igloo` / `oryzo`: objeto único com luz própria e texto nos cantos. Daqui: o objeto inteiro dominando, nada competindo.
* `thegrind`: interação dentro do herói. Daqui: o herói já é a demonstração.
* `halcyon-lighting`: o site demonstra o produto (telão e simulador funcionam). Próprio: a metáfora da gravata picotada, o telão que encolhe a gravata e o número da lua de mel no campo cobalto.

## Sete eixos (variação contra os 3 últimos do registro)
A vazando (gravata saindo da borda de cima) · B claro com um campo cobalto cheio e um campo noite · C estúdio · D livre · E nenhuma · F curto · G didone (Bodoni Moda) + grotesca (Hanken Grotesk). Destaque cobalto #1d3fcf.
Difere de Ponteiro em A, B, C, D, G; de Romma 14 em A, B, D, G; de Romma 16 em A, B, C, D, F, G.

## Mapa de seções (cerca de 6 telas)
| # | Seção | Tipo | O que o visitante faz | Campo | Origem |
|---|---|---|---|---|---|
| 1 | Herói | instrumento | toca na gravata ou no botão e corta um pedaço; vê o número e o valor | papel | Three.js próprio |
| 2 | Telão | prova viva | simula um PIX; o total sobe e a gravata do telão encolhe | noite | próprio (SVG + estado) |
| 3 | Simulador | instrumento | ajusta convidados, cota e cotas por pessoa; lê o líquido | cobalto cheio | próprio |
| 4 | Dúvidas | lista | abre perguntas (padrinho, dinheiro vivo, telão, taxa, saque) | papel | `details` nativo |
| 5 | Fechamento | fechamento | cria a rifa | papel | próprio |

Momentos acima de 40 px: `text-display` (h1 e total do telão), `text-numero` (líquido do simulador), `text-marca` (nome no rodapé).
Exceções: nenhuma. Sem eyebrow, sem numeração decorativa, sem itálico colorido.

## Tese de movimento
Momento focal: o corte da faixa (separa, cai girando com gravidade, some). Um corte automático 0,9 s após carregar mostra o gesto.
Continuidade: ao rolar para fora do herói, a gravata sobe e gira de leve (ScrollTrigger com scrub).
Feedback: botões até 200 ms; linha nova do telão entra em 400 ms; números do simulador e do telão interpolam em 400 ms.
Orçamento: um canvas, render pausado fora da tela; `prefers-reduced-motion` corta sem queda e desliga o scrub.

## Divergências deliberadas da skill
* Three.js puro, sem React Three Fiber: o projeto já usa `three` puro e o herói tem um objeto só; evitar duas dependências novas.
* Ícone da tesoura vem do `lucide-react`, já instalado, no lugar de Phosphor.
* Tokens da escala ficam em `src/styles/landing.css`, sem zerar a escala global do Tailwind, porque o painel e as outras rotas usam essas classes.
