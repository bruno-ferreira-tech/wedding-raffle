# Linguagem das telas do app

Escrita em 01/12/2026, depois de o telão tipográfico ser aprovado ("gostei do telão"). Leva os princípios do telão (`telao-tipografico.md` e `telao-referencias.md`) para as telas do convidado, do padrinho, do painel e do acesso.

## Princípios (os mesmos do telão)

1. **Uma ideia por tela.** O que a pessoa veio fazer fica no centro, e o resto recua.
2. **No máximo três níveis de texto.** Título em Bodoni, rótulo em Bodoni itálico, apoio em Hanken.
3. **Uma cor de destaque por tela.** O dourado vai no valor principal e no botão principal, e em mais nada.
4. **O vazio é desenhado.** A seda com os fios dourados fica atrás de tudo, e não há cartão cinza para preencher espaço.
5. **Nada de recorte de foto.** A gravata aparece como padrão de listras em CSS, nunca como imagem recortada colada no fundo.

## Peças comuns (`src/app/_convite/`)

| Peça | Onde | Medidas |
|---|---|---|
| Seda de fundo | `.pagina::before` em `_acesso/acesso.module.css` | Radial de `#1C2E5E` a `#0B1730`. Par de fios dourados a −35°, período de 180 px, 11% de opacidade |
| `Ornamento` | Abaixo de títulos e dentro do papel | Filetes de 1 px e losango de 7 px; largura de 110 a 170 px |
| `Casal` | Nome do casal em títulos | "&" em Bodoni itálico dourado, a 66% do corpo |
| `.sobrescrito` | Rótulo acima do título | Bodoni itálico 19 px, papel a 74% |
| `.papel` | Ação principal: escolha dos pedaços, PIX, comprovante, carteira, recibo do padrinho | Papel claro `#F6F8FB`, filete duplo dourado a 8 e 12 px, raio de 4 px. Dentro dele, tinta noite e ouro escuro `#7E5A17` |
| Botão principal | `.botao` | 56 px de altura, raio de 12, ouro chapado sem gradiente, 17 px |

## Números medidos (pesquisa de 01/12)

Celular, a 390 pt (DICE, Apple Invites, Partiful, Luma, Nubank, Ticketmaster, RA, pelas capturas da App Store):
* título de 22 a 36 pt, nunca acima de 40; corpo de 14 a 17 pt; rótulos de 12 a 14 pt;
* margem lateral de 16 a 20 pt;
* botão de 44 a 56 pt na zona do polegar, entre 72% e 85% da altura;
* compra num cartão claro sobre fundo escuro (DICE), com o número do seletor em 28 a 32 pt;
* comprovante como cartão claro com poucos dados, e QR de 200 a 240 pt.

Painel e operação (Square POS, Stripe, Ramp, Stone):
* saldo isolado de 44 a 56 pt no celular;
* 3 ou 4 blocos na visão geral, sem cartões aninhados;
* botões de operação em campo de 52 a 72 pt, e no padrinho de 64 a 80 pt.

Limites: nenhum dos pesquisadores achou tela de PIX, de pagamento confirmado ou de teclado de maquininha nas capturas públicas. Os tratamentos desses momentos são decisão de marca, não medida.

## Como cada tela ficou

* **Festa do convidado:** convite centrado com sobrescrito, casal e ornamento. A faixa de seda encurta a cada pedaço vendido, com o trilho tracejado mostrando o tamanho original. A escolha fica no papel, com o modo e a quantidade em tinta e o valor em ouro escuro. A gaveta de pagamento tem o total em Bodoni dourada.
* **Pedido:** o PIX fica num papel com o valor como único número dourado. O comprovante pago é um convite com o nome em Bodoni.
* **Padrinho** (só CSS): PIN como linhas de preencher, teclado de 72 px, quantidade em Bodoni de 104 px e recibo em papel.
* **Painel:** a visão geral traz o telão em miniatura igual ao telão de verdade e a carteira em papel (primeiro no celular). Os números do dia ficam entre filetes. O sorteio vira itens de convite e o vencedor fica em papel.
* **Acesso e configurar:** a prévia é o telão em miniatura 16:9, com a faixa de convite a cada PIX simulado.

## Fora desta rodada

* **Desafios** (convidado, fotos do padrinho e desafios dos noivos): têm trabalho de outra frente sem commit (`DesafiosConvidado.tsx`, `FotosPadrinho.tsx`, `DesafiosNoivos.tsx`, `PadrinhoFesta.tsx`, `lib/api.ts`). Herdam o fundo e os botões novos, mas não foram redesenhados.
* **Landing:** tem histórico próprio de aprovação (`briefing.md`) e não foi tocada.
