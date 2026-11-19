# Especificação: abertura da landing

Fase 3 da `guia-frontend`. Receita para construir a primeira tela sem perguntar nada. Fontes: `guia/briefing.md`, `guia/material.md`, `DESIGN.md`.

Estado: **escrita em 18/11/2026, aguardando aceite do usuário.**

## 1. A peça

Só a primeira tela da landing nova, numa rota de comparação (`/abertura-mesa`), sem mexer em `/` nem em `/nova`. Ela termina numa saída curta na rolagem (100svh); as seções seguintes ficam para depois.

## 2. A marca

Corta-Gravata: rifa de casamento no PIX. Cada pedaço da gravata do noivo tem um valor escolhido pelo casal; os convidados pagam pelo celular e o telão da festa mostra cada compra.
Público: noivos de 25 a 35 anos montando a festa, no celular.
Tom: convite impresso com humor leve; número na frente.
Proibido: "rifa", "momento inesquecível", "mágico", "sonho", "realize", "experiência única", "celebre o amor", "plataforma", "solução".

## 3. Cores e tipos

Tokens do `DESIGN.md`, nenhum novo:

| Função | Token | Valor |
|---|---|---|
| Fundo da tela | `--cg-noite` | `#0b1730` |
| Texto principal | `--cg-papel-claro` | `#f6f8fb` |
| Texto de apoio | `--cg-papel-claro` a 78% | |
| Destaque (botão, números, hotspot) | `--cg-ouro` | `#c99a3f` |
| Destaque claro (hover, painel) | `--cg-ouro-claro` | `#e7cd8c` |
| Símbolo | `--cg-seda` `#1a2a56` com ouro, invertido em papel-claro sobre a noite | |

* Títulos: Bodoni Moda 400 (`--font-display`), já carregada.
* Texto, botões e painel: Hanken Grotesk 400, 500 e 600 (`--font-body`), já carregada. Números sempre com `font-variant-numeric: tabular-nums`.

## 4. A ideia

Uma mesa de festa de casamento brasileira à noite, com a gravata do noivo e a tesoura dourada no meio do corte, pousada num salão escuro com cordões de luzinhas. O visitante corta pedaços da gravata e vê a rifa andar.

**Risco:** as camadas parecerem coladas, com a mesa recortada flutuando sobre um fundo que não é dela.

**Regra de ouro: nenhum vestígio do recorte na tela.** Nenhum pixel verde, halo claro ou borda dura em volta da mesa, do pedaço ou dos elementos de frente; a mesa sempre apoiada no chão por uma sombra de contato; a luz quente vem da direita em todas as camadas. Se o recorte não ficar limpo, a peça para até ficar.

## 5. A cena, de trás para a frente

Palco: `height: 100svh`, `position: sticky; top: 0`, `overflow: hidden`, dentro de uma seção de 200svh (a segunda metade é a saída).

1. **Fundo** (`fundo.jpg`): `object-fit: cover`, `object-position: 50% 0%`, escala inicial 1.06. Profundidade 0,08.
2. **Véu de leitura** (CSS, parado): `linear-gradient(90deg, rgba(11,23,48,.92) 0%, rgba(11,23,48,.75) 32%, rgba(11,23,48,0) 58%)` mais `linear-gradient(0deg, rgba(11,23,48,.7) 0%, transparent 30%)`. Garante o texto legível sobre as luzinhas.
3. **Sombra de contato** (CSS): elipse `radial-gradient(closest-side, rgba(0,0,0,.55), transparent)` de 70% da largura da mesa por 9% da altura dela, centrada sob a base da toalha. Sobe junto com a mesa.
4. **Mesa** (`mesa.webp`, recortada do verde): largura `min(66vw, 120svh)`, presa embaixo à direita: `right: -5vw; bottom: -7svh`. Filtro `saturate(.92) contrast(1.02)`. Profundidade 0,35.
5. **Hotspot do corte** (CSS): ponto dourado de 14 px sobre a ponta da gravata, a 58% da largura e 86% da altura da imagem da mesa (conferir no recorte), com um anel que expande de 14 a 44 px e some, a cada 2,4 s. É o convite para tocar; nenhuma frase mandando tocar.
6. **Pedaços que caem** (`pedaco.webp`): nascem na posição do hotspot, 9% da largura da mesa. Ver movimento.
7. **Frente** (`frente.webp`, recortes separados): a taça a `left: -3vw; bottom: -10svh`, altura 46svh; a rosa a `right: 30vw; bottom: -14svh`, altura 22svh. `filter: blur(10px)` e opacidade .9. Profundidade 1,0. As luzes douradas soltas não entram.
8. **Grão**: um ladrilho de ruído de 160 px em canvas, `position: fixed`, `mix-blend-mode: soft-light`, opacidade .18, por cima de tudo.

## 6. Texto e interface

* **Barra** (topo, `padding: 24px var(--cg-margem)`):
  * à esquerda, o símbolo da opção 4 em SVG (28 px de altura, papel-claro com a ponta e o nó em ouro) e o logotipo "Corta-Gravata" em Bodoni 400, 22 px, espaçamento −0,01em;
  * à direita, "Como funciona" e "Simulador" em Hanken 500, 14 px, e "Entrar" com sublinhado dourado de 1 px.
* **Painel ao vivo** (Hanken 500, 12,5 px, maiúsculas com espaçamento .08em, ouro-claro), logo abaixo da barra, alinhado à direita, duas linhas:
  * "● Ao vivo · Sábado · 23:10" (o ponto pulsa em ouro, 2 s);
  * "112 de 200 pedaços · R$ 2.240 no PIX";
  * terceira linha, o seletor "Cada pedaço: R$ 10 · R$ 20 · R$ 50" (botões de 32 px, o escolhido em ouro). Muda o total na hora e o valor de cada corte.
  * Rótulo para leitor de tela: "Festa de exemplo".
* **Bloco de texto** (à esquerda, centrado na altura, largura máxima 34rem, um bloco só):
  * título em Bodoni 400, `clamp(2.75rem, 1.2rem + 4vw, 5rem)`, entrelinha 1,02, espaçamento −0,02em, três linhas fixas: "A gravata / do noivo paga / a lua de mel.";
  * apoio em Hanken 400, 18 px (16 no celular), entrelinha 1,55, a 28 px do título: "Vocês escolhem quanto vale cada pedaço. Os convidados pagam no PIX e o dinheiro cai direto na conta de vocês.";
  * a 40 px do apoio, os botões lado a lado:
    * principal "Criar a gravata de vocês": 56 px de altura, `padding: 0 28px`, fundo ouro, texto noite em Hanken 600 16 px, cantos de 2 px; hover em ouro-claro; ao pressionar, escala .98;
    * secundário "Simular quanto vocês arrecadam →": texto papel-claro Hanken 500 16 px, sublinhado de 1 px a 45%, leva a `#simulador`; a seta anda 4 px no hover.

## 7. Movimento

**Entrada** (GSAP, `expo.out` salvo indicação), depois de fundo, mesa e fontes carregarem, com espera máxima de 2,5 s; estado inicial aplicado antes do primeiro quadro:

| Tempo | O quê |
|---|---|
| 0 s | fundo de opacidade 0 a 1 e escala 1,1 a 1,06, 1,4 s, `power2.out` |
| 0,2 s | mesa sobe 6% da altura e aparece, 1,6 s |
| 0,5 s | frente sobe 80 px e aparece, 1,4 s |
| 0,7 s | título, linha a linha por máscara (`yPercent` 110 a 0), 1,1 s, 90 ms entre linhas |
| 0,95 s | apoio aparece subindo 12 px, 0,8 s |
| 1,1 s | botões, barra e painel aparecem, 0,6 s |
| 1,1 s | o painel conta de 0 a 112 números e de R$ 0 a R$ 2.240 em 1,6 s, `power2.out` |
| 2,0 s | o hotspot começa a pulsar |

**Contínuo:** o relógio do painel anda em tempo real a partir de 23:10; a cada 7 a 11 s (sorteado) entra uma compra simulada: +1 número e +R$ 20, com o valor piscando em ouro-claro por 400 ms. O fundo respira de escala 1,06 a 1,09 em 14 s, ida e volta.

**Cursor** (só com mouse): cada camada se desloca no sentido contrário até 24 px na horizontal e 12 px na vertical vezes a profundidade (fundo 0,08; mesa 0,35; frente 1,0), suavizado a 6% por quadro.

**Corte** (clique ou toque na mesa ou no hotspot, ou Enter no botão do hotspot):
1. um pedaço aparece na ponta da gravata;
2. cai 110svh girando de 0 a 38° em 950 ms com `power2.in` e some;
3. no instante do corte sobe "+ R$ (valor escolhido)" em ouro-claro ao lado do total do painel (no celular, logo abaixo do seletor), 40 px em 900 ms, até sumir. Nunca em cima do listrado da gravata;
4. o painel soma 1 número e R$ 20;
5. o hotspot para por 1,2 s e volta a pulsar.
Cursor de tesoura sobre a mesa. Até 3 pedaços podem cair ao mesmo tempo.

**Saída** (progresso `p` de 0 a 1 nos 100svh de rolagem do palco, suavizado a 16% por quadro): fundo sobe `p × 0,10 × A`; mesa sobe `p × 0,35 × A` e escurece até brilho .55; frente sobe `p × 1,1 × A`; texto sobe `p × 0,5 × A` e some até `p` 0,35; painel some até 0,25; véu de noite cheia aparece de `p` 0,6 a 1.

## 8. Celular (375 × 812)

* Barra: símbolo e logotipo à esquerda, só "Entrar" à direita.
* Painel numa linha só abaixo da barra, 11 px, centrado: "● Ao vivo · 112 de 200 · R$ 2.240".
* Bloco de texto no alto, a 112 px do topo: título em 2,6rem nas mesmas três linhas; apoio em 16 px; botão principal com largura total (menos as margens de 20 px); secundário abaixo, centrado.
* Mesa na metade de baixo: largura 150vw, `right: -40vw; bottom: -6svh`, para a gravata e a tesoura ficarem no centro da tela.
* Frente: só a rosa, no canto inferior esquerdo.
* Sem cursor e sem parallax; o toque corta. Mesma saída.

## 9. Acessibilidade e movimento reduzido

* `h1` com o título; texto alternativo na mesa ("Mesa de festa de casamento com uma gravata azul marinho e uma tesoura dourada no meio do corte"); fundo, frente e pedaços com `alt=""`.
* O hotspot é um `button` com rótulo "Cortar um pedaço da gravata"; o painel tem `aria-live="polite"` só para as compras feitas pelo visitante.
* Foco visível em ouro-claro, 2 px, afastado 4 px.
* Com `prefers-reduced-motion: reduce`: sem entrada, respiração, parallax, saída e queda; o corte só soma no painel e mostra o "+ R$ 20" parado por 1 s.

## 10. Como conferir

1. Recorte: abrir cada `.webp` sobre fundo preto e sobre fundo branco, ampliado em 300% nas bordas. Procurar verde, halo e pedaço solto.
2. Prints em 375 × 812, 768 × 1024, 1440 × 900 e 1920 × 1080: depois da entrada (3 s), com um pedaço caindo e no meio da saída (`p` 0,5).
3. Em cada print, a regra de ouro; o texto legível sobre as luzinhas; a gravata e a tesoura inteiras na tela; nada sobreposto ao título; nenhuma rolagem lateral.
4. Primeira impressão por escrito: o que o olho vê primeiro, segundo e terceiro.
5. Tipos, lint e os testes da landing passando; console limpo.

## Material que falta

`pedaco`, `fundo` e `frente` estão gerados no Gemini e precisam ser baixados pelo usuário para `guia/imagens/`. O recorte do verde e a conversão para `.webp` são um script (exige a palavra-chave de autorização).

## Atualização de 18/11: a gravata em camada própria

* A mesa agora é `mesa-limpa.webp` (sem gravata e sem tesoura). A gravata (`gravata.webp`) e a tesoura (`tesoura.webp`) são camadas próprias, deitadas na toalha com giro e achatamento vertical (pose em `GRAVATA`, no componente).
* Cada corte tira 7% do comprimento da ponta (`clip-path`); o pedaço que cai é a mesma imagem recortada naquela faixa. Depois de 7 cortes, entra uma gravata nova.
* A tesoura e o ponto dourado andam para o próximo corte em 450 ms; a tesoura fecha (240 ms) a cada clique.
* Fundo com luzinhas (`fundo.webp`) ligado; um véu escuro atrás do painel garante a leitura. Frente: só a rosa, desfocada; a taça ficou de fora.
