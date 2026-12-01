# Telão v3: tipográfico de transmissão

Fase 3 da `guia-frontend`. Substitui o `telao-gravata.md`, rejeitado como "amador" em 30/11/2026. Os números vêm de `telao-referencias.md`.

## Regra de ouro
O corte é um acontecimento de transmissão: uma faixa de papel de convite cruza a tela com o nome de quem cortou e, ao sair, é **cortada** na diagonal. Nada de recorte de foto: o código desenha só tipo, filete, padrão e faixa.

## Palco
1920 × 1080, escalado inteiro. Margens: 104 px nas laterais, 64 px no topo e 96 px embaixo, iguais em todas as cenas.

Fundo, de trás para a frente:
1. Seda: gradiente radial de `#1A2A56` no centro para `#0B1730` nas bordas (a luz no tecido).
2. Listras da gravata: par de fios dourados (3 px e 1 px, 10 px de distância), período de 240 px, subindo para a direita a 35°. Opacidade de 12% no repouso e 30% no momento, com varredura de 1,2 s.
3. Grão de papel a 6%.

## Tipografia (px do palco)
| Uso | Fonte | Tamanho | Cap / altura |
|---|---|---|---|
| Nome no momento | Bodoni Moda 700 | até 200 (cai com nomes longos) | ~12,6% |
| Total em repouso | Bodoni Moda 600, ouro claro | 220 | ~14% |
| Casal na espera | Bodoni Moda 600, "&" em itálico dourado a 60% | 150 | ~9,5% |
| Rótulos | Bodoni Moda itálico 400 | 44 a 56 | ~3% |
| Apoio | Hanken Grotesk 600 tabular | 44 a 52 | ~3% |
| Lista e QR | Bodoni 600 46 / Hanken 34 | | ~2,9% / 2,2% |

O cap de 2,2% fica abaixo do mínimo de 2,5% da ficha, mas só na quantidade de pedaços da lista, que é informação secundária.

## Cenas
* **Aguardando:** casal centrado, ornamento (filetes com losango), "O corte da gravata vai começar." em itálico, QR de 280 px no centro.
* **Repouso:** casal no canto de cima à esquerda (Bodoni itálico 44), "ao vivo" à direita; no centro, rótulo, total e "23 de 2.000 pedaços cortados"; embaixo, os 4 últimos cortes em linha, separados por losangos, e o QR de 168 px no canto direito.
* **Momento (6,5 s):** o repouso recua para 12% de opacidade. Uma faixa de papel claro com 2120 × 480 px e −5° de inclinação entra da esquerda em 700 ms, com filete duplo dourado nas bordas. Dentro dela: ornamento, "acabou de cortar a gravata" em itálico, o nome, e "3 pedaços · R$ 60,00", com o valor em ouro escuro `#7E5A17`. Aos 5,6 s, um fio dourado risca a faixa na diagonal e as duas metades se afastam em 600 ms.
* **Vendas fechadas:** rótulo "vendas encerradas", total, "N pedaços concorrendo" e os prêmios em linha.
* **Roleta:** rótulo, prêmio em Bodoni 96 e 4 casas de 200 × 280 px com filete dourado.
* **Vencedor:** a mesma faixa do momento, com o prêmio no rótulo e "pedaço 0123" no apoio. Fica até alguém avançar ou por 60 s.
* **Final:** "Obrigado." em itálico 150, o total em 120 e os vencedores em linha.
* **Foto de desafio:** foto em moldura de papel, inclinada −2°, com 700 px de altura; faixa reta embaixo com o nome e o desafio; QR no canto.

## Como conferir
Prints a 1920 × 1080 de aguardando, repouso, momento (entrada e corte), vendas fechadas e vencedor, ao lado das referências 1 e 3 da ficha. Perguntas: o olho vai primeiro ao nome ou ao total? Há metade de tela vazia sem desenho? Algum texto abaixo de 32 px?
