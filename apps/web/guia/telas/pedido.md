# Tela do pedido do convidado

Arquivos analisados: `src/app/pedido/[id]/page.tsx`, `src/app/pedido/[id]/OrderStatus.tsx` (415 linhas), a rota irmã `src/app/e/[slug]/pedido/[id]/page.tsx` (reutiliza o mesmo componente com `backHref` e `themeId`), `src/lib/api.ts`, `src/lib/money.ts`, `src/lib/confetti.ts`. Referências de visual: `DESIGN.md`, `PRODUCT.md`, `guia/especificacao-acesso.md` e `src/app/_acesso/*`.

A numeração de linhas abaixo é a de `OrderStatus.tsx`, salvo indicação.

## O que a tela faz

**Rotas.** `/pedido/[id]` e `/e/[slug]/pedido/[id]`. A segunda busca o evento só para pegar `themeId` e voltar para `/e/[slug]`. O `page.tsx` valida o id (inteiro maior que 0) e entrega `OrderStatus`.

**Dados** (`OrderResponse`, `api.ts` 50 a 66): `id`, `status`, `buyerName`, `totalCents`, `numberIds`, `pixCopyPaste`, `pixQrBase64`, `expiresAt`, `paidAt`, `createdAt`, `numbers`. Status possíveis: `pending`, `paid`, `expired`, `cancelled`. Não existe status de estorno.

**Comportamento.**
- Carrega o pedido ao abrir e repete a cada 2 s, para sempre, inclusive depois de pago ou expirado (linhas 103 a 112).
- Mostra o cabeçalho "Comprovante / Pedido #id / nome" com uma etiqueta de status.
- Pago: cartão verde com "Pagamento confirmado!", confete uma vez e botão "Ver a cartela" (224 a 251, 88 a 91).
- Expirado e cancelado: alerta vermelho com uma frase (253 a 273).
- Resumo: quantidade, total e a lista dos números com 4 dígitos (277 a 302).
- Pendente: bloco "Pague com PIX" com contagem regressiva, QR em base64, código copia e cola, botão "Copiar código PIX" e, se o provedor for o de teste, "Simular pagamento (teste)" (305 a 383).
- Erro: tela com alerta e "Voltar" se o primeiro carregamento falhar; alerta no fim da página se uma atualização falhar (156 a 173, 385 a 390).

## Problemas encontrados

**Visual fora do DESIGN.md**
1. Fundo vem de `bg-background` e `data-theme` do evento (linhas 145, 163, 183). Não há garantia de noite `#0B1730`, e o tema do evento pode trocar a cor da página. Regra: noite em todas as telas. Em `page.tsx` linhas 12 a 16 e na rota `e/[slug]`, o "Pedido inválido" nem usa o mesmo fundo.
2. Superfícies brancas com sombra de cartão (linhas 277 e 306, `shadow-[...]`). DESIGN.md: cartões de interface não têm sombra, têm borda de 1 px.
3. Escala de cinza `stone-*` por toda parte (187 a 196, 201, 207, 280, 344, 347) em vez dos tokens `--cg-*`. Verde `emerald-*` no pago (232 a 249) e âmbar no "Pendente" (323 a 326): três cores que o sistema não tem. Dourado é só para dinheiro e ação principal; hoje o dinheiro (total, linha 282) está em stone e o botão principal em stone escuro (358).
4. Tipografia: título "Pedido #id" em `font-heading font-bold` (204) e `h2` em bold (237, 309). Bodoni Moda é peso 400, sem negrito. Rótulos em caixa alta espaçada ("Comprovante" linha 201, "Ou copie o código" linha 344, "N bilhetes" linha 280), proibido pelo DESIGN.md. Tamanhos como `text-[11px]` (201, 323, 347) fogem da escala 0,75 a 2 rem.
5. Botões e etiquetas em pílula (`rounded-full`, linhas 193, 358, 373): o sistema usa 2 px (landing) ou 10 px (telas de acesso). O botão principal tem sombra interna e externa (358), o oposto do papel cortado.
6. Confete com cores próprias (`confetti.ts`: `#e5c158`, `#d4af37`, branco, `#f4ede4`, `#c5a059`), fora dos dois dourados oficiais. Dispara também quando o convidado reabre um pedido já pago, porque `confettiFired` é um ref que zera a cada abertura (88 a 91). Não verifiquei tratamento de movimento reduzido.
7. Animações `scalePop` e `fadeUp` (225 a 275) sem prova de respeito a `prefers-reduced-motion` (não li `lib/animations`).

**Palavras e vocabulário**
8. "bilhete" e "bilhetes" (linhas 239, 269, 280): o produto fala "pedaço". "Os números voltaram para a cartela" (258): "número" é proibido, o certo é "pedaço". A palavra "rifa" não aparece neste arquivo, mas o rótulo "Comprovante" não diz de quê. Os pedaços aparecem como `0012` em fonte mono (296 a 300); a identificação de 4 dígitos pode continuar, sem a palavra "número" (ver pergunta 1).
9. Toast "Pagamento simulado com sucesso!" (131) e botão "Simular pagamento (teste)" (378): linguagem de desenvolvedor visível ao convidado.

**Estados faltando ou fracos**
10. Estorno não existe nem no tipo `OrderStatusValue` (`api.ts` 44 a 48). Se um pagamento for devolvido, a tela não tem o que mostrar. Premissa minha: a API ainda não devolve esse status, então depende de backend.
11. Pago não mostra `paidAt`, o nome do casal, o evento nem o que o convidado concorre (o sorteio do prêmio). `paidAt` e `createdAt` chegam e não são usados.
12. Expirado e cancelado terminam sem ação clara além do link do cabeçalho: não há botão "Escolher pedaços de novo" junto do aviso (253 a 273).
13. A contagem regressiva atualiza a cada 2 s, não a cada 1 s, porque `setNow` está dentro do mesmo intervalo de 2 s (105 a 108). Ao chegar a `00:00` (linha 38), a tela fica em "Pendente" até a próxima resposta do servidor, sem aviso.
14. Falha de rede no primeiro carregamento mostra a mensagem crua do erro (93 a 99, 168) e não oferece "Tentar de novo". Falha durante a espera vira um alerta no fim da página, fora de vista no celular, enquanto o polling continua em silêncio.
15. Sem `aria-live`: quem usa leitor de tela não sabe que o pagamento foi confirmado. O estado muda por troca de bloco sem anúncio.
16. Sem título de página nem metadata no `page.tsx` (não verifiquei se há `generateMetadata` em layout pai).

**Clareza do PIX e celular**
17. Ordem errada para quem paga no mesmo celular: QR primeiro (336), código depois, botão de copiar por último (358). O convidado não consegue escanear a própria tela; a ação certa é copiar e colar no app do banco. O QR serve para quando alguém paga de outro aparelho.
18. O código copia e cola é um `pre` de 11 px com mais de 200 caracteres (347), uma parede de texto sem valor para o convidado. Pode ficar recolhido.
19. Três lugares dizem "pendente": a etiqueta do cabeçalho (211 a 219), "Aguardando PIX" e a etiqueta âmbar "Pendente" (323 a 326). O valor a pagar aparece no resumo, não junto do PIX; o convidado precisa ver o valor exato ao colar o código no banco.
20. O botão "Voltar para a cartela" no topo (187 a 196) fica na frente do pagamento e tem alvo de toque pequeno (`px-2`, `text-xs`).
21. Polling de 2 s sem pausar com a aba oculta (103 a 112): gasta bateria e dados no celular da festa. Não para após estado final.
22. O botão de simulação aparece para o convidado quando o código é do provedor de teste (`showFake`, linha 178). Vale confirmar que nunca aparece com PIX real, pois só depende do formato do código.

## Referências

Navegação feita em 21st.dev pelo HTML das listagens de busca (payment, checkout, qr-code, ticket, stepper). As páginas dos componentes responderam 200 e as imagens de prévia foram abertas e vistas. Todas são claras e em inglês; servem de estrutura, não de cor.

| Nome | URL da página | URL da prévia | O que traz |
|---|---|---|---|
| Checkout Summary (astralyxdev) | https://21st.dev/community/components/astralyxdev/checkout-summary/default | https://cdn.21st.dev/astralyxdev/checkout-summary/default/preview.1791277837294-f48463d5-8d12-4def-9f07-dba8be83c3a0.png | Resumo em linhas de rótulo e valor com filete e total em destaque; modelo para o bloco do que o convidado levou, com o total em ouro. |
| Ticket Confirmation Card (ravikatiyar162) | https://21st.dev/community/components/ravikatiyar162/ticket-confirmation-card/default | https://cdn.21st.dev/ravikatiyar162/ticket-confirmation-card/default/preview.1756477522559.png | Comprovante em cartão estreito: ícone de check, título, divisória tracejada, ID, valor, data e código em barras no fim; vira o canhoto do estado pago, com picote dourado. |
| Admit One Ticket (larsen66) | https://21st.dev/community/components/larsen66/admit-one-ticket/default | https://cdn.21st.dev/larsen66/admit-one-ticket/default/preview.1785303886094-77c8e9c5-cc98-4f47-ab07-9d125d2f266d.png | Ingresso horizontal com entalhes laterais e canhoto destacado com texto girado; a ideia de canhoto para "Seus pedaços", sem o granulado e a cor laranja. |
| QR Code (kevingirelli) | https://21st.dev/community/components/kevingirelli/qr-code/default | https://cdn.21st.dev/kevingirelli/qr-code/default/preview.1791033381704-aad110a5-4dc8-4ee2-89c9-31fca7336acc.png | QR sozinho num cartão claro com legenda curta e bastante respiro; serve de moldura do QR do PIX. Só a moldura: o QR vem pronto da API e não deve ser redesenhado. |
| Stamp Seal (f0rextasy) | https://21st.dev/community/components/f0rextasy/stamp-seal/default | https://cdn.21st.dev/f0rextasy/stamp-seal/default/preview.1792637862440-efd0910c-f101-476f-ace1-ec5f6b1387ac.png | Carimbo redondo com borda dupla, contorno tracejado e rótulo inclinado, em versões aprovado e anulado; selo "Pago" no comprovante e "Expirado" apagado, em SVG simples. |

Referência descartada: Checkout Till (aadilghani1), https://cdn.21st.dev/aadilghani1/checkout-till/default/preview.1792589538193-65052195-0b0b-4912-906d-fa2bdc70feca.png. É um caixa isométrico desenhado, bonito, mas cai na regra "3D desenhado em código" rejeitada pelo cliente. Não vi as prévias de Modern Payment Form (ruixen.ui) nem de Countdown Timer (larsen66), então não as uso.

Lacuna: não encontrei no 21st.dev um componente de "aguardando PIX" com espera ativa. A espera será desenhada a partir do resumo e do selo acima.

## Proposta

**Princípios.** Fundo noite `#0B1730`, texto `#F6F8FB`, superfícies em seda `#14254D` com borda `rgb(246 248 251 / 0.14)` de 1 px, sem sombra. Títulos em Bodoni Moda 400, texto em Hanken Grotesk, números tabulares. Ouro `#C99A3F` (ouro claro `#E7CD8C` sobre noite) só no valor e na ação principal. Campos e cartões de 10 px como nas telas de acesso; botão principal de 56 px. Reaproveitar a barra de `Moldura` (marca à esquerda) e os tokens `--cg-*` de `acesso.module.css`. O `themeId` do evento não altera a cor da página. Largura de conteúdo 28 rem, margens de 20 px no celular (390 px de largura de referência).

**Estrutura comum.**
1. Barra: marca e, à direita, "Voltar à festa" como link (alvo de 44 px). Sai do topo do fluxo de pagamento, o foco é pagar.
2. Cabeçalho: linha pequena "Pedido 123 de Ana" em 0,875 rem; título em Bodoni 2 rem, uma frase curta por estado.
3. Corpo por estado (abaixo).
4. Rodapé discreto: "O valor vai direto para a carteira de [casal]".

**Estado A: carregando.** Três blocos de esqueleto em seda (título 32 px, cartão do valor 96 px, cartão do PIX 280 px), sem movimento se o usuário pedir movimento reduzido. Passou de 8 s: "Está demorando mais que o normal" com botão "Tentar de novo".

**Estado B: aguardando pagamento (o principal).** Ordem de cima para baixo, pensando em quem paga no mesmo celular:
1. Título: "Falta só o PIX" (Bodoni 2 rem). Apoio: "Pagamento de 3 pedaços".
2. **Valor** em destaque: Hanken 600, 2,5 rem, ouro claro, centralizado. É o número que o convidado confere no app do banco.
3. **Botão principal "Copiar código PIX"**: largura total, 56 px, fundo ouro claro, texto tinta (único botão dourado da tela). Ao tocar, o rótulo vira "Código copiado" por 3 s com ícone de check; o aviso também vai para uma região `aria-live="polite"`, não só toast. Abaixo: "Abra o app do seu banco, escolha PIX copia e cola e cole".
4. **Contagem** em linha: "Vale por mais 09:42", atualizada a cada 1 s, tabular. Acima de 2 min fica em texto suave; abaixo de 2 min muda para erro claro `#F2A58E` com "Falta pouco, o prazo termina". No 00:00 troca sozinha para o estado Expirado sem esperar o polling.
5. **QR** num painel papel claro `#F6F8FB`, QR de 208 px com 16 px de respiro (240 px no total), cantos de 10 px, legenda "Ou leia com outro celular" em 0,875 rem. Fica abaixo do botão, porque escanear a própria tela não funciona. O QR da API não é redesenhado nem recolorido.
6. **Código copia e cola** recolhido: um `details` "Ver o código" com o texto em fonte mono de 0,75 rem, quebra livre, selecionável. Aberto por padrão no desktop, fechado no celular.
7. **Resumo do pedido** num cartão seda: "3 pedaços", chips dos pedaços (borda 1 px, 10 px de raio, tabulares) e o total em ouro à direita. Sem rolagem interna: quebrar linha (hoje há `max-h` de 9 rem com rolagem, linha 289).
8. **Etiqueta única de estado**: ponto pulsante e "Aguardando pagamento" no cabeçalho; remover as outras duas.
9. Modo teste (só fora de produção): botão secundário com borda ouro claro "Simular PIX", como previsto no DESIGN.md para ações que movem dinheiro na demonstração.

Em tela de 56 rem ou mais: duas colunas, PIX à esquerda (27 rem), resumo e QR à direita.

**Estado C: pago (comprovante).** Selo redondo "Pago" em SVG com borda dupla, contorno tracejado e rótulo levemente inclinado, 96 px, em ouro claro (referência Stamp Seal), que carimba uma vez (200 ms; sem animação se o usuário pediu movimento reduzido). Título: "Pagamento confirmado". Apoio: "Seus pedaços já concorrem ao sorteio do prêmio". Cartão em forma de canhoto (referências Admit One e Ticket Confirmation): topo com "Pedido 123", linha de picote tracejada em ouro, depois nome do convidado, pedaços, valor pago em ouro, data e hora de `paidAt` (por exemplo "19 nov 2026, 21:42") e, no fim, o nome do casal. Botões: principal "Ver a festa" (tinta sobre papel claro, não dourado, porque não move dinheiro) e secundário "Escolher mais pedaços". Confete só na primeira confirmação vista na sessão (guardar no `sessionStorage` por id), com os dois dourados oficiais.

**Estado D: expirado.** Selo "Expirado" apagado (borda e texto a 50% de opacidade). Título: "O prazo do PIX acabou". Apoio: "Os pedaços voltaram para a cartela e podem ter sido escolhidos por outra pessoa". Aviso: "Se você pagou nesse intervalo, fale com os noivos" (premissa: o casal decide sobre pagamento tardio, a confirmar). Botão principal "Escolher pedaços de novo" (tinta, 56 px) para a cartela do evento; sem botão dourado.

**Estado E: cancelado.** Como o expirado, sem selo: título "Este pedido foi cancelado", apoio "Você pode escolher outros pedaços quando quiser", botão "Voltar à cartela".

**Estado F: estorno.** Premissa: só vale depois que a API ganhar o status (por exemplo `refunded`). Selo "Devolvido" em linha clara, título "O valor foi devolvido", apoio com a data e "A devolução volta para o banco de onde saiu o PIX", pedaços riscados no cartão e total sem dourado. Sem o status no backend, não construir.

**Estado G: erro.**
- Primeira carga falhou: título "Não conseguimos abrir o seu pedido", frase em português simples (nunca a mensagem crua da API), botão "Tentar de novo" e link "Voltar à festa".
- Falha durante a espera: faixa fina fixa no topo, "Sem conexão, tentando de novo", em seda com texto suave, sem tirar o PIX da tela; o convidado ainda pode copiar o código.
- Pedido inexistente ou id inválido: mesma moldura, título "Não achamos esse pedido", link para a festa. Hoje é um `<p>` solto (`page.tsx` 11 a 17).

**Comportamento.** Polling de 2 s só no estado B e pausado com a aba oculta (`visibilitychange`), refazendo a busca ao voltar; parar de vez em C, D, E e F. Contagem com intervalo próprio de 1 s. Região `aria-live="polite"` anunciando "Pagamento confirmado", "O prazo acabou" e "Código copiado". Um `h1` por estado, com foco nele quando o estado muda. Alvos de toque de 44 px no mínimo. Contraste: papel claro e ouro claro sobre noite dão 11,5:1; o texto suave a 68% sobre seda precisa de conferência (premissa: passa de 4,5:1).

**Impacto na rota irmã.** `e/[slug]/pedido/[id]` passa a enviar o nome do casal e o link da festa; `themeId` deixa de trocar o fundo.

## Perguntas para o cliente

1. Os pedaços aparecem como código de 4 dígitos (`0012`) ou o convidado deve ver outra identificação, como "pedaço 12"? A palavra "número" é proibida, mas o código ainda é o que identifica o pedaço no sorteio.
2. No comprovante pago, o convidado pode ver o nome do prêmio e a data do sorteio? Isso muda o apoio do estado C e o rodapé.
3. Quem decide quando um PIX chega depois do prazo: os noivos conversam com o convidado, ou o sistema confirma sozinho e devolve? Define o texto do estado D e se o estado F entra no lançamento.
