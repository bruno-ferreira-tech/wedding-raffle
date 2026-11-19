# Painel dos noivos

Análise em 19/11/2026. Telas: `/dashboard`, `/dashboard/configurar`, `/dashboard/sorteio`. Nenhum código foi alterado.

## O que a tela faz

**`/dashboard` (src/app/dashboard/page.tsx, 875 linhas)**
- Carrega usuário, evento, saldo e saques (linhas 73 a 121). Se o casal não tem evento, cria um sozinho com valor R$ 20, 1000 pedaços e PIN 1234 (linhas 78 a 93).
- Cabeçalho com saudação, "Sair", atalhos para configurar e para o sorteio (203 a 267).
- Três cartões de dinheiro: saldo disponível com botão de saque (277 a 315), arrecadação bruta, taxa e líquido (318 a 361), total já transferido e chave PIX (364 a 390).
- Prêmios cadastrados, valor, tamanho e estado das vendas (394 a 486).
- Três links copiáveis: página dos convidados, telão, modo padrinho (489 a 621).
- Histórico de saques em tabela (624 a 673).
- Janela de saque PIX: tipo e chave, valor ou "sacar tudo", resumo (676 a 871).

**`/dashboard/configurar` (583 linhas)**
- Formulário único: nomes, data, título, mensagem de boas-vindas (238 a 308); explicação do telão e `LiveTelaoPreview` (311 a 364); 4 temas de cor (367 a 416, dados em 42 a 75); valor, total (desativado) e PIN dos padrinhos (419 a 476); lista de prêmios (479 a 525); tipo e chave PIX (528 a 578). Dois botões de salvar (216 e 569).

**`/dashboard/sorteio` (408 linhas)**
- Passo 1: travar ou reabrir vendas (183 a 227). Passo 2: escolher o prêmio e sortear, com confete e destaque do último ganhador (230 a 346). Passo 3: tabela de vencedores (349 a 403). Dados vêm de uma única leitura, sem atualização automática (57 a 82).

**Componente importado:** `src/components/wedding/live-telao-preview.tsx`, um telão falso com R$ 3.850 fixo e botão "Simular PIX no Telão", que usa GSAP.

## Problemas encontrados

**Visual fora do DESIGN.md**
1. Fundo claro de página em todas as três telas: `bg-[#f3f1ec]` (dashboard 202, configurar 204, sorteio 141). É o creme que o DESIGN.md rejeita e que o cliente vetou. Falta o azul noite.
2. Vidro fosco no cabeçalho (`backdrop-blur-md`: dashboard 203, configurar 205, sorteio 142) e na janela de saque (`backdrop-blur-sm`, 679). Rejeitado pelo cliente.
3. Sombras pesadas em cartões (278, 319, 365, 415 e outros), contra a regra "cartões sem sombra, borda de 1 px". Botões com sombra interna brilhante (260, 306, 855).
4. Azul `#1d3fcf` e verde e vermelho como acento (dashboard 242, 398, 428, 451; sorteio 311). Quase não existe dourado para dinheiro. Botões em pílula (`rounded-full`) em vez de 2 px ou 10 px.
5. Fontes: `font-heading`, `wedding-numeral` e `font-mono` (dashboard 245, 288, 520; sorteio 332). Não confirmei se essas classes apontam para Bodoni Moda e Hanken Grotesk; verificar o mapeamento.
6. Rótulos em caixa alta espaçada, proibidos pelo DESIGN.md: `uppercase tracking-wider` em dashboard 242, 281, 321, 367, 428, 636; configurar 250, 265, 294; sorteio 248, 262, 338, 373. Botões em caixa alta em sorteio 209 e 219.
7. Emojis na interface: dashboard 503, 544, 585; configurar 351 a 353; sorteio 117 e 312.
8. `LiveTelaoPreview` não é o telão aprovado: fundo marrom `#171513`, dourado `#b89047`, ícone de chama, valor inventado, textos como "Salão Nobre" e "Feed da Pista" (arquivo inteiro, 51 a 139). Já existe `PreviaFesta.tsx` com a gravata real encolhendo, que é a peça aprovada.
9. Os 4 temas de festa em paletas claras (configurar 42 a 75, 367 a 416) disputam com a regra "azul noite em todas as telas". Se o tema só vale para a página dos convidados, a tela precisa dizer isso.

**Palavras proibidas**
10. "rifa": dashboard 249, 258 ("Configurar Rifa"), 393, 403, 450, 474, 493, 519 ("Página da Rifa"), 528 ("Abrir Rifa"); configurar 243, 287, 418; sorteio 359. Trocar por "o corte da gravata" ou "a festa".
11. "número" e "bilhete": dashboard 442 e 446 ("bilhete"); configurar 423, 431, 445 ("Valor por Número", "Total de Números na Cartela"); sorteio 188, 200, 316, 333, 376. O termo certo é "pedaço". Também "cotas" no telão falso (114).
12. Tom de panfleto: "Sortear Agora!" (sorteio 305) e "prêmios incríveis" (configurar 301).

**Hierarquia confusa**
13. Na visão geral, o primeiro botão cheio é "Sorteio ao Vivo" (260), que só vale no dia da festa. O que o casal faz primeiro (cadastrar a chave PIX, copiar o link, ver as vendas) não tem destaque. Pedaços vendidos e andamento da gravata não aparecem em lugar nenhum.
14. A API já entrega `counts` (disponível, reservado, pago) e `arrecadadoCents` (api.ts 20 a 30), mas o painel não mostra. O casal não vê a venda acontecer.
15. Os três links (489 a 621) são três cartões iguais. O link dos convidados é o que o casal precisa compartilhar já; os do telão e do padrinho são para o dia.
16. Configurar tem 5 blocos longos e dois botões "Salvar" iguais; mistura o que muda sempre (prêmios) com o que não deveria mudar depois da primeira venda (valor e tamanho).
17. Sorteio: o botão de travar vendas é vermelho de perigo (216), mas travar é reversível; o que de fato não desfaz, "Sortear Agora!" (298), é preto comum e sem confirmação.

**Estados faltando**
18. Se o carregamento falha, aparece um alerta mas os cartões mostram "R$ 0,00" como se fosse verdade (289 a 296, 330, 351, 371). Para dinheiro isso engana. Não há "tentar de novo".
19. Evento criado sozinho, sem avisar o casal, com PIN "1234" (dashboard 81 a 88; configurar 93, 119, 178). PIN previsível protege dinheiro vivo; se a criação falha, o erro só vai para `console.error` (91).
20. Sem atualização ao vivo na visão geral e no sorteio, num produto que se vende como "ao vivo".
21. Estados vazios são frases soltas, sem ação (dashboard 629; sorteio 366).
22. Esqueletos de carregamento sem relação com o layout final (dashboard 180 a 192; configurar 195 a 199; sorteio 128 a 133). Em configurar o erro não oferece tentar de novo.
23. Sem aviso ao sair de configurar com alterações não salvas.

**Acessibilidade**
24. A janela de saque é um `div` sem `role="dialog"`, `aria-modal`, rótulo, captura de foco nem Esc (678 a 689). O botão fechar não tem nome acessível (704).
25. Os cartões de tema são `div` clicáveis, sem teclado nem `role="radio"` (configurar 386 a 394). Os botões de copiar link são só ícone, sem nome (505, 546, 587). O `select` de tipo de chave não tem rótulo visível ligado (dashboard 742; configurar 540).
26. Textos de 11 a 12 px em cinza médio sobre branco (357, 403, 629) e `#1d3fcf` sobre âmbar (sorteio 311) tendem a ficar abaixo de 4,5:1. Premissa minha: não medi; medir no tema novo.
27. `<label>` sem `htmlFor` no sorteio (248). Erro de saque só em toast, que some.
28. Animações (`motion`, `NumberTicker`, GSAP no telão falso) sem tratamento visível de `prefers-reduced-motion`; não encontrei no código lido.

**Celular**
29. Tabelas com rolagem lateral (dashboard 633 a 669; sorteio 370). Cinco colunas de saques ficam ilegíveis em 375 px.
30. Alvos de toque pequenos: copiar link 32 px (508), botões "sm" de 36 px, fechar 32 px (704). O DESIGN.md pede 44 px.
31. O cabeçalho esconde nome e etiqueta em telas pequenas (209, 215) e não há navegação entre visão geral, configurar e sorteio além de botões soltos.

**Afirmações a conferir com o negócio (premissas):** "Transferência gratuita e imediata" (700, 824) e "Livre de taxas adicionais" (301) são promessas sobre o provedor de PIX; não consegui verificar no código se são verdadeiras. A taxa de 4,9% aparece como "Taxa da Plataforma" (337), coerente com o PRODUCT.md.

## Referências

Fonte: listagens públicas do 21st.dev (buscas "dashboard", "wallet", "stats", "payout"), lidas em 19/11/2026. As URLs de prévia foram extraídas do HTML das listagens. Não abri nem baixei as imagens; a escolha foi feita pelo nome, descrição e etiquetas de cada página, então convém olhar as prévias antes de decidir. A busca "payout" não trouxe componentes próprios.

| Nome | URL | URL da prévia | O que traz |
|---|---|---|---|
| Financial Dashboard (Ravi Katiyar) | https://21st.dev/@ravikatiyar162/components/financial-dashboard | https://cdn.21st.dev/ravikatiyar162/financial-dashboard/default/preview.1759039352150.png | Tela central com ações rápidas e movimentos recentes: modelo para o topo do painel (sacar, copiar link) e a lista de PIX recebidos. |
| Wallet Card 2 (Berat Berkay Gökdemir) | https://21st.dev/@beratberkayg/components/wallet-card-2 | https://cdn.21st.dev/beratberkayg/wallet-card-2/default/preview.1755113671416.png | Cartão de saldo com ação de depósito: base do cartão "Disponível para sacar" com o botão dourado de saque. |
| Wallet Card (Sidiora Labs) | https://21st.dev/@sidiora-labs/components/wallet-card | https://cdn.21st.dev/sidiora-labs/wallet-card/default/preview.1792636782807-11dda76c-91b7-45e9-a797-fad173ad662a.png | Segundo desenho de carteira, para comparar a hierarquia valor grande e ação logo abaixo. |
| Stat Card (Aadi, chatcn) | https://21st.dev/@aadixc0de/components/stat-card | https://cdn.21st.dev/aadixc0de/stat-card/default/preview.1794444895137-810feb9e-0cf8-47cc-a17f-7a37675332d5.png | Valor com unidade, variação e minigráfico: formato dos números de apoio (pedaços vendidos, ritmo de vendas). |
| Finance Bento (Vasnev.art) | https://21st.dev/@romanvasnev/components/finance-bento | https://cdn.21st.dev/romanvasnev/finance-bento/default/preview.1792655549506-cff3770d-13a1-4e1c-9bc0-a9e0fd893d87.png | Grade em blocos de tamanhos diferentes, sem biblioteca de gráfico: composição da visão geral. |
| Financial Bento Grid (uiable) | https://21st.dev/@uiable/components/block-bento-5 | https://cdn.21st.dev/uiable/block-bento-5/default/preview.1790226284097-8ea0975a-1212-4263-a619-9a8747b3377d.png | Bento com lista de contas, gráfico de área e ações rápidas: lista de compras recentes ao lado de um gráfico de vendas. |

Cuidado: várias prévias podem vir em fundo claro ou vítreo; usar só a estrutura e refazer a pele com os tokens da noite.

## Proposta

Princípio: o painel é a mesa de controle da festa. A gravata (peça aprovada) é o objeto central e mostra o andamento; o dinheiro vem ao lado; o resto é consulta. Fundo `#0B1730` nas três telas. Superfícies em azul seda (`#14254d`, como em acesso.module.css), borda de 1 px, cantos de 6 px em cartões e 10 px em campos e botões, sem sombra e sem desfoque. Dourado só no valor arrecadado, no saldo e no botão principal.

**Estrutura comum.** Barra de topo de 64 px com marca, nome do casal e "Sair". Navegação em três abas: "Visão geral", "A festa" (hoje configurar), "Sorteio". No celular a navegação vira barra fixa embaixo, três itens de 56 px, e o topo fica só com marca e sair. Conteúdo em até 76 rem, margens de 1,25 rem no celular e 3 rem a partir de 40 rem. Reaproveitar a casca de `Moldura.tsx` (barra e tokens remapeados).

**1. Visão geral, blocos em ordem**
1. **Faixa de próximo passo (56 a 72 px).** Só aparece quando falta algo: "Cadastre a chave PIX para poder sacar" ou "Compartilhe o link com os convidados". Some quando tudo está feito. É a resposta ao que o casal faz primeiro.
2. **Bloco principal em duas colunas (a partir de 64 rem; no celular empilha).**
   - Esquerda, 60%: telão em miniatura baseado em `PreviaFesta.tsx`, com dados reais (nome do casal, pedaços vendidos, total, últimas compras), atualizado a cada 5 s. A gravata encolhe conforme vende. Legenda "É isto que os convidados veem no telão". Botão secundário "Abrir o telão" embaixo.
   - Direita, 40%: cartão de saldo. Título "Disponível para sacar", valor em Bodoni de 3 rem em ouro-claro, botão principal dourado "Sacar por PIX" de 56 px, com a chave mascarada no canhoto tracejado ("chave final 4821"). Abaixo, três linhas pequenas: arrecadado, taxa de 4,9%, já sacado.
3. **Fita métrica de vendas (40 px):** pedaços vendidos, reservados e livres, com o valor do pedaço. É a assinatura do produto e o único gráfico necessário.
4. **Links da festa em uma lista, não três cartões:** três linhas de 64 px: "Para os convidados" (copiar com 44 px e compartilhar no WhatsApp), "Para o telão", "Para os padrinhos". O dos convidados vem primeiro, com borda dourada fina; os outros ficam neutros.
5. **Últimos PIX recebidos:** 5 itens (nome, pedaços, valor em ouro). Vazio: "Ainda não chegou nenhum PIX. Copie o link e mande para a família." com botão de copiar.
6. **Prêmio do sorteio:** uma linha com o nome e "Editar na festa". Sem repetir a lista inteira.
7. **Saques:** no celular, cartões (data, valor, status, chave mascarada); no computador, tabela. Código do PIX só em detalhe expandido.

O atalho do sorteio sai do topo da visão geral e vira a terceira aba. Quando chegar a data da festa, a faixa de próximo passo muda para "Hoje é o dia: abrir o sorteio".

**2. A festa (configurar)**
- Duas colunas no computador: formulário à esquerda (27 rem, campos de 48 px como nas telas de acesso) e a prévia do telão à direita, fixa (`position: sticky`), refletindo nome, valor e prêmio enquanto o casal digita. O `LiveTelaoPreview` sai; entra o mesmo componente da visão geral.
- Quatro grupos em ordem de uso: "Vocês" (nomes, data, mensagem), "Chave PIX" (primeiro, porque destrava o saque), "O corte da gravata" (valor do pedaço, tamanho, PIN dos padrinhos), "Prêmio".
- Valor do pedaço e tamanho viram só leitura depois da primeira venda, com a frase "Já há pedaços vendidos, por isso não dá mais para mudar".
- Um único botão "Salvar", fixo no rodapé no celular (56 px), com aviso de alterações não salvas.
- Temas de cor: retirar da tela até o cliente decidir (pergunta 1).
- PIN: gerado aleatório de 4 dígitos na criação e mostrado uma vez, em vez de "1234".

**3. Sorteio**
- Uma coluna de 40 rem e três passos com o componente `Passos` das telas de acesso (aqui são passos de verdade, então a numeração cabe).
- Passo 1, "Fechar as vendas": contagem de pedaços pagos e botão neutro (não vermelho); a confirmação diz o que acontece e que dá para reabrir.
- Passo 2, "Sortear": chips dos prêmios cadastrados (alvo de 44 px) e botão dourado de 56 px com o nome do prêmio. Pede confirmação antes, porque não desfaz. O resultado ocupa o cartão: nome do ganhador em Bodoni de 3 rem, pedaço e prêmio.
- Passo 3: ganhadores em cartões, sem tabela.
- Atualização automática a cada 5 s da contagem de pagos.

**Janela de saque.** Folha que sobe de baixo no celular (largura total) e janela centrada de 28 rem no computador, com `role="dialog"`, foco preso, Esc fecha, botão fechar de 44 px com nome acessível. Valor com atalho "Sacar tudo", chave PIX já preenchida e mascarada, resumo antes de confirmar. Depois do envio, estado de sucesso com valor e chave, não só um toast. Sem fundo desfocado; escurecimento sólido a 60%.

**Estados.** Carregando: esqueletos nas formas finais (telão 60%, saldo 40%) em tons de seda. Erro: o bloco de dinheiro diz "não consegui carregar" com "Tentar de novo", nunca R$ 0,00. Vazio: texto de convite com ação. Movimento reduzido: telão e gravata sem animação.

**Celular (375 px).** Ordem: faixa de próximo passo, saldo e saque, telão em miniatura (220 px de altura, gravata inteira e centrada), fita métrica, links, últimos PIX, saques. Margens de 20 px, alvos de 44 px ou mais, sem rolagem lateral, tabelas viram cartões. Até o botão de saque, uma tela e meia.

## Perguntas para o cliente

1. **O tema de cor da festa (4 paletas hoje) continua?** Se ele muda só a página dos convidados e o telão, mantemos como escolha dentro de "A festa", mostrada na prévia; se o produto é sempre azul noite e dourado, removemos a escolha.
2. **O saque tem alguma trava?** Por exemplo, valor mínimo ou só depois da festa. Hoje o código deixa sacar qualquer saldo a qualquer hora, e o texto promete "gratuito e imediato". Preciso saber se isso é verdade antes de repetir a promessa.
3. **O sorteio deve aparecer também no telão do salão?** Em tela cheia, com suspense antes do nome do ganhador. Isso muda o telão público, não só o painel.
