# Telão da festa: análise e proposta

Arquivos analisados: `src/app/telao/page.tsx`, `src/app/telao/Telao.tsx` (477 linhas), `src/app/telao/telao.module.css` (599 linhas), `src/components/ui/number-ticker.tsx`, `src/components/three/confetti-scene.tsx`, `src/lib/api.ts`. Referências internas: `PRODUCT.md`, `DESIGN.md`, `src/app/_acesso/PreviaFesta.tsx`, `src/app/_landing/SecaoTelao.tsx`.
Os números de linha abaixo são os do arquivo real (Telao.tsx começa em `'use client'` na linha 1).

## O que a tela faz

A rota `/telao` renderiza `<Telao />` sem evento (`page.tsx`), então usa o evento padrão da API. O componente aceita `event` opcional (slug, nome do casal, mensagem, prêmios, tema).

Dados: `fetchState` na montagem (l.136) e uma conexão SSE (`EventSource`, l.142) que recarrega o estado a cada `order.reserved`, `sales.updated`, `sale.completed` e `draw.winner`. O estado traz contagens (disponível, reservado, pago), total em centavos, últimas vendas (só `numberId`, `buyerName`, `updatedAt`, `api.ts` l.13 a 17) e resultados de sorteio.

Estados que existem hoje:

| Estado | Como aparece hoje |
|---|---|
| Aguardando | Não existe tela própria. Contadores com "—" e o feed diz "Aguardando as primeiras participações…" (l.339). |
| Vendendo | Grade de 2 colunas: três contadores, total arrecadado, QR code e prêmios à esquerda; feed das últimas 14 vendas à direita (l.275 a 373). |
| Vendas fechadas | Só uma troca de texto no cabeçalho, "Pausado para o sorteio" (l.254). Nenhuma mudança de tela. |
| Sorteio | Camada fixa por cima de tudo, com o prêmio e a contagem 3, 2, 1 (l.384 a 452), disparada só pelo evento `draw.winner`. Não há tela de preparação nem suspense além da contagem. |
| Vencedor | Mesma camada: número do pedaço depois de 3 x 0,9 s, nome após mais 1,6 s, confete em Three.js por 7 s, acorde sintetizado; some sozinha após 9 s (l.116 a 120). |
| Vencedores anteriores | Faixa pequena abaixo do feed (l.359 a 371). |
| Sem conexão | Só o ponto cinza e o texto "Reconectando…" (l.250). Sem aviso grande e sem nova busca. |

## Problemas encontrados

### Fora do DESIGN.md
1. Fundo `#090a14` com vinheta preta de 82% (`telao.module.css` l.10 e 39 a 49) em vez de noite `#0B1730`. Os painéis usam `#0e1020` e `#181b33` (l.188, 197, 358, 470), um quase preto neutro sem relação com a abertura da landing.
2. Temas `rose-gold`, `emerald-brass` e `monochrome-slate` (l.18 a 37) trocam o dourado por rosa e verde. Contradiz "ouro só para dinheiro e venda" e o fundo único azul noite.
3. Texto em `#f3f1ec` creme (l.14) e dourados `#e6c98f` e `#d9b878` (l.2, 3) fora dos tokens (papel claro `#F6F8FB`, ouro claro `#E7CD8C`).
4. Caixa alta com espaçamento entre letras em rótulos: `.live` (l.134 e 135), `.counterLabel` (l.207 e 208), `.prizesTitle`, `.feedTitle`, `.winnerChipLabel`, `.revealPrize` (l.483 e 484, 0,2em). O DESIGN.md proíbe expressamente.
5. Sombras e gradiente em cartões (l.189, 197 e 198, 241, 300, 359, 471 a 474) e brilho dourado no destaque do feed (`feedItemPulse`, l.387) e na reveal (l.473). DESIGN.md: cartões sem sombra, borda de 1 px.
6. Vidro fosco na camada do sorteio: `backdrop-filter: blur(16px)` (l.459 a 461). Rejeitado pelo cliente.
7. Confete em Three.js (`Telao.tsx` l.15, 376 a 382, `confetti-scene.tsx`): é 3D desenhado em código, também rejeitado. Além disso monta um contexto WebGL a cada sorteio.
8. Títulos em Bodoni com peso 700 (l.105, 224, 492, 515); o contrato é 400.
9. Ponto verde `#34d399` com brilho (l.149 e 150): cor e glow fora da paleta.
10. Código morto: `.grain` e `.scanline` com `display:none` (l.51 a 57) e os dois `<div>` no JSX (l.235 a 237).
11. A gravata, ideia central aprovada (landing e `PreviaFesta`), não aparece no telão grande. O telão em miniatura aprovado no cadastro tem nome do casal, gravata encolhendo, total e últimas compras com "N pedaços" e valor; o telão real é uma grade de painéis genérica.

### Palavras proibidas e vocabulário
12. "QR Code da Rifa" (`Telao.tsx` l.303). Palavra proibida, e ainda vai como `alt` para leitores de tela.
13. "escolher seus bilhetes" (l.313) e "Participe pelo Celular" (l.312): usar "pedaços" e a linguagem do corte da gravata.
14. O feed mostra `formatRaffleNumber(numberId)` com 4 dígitos (l.349 a 351), ou seja, o "número", e o rótulo "Últimas participações" (l.336). Deveria ser quantos pedaços e quanto, como na prévia aprovada. Limite de dados: `RecentSale` não traz quantidade nem valor (`api.ts` l.13 a 17). Precisa de ajuste na API ou de agrupar por pedido.
15. Contadores "Disponíveis, Reservados, Confirmados" (l.279 a 281): linguagem de sistema. Para a sala, o que importa é "X de Y pedaços" e o total.
16. Emoji "🎁 Prêmios da Festa" (l.321), glifos ⛶ e ✕ no botão (l.266, 268) e `text-white mr-1` de Tailwind (l.325) misturado ao CSS module.
17. `displayUrl` com domínio fixo `corta-gravata.com` (l.226): premissa minha de que não é o domínio final; confirmar.

### Legibilidade a 10 metros (tela 1920x1080)
Premissa: imagem projetada com cerca de 3 m de largura (1 px ≈ 1,6 mm) e regra prática de que o texto principal precisa de altura de letra maiúscula perto de 1/150 da distância (cerca de 6,5 cm, ou ~40 px de caixa alta, fonte de ~56 px). Não medi o salão; ajuste se a tela for menor.

Os tamanhos máximos em `rem` ficam presos em 1080p:

| Elemento | CSS | Tamanho em 1080p |
|---|---|---|
| Rótulos dos contadores | l.205 | 12,8 px |
| Valor dos contadores | l.215 | 56 px |
| Total arrecadado | l.225 | 76 px |
| Texto do QR | l.272, 279, 287 | 15, 13 e 12 px |
| QR code | l.246 e 247 | 88 px (não escaneia a 10 m) |
| Prêmios | l.305, 322 | 12 e 13,6 px |
| Título do feed | l.340 | 12,8 px |
| Número no feed | l.393 | 24 px |
| Nome no feed | l.400 | 19 px |
| Vencedores anteriores | l.432, 442, 448 | 11, 26 e 15 px |
| Nome do vencedor | l.518 | 64 px |
| Casal no cabeçalho | l.107 | 60 px |

O nome de quem comprou, a informação mais importante e mais emocional, tem 19 px: ilegível além de uns 3 metros. O feed tem `overflow-y: auto` (l.355), ou seja, barra de rolagem numa projeção. `.stage` tem `overflow: hidden` (l.8) e `min-height: 100dvh`: se prêmios e vencedores empurrarem a grade, o corte é silencioso. Cinzas `#9a9db0` e `#b9bccb` (l.363, 117) sobre fundo escuro perdem contraste com luz ambiente; usar papel claro.

### Estados faltando
18. Aguardando com tela própria e chamada para escanear o QR (zero vendas).
19. Vendas fechadas como cena própria: total final, pedaços concorrendo, prêmios, "o corte vai começar".
20. Preparação do sorteio e suspense além do 3, 2, 1.
21. Vários prêmios em sequência: hoje cada um dura 9 s e some (l.120), sem espaço para festa e fotos.
22. Sem conexão com aviso grande e nova tentativa; erro de busca vira "—" silencioso (l.139).
23. Final, com todos os vencedores.
24. Som: `playCelebrationFanfare` cria um `AudioContext` novo a cada chamada e nunca o fecha (l.43 a 67). Navegadores bloqueiam áudio sem gesto, então no telão o som provavelmente falha em silêncio (premissa, não testei). Falta um botão "ativar som" para o operador antes da festa.

### Desempenho por horas
25. `refreshState` é chamado em cada evento, sem agrupar (l.146 a 170): um pico de PIX gera uma rajada de requisições.
26. Quando chega `sale.completed`, a lista é reanimada porque a `key` muda com `updatedAt` (l.343) e `animation: fade-up` roda em todos os itens (l.380). `transition: all` (l.381) e `box-shadow` animado no feed.
27. `NumberTicker` usa `requestAnimationFrame` e `textContent`, o que é bom, mas ignora `prefers-reduced-motion`. O ponto de ao vivo pulsa infinito (l.151), barato; manter só ele como animação contínua.
28. Sem proteção para sessão longa: cursor e botão de tela cheia (l.259) sempre visíveis; sem `Wake Lock` para o notebook não apagar a tela. Não verifiquei se outro arquivo trata isso.
29. A imagem do QR vem de serviço externo, `api.qrserver.com` (l.302): se o wifi do salão cair, o QR some (o fallback só esconde a imagem, l.305 a 307). O QR deveria ser gerado localmente.

## Referências

Fonte: listagens públicas do 21st.dev lidas nesta sessão (buscas: number ticker, countdown, confetti, leaderboard, activity feed, live, roulette; roleta não retornou nada aproveitável). As prévias foram baixadas (HTTP 200) e vistas; todas são em fundo claro ou neutro, então servem como estrutura e movimento, não como aparência. Não abri o código de cada componente.

| Nome | URL da página | URL da prévia | O que traz |
|---|---|---|---|
| Number Flow (soralabs) | https://21st.dev/@soralabs/components/number-flow | https://cdn.21st.dev/user_registry_soralabs_1783519534815/number-flow/default/preview.1789998720770.webp | Total em moeda com cada dígito rolando de forma independente; modelo do "Arrecadado" gigante com o valor girando a cada PIX. |
| Mechanical Odometer (Ciprian Titire) | https://21st.dev/@cipriantitire/components/mechanical-odometer | https://cdn.21st.dev/user_3DuIWz6uPxHXAHzEwH5RnTNedkX/mechanical-odometer/default/preview.1793197394680.png | Colunas de dígitos que giram e travam uma a uma. Não copiar o metal escovado nem os parafusos; levar só a ideia para a roleta do pedaço sorteado (4 dígitos travando em sequência). |
| FlipCountdown (Hossain Jahed) | https://21st.dev/@jahed/components/flip-countdown | https://cdn.21st.dev/easemize/flip-countdown/default/preview.1751900339619.png | Dígitos enormes em placas escuras, um por algarismo, com virada; serve ao 3, 2, 1 e ao contador de pedaços, de forma simples e legível de longe. |
| Activity 4 (7Ovr) | https://21st.dev/@olewandowski1/components/activity-4 | https://cdn.21st.dev/7ovr/activity-4/default/preview.1789980838028-46164ec6-937b-47cd-ad0a-21dbfe976635.png | Linha de atividade com o nome em destaque, informação de apoio em cinza e ponto de "novo". Modelo da linha do PIX: nome grande, "3 pedaços", valor à direita, marca de recém chegado. |
| Leaderboard Podium (Trophy) | https://21st.dev/@trophyso/components/leaderboard-podium | https://cdn.21st.dev/larsen66/leaderboard-podium/default/preview.1779977401977.png | Três colunas de alturas diferentes com nome e valor acima. Serve à cena final dos vencedores de vários prêmios, um degrau por prêmio. |
| Motion Confetti (motion.dev) | https://21st.dev/@motiondotdev/components/motion-confetti | https://cdn.21st.dev/user_2wdgsmfD3BNOOm4oOqUDUS9IXZI/motion-confetti/default/preview.1787261886357.webp | Confete 2D animado por `motion`, sem WebGL. Substitui o `ConfettiScene` do Three.js; trocar as cores vivas da prévia por papel claro, ouro claro e seda. |

## Proposta

Princípios para todas as cenas: fundo noite `#0B1730` liso, sem vinheta preta, vidro nem brilho colorido; texto principal em papel claro `#F6F8FB`; ouro `#C99A3F` e ouro claro `#E7CD8C` só para dinheiro, venda, fita métrica e filete; títulos em Bodoni Moda 400, todo o resto em Hanken Grotesk 600 com algarismos tabulares; rótulos em caixa normal; cantos de 2 px, bordas de 1 px, sem sombra. Margem de 64 px, grade de 8 px.

Tamanhos mínimos em 1920x1080 (a 10 m): título e valor principal 96 px ou mais; nomes de pessoas 56 px; textos de apoio 40 px; nada abaixo de 32 px, nem a URL. Cursor oculto após 3 s parado; botões de tela cheia e de "ativar som" só aparecem ao mexer o mouse.

Cena base (aguardando, vendendo, vendas fechadas): cabeçalho com o casal em Bodoni 64 px e "ao vivo" em 32 px à direita; a gravata deitada (foto real `public/landing/gravata.webp`, a mesma da `PreviaFesta`) com a fita métrica dourada embaixo, como na abertura da landing.

### 1. Aguardando (zero vendas)
- Gravata inteira com 1100 px de largura, fita métrica sem trecho vendido.
- Frase em Bodoni 96 px: "O corte da gravata vai começar." Subfrase 48 px: "Aponte a câmera e escolha seus pedaços."
- QR de 400 px sobre quadro de papel claro (premissa: a câmera de um celular moderno lê a 10 m com módulos desse tamanho; não testei), URL em 40 px.
- Prêmio em 48 px, uma linha: "Prêmio: [nome]".
- Movimento: só o ponto de "ao vivo" pulsa devagar (4 s, opacidade).

### 2. Vendendo
- Esquerda, 60% da largura: total arrecadado em Bodoni, mínimo 200 px, ouro claro, algarismos rolando como no Number Flow; abaixo "412 de 800 pedaços" em 64 px; a gravata encolhendo pela ponta com a fita métrica (o vendido vira tinta com número dourado claro).
- Direita, 40%: QR de 320 px com "Entre pelo celular" em 48 px e URL em 40 px; abaixo o feed com 5 linhas fixas, sem rolagem: nome 56 px, "3 pedaços" 40 px, valor 56 px em ouro claro. Sem número de pedaço.
- PIX novo: a linha entra por cima em 500 ms e a mais antiga sai; a nova fica com filete dourado à esquerda por 3 s; o total rola em 900 ms; a gravata recebe o corte com um filete que acende e apaga. Só `transform` e `opacity`. Se vários PIX chegarem juntos, agrupar a cada 1,5 s.
- Faixa de prêmio embaixo, 40 px, uma linha.
- Reservados (PIX pendente) saem da tela principal; no máximo um texto de 32 px "3 PIX a caminho".

### 3. Vendas fechadas
- A gravata fica parada com o trecho vendido já cortado; total final em 240 px.
- Título em Bodoni 120 px: "Vendas encerradas." Apoio em 56 px: "412 pedaços concorrendo ao prêmio."
- Lista de prêmios, um por linha, 56 px. O QR some, para ninguém tentar comprar.
- Uma única entrada suave; depois, imobilidade.

### 4. Sorteio
- Tela limpa, sem total e sem QR: só o prêmio da vez (Bodoni 96 px) e a roleta.
- Roleta: 4 colunas de dígitos de 360 px de altura, girando rápido e travando da esquerda para a direita a cada 700 ms (ideia do odômetro), no lugar de só 3, 2, 1. O pedaço em papel claro; a fita métrica dourada mantém o filete.
- Antes da roleta, "Sorteando o prêmio 1 de 3" em 56 px. Cada coluna que trava ganha um leve impulso de escala (`transform`), nada piscando.
- Sem blur, sem sombra colorida, sem WebGL.

### 5. Vencedor
- Nome do vencedor em Bodoni 220 px (quebra em duas linhas para nomes longos, nunca reticências), abaixo "pedaço 0123" em 96 px e o prêmio em 64 px.
- Confete 2D (Motion Confetti) em papel claro, ouro claro e seda, 6 s, uma salva só.
- Permanece até o operador avançar (ou 60 s, o que vier primeiro); hoje some em 9 s. Em vários prêmios, mostrar "Prêmio 2 de 3" em 48 px e, depois do último, a cena final.
- Som opcional, ativado por clique antes da festa.

### 6. Final
- Pódio simples, uma coluna por prêmio (referência Leaderboard Podium): prêmio 48 px, nome 72 px, pedaço 48 px; total arrecadado em ouro claro 120 px; "Obrigado" em Bodoni 96 px.

### 7. Sem conexão e erro
- Faixa fixa no topo, 56 px, em seda: "Sem conexão, tentando de novo." Os números ficam com o último valor conhecido e um selo "dados de 14:32". Nunca "—".
- Nova busca a cada 5 s com espera crescente; recarregar o estado ao reconectar.

### Ajustes técnicos que a proposta implica (sem código)
- API: enviar quantidade de pedaços e valor por compra em `recentSales`, ou agrupar por pedido.
- QR code gerado localmente.
- Agrupar as chamadas de `refreshState` com uma espera curta.
- Remover o Three.js do telão; confete 2D.
- Respeitar `prefers-reduced-motion`; `Wake Lock` durante a festa.
- Remover os temas rosa e verde do telão, ou limitar o tema ao nome do casal.
- Botão discreto "ativar som", porque o navegador bloqueia áudio sem clique.

## Perguntas para o cliente

1. O telão mostra o nome como o convidado digitou, ou só primeiro nome e inicial do sobrenome (ex.: "Beatriz S.")? Isso protege a privacidade num salão cheio.
2. O vencedor fica na tela até alguém do casal ou do cerimonial avançar, ou prefere tempo fixo por prêmio? E quem aciona o sorteio, o painel dos noivos no celular?
3. Querem som de comemoração no sorteio? Se sim, o operador precisa tocar uma vez na tela antes da festa para o navegador liberar o áudio.
