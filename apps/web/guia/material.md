# Material: abertura da landing

Fase 2 da `guia-frontend`. Dois materiais precisam existir e ser aprovados antes da especificação: a **cena A** em camadas e o **símbolo da marca**.

Estado em 18/11/2026: **imagens geradas no Gemini; falta baixar três e escolher o símbolo.**

| Arquivo | Conversa no Gemini | Situação |
|---|---|---|
| `mesa-verde.jpg` (2752 × 1536) | "miniatura de casamento" | No projeto. A cena de referência aprovada é a 1ª imagem dessa conversa. Diferenças: a gravata não pende pela borda e a tesoura está deitada sobre ela; restos de luzinhas e o vulto de uma cadeira no alto do verde precisam ser cortados no recorte. |
| `pedaco.jpg` | "miniatura de casamento", 3ª imagem | Gerado e conferido: ponta de gravata torcida, listras combinando, corte reto em cima. Falta baixar. |
| `fundo.jpg` | "miniatura de casamento", 4ª imagem | Gerado e conferido: salão azul noite com cordões de luzinhas douradas no alto, brilho quente à direita. Falta baixar. |
| `frente.jpg` | "miniatura de casamento", 5ª imagem | Gerado: taça, rosa, bem-casado e luzes separados. Saiu pouco desfocado; o desfoque será feito no site. Falta baixar. |
| `simbolos.jpg` | "Estudo Corta-Gravata" | **Escolhida a opção 4** (18/11): gravata dividida em faixas picotadas, como canhotos de rifa, azul marinho com ponta e nó em dourado. Será redesenhada em vetor (SVG) na construção. |

O download automático não funcionou: o Chrome controlado pela IA não grava downloads (janela de salvar invisível) e a página do Gemini bloqueia envio para `localhost`. O usuário baixa pelo navegador dele.

## Decisões que valem para os dois

* Nenhum texto, número ou logotipo dentro das imagens. Ferramentas de imagem embaralham letras; números da gravata, nome da marca e valores entram por cima, em HTML.
* Paleta: azul marinho `#1a2a56` (seda), noite `#0b1730` (fundo), dourado `#c99a3f` (tesoura, filetes, luz), linho claro `#f3efe6` (toalha).
* Ferramenta escolhida pelo usuário: **Gemini**, gerado por ele. Como não há garantia de PNG transparente de verdade, nos prompts de recorte troque "PNG com fundo transparente" por **"sobre fundo verde liso #00B140, cor chapada, sem sombra nem degradê no fundo"**; o recorte é feito depois no projeto. Verde porque não aparece em nenhum objeto da cena (azul marinho, dourado, branco).
* Salvar os arquivos em `apps/web/guia/imagens/`, com os nomes: `cena.png`, `mesa.png`, `pedaco.png`, `tesoura.png`, `fundo.png`, `frente-1.png` em diante e `simbolos.png`.

---

## 1. Cena A: a mesa da festa em miniatura

Gerar em três etapas, na mesma conversa da ferramenta, para a luz e o estilo ficarem iguais em todas as camadas.

### Etapa 1: a cena inteira (para aprovar o visual)

```text
Fotografia de miniatura em estilo diorama, extremamente detalhada, de uma mesa de festa de casamento brasileira à noite, vista de perto e levemente de cima, com profundidade de campo rasa.

Sobre uma toalha de linho claro (#f3efe6) com caimento real:
- no centro, uma gravata de seda azul marinho (#1a2a56) com listras diagonais finas douradas, estendida na diagonal sobre a toalha, com o tecido brilhando e fazendo pequenas dobras;
- uma tesoura de alfaiate dourada aberta, no meio do corte, a lâmina atravessando a gravata perto da ponta;
- um pedaço da ponta da gravata já cortado, um pouco separado, como se tivesse acabado de cair;
- bem-casados embrulhados em papel crepom branco com fita de cetim, brigadeiros e docinhos em forminhas de papel em formato de pétala, em uma bandeja de prata;
- duas taças de espumante com bolhas;
- um arranjo baixo de flores brancas e folhagem verde escura;
- uma maquininha de cartão preta com um QR code genérico na tela;
- alguns canhotos de rifa de papel picotado espalhados.

Luz: noite, luz quente dourada vinda de cima e da direita, como velas e lâmpadas de festa; atrás da mesa, um salão escuro azul noite (#0b1730) com luzinhas de festa desfocadas em bolinhas douradas.

Composição: a mesa ocupa a metade direita e o centro do quadro; o terço esquerdo fica mais escuro e calmo, com o salão desfocado, para receber texto depois. Formato horizontal 16:9.

Estilo: elegante, rico em detalhe, materiais realistas (seda, papel, vidro, metal), cores contidas em azul marinho, dourado e branco. Sem pessoas, sem mãos, sem texto, sem números, sem letras e sem logotipos em nenhum objeto.
```

### Etapa 2: o objeto principal recortado

Depois que a cena da etapa 1 for aprovada, na mesma conversa:

```text
Agora gere só a mesa com tudo o que está sobre ela, exatamente igual à imagem anterior (mesmos objetos, mesma luz, mesmo ângulo), sem o salão do fundo. PNG com fundo transparente, borda do recorte limpa e macia, sem halo branco, sem sombra projetada fora da mesa. Mantenha a gravata, a tesoura e o pedaço cortado no lugar. Sem texto e sem números.
```

### Etapa 3: as camadas que se mexem

Cada pedido gera um arquivo separado, na mesma conversa:

```text
Gere só o pedaço cortado da ponta da gravata azul marinho com listras douradas, igual ao da imagem anterior, sozinho, PNG com fundo transparente, mesma luz. Sem texto.
```

```text
Gere só a tesoura de alfaiate dourada aberta, igual à da imagem anterior, sozinha, PNG com fundo transparente, mesma luz. Sem texto.
```

```text
Gere só o fundo: o salão de festa escuro azul noite (#0b1730) com luzinhas de festa desfocadas em bolinhas douradas, sem mesa e sem nenhum objeto em primeiro plano, formato horizontal 16:9, mesma luz da cena.
```

```text
Gere de três a cinco elementos de primeiro plano bem desfocados, cada um em PNG separado com fundo transparente: uma taça de espumante, uma flor branca, um bem-casado e duas bolinhas de luz dourada. Desfoque forte, como se estivessem muito perto da câmera.
```

### Por que em camadas
* O pedaço cortado e a tesoura separados permitem a interação ligada à ação: a tesoura fecha e o pedaço cai quando a pessoa clica, em vez de uma frase mandando tocar.
* O fundo e a frente separados dão a profundidade com o cursor, como na Zênite.

### Conferir antes de aprovar
* Resolução de pelo menos 2400 px de largura na cena e no fundo.
* A gravata com cara de seda (brilho e dobra), não de barra lisa ou de plástico.
* Nenhuma letra ou número embaralhado em canhoto, maquininha ou embalagem.
* A mesma direção de luz em todas as camadas.
* Recortes sem halo e sem pedaço solto.
* Docinhos e bem-casados com cara de festa brasileira, não de confeitaria europeia.

---

## 2. Símbolo da marca

Ferramenta de imagem desenha mal letras, então ela gera só o **símbolo**. O logotipo (o nome escrito) é composto depois com uma fonte escolhida, e o símbolo aprovado é redesenhado em vetor (SVG) na fase de construção.

```text
Folha de estudo de símbolo de marca para "Corta-Gravata", um serviço de rifa de casamento: os convidados compram pedaços da gravata do noivo pelo PIX.

Gere 6 opções de símbolo, numa grade 3 por 2, cada uma num quadrado, desenhadas em azul marinho (#1a2a56) sobre fundo branco liso, com no máximo um detalhe em dourado (#c99a3f).

Ideias a explorar, uma por opção:
1. uma gravata de silhueta simples com uma linha de picote atravessando;
2. uma gravata cujo nó forma um coração discreto;
3. as lâminas de uma tesoura formando a silhueta de uma gravata;
4. uma gravata dividida em faixas, como canhotos de rifa;
5. um monograma geométrico com as letras C e G entrelaçadas como um nó de gravata;
6. um selo redondo de convite com uma gravata no centro.

Regras: formas simples e geométricas, traço consistente, que funcione pequeno (24 px) e em uma cor só; estilo de identidade de marca premium, como papelaria de casamento fina. Sem texto, sem letras além do monograma da opção 5, sem gradiente, sem sombra, sem efeito 3D.
```

### Conferir antes de aprovar
* Reconhecível em tamanho de ícone de aba (pequeno) e em preto chapado.
* Não lembra logotipo de marca existente (gravataria, tesoura de marca conhecida).
* Diz "casamento" ou "rifa" sem precisar do nome ao lado.

---

## Origem e licença

| Arquivo | De onde veio | Licença | Aprovado |
|---|---|---|---|
| `public/landing/gravata-noivo.jpg` | Unsplash, HACA Wedding Film (foto 7pKmkddgaXo) | Licença Unsplash | Usada na versão rejeitada em 17/11; não entra nesta abertura |
| Cena A e camadas | a gerar pelo usuário | conferir termos da ferramenta usada | não |
| Símbolo | a gerar pelo usuário | conferir termos da ferramenta usada | não |

## Imagens 6 e 7: gravata em camada própria (pedido de 18/11)

Para o corte encurtar a gravata de verdade, ela sai da foto da mesa. Gerar na mesma conversa "miniatura de casamento", para manter luz e ângulo.

**6. mesa-sem-gravata.jpg**

> Recrie exatamente a mesma imagem da mesa redonda (mesma câmera, mesma luz quente vindo da direita, mesma toalha de linho, mesmos doces, flores, taças e maquininha de cartão), mas **sem a gravata e sem a tesoura**. No lugar delas, só a toalha lisa com a dobra natural do tecido. Fundo verde chapado #00B140, sem sombra no verde.

**7. gravata-sozinha.jpg**

> A mesma gravata azul marinho com listras diagonais douradas, inteira, deitada reta em vista de cima, com a ponta para baixo, na mesma luz quente vindo da direita. A tesoura dourada aberta pousada ao lado, separada da gravata. Fundo verde chapado #00B140, sem sombra no verde, nada encostando na borda.

Como entra no código: a mesa sem gravata vira a camada de baixo; a gravata vira uma camada própria com `clip-path` que sobe a cada corte (8 cortes até o nó); o pedaço que cai é a mesma imagem recortada na faixa cortada, então tem o mesmo tecido. A tesoura fica por cima e fecha a cada corte.

| Arquivo | Estado |
|---|---|
| mesa-sem-gravata.jpg | prompt pronto, não gerado |
| gravata-sozinha.jpg | prompt pronto, não gerado |

## Estado em 18/11, manhã

| Arquivo de origem | Saída em `public/landing/` | Estado |
|---|---|---|
| fundo.jpg | fundo.webp (2400x1340) | pronto |
| gravata-sozinha.jpg | gravata.webp (453x2169) e tesoura.webp (562x1300) | recorte limpo, conferido sobre claro e escuro |
| frente.jpg | rosa.webp (467x424) | só a rosa; a taça é vidro sobre verde e não recorta limpo, fica de fora |
| pedaco.jpg | pedaco.webp | recortado, mas é a gravata com nó; o pedaço que cai vai sair da própria gravata.webp |
| mesa-sem-gravata | (falta) | gerada no Gemini, conversa "miniatura de casamento", última mesa; falta baixar |
