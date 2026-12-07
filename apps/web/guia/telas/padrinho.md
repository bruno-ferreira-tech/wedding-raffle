# Modo padrinho: análise e proposta

Escrito em 19/11/2026. Só análise, nenhum código foi alterado. Os tamanhos de alvo do componente atual são estimativas feitas lendo o CSS, não medidas no navegador.

## O que a tela faz

Existem duas telas de padrinho no projeto, e isso já é um problema (ver adiante).

**A tela analisada: `/padrinho`** (`src/app/padrinho/page.tsx`, `PadrinhoConsole.tsx`, 370 linhas)

1. Login por senha única (`loginPadrinho(password)`, linhas 103 a 121). Não recebe festa nenhuma: a senha vale para a cartela do servidor. Erro 401 vira "Senha incorreta.".
2. Depois de entrar, carrega a cartela inteira (`fetchNumberBoard`, linhas 59 a 84) e mantém atualizada por SSE (`getEventsUrl`, linhas 86 a 101) quando chega `order.reserved`, `sale.completed` ou `sales.updated`.
3. Mostra a grade `BingoBoard` (`src/app/_components/BingoBoard.tsx`), onde o padrinho toca em quantos pedaços quiser. Pedaço reservado ou pago fica desativado.
4. Campo de nome do comprador e resumo "Selecionados (n)" com os 8 primeiros números (linhas 297 a 339).
5. Botão "Marcar n Número(s) como Pago" (linhas 351 a 364) chama `markPaid({ buyerName, numberIds })`. No sucesso: confete, toast, limpa seleção e nome, recarrega a cartela. Erro 401 derruba para o login com "Sessão expirada. Entre novamente.".

**A irmã: `/e/[slug]/padrinho`** (`src/app/e/[slug]/padrinho/EventPadrinhoConsole.tsx`, 381 linhas), que corresponde ao produto real: PIN de 4 dígitos por festa (`verifyPadrinhoPin`, linha 111; erro "PIN de 4 dígitos incorreto.", linha 117), valor por pedaço do casal (`event.ticketPriceCents`, linhas 190 e 284) e "Valor Total em Mãos" (linha 344). Li só por amostragem de busca, não linha a linha. O ideal é a tela nova nascer sobre esta e `/padrinho` virar redirecionamento. Pergunta 1 abaixo.

## Problemas encontrados

### Visual fora do DESIGN.md

* `PadrinhoConsole.tsx:187` e `:266`: `bg-background text-foreground` (tokens do shadcn, claros) em vez do fundo noite #0B1730. Viola "noite em todas as telas". O mesmo vale para `Card` e `bg-secondary/30` (linhas 203, 281, 297) e para as classes `wedding-card`, `wedding-button`, `wedding-shimmer` (203, 248, 355), que não pertencem ao sistema `--cg-*`.
* `:248` e `:355`: `wedding-shimmer` é brilho animado no botão; `shadow-md` e `shadow-lg` em botão e cartão contradizem "cartões de interface não têm sombra" (DESIGN.md, Elevation).
* `:191` a `:194` e `:269` a `:272`: selo em pílula com bolinha pulsando ("Modo Padrinho"). Pílula só é permitida para amostras de tecido; é enfeite sem função.
* `:218`, `:309`, `:330`: rótulos em caixa alta com espaçamento (`uppercase tracking-wider`), proibido no DESIGN.md (SD4).
* `:195`, `:205`, `:273`, `:283`: títulos com `font-bold`. Bodoni é peso 400; o tamanho dá a ênfase.
* `:231`: `font-mono` e tracking largo no campo de senha; a regra é Hanken Grotesk com algarismos tabulares.
* `:254`, `:361`: ícone dentro do rótulo do botão com `mr-2`. O botão principal do sistema é só texto, com canhoto.
* O botão principal usa a cor `primary` do tema (azul royal), não o dourado. Pelo contrato, ação principal e dinheiro são dourado (ouro claro sobre noite).
* `BingoBoard.tsx` e `bingo-board.module.css:95` a `:141`: células brancas com borda bege `#d6d2c8` (resto de um tema anterior), selecionado em `var(--primary)` com sombra azul `rgba(29,63,207,.4)` (brilho colorido, rejeitado) e hover com `translateY(-1px)` e sombra, sem sentido em celular.

### Vocabulário

* "Número" no lugar de "pedaço": linhas 127, 146, 331, 334, 363 e no `BingoBoard` (aria label nas linhas 84 a 92, "Cartela de números do sorteio" na linha 68).
* "Bilhetes": linha 194. O termo correto é "pedaço".
* A palavra proibida "rifa" não aparece nos arquivos desta tela.
* Títulos "Acesso do Padrinho" (196), "Entrar na Cartela" (205), "Registrar Venda em Mãos" (273) têm tom de sistema, não o convite com humor leve do PRODUCT.md.
* O toast da linha 158 usa travessão (`— ${name}`), contra a regra de pontuação.
* "Marcar n Número(s) como Pago" (363): "(s)" é gambiarra de plural e o texto não diz o que aconteceu de verdade (o padrinho recebeu o dinheiro).

### Hierarquia

* A cartela inteira vem antes do nome e do botão. No celular o padrinho rola uma grade enorme e depois rola de volta para saber quanto cobrar. O total em reais não existe nesta tela (a irmã tem): ele faz a conta de cabeça num salão barulhento.
* A seleção ("Selecionados") fica abaixo da grade (328 a 339). O nome é obrigatório, mas só reclama depois do toque (141 a 148).
* Dois cartões aninhados (Card, depois caixa `bg-secondary/30`) para uma tarefa de três passos.

### Estados faltando ou fracos

* **Carregando:** só o texto "Carregando cartela…" (`BingoBoard.tsx:35`). Sem esqueleto.
* **Vazio:** nada trata cartela sem pedaços livres (tudo vendido). O contador "n livres" só existe na barra (`BingoBoard.tsx:61`).
* **Erro de rede:** "Não foi possível carregar a cartela." (76) cai no mesmo `error` do formulário; a grade segue em "carregando" sem botão de tentar de novo.
* **SSE caído:** o `EventSource` não tem `onerror` (86 a 101). Se a conexão cair, o padrinho vende em cima de cartela velha, sem aviso.
* **Concorrência:** quando o convidado paga o mesmo pedaço pelo PIX, ele some da seleção em silêncio (62 a 67). O botão passa de "3" para "2" sem explicação.
* **PIN errado e bloqueio:** a tela usa senha única; não há contagem de tentativas nem bloqueio, nem na tela irmã (111 a 117). Se a API limitar tentativas, a mensagem real cai no `err.message` genérico (112 a 118).
* **Sessão expirada na venda:** volta ao login sem recuperar nome nem seleção da vista (165 a 167).
* **Pós venda:** confete e toast são a única confirmação. Somem em segundos e, no barulho, o padrinho não tem prova de que entrou. Falta recibo na tela e "desfazer".
* **Sem histórico:** não há "o que eu já registrei hoje" nem total recebido.

### Acessibilidade e uso com uma mão

* Alvos: grade de 10 colunas no celular (`bingo-board.module.css:73` a `:78`). Em 375 px, com margens da página e do cartão, cada pedaço fica com cerca de 28 a 30 px (estimativa). O mínimo do sistema é 44 px (`--cg-alvo: 2.75rem`, `styles/design-system.css:48`). Fonte de 0,7 a 0,825 rem (`:104`) é pequena para luz baixa.
* Gap de 0,35 rem entre pedaços: toque errado é provável, e não há como conferir antes de confirmar.
* O botão de confirmar fica ao fim de uma rolagem longa. O polegar da mão livre não alcança.
* Contraste: apoio em `text-xs` e `text-muted-foreground` (206, 218, 330). Sobre a noite precisa passar a papel claro a 68% e a no mínimo 14 px.
* Estado do pedaço só por cor (azul selecionado, cinza tomado). Falta marca de forma (check, traço) para daltônicos e luz de pista.
* `autoFocus` no campo de senha (230) abre o teclado antes de a pessoa ver a tela. Faltam `inputMode="numeric"` para PIN, `enterKeyHint="done"` e `autoCapitalize="words"` no nome.
* Sem `aria-live`: erro e confirmação não são anunciados.
* Confete e `animate-pulse` não respeitam `prefers-reduced-motion`.
* Não há botão "Sair" em `/padrinho` (a irmã tem, linha 296). Celular emprestado fica logado.

## Referências

Busca direta em 21st.dev (termos: pin, otp, keypad, pos, checkout, seat, ticket, confetti, payment). As cinco páginas responderam HTTP 200 e as cinco prévias foram baixadas e vistas. As buscas "pos", "number grid" e "number pad" não retornaram itens. Vi só as prévias, não o código dos componentes.

| Nome | URL do componente | URL da prévia | O que traz |
|---|---|---|---|
| Keypad (f0rextasy) | https://21st.dev/@f0rextasy/components/keypad | https://cdn.21st.dev/user_registry_f0rextasy_1791204275988/keypad/default/preview.1793121780559.png | Teclado numérico de PIN com 4 caixas de leitura, teclas grandes, "limpar" e "entrar" separados: base do PIN do padrinho, a traduzir para a paleta noite. |
| OTP Input (ddoemonn) | https://21st.dev/@ddoemonn/components/otp-input | https://cdn.21st.dev/ddoemonn/otp-input/default/preview.1785473777969-dc36ac48-44b8-4fd6-bc72-4f24cb9d80cd.png | Caixas grandes de borda forte com mensagem de estado logo abaixo ("aceito"): como o PIN vira confirmação visível sem texto longo. |
| Seat Selection (lavikatiyar) | https://21st.dev/@lavikatiyar/components/seat-selection | https://cdn.21st.dev/lavikatiyar/seat-selection/default/preview.1758160983442.png | Grade agrupada por fileira com rótulo nas laterais e preço no título do grupo: modelo para faixas de 10 pedaços e achar um pedaço sem rolar tudo. |
| Money Input (kuratlielia) | https://21st.dev/@kuratlielia/components/money-input | https://cdn.21st.dev/user_registry_kuratlielia_1790903117010/money-input/default/preview.1792519280773.webp | Valor em corpo grande com atalhos "+5, +10, +20" em pílulas abaixo: molde para o total em reais e para os atalhos de quantidade (+1, +2, +5 pedaços). |
| Ticket Confirmation Card (ravikatiyar162) | https://21st.dev/@ravikatiyar162/components/ticket-confirmation-card | https://cdn.21st.dev/ravikatiyar162/ticket-confirmation-card/default/preview.1756477522559.png | Recibo com marca de confirmado, picote tracejado, valor em destaque e dados do comprador: casa com o canhoto dourado do DESIGN.md e serve de prova de que o registro entrou. |

Descartada: Checkout Till (https://21st.dev/@aadilghani1/components/checkout-till), caixa registradora em 3D isométrico. Boa ideia de PDV, mas é 3D desenhado em código, rejeitado pelo cliente.

As prévias vêm em fundo claro ou preto puro, fora da paleta. Valem pela estrutura, não pela cor.

## Proposta

Princípio: uma venda são três toques grandes (quantos pedaços, quem pagou, recebi o dinheiro) e o total em reais sempre visível. A cartela completa deixa de ser a tela inicial.

**Convenções gerais.** Fundo #0B1730. Superfícies #14254D com borda de 1 px `--cg-linha`, cantos de 10 px (campos e botões, como no cadastro aprovado). Texto papel claro, apoio a 68%. Dourado só no valor em reais e no botão principal. Títulos Bodoni Moda 400, todo o resto Hanken Grotesk com algarismos tabulares. Campos de 16 px, rótulos de 14 px no mínimo. Sem sombra, sem brilho, sem vidro. Ações principais na metade de baixo da tela. Alvo mínimo 56 px (acima dos 44 do sistema, por causa da mão ocupada e da luz baixa), 8 px entre alvos. Cabeçalho de 56 px: nome do casal em Bodoni 20 px à esquerda; à direita o indicador "ao vivo" (ponto ouro claro cheio) ou "reconectando" (ponto vazado) e o botão "Sair" de 56 por 56.

### Passo 0. Entrada com PIN
* Título "Modo padrinho" (Bodoni 32 px), uma linha "Digite o PIN que os noivos passaram." (16 px) e o nome da festa.
* Quatro caixas de 64 por 72 px, 12 px de espaço, mostrando pontos, com botão "ver" de 56 px ao lado.
* Teclado numérico próprio fixo no rodapé: 3 colunas, teclas de 72 px de altura, 8 px de gap, "apagar" à esquerda do 0. Confirma sozinho no quarto dígito, então não existe o toque extra de "entrar". O teclado do sistema não abre e não cobre a tela.
* PIN errado: borda das caixas em erro claro #F2A58E e mensagem "PIN errado. Faltam 2 tentativas." (14 px); caixas zeradas. Tremor curto só sem movimento reduzido.
* Bloqueio (premissa: a API vai limitar tentativas, hoje não há contrato): após 3 erros, teclado desativado, "Tente de novo em 0:30" e "Peça o PIN aos noivos".
* Verificando: anel de progresso de 24 px no lugar do quarto ponto, teclado desativado.

### Passo 1. Quantos pedaços (tela principal)
* Topo: valor de cada pedaço, escolhido pelo casal, ex. "R$ 20 cada", em ouro claro 16 px.
* Centro: a quantidade em corpo gigante (Hanken 600, 96 px), com botões de menos e mais de 88 por 88 px de cada lado. Abaixo, atalhos "+1", "+2", "+5" em pílulas de 56 px de altura por 88 de largura.
* Logo abaixo, o total em reais ("R$ 60") em Bodoni 40 px, ouro claro: o único dourado grande da tela.
* Linha de apoio "restam 42 pedaços" (14 px). O botão de mais para no limite de livres.
* Rodapé fixo (72 px mais área segura): botão principal ouro claro com texto tinta "Continuar" e, à direita, separado por picote tracejado dourado, o canhoto "3 pedaços" (formato do DESIGN.md).
* Acima do botão, link de 56 px: "Escolher os pedaços na cartela". Por padrão o sistema entrega os próximos livres (premissa dependente da API, pergunta 2).
* Vazio: com tudo vendido, o seletor dá lugar a "Todos os pedaços foram vendidos." (Bodoni 28 px) e o botão fica desativado.

### Passo 1b. Escolher na cartela (folha que sobe do rodapé, 85% da altura)
* Grade de 5 colunas, cada pedaço com 60 por 56 px e gap de 8 px. Conta: 335 px úteis (375 menos margens de 20), menos 4 gaps de 8, dividido por 5, dá 60 px. Número em 18 px tabular.
* Agrupada em faixas de 10 com título "0001 a 0010" (referência Seat Selection). Cabeçalho fixo da folha com campo "Buscar pedaço" (numérico, 56 px) para pular direto a um número.
* Estados que não dependem só de cor: livre (borda linha), selecionado (fundo ouro claro, texto tinta, check no canto), vendido (traço diagonal e texto a 40%), reservado (borda tracejada; para leitor de tela "em pagamento"). Toque num vendido mostra "Já vendido" em linha de 14 px, sem alerta.
* Rodapé fixo da folha: "3 pedaços, R$ 60" e botão "Pronto" de 56 px.
* Carregando: esqueleto com blocos de 60 por 56. Erro: "Não deu para abrir a cartela." com botão "Tentar de novo" de 56 px.
* Pedaço pago por PIX durante a escolha: vira "vendido" e uma linha no topo avisa "O pedaço 0042 acabou de ser vendido e saiu da sua escolha." (`aria-live="polite"`).

### Passo 2. Quem pagou
* Título "Quem está pagando?" (Bodoni 32 px). Resumo no topo "3 pedaços, R$ 60" em ouro claro.
* Um campo de nome de 56 px, 16 px, `autoCapitalize="words"`, `enterKeyHint="done"`, com foco automático só aqui. Abaixo, "Últimos compradores" em pílulas de 48 px com os 3 últimos nomes.
* Botão principal ouro claro acima do teclado: "Recebi o dinheiro", canhoto "R$ 60". Desativado com nome vazio, e a razão aparece em 14 px ("Falta o nome") antes do toque, não depois.

### Passo 3. Confirmação
* Ao tocar, o botão vira anel de 24 px com "Registrando…" e trava tudo.
* Sucesso: cartão de recibo em tela cheia por até 5 segundos (referência Ticket Confirmation Card): check de 72 px em ouro claro, "Registrado!" (Bodoni 32 px), nome, pedaços em 20 px ("0042, 0043, 0044"), valor e hora. Sem confete por padrão e sem brilho. Dois botões de 56 px: "Nova venda" (ouro claro) e "Desfazer" (borda linha, vale 60 segundos, pergunta 3).
* Erros:
  * pedaço virou vendido no meio: volta ao 1b com a seleção já corrigida e o aviso acima;
  * sem rede: "Sem conexão. Nada foi registrado." com "Tentar de novo"; nome e pedaços ficam guardados;
  * sessão expirada: o PIN reaparece e a venda continua depois de redigitar.

### Histórico
Duas abas fixas na base, de 56 px: "Vender" e "Hoje". "Hoje" lista em linhas de 64 px nome, pedaços, valor e hora das vendas deste padrinho, com o total recebido em ouro claro no topo (Bodoni 32 px). Vazio: "Nenhuma venda ainda. Boa festa!".

### Estados gerais
* Carregando a página: nome do casal e esqueleto do seletor, sem spinner solto.
* SSE caído ou offline: faixa de 40 px sob o cabeçalho, "Reconectando…", e a confirmação do passo 2 fica bloqueada até voltar.
* Movimento reduzido: sem tremor, sem animação de contagem.
* Leitor de tela: "Pedaço 0042, livre" (ou vendido, em pagamento); erros com `role="alert"`; total anunciado quando a quantidade muda.

## Perguntas para o cliente

1. Posso unir `/padrinho` (senha única, sem festa) e `/e/[slug]/padrinho` (PIN por festa) numa tela só, a do slug, deixando a antiga como redirecionamento? Assumi que sim.
2. O padrinho precisa escolher quais pedaços o convidado leva, ou basta a quantidade e o sistema entrega os próximos livres? Assumi quantidade como padrão e cartela como opção; isso pode exigir rota nova na API.
3. O padrinho pode desfazer um registro errado por 60 segundos, ou só os noivos corrigem depois? Assumi desfazer, o que também pede suporte da API.
