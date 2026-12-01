# Telão: ficha de referências medidas

Varredura de 30/11/2026, feita em duas frentes (esporte e apuração; palco, keynote e tipografia de abertura). Só entraram quadros inteiros abertos e olhados. As medidas são estimadas a olho, com erro de 1 a 2 pontos percentuais, em % da **altura** do quadro ("cap" é a altura da maiúscula). Ninguém assistiu vídeo, então **os tempos de animação não foram medidos**. As imagens estão na pasta de rascunho da sessão de 30/11 e não ficam no projeto (direitos de terceiros).

## Referências que valem

| # | Referência | Página | O que mede e ensina |
|---|---|---|---|
| 1 | Oscars 2015, cartela "American Sniper" (Henry Hobson) | https://artofthetitle.com/title/87th-academy-awards | Título cap 5,5%, créditos 2%, razão 2,7:1. Cinco **diagonais paralelas** estruturam o quadro e o texto deita no mesmo ângulo (−12° a −15°). 85% é fundo, mas um fundo que conduz o olho. |
| 2 | Oscars 2015, cartela "The Imitation Game" | mesma | **Padrão de marca a 10 a 15% de opacidade** atrás de tudo; texto pequeno e calmo no terço de baixo. 90% de respiro. |
| 3 | Telemundo, Copa 2022, "Los mejores goles del mundo" | https://www.sportsvideo.org/2023/01/27/world-cup-2022-how-gameday-creative-built-telemundos-eye-popping-graphics-package | O melhor modelo de **momento**: uma faixa clara com 97% da largura e 44% da altura atravessa a tela, levemente inclinada. Duas linhas: a de cima com cap 6% em peso leve, a de baixo com cap 11% em peso pesado e na cor de destaque (razão 1,8:1). Filetes com losango acima e abaixo. Listras douradas diagonais só nas bordas. |
| 4 | Telemundo, Copa 2022, tabela "World Cup Leaders" | mesma | Cor de destaque em **uma linha só** (o amarelo de "Goals"). Margens laterais de 6,8%. |
| 5 | NHL on ESPN 2021 e FOX Super Bowl LIX | sportsvideo.org (2021 e 2026) | Informação permanente num canto ("bug"), com margens de 4 a 5%. Cor chapada, sem gradiente, nas redes mais recentes. |
| 6 | ESPN NBA 2022, scorebug | https://www.sportsvideo.org/2022/10/19/nba-tipoff-2022-espn-enters-upcoming-season-with-new-graphics-package-test-of-sideline-pylon-cams | **Troca de camada em vez de troca de tela**: o novo entra por cima e o repouso recua. |
| 7 | Moonrise Kingdom, créditos | https://the-brandidentity.com/resource/serifs-scripts-and-screens-8-television-shows-and-movies-with-a-spectacular-use-of-typography | Quando o texto é o conteúdo, o nome próprio sobe para 13 a 14% da altura, com o "&" pequeno como respiro e entrelinha muito aberta. |

Contra exemplos: a cartela "Birdman" (imagem à esquerda e texto à direita, o layout já rejeitado) e o retrato da ESPN NBA com o nome gigante cortado atrás da foto, bonito numa vinheta e ilegível a 10 m.

## Padrões, com números

* **Dois regimes de tamanho, sem meio termo.** Repouso: texto principal com cap de 7 a 14%; apoio com 3 a 4,5%; nada abaixo de 2,5%. Momento: o nome com cap de 11 a 20% e uma linha de apoio.
* **No máximo três níveis de texto**, com razão de 2:1 a 3:1 entre eles.
* **Composição centrada ou simétrica**, com bloco entre 40% e 70% da altura. Nada de metade imagem e metade texto.
* **Margens** de 5 a 6% nas laterais, 4 a 6% no topo e 8 a 10% embaixo, iguais em todos os estados.
* **O vazio é desenhado:** 75 a 90% da tela sem texto, ocupados por padrão de marca de baixo contraste e diagonais que levam ao texto.
* **Três cores e um destaque.** O destaque entra numa palavra ou num valor por quadro. Cor chapada.
* **Momento = camada por cima.** O repouso recua, uma faixa cruza a tela e o nome entra. Depois a faixa sai e o nome passa para a lista.

## Como isso vira o telão do Corta-Gravata

* As **listras da gravata** viram a estrutura do quadro (referência 1): diagonais douradas finas sobre a seda azul, a 12% de opacidade no repouso. O padrão é desenhado em CSS, sem foto recortada.
* O **momento** é a faixa da referência 3, mas como papel de convite: papel claro, Bodoni preta no nome, filetes dourados com losango. Ao sair, a faixa **é cortada** na diagonal e as duas metades se afastam. O corte vira o gesto da marca, sem desenhar tesoura.
* Rótulos pequenos em **Bodoni itálico**, em caixa normal, como em convite, no lugar da caixa alta espaçada que as referências usam. O DESIGN.md do projeto proíbe caixa alta espaçada.
* O **fio fino da Bodoni some a distância**, como os dois pesquisadores alertaram. Nos tamanhos grandes, usar peso 600 a 700, nunca 400.
* **Tempos de animação são premissa minha**, não medida: entrada da faixa em 700 ms, nome 300 ms depois, permanência de 5 s e corte de saída em 600 ms. Precisam ser validados vendo o telão rodando.
