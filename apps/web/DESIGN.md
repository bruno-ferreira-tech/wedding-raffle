---
version: alpha
name: Corta-Gravata
description: Rifa digital de casamento no PIX, vendida aos noivos que estão montando a festa; deve deixar a sensação de um convite bem impresso com uma brincadeira de tradição dentro.
colors:
  papel: "#E9EEF5"        # fundo dominante: papel de convite azul algodão
  papel-claro: "#F6F8FB"  # superfícies e cartões sobre o papel
  tinta: "#0F1E3D"        # texto e botão principal; 14,2:1 sobre papel
  tinta-suave: "#46526E"  # texto secundário; 6,7:1 sobre papel
  seda: "#1A2A56"         # azul marinho da gravata, escolhido pelo cliente; também áreas cheias
  noite: "#0B1730"        # seções escuras (telão, rodapé)
  ouro: "#C99A3F"         # fita métrica, filetes, marcas de vendido; decoração e texto grande
  ouro-claro: "#E7CD8C"   # dourado sobre noite e sobre seda
  ouro-texto: "#7E5A17"   # valores em dinheiro em texto pequeno sobre papel; 5,4:1
  linha: "#C6D0E0"        # bordas e divisões
  erro: "#A3341F"         # mensagens de erro de formulário
  erro-claro: "#F2A58E"   # erro de formulário sobre a noite
typography:
  display:
    fontFamily: Bodoni Moda
    fontSize: clamp(2.25rem, 1.2rem + 4.6vw, 6.5rem)
    fontWeight: 400
    letterSpacing: -0.02em
    lineHeight: 1
  body:
    fontFamily: Hanken Grotesk
    fontSize: 1rem
    lineHeight: 1.55
  numero:
    fontFamily: Hanken Grotesk
    fontWeight: 600
    fontFeature: tabular-nums
rounded:
  reto: 2px
  cartao: 6px
spacing:
  1: 0.25rem
  2: 0.5rem
  3: 0.75rem
  4: 1rem
  6: 1.5rem
  8: 2rem
  12: 3rem
  16: 4rem
  secao: clamp(4rem, 8vw, 7.5rem)
components:
  botao-principal:
    backgroundColor: "{colors.tinta}"
    textColor: "{colors.papel-claro}"
    rounded: "{rounded.reto}"
    padding: 0 1.5rem
    height: 3.5rem
  botao-principal-canhoto:
    borderLeft: "1px dashed {colors.ouro}"
    textColor: "{colors.ouro-claro}"
  fita-metrica:
    backgroundColor: "{colors.ouro}"
    textColor: "{colors.tinta}"
    vendidoBackground: "{colors.tinta}"
    vendidoText: "{colors.ouro-claro}"
---

## Overview

Corta-Gravata vende para noivos de 25 a 35 anos, que leem no celular entre um orçamento de buffet e outro. A brincadeira do corta gravata é uma tradição brasileira de festa; o produto a leva para o PIX e para o telão.

O visual vem de dois objetos do mundo do casamento: o convite impresso em papel azul algodão com tipografia didone, e a mesa do alfaiate, onde a gravata é medida com uma fita métrica. Daí o papel azul claro, a tinta azul marinho, a gravata de seda azul marinho com listras douradas e o dourado da fita métrica.

## Colors

- **Papel (#E9EEF5):** o fundo de quase toda a página. Azul claro em vez de creme porque o creme virou o padrão de página "elegante" gerada por IA, e o azul vem do pedido do cliente e do papel de convite.
- **Tinta (#0F1E3D):** texto, títulos e botão principal. 14,2:1 sobre o papel.
- **Tinta suave (#46526E):** texto de apoio. 6,7:1 sobre o papel.
- **Seda (#1A2A56):** o azul marinho da gravata, escolhido pelo cliente ao ver a gravata deitada com listras douradas. Também serve para áreas cheias pontuais. Azul royal (#1D3A8A) fica como tecido alternativo.
- **Noite (#0B1730):** **fundo de todas as telas do produto** (decisão do cliente em 19/11/2026: o azul da abertura em todo momento, mantendo a atmosfera da primeira tela). Papel e papel claro ficam para superfícies dentro da noite (campos, cartões, painéis), não para o fundo da página. Texto sobre noite usa papel-claro ou ouro-claro (11,5:1).
- **Ouro (#C99A3F):** um trabalho só: **dinheiro e venda**. Fita métrica, pedaço vendido, valor arrecadado, filete da gravata. Nunca em texto pequeno sobre o papel (2,2:1); para texto pequeno de valor, usar ouro-texto (#7E5A17, 5,4:1).
- **Erro (#A3341F):** só para mensagem de erro de formulário, embaixo do campo, e borda do campo com erro. 6,3:1 sobre o papel claro. Acrescentado em 18/11/2026 para as telas de acesso. Sobre a noite, usar erro claro (#F2A58E, 8,9:1).

## Typography

- **Bodoni Moda 400** nos títulos, a didone dos convites. Sem itálico de enfeite e sem palavra pintada de outra cor no título: o peso vem do tamanho.
- **Hanken Grotesk** no texto, botões e números. Números sempre com algarismos tabulares.
- **Formulários:** rótulo em Hanken 500 de 14 px na cor tinta, texto digitado em Hanken 400 de 16 px, números com algarismos tabulares; só o título do passo em Bodoni.
- Escala: 0,75 / 0,875 / 1 / 1,25 / 1,5 / 2 rem para interface; o título usa o tamanho fluido do token display, e só o título principal de cada seção passa de 3 rem.
- Rótulos pequenos em caixa normal, como informação ("Rifa de casamento no PIX"), nunca em caixa alta espaçada.

## Layout

- Conteúdo em até 76 rem, margens de 1,25 rem no celular e 3 rem a partir de 40 rem.
- A ideia estrutural: **a gravata é medida**. Ela atravessa a primeira tela deitada como na mesa do alfaiate, e a fita métrica dourada embaixo dela conta os pedaços vendidos. Nas seções seguintes, a fita métrica volta como divisória e como barra de progresso.
- ~~Quebras de seção alternam papel e noite~~ (substituída em 19/11/2026): o fundo é sempre noite; a separação entre seções vem de tom (noite e seda), espaço e filetes, não de fundo claro.

## Elevation & Depth

Sombras só sob objetos que existiriam sobre a mesa (a gravata, um canhoto de papel), na cor tinta com 15 a 25% de opacidade. Cartões de interface não têm sombra; têm borda de 1 px na cor linha.

## Shapes

Reto (2 px) para botões e campos, como papel cortado. 6 px só para cartões. Pílula de raio total apenas para as amostras de tecido.

**Formulários (cadastro e entrar), desde 19/11/2026, escolhidos pelo cliente a partir das referências 4 e 6 do 21st.dev (guia/referencias-cadastro-21st.png):** fundo noite (regra geral acima; a versão em papel claro foi substituída); formulário à esquerda com os passos numerados no topo; à direita, num painel papel, a prévia do telão da festa (noite) com o valor e o tamanho escolhidos. Campos brancos de 48 px, borda linha, cantos de 10 px; valor e tamanho em seletor segmentado (o escolhido em branco com sombra leve); botão principal tinta de 50 px com cantos de 10 px; botão do Google branco com borda. Rejeitados pelo cliente nesta tela: vidro fosco, brilho colorido de fundo, gravata 3D, tela dividida com a mesa e o formulário sobre a noite. A landing segue com o reto.

## Components

- **Botão principal:** retângulo tinta, texto papel-claro, 56 px de altura. À direita, um canhoto separado por picote dourado tracejado, com uma informação curta ("grátis para criar"). Sem seta colada no texto.
- **Botão sobre noite:** fundo ouro-claro, texto tinta, mesma forma do principal. Só para ações que movem dinheiro na demonstração, como "Simular um PIX".
- **Fita métrica:** faixa dourada com marcas a cada 8 px e números de 01 a 08 em tinta; o trecho vendido vira tinta com número dourado claro.
- **Amostra de tecido:** círculo de 22 px dentro de alvo de 44 px.
- **Link secundário:** texto tinta sublinhado em ouro.

## Do's and Don'ts

- Faça: ouro só para dinheiro e venda.
- Faça: título em cor sólida, tamanho como ênfase.
- Faça: a fita métrica como assinatura; uma por tela, no máximo.
- Não faça: caixa alta espaçada em rótulos (catálogo SD4).
- Não faça: uma palavra do título em itálico ou outra cor (SD5).
- Não faça: numeração decorativa 01/02/03 em seções que não são passos (SD6). Os números da fita são números da rifa, não enfeite.
- Não faça: creme com terracota (SD1), fundo quase preto com um acento neon (SD2), gradiente em texto.
- Não faça: seta colada no rótulo do botão.

## Don't change

- Azul e dourado: escolha do cliente.
- Conceito "a gravata é a cartela" e a composição da Fita: aprovados pelo cliente.
- Bodoni Moda e Hanken Grotesk: já usadas no produto inteiro.
