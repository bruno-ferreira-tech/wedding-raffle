# Decisões por peça

## Peça 1, herói (versão de 12/11/2026, aguardando o veredito do usuário)

### Alvo dito pelo usuário

* Essência do modelo que ele indicou (template "DOH! donuts" da Aura): objeto 3D que dá vontade de mexer, camadas em profundidade, título enorme, tudo respondendo ao gesto.
* Tom: chique, de casamento. Não infantil, não circo. Também não sóbrio a ponto de ficar quadrado.
* Responsivo de verdade.

### O que foi tentado e rejeitado, para não repetir

1. Gravata 3D realista sobre papel claro, texto de um lado e objeto do outro. Rejeitado: composição, clima e interação fracos.
2. Cartela de números em fundo escuro, sem objeto. Rejeitado: nada a ver com os modelos, não é interativo do jeito pedido.
3. Fundo coral, letra gorda com sombra, gravata de brinquedo, confete colorido. Rejeitado: infantil, "virou circo". A mecânica dessa versão foi aprovada como vibe.

4. Fundo noite, gravata dourada, lascas de ouro. Avaliação: "meio sem graça", "no meio do caminho". Faltava vida.

5. Versão esmeralda com tecidos trocáveis: "curti, mas não muito", "estamos mais próximos". Pedido seguinte: definir o tom e comparar heros em tons diferentes.

### Comparação de tons (13/11/2026)

Três conceitos escritos por subagentes, um por tom, construídos como rotas separadas sobre o mesmo motor (`src/app/_herois/GravataPalco.tsx`). Índice em `/herois`.

* `/herois/atelie`, Ateliê do Nó: creme algodão, verde garrafa e bronze. CORTA gigante atrás, "gravata" em itálico na frente. Cada pedaço cortado vira canhoto de papel que voa para uma pilha. Âncoras: AURAL, Echelon, Westend.
* `/herois/gala`, Meia Noite no Salão: esmeralda profundo e champanhe, facho de luz de vitrine, lascas douradas. Corte risca uma lâmina de luz. Âncoras: Argentum, AURAL, Noir.
* `/herois/brinde`, Brinde Moderno: rosé creme e carmim, título em três linhas com a gravata passando entre elas, cartões manteiga flutuando. Corte pousa um cartão novo. Âncoras: Mirelle, Doh!, Aurelia.

Composição comum às três, que resolve a queixa de "texto de um lado, gravata do outro": gravata grande no centro, saindo do topo, cruzando uma palavra enorme.

Fica de fora dos conceitos por decisão minha: som de tesoura, giroscópio e halo de luz no cursor. Pendente: segurar um pedaço para ver o número ampliado (Gala).

Avaliação do usuário sobre essa rodada: "todos os três têm o mesmo tipo de layout, só muda as cores". Lição: tom diferente não basta, cada versão precisa de composição própria.

### Rodada 2: três composições (16/11/2026)

* `/herois/fita`: título editorial no alto, gravata deitada vindo da borda esquerda e atravessando a tela, régua de alfaiate embaixo que acende a cada pedaço vendido. No celular a gravata fica de pé à direita e o título corre ao lado.
* `/herois/vitrine`: tela dividida. Convite numa coluna, gravata exposta num arco de joalheria com plaqueta de museu e três fatos (valor, líquido, mensalidade).
* `/herois/capitulos`: rolagem narrativa. Palco preso na tela com a gravata e o total gigante atrás; cinco capítulos (abertura, 21h, 21h40, 23h, meia noite) cortam dois pedaços cada. Os cartões entram com animação ligada à rolagem, só onde o navegador suporta.

O motor ganhou posição lateral e giro (gravata deitada, com os números girando junto).

### Acrescentado depois do item 4

* Tecido trocável em quatro temas do produto (esmeralda, champanhe, rosé, prata): muda a gravata, o fundo e a cor de destaque. Esmeralda é o padrão.
* Luzes de festa desfocadas ao fundo, em profundidade.
* Gravata maior e mais perto do título no arranjo largo.
* Título entra linha por linha; clarão discreto a cada corte; a gravata sobe ao rolar para fora do herói.

### Versão atual (base, antes dos acréscimos acima)

* Fundo noite com um brilho champanhe atrás da gravata.
* Título Bodoni grande em três linhas, a última em itálico champanhe.
* Gravata de seda champanhe com filetes marinho e números bordados, em oito pedaços.
* Mecânica: arrastar balança a gravata, que dobra como corrente; tocar corta o pedaço de baixo, que cai soltando lascas de ouro e mostra o valor; a câmera acompanha o cursor e dá profundidade às lascas que flutuam.
* Controle de teclado: botão de tesoura no placar. Com movimento reduzido, nada balança e o pedaço só some.
* Botões retos, champanhe. Selo fino em contorno.

### Conferido

Larguras 360, 768, 1024 e 1440: sem rolagem lateral, sem sobreposição entre texto, selo, placar e botões, tudo na primeira tela. Corte por toque e por botão conferidos. O arrasto foi executado mas não foi visto em imagem.

### Vale para as próximas peças

* Paleta noite e champanhe, a mesma do tema champagne navy do produto.
* Objeto e movimento respondem ao gesto do visitante; nada de enfeite parado.
* Arranjo largo só quando a tela é mais larga que alta e tem pelo menos 1024 de largura.

### Pendências

* As seções de baixo (telão, simulador, dúvidas) ainda estão no visual antigo, com cobalto e papel.
* A gravata lê um pouco como barra de ouro; falta caimento de tecido.
* `AGENTS.md` da raiz e `DIRECAO.md` estão desatualizados em relação a esta direção.
* Arquivos sem uso que ficaram: `GravataScene.tsx` (primeira gravata).
