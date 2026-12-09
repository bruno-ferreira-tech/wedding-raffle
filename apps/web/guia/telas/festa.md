# Tela: página da festa do convidado (`/e/[slug]`)

Análise feita em 19/11/2026. Nenhum código foi alterado. Arquivos lidos: `src/app/e/[slug]/page.tsx`, `src/app/_components/PurchaseForm.tsx`, `BingoBoard.tsx`, `bingo-board.module.css`, `src/lib/api.ts` (tipos), `src/lib/money.ts`, mais PRODUCT.md, DESIGN.md e a seção final de `especificacao-acesso.md`. Também li o início de `acesso.module.css` e de `AberturaMesa.tsx` para o estilo aprovado.

## O que a tela faz

**Dados.** `page.tsx` (servidor) busca `fetchPublicEvent(slug)` e entrega o evento ao `PurchaseForm` (linhas 12 a 14). O evento traz nomes do casal, data, mensagem de boas vindas, tema, total de números, preço unitário, status de vendas e lista de prêmios (`api.ts`, tipo `EventPublicData`). No cliente, `PurchaseForm` busca o estado e a cartela (`fetchState` e `fetchNumberBoard`, linhas 73 a 86) e abre um `EventSource` que recarrega a cartela inteira a cada `order.reserved`, `sale.completed` ou `sales.updated` (linhas 104 a 120). Cada célula tem `id` e status `disponivel`, `reservado` ou `pago`.

**Escolha.** `BingoBoard` desenha todas as células numa grade rolável (10 colunas no celular, 16 a partir de 640 px, 20 a partir de 1024 px), cada uma um botão com o número em 4 dígitos. Tocar alterna a seleção (`toggleNumber`, linhas 122 a 134). Não há limite de quantidade nem outra forma de escolher.

**Ações.** O convidado digita o nome (obrigatório) e toca em "Pagar com PIX" com o valor. `onSubmit` valida, chama `createOrder` e leva para `/e/{slug}/pedido/{id}` (linhas 136 a 177). O total aparece com `NumberTicker`. Se a venda está encerrada, aparece um alerta e tudo fica desativado.

**Estados que existem hoje:** carregando a cartela (`BingoBoard.tsx:32` a `:40`), vendas encerradas (`PurchaseForm.tsx:188` a `:195`), evento não encontrado (`page.tsx:16` a `:29`), erro de validação e de criação do pedido (`PurchaseForm.tsx:324` a `:330`).

## Problemas encontrados

### Visual fora do DESIGN.md
- **Fundo claro de página.** `PurchaseForm.tsx:186` usa `bg-background` com `data-theme` do evento (linha 183); `page.tsx:17` idem. O contrato manda noite `#0B1730` em todas as telas. O `themeId` por evento também conflita com "noite em todas" (ver perguntas).
- **Cartão branco com sombra e botão em pílula.** `PurchaseForm.tsx:251` (cartão `bg-white`, sombra dupla) e `:333` a `:342` (botão `rounded-full`, sombra e brilho interno). DESIGN.md: cartões sem sombra, botão reto de 2 px ou 10 px nas telas de acesso.
- **Cores soltas.** Classes `stone-*` e azul `--primary` por toda a tela (`PurchaseForm.tsx:251` a `:322`; `bingo-board.module.css:38` a `:53` e `:100` a `:150`, com `#fff`, `#c9c5bb`, `#e9e6df`, `rgba(29,63,207,...)`). Não usa os tokens `--cg-*`.
- **Dourado ausente.** Seleção e botão de pagar são tinta ou azul. O botão principal de venda deve ser ouro claro; pedaço escolhido e valor, dourado.
- **Títulos sem Bodoni.** `PurchaseForm.tsx:217` e `:254` usam `font-heading` em negrito; Bodoni é peso 400.
- **Caixa alta espaçada** (proibida no DESIGN.md): `PurchaseForm.tsx:234`, `:280`, `:298`, `:312`.
- **Emojis na interface:** calendário (linha 212) e presente (243).
- **Selo pulsante "Rifa ao vivo"** (linhas 199 a 207): ponto animado de enfeite, e com palavra proibida.
- **Sombras e elevação nas células** (`bingo-board.module.css:111`, `:124`, `:135`, `:140`): o contrato só admite sombra sob objetos da mesa.
- **Sem a gravata.** Nada lembra a abertura aprovada: nem a foto real (`public/landing/gravata.webp`), nem a fita métrica dourada.

### Palavras proibidas e fora do vocabulário
- "Rifa ao vivo" (`PurchaseForm.tsx:207`) e "Não localizamos a rifa" (`page.tsx:20`).
- "número" no lugar de "pedaço": `PurchaseForm.tsx:94`, `:126`, `:149`, `:192`, `:222`, `:228`.
- "bilhete" e "bilhetes": `:222`, `:253` a `:310`, `:341`. "Cartela da Sorte" (`:254`), "Carregando cartela" (`BingoBoard.tsx:36`), "Cartela de números do sorteio" (`:68`), "Número 0001" nos aria labels (`:84`), "Prêmios: #1" (`PurchaseForm.tsx:243`).
- Texto técnico: "Informe o nome do comprador" (145), "Preparando bilhetes…" (341), toast "Pedido criado — continue no PIX" (160, com travessão).
- `formatRaffleNumber` mostra "0001" (`money.ts:15`). Pode continuar como identificador do pedaço, mas o rótulo visível deve dizer "pedaço".

### Escolher entre centenas ou 2.000 pedaços no celular
- **Todas as células vão para o DOM** (`BingoBoard.tsx:70` a `:98`). Com 2.000 botões, cada evento de SSE refaz a lista, e `cells.filter` roda de novo (`:42`). Sem virtualização; tende a ficar lento em celular de entrada (não medi).
- **Alvo de toque pequeno.** 10 colunas em 375 px dão cerca de 30 px por célula, com gap de 0,35 rem (`bingo-board.module.css:74` a `:78`). Abaixo dos 44 px do `--cg-alvo`. Erro de toque é provável.
- **Grade dentro de caixa com rolagem própria** (`bingo-board.module.css:62`, `max-height: min(60vh, 36rem)`). Rolagem aninhada no celular briga com a da página. Achar o pedaço 1347 exige rolar uma caixa de 200 linhas.
- **Sem atalho.** Quem quer "3 pedaços" precisa tocar 3 células numa parede de números. Não há "escolham para mim", "meu número da sorte" nem salto para uma faixa.
- **Seleção sem limite e resumo cortado.** Mostra só 8 números e "…" (`PurchaseForm.tsx:309`); não dá para revisar nem remover sem achar a célula na grade.
- **Resumo e botão no fim do cartão** (`:281` a `:342`). Com a grade longa em cima, total e botão ficam fora da tela enquanto se escolhe.
- **Seleção filtrada em silêncio** (`:80` a `:85`): se alguém leva o pedaço que você tinha tocado, ele some da seleção sem aviso.
- **Legenda mistura reservado e vendido** (`BingoBoard.tsx:18`, `:47` a `:60`): o convidado não sabe que um reservado pode voltar.

### Estados faltando
- **Esgotado:** se `livres === 0`, o chip some (`PurchaseForm.tsx:226`) e a grade fica toda riscada, sem mensagem.
- **Vendas fechadas:** só um alerta no topo (`:188`); a grade e o formulário continuam inteiros, desativados (`:259`). Falta um estado próprio com o resultado dos prêmios.
- **Erro ao carregar:** só põe texto no alerta lá embaixo (`:94`). Se `board` fica nulo, `BingoBoard` mostra "Carregando" para sempre (`BingoBoard.tsx:32`). Falta botão "tentar de novo".
- **Conexão ao vivo caída:** o `EventSource` não trata `onerror` (`PurchaseForm.tsx:104` a `:119`); a cartela pode ficar velha sem aviso.
- **Pedaço tomado durante a escolha:** erro genérico (`:126`).
- **Reservado que expira:** não aparece como "pode voltar".
- **Texto enganoso:** "reservados imediatamente para você" (`:256`), mas a reserva só nasce no `createOrder`.
- **Carregando** é só texto centralizado (`BingoBoard.tsx:35`); sem esqueleto nem `aria-busy`.

### Acessibilidade
- Sem `:focus-visible` nas células (`bingo-board.module.css` só tem `:hover`).
- Contraste do pedaço vendido: texto `#a9a7a1` sobre `#e9e6df` com `opacity: 0.65` (`:144` a `:150`) fica bem abaixo de 4,5:1 (estimativa visual, não calculei).
- Legenda `aria-hidden` (`BingoBoard.tsx:47`); o sentido das cores só vive no aria label de cada botão.
- Seleção anunciada só por `aria-pressed`; falta região viva (`aria-live`) para "3 pedaços, R$ 60".
- Erro em `Alert` longe do campo (`PurchaseForm.tsx:324`); `aria-invalid` do nome liga com qualquer erro (`:277`).
- Animações (`transform`, `NumberTicker`) sem tratamento de `prefers-reduced-motion` (não encontrei no CSS lido).
- Rótulos em `text-xs` e caixa alta com asterisco (`:280`); pequenos para festa com pouca luz.

## Referências

Busquei em 21st.dev (páginas `https://21st.dev/s/seat`, `/s/ticket`, `/s/quantity`, `/s/cart`, `/s/bottom-sheet`) e li o HTML das listagens. Baixei as imagens de prévia de cinco das seis e olhei cada uma; a do Number Input só aparece na listagem e eu não a abri. A busca "grid-select" não devolveu componentes. Nenhuma tem a identidade do produto: servem como mecânica, e a pele vem do DESIGN.md. Não li o código-fonte de nenhuma.

| Nome | URL da página | URL da prévia | O que traz |
|---|---|---|---|
| Seat Selection (lavikatiyar) | https://21st.dev/@lavikatiyar/components/seat-selection | https://cdn.21st.dev/lavikatiyar/seat-selection/default/preview.1758160983442.png | Grade em fileiras com letra nas pontas, corredor no meio, assento indisponível apagado e zonas com preço: modelo para dividir os pedaços em faixas nomeadas em vez de uma parede de números. |
| Quantity Stepper (arihantcodes) | https://21st.dev/@arihantcodes_1f7b8c4d/components/quantity-stepper | https://cdn.21st.dev/arihantcodes_1f7b8c4d/quantity-stepper/default/preview.1790143727039-972a67ec-3190-46f9-8a22-faa114441bb0.png | Seletor "menos, 4, mais" em pílula grande; a legenda diz que segurar o botão acelera e o preço acompanha. Base do "quero 3 pedaços". |
| Fare Selector (ravikatiyar162) | https://21st.dev/@ravikatiyar162/components/fare-selector | https://cdn.21st.dev/ravikatiyar162/fare-selector/default/preview.1758676046078.png | Cartões lado a lado com o escolhido marcado por borda forte e selo de visto, e uma faixa de total com botão "Continue" embaixo: modelo para pacotes prontos (1, 3, 5 pedaços) e para a barra de pagamento. |
| Checkout Summary (astralyxdev) | https://21st.dev/@astralyxdev/components/checkout-summary | https://cdn.21st.dev/astralyxdev/checkout-summary/default/preview.1791277837294-f48463d5-8d12-4def-9f07-dba8be83c3a0.png | Resumo em linhas "rótulo e valor", total em destaque e um botão largo: serve para o resumo dentro da gaveta antes do PIX. |
| Bottom Sheet (f0rextasy) | https://21st.dev/@f0rextasy/components/bottom-sheet | https://cdn.21st.dev/user_registry_f0rextasy_1791204275988/bottom-sheet/default/preview.1793199203304.webp | Gaveta que sobe do rodapé com alça e botão de fechar sobre fundo escurecido: base do painel "Seus pedaços" que guarda a escolha e o botão de pagar. |
| Number Input (alexisroe) | https://21st.dev/@alexisroe/components/number-input | https://cdn.21st.dev/alexisroe/number-input/default/preview.1792650243362-601ac41e-c6e6-4d46-9fad-c6f24805ac5c.png | Campo numérico com passos, para o convidado digitar um pedaço específico ("meu número"). Só vi o nome e a listagem; comportamento não verificado. |

Cuidado: duas URLs de prévia (Quantity Stepper e Number Input) têm sufixo de versão longo; use exatamente como está acima.

## Proposta

Sem código. Tudo sobre fundo noite `#0B1730`, texto papel-claro, Bodoni nos títulos e Hanken nos textos e números tabulares. Ouro só no valor, no pedaço escolhido e no botão de pagar.

> **Mudança de dezembro de 2026:** o convidado não escolhe mais os pedaços. Saíram os três modos, a grade, a busca por número e a gaveta do rodapé. A tela tem um cartão só: "Seu nome", a quantidade (menos e mais, atalhos 1, 3, 5, 10) e o botão "Pagar R$ X com PIX", que acompanha a rolagem dentro do cartão. A API sorteia os números livres ao reservar (`createOrder({ quantity })`), e o pedido mostra os números que a pessoa ganhou. O texto abaixo descreve a versão anterior e fica como histórico.

### Estrutura de cima para baixo (celular, uma coluna)

1. **Topo da festa.** Nomes do casal em Bodoni, data em texto simples, mensagem do casal em até 3 linhas ("ver mais" abre o resto). A foto real da gravata (`gravata.webp`) deitada sob o título, com a **fita métrica dourada** logo abaixo contando "112 de 200 pedaços vendidos". É a única fita da tela.
2. **Faixa de fatos.** Uma linha: "Cada pedaço vale R$ 20" (valor escolhido pelo casal) e "Sorteio de prêmio entre os pedaços pagos". Prêmios em lista curta de texto, sem emoji nem selos.
3. **Como escolher.** Três modos num seletor segmentado de 48 px, sempre visível:
   - **Escolha para mim** (padrão). Seletor de quantidade grande "menos 3 mais" com atalhos 1, 3, 5, 10 e o valor ao lado ("3 pedaços, R$ 60"). O botão "Sortear meus pedaços" mostra na hora os pedaços sorteados, em fichas que dá para trocar ("outro" por ficha ou "sortear de novo"). É o caminho de quem quer pagar em segundos.
   - **Escolher na gravata.** A grade, em faixas (ver item 4).
   - **Meu número.** Campo numérico para digitar um pedaço ("quero o 0777"); responde "livre" ou "já foi, os livres mais perto são 0775 e 0778".
4. **Grade em faixas.**
   - Faixas de 100 pedaços como abas rolantes na horizontal ("1 a 100", "101 a 200"...), cada uma com a contagem de livres ("43 livres"). Só uma faixa é desenhada por vez, então o DOM tem no máximo 100 botões.
   - Células de 48 px em 6 colunas, sem rolagem própria; a página rola.
   - Estados por forma e cor: livre (superfície azul seda, número claro), escolhido (ouro claro, número tinta), vendido (apagado, número riscado, filete dourado fino), reservado (apagado com texto "pode voltar").
5. **Gaveta fixa no rodapé "Seus pedaços".** Aparece a partir do primeiro pedaço. Fechada: barra de 64 px com "3 pedaços, R$ 60" e o botão ouro "Pagar com PIX". Aberta (alça ou toque na barra): fichas dos pedaços com "x" para tirar, campo "Seu nome" (`autocomplete="name"`), resumo em linhas (3 pedaços, valor de cada um, total) e o botão. O conteúdo da página ganha espaço embaixo para a gaveta nunca cobrir a escolha.
6. **Feedback ao vivo.** Quando alguém leva um pedaço seu, a ficha dele avisa "foi vendido agora" e é trocada por outro livre, com opção de desfazer. Mensagem curta em região `aria-live`.

### Estados da tela
- **Carregando:** esqueleto das abas e de 12 células, `aria-busy`, sem texto solto.
- **Erro ao carregar:** mensagem curta no tom do produto ("Não conseguimos abrir a gravata") e botão "Tentar de novo". Conexão ao vivo caída: faixa discreta "Sem conexão em tempo real, toque para atualizar".
- **Esgotado:** a gravata inteira marcada como vendida e o texto "Todos os pedaços foram vendidos. O sorteio acontece na festa", com o valor arrecadado.
- **Vendas fechadas:** o seletor de modos some; entra "O corte já começou", com prêmios e vencedores se houver, e link para o telão.
- **Poucos livres (menos de 10):** "escolham para mim" mostra "restam 7" e limita a quantidade.
- **Pedido em andamento:** botão "Gerando seu PIX…" e campos desativados.
- **Festa não encontrada:** mesma noite, "Não achamos essa festa. Confira o link ou o QR Code da mesa", com botão para o início.

### Linguagem a trocar
"Cartela" vira "a gravata"; "número" e "bilhete" viram "pedaço"; "Rifa ao vivo" some; "Cartela da Sorte" vira "Escolha seus pedaços"; "Pagar com PIX" continua. O identificador do pedaço segue em 4 dígitos ("0017"), com o rótulo "pedaço".

### Pontos técnicos para o time decidir (não são visuais)
- "Escolha para mim" pode ser feito no cliente, sorteando entre as células `disponivel`, já que `createOrder` recebe `numberIds`. Premissa minha: o servidor já rejeita pedaço indisponível com mensagem clara; não verifiquei o back end.
- A cartela hoje vem inteira a cada evento. Para 2.000 pedaços, sugiro carregar contagens por faixa e só a faixa aberta. Depende da API; não verifiquei se existe.
- `themeId` por evento: se o casal escolher tema, ele deve mudar só detalhes dentro da noite (por exemplo o tom da gravata), nunca o fundo.

## Perguntas para o cliente

1. O convidado precisa poder escolher pedaços específicos, ou o essencial é "quero N, escolham para mim"? A grade em faixas e o "meu número" custam mais para construir; dá para entregar primeiro só o seletor de quantidade.
2. Existe limite de pedaços por compra (por exemplo 20)? Isso define o seletor de quantidade e os atalhos.
3. O casal ainda pode escolher um tema por festa (`themeId`)? Com fundo noite fixo, o tema só poderia mudar a gravata ou um detalhe.
