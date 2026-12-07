# Telão v2: a gravata pendurada no salão

Fase 3 da `guia-frontend`. Substitui a composição em painéis de `telao.md` (a análise daquele arquivo continua valendo). Motivo: o usuário chamou a versão em painéis de "ridícula" em 30/11/2026. Diagnóstico: ela era um painel de números com uma foto da gravata ao lado. A compra, que é o que a sala quer ver, virava só mais uma linha de tabela.

## O que foi combinado
* **Conceito:** o corte da gravata, com o mesmo material da abertura da landing (salão noite com luzinhas, gravata de seda azul com listras douradas, tesoura dourada e pedaço cortado). É a cena B do `briefing.md`, a gravata pendurada, feita com as imagens já aprovadas em `public/landing/`.
* **Tom:** chique, convite impresso. **Interação:** cada PIX corta a gravata na frente de todo mundo.
* **Régua:** telão de transmissão ao vivo (placar e virada de ano), não site premiado. Precisa ser lido a 10 m e funcionar por horas.

## Regra de ouro
**A compra é o acontecimento.** Se alguém na sala não perceber em 2 s que alguém acabou de cortar a gravata, a tela falhou. Todo o resto fica quieto para esse momento aparecer.

## Palco
* Desenho fixo em 1920 × 1080, escalado por inteiro para caber em qualquer tela (letterbox em noite). Nunca há rolagem nem corte.
* Camadas, de trás para a frente:
  1. Noite `#0B1730` liso.
  2. `fundo.webp` cobrindo o palco, com as luzinhas no alto e escurecendo para noite a partir de 55% da altura.
  3. A gravata pendurada: `gravata.webp` com 1000 px de altura (209 px de largura), nó a 30 px acima da borda de cima, eixo em x = 300. O comprimento visível cai de 100% para 32% conforme os pedaços vendidos. O nó nunca some.
  4. Linha do próximo corte: picote dourado tracejado de 2 px e 250 px de largura, logo acima da ponta. A tesoura (`tesoura.webp`, girada 90°) espera à direita da gravata, com 300 px.
  5. Textos e QR.
* Uma única área de conteúdo à direita da gravata (do x = 780 ao 1824, do y = 96 ao 1008). Cada cena ocupa essa área inteira; no momento do corte, o nome toma o lugar do total e da lista.
* Ajuste feito na construção: a primeira versão tinha duas colunas de texto. A tesoura e os nomes longos não cabiam entre elas, por isso ficou uma coluna só.

## Tipografia (no palco de 1080)
Bodoni Moda 400 para nomes e dinheiro; Hanken Grotesk 600 com algarismos tabulares para o resto. Escala: 200 / 150 / 96 / 64 / 48 / 40. Nada abaixo de 32 px. Ouro só em dinheiro e no corte.

## Cenas
| Cena | Esquerda | Direita |
|---|---|---|
| Aguardando (0 vendas) | Casal em 96 px; "O corte da gravata vai começar." em 64 px | QR de 360 px, "Apontem a câmera" 48 px, endereço 32 px |
| Vendendo, em espera | Casal em 96 px; "Cada pedaço é um PIX. Cortem também." 48 px | "Arrecadado" 40 px, total 150 px em ouro, "23 pedaços cortados" 48 px, 4 últimos cortes (nome 48 px, "3 pedaços" 40 px em ouro), QR de 220 px |
| **Momento do corte** (6 s) | "Acabou de cortar" 40 px, nome em 150 px, "3 pedaços · R$ 60" 64 px em ouro | O total rola até o novo valor em 1,2 s |
| Foto de desafio | Gravata fica; foto de 760 px de altura com moldura de papel claro e nome | QR pequeno |
| Vendas fechadas | "Vendas encerradas." 96 px | Total 150 px, "N pedaços concorrendo", prêmios 48 px |
| Sorteio | Gravata a 35% de opacidade | Prêmio 64 px, roleta de 4 dígitos de 260 px travando a cada 700 ms |
| Vencedor | Pedaços da gravata caindo (até 14, `pedaco.webp`) | Nome 200 px, "pedaço 0123" 64 px, prêmio 48 px |
| Final | "Obrigado." 150 px | Total 96 px e a lista de vencedores |

## Movimento do corte
0 ms: a tesoura desliza 40 px até a linha e fecha (escala vertical 1 para 0,82 e volta, 260 ms). 260 ms: a ponta sobe até o novo comprimento em 600 ms (`--cg-saida`) e um pedaço cai da linha de corte, girando 25° a 60°, saindo por baixo em 1,4 s. 300 ms: o nome entra subindo 24 px com opacidade (500 ms). O total conta até o novo valor em 1200 ms. Só `transform`, `opacity` e `clip-path`. Com `prefers-reduced-motion`, sem queda nem deslize: só a troca de texto.

## Dados
`recentSales` não traz o pedido. Os cortes são agrupados por nome e horário de pagamento (o pedido inteiro muda de estado no mesmo instante), e o valor é quantidade × preço do pedaço. **Premissa:** se o casal mudar o preço no meio da festa, o valor da linha pode sair diferente do pago. O total não é afetado, porque vem da API.

## Como conferir
Prints a 1920 × 1080 e a 1366 × 768 de: aguardando, vendendo, momento do corte, vencedor. Em cada um: nada cortado na borda, nada abaixo de 32 px no palco, ouro só em dinheiro e no corte, e o que o olho vê primeiro é a gravata ou o nome de quem cortou.
