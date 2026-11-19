# Referência e tokens da página inicial

Arquivo do método `metodo-referencia`. Lido antes de construir qualquer peça da landing.

## Referência travada

**Peça 1, herói.** A referência do objeto é a gravata de seda repp de verdade, não um site.

Motivo: a peça é um objeto 3D. O site candidato da biblioteca (`oryzo`, objeto único com luz própria) não carregou no navegador desta máquina, então não pôde ser medido. Isto é um desvio do método, que pede um site real medido. Para as próximas peças (telão, simulador, dúvidas) ainda falta travar uma referência de site.

O que foi observado no objeto real e levado para a cena:

* Lâmina estreita junto ao nó e larga perto da ponta, com ponta em ângulo reto. Proporção alongada, não um trapézio largo.
* Superfície levemente abaulada: a luz corre pela largura e cria um lado claro e um lado fundo. É isso que lê como seda.
* Nó com volume próprio, mais largo em cima, com a listra no sentido contrário ao da lâmina.
* Duas pernas saindo do nó para o colarinho.
* Listra repp fina: uma faixa escura discreta e filetes claros, não blocos grossos.
* Sombra de contato curta e macia, perto do objeto.

## O que faz funcionar

1. Um objeto só, inteiro, com luz própria, e o texto fora do caminho dele.
2. Uma cor de destaque (cobalto) que aparece no objeto e no botão principal, e em mais nada.
3. A interação mora no objeto: o controle de corte fica no eixo da gravata, sob a ponta.

## O que não é copiado

Nada de marca, texto ou imagem de terceiros. A gravata é desenhada em código; a padronagem é genérica (listra repp).

## Tokens

Os valores já existiam em `src/styles/landing.css` e em `DIRECAO.md`, e continuam valendo. Não foram medidos em um site; foram definidos na direção de 5 de novembro.

| Função | Valor |
|---|---|
| Fundo (papel) | #f3f1ec |
| Superfície (papel 2) | #e9e6df |
| Texto (tinta) | #15161c |
| Texto secundário (tinta 2) | #55575f |
| Destaque (cobalto) | #1d3fcf |
| Destaque claro | #c9d3ff |
| Campo escuro (noite) | #0e1020 |
| Metal (champanhe) | #d9b878 |
| Borda (linha) | #d6d2c8 |

* Título: Bodoni Moda 400, entrelinha 0,96, espaço entre letras de menos 0,02em.
* Texto: Hanken Grotesk 400, 500 e 600. Corpo 16, apoio 20, legenda 12.
* Botão: reto, raio de 2, altura 48, peso 600. Um só formato na página.
* Largura do conteúdo: 72rem. Coluna de texto do herói: 36rem.
* Movimento: resposta de botão em 160 ms; números interpolam em 400 ms.

## Tokens da cena 3D

* Câmera com abertura de 30 graus, altura visível de 10,4 unidades.
* Mapeamento de tons neutro, para o cobalto não lavar. Exposição 1.
* Ambiente de estúdio a 0,3 de intensidade, luz chave quente a 1,5 vinda de cima e da esquerda, recorte frio a 0,7.
* Seda: aspereza 0,45, brilho de tecido 0,2.
* Sombra: opacidade 0,3, cor azul noite, plano a 0,45 atrás da gravata.

## Prints

* `prints/heroi_antes.jpg`: como estava em 12 de novembro, antes do método.
* `prints/heroi_depois.jpg`: depois, com o primeiro pedaço caindo.
* `prints/heroi_depois_cortando.jpg`: três pedaços cortados, faixa seguinte erguida sob o cursor.
* `prints/heroi_depois_celular.jpg`: celular.
