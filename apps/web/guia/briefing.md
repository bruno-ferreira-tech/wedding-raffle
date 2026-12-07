# Briefing: abertura da landing

Fase 1 da `guia-frontend`. Campos marcados com **(sugestão)** foram preenchidos pela IA a partir de `PRODUCT.md`, `DIRECAO.md` e do histórico das sessões; o usuário confirma ou corrige.

Estado: **confirmado em 18/11/2026.** Público e tom aceitos sem correção; palavras proibidas ficam as sugeridas ("tanto faz" do usuário); cena A escolhida "desde que bem executada"; ação secundária e identidade revistas (abaixo).

## Tipo
Landing page, só a primeira tela (abertura). As outras seções (telão, simulador, dúvidas, fechamento) ficam para depois.

## Público
**(sugestão)** Noivos de 25 a 35 anos montando a festa, olhando no celular entre orçamentos de buffet e decoração. Querem um jeito de arrecadar para a lua de mel que não pareça vaquinha nem constranja os convidados. Às vezes um padrinho ajudando.

## Ação principal
Clicar em **Criar a gravata de vocês** (`/cadastro`).
Secundária: **Simular quanto vocês arrecadam**, que leva ao simulador da página. Pedido do usuário: a secundária também tem que chamar para a ação, não ser um "veja um exemplo" passivo.

## Tom
**(sugestão)** Convite impresso com humor leve. Chique pela tipografia e pelo espaço, divertido pelo gesto de cortar a gravata. Número na frente: o valor de cada pedaço (o casal escolhe), PIX na hora, quanto chega aos noivos.

**Tratamento (decidido em 06/12/2026):** noivos e padrinhos em "vocês"; o convidado, que paga sozinho no celular, em "você" ("Escolha seus pedaços", "Toque em pagar"). Vale para `/e/[slug]`, pedido e desafios.

## Palavras proibidas
**(sugestão)** "momento inesquecível", "mágico", "sonho", "realize", "experiência única", "celebre o amor", "plataforma", "solução".

## A ideia numa frase
**Escolhida: A**, com a condição do usuário de que seja bem executada. As outras ficam registradas para não voltar sem motivo.

* **A. A mesa da festa em miniatura (escolhida).** Uma mesa de festa de casamento brasileira em miniatura, à noite, vista de perto: bem-casados, docinhos em forminhas, taças, a maquininha com o QR do PIX e, no centro, a gravata azul marinho estendida sobre a toalha com uma tesoura dourada no meio do corte; luzes de festa desfocadas atrás.
* **B. A gravata pendurada.** Uma gravata de seda azul marinho enorme pendendo do alto, com a ponta já cortada e pedaços numerados caindo devagar diante de um salão à noite desfocado.
* **C. O noivo na pista.** O noivo de costas no meio da pista à noite, com convidados em volta segurando cada um um pedaço numerado da gravata dele.

## Referência de nível
1. **Pacote Zênite** (`C:\Users\bruno\Downloads\zenite`).
   * Vale: cena ilustrada feita sob medida e recortada em camadas, nome gigante como logo, painel de números vivos nos cantos, entrada em sequência, camadas que se mexem com o cursor, texto com número na frente.
   * Não vale: a ilha, as nuvens, o céu diurno, o assunto energia solar.
2. **Doh Donuts** (https://www.aura.build/templates/doh-donuts-good-92), indicado pelo usuário.
   * Vale: vontade de mexer, objeto que reage ao cursor, peças em profundidade.
   * Não vale: cores doces, humor infantil, confete colorido.

## Identidade
Decisão do usuário: o produto precisa de **identidade de marca de verdade** (símbolo e logotipo), não do nome solto em tipografia, que para ele tem cara de IA e não parece profissional. A identidade vira material da fase 2, junto com a imagem da cena. O símbolo atual (SVG da gravata com picote) foi chamado de "meia boca" e não serve de base.

## Textos da primeira tela
**(sugestão)**
* Marca no topo: símbolo e logotipo **Corta-Gravata** (a definir na fase 2)
* Título: a definir na especificação, a partir da frase abaixo
* Frase de apoio: **"Vocês escolhem quanto vale cada pedaço. Os convidados pagam no PIX e o dinheiro cai direto na conta de vocês."**
* Botão principal: **Criar a gravata de vocês**
* Ação secundária: **Simular quanto vocês arrecadam**
* Painel de números (canto esquerdo): **"Sábado · 23:10 · Festa de exemplo"** / **"Telão ao vivo"**
* Painel de números (canto direito): **"112 de 200 números · R$ 2.240 no PIX"**

Os números do painel são de uma festa de exemplo, não de um casal real.

## Já rejeitado
* Gravata 3D cobalto sobre papel claro (12/11): não agradou.
* Grade de números no lugar da gravata (12/11): "nada a ver com os modelos que passei".
* Versão coral com confete, inspirada nos donuts (12/11): "virou circo, infantil".
* Noite com gravata champanhe (12/11): parecia barra de ouro.
* Esmeralda com troca de tecido e luzes de festa (13/11): "curti, mas não muito".
* Ateliê, Gala e Brinde (13/11): mesma composição, só mudavam as cores.
* Fita, gravata deitada em papel azul (17/11): "genérica, com cara de IA".
* Fita refeita (17/11): logo fraco, textos espalhados, régua sem sentido, frase mandando tocar na gravata em vez de um sinal visual.
* Abertura sem 3D com foto de banco, noite e Bodoni (17/11): não agradou.
* Telão em painéis, total à esquerda e lista à direita (30/11): "ridículo". Era um painel de números; a compra virava uma linha de tabela.
* Telão com a gravata pendurada, recortes de gravata e tesoura sobre o salão (30/11): "ridículo, muito amador". Recortes colados sem luz nem apoio parecem clip art; composição imagem à esquerda e texto à direita; tamanhos escolhidos sem referência medida. Próximo: caminho tipográfico de transmissão ao vivo, com parâmetros medidos em referências (guia/telas/telao-referencias.md).

## Restrições
Next.js 15, React 19, Tailwind 4, `gsap` já instalado. Celular primeiro. Paleta do `DESIGN.md`: azul marinho e dourado. Taxa de 4,9% por número pago. Sem prova social inventada.

## Mudanças de 18/11 (retorno do usuário)

* **"Rifa" é palavra proibida na página.** O produto é "o corte da gravata"; a unidade é "pedaço", nunca "número". **Correção de 18/11:** o produto tem sorteio de prêmio entre os pedaços pagos (PRODUCT.md e /dashboard/sorteio). Trocar a palavra não muda a natureza jurídica; falta avaliação jurídica sobre o sorteio.
* **O valor é do casal.** Nenhum texto fixa R$ 20 como regra; R$ 20 aparece só como valor da festa de exemplo, e o painel tem um seletor (R$ 10, 20, 50).
* **O corte precisa mudar a gravata.** Hoje o pedaço é um enfeite que cai por cima da foto. Próximo passo: gravata em camada própria (ver `material.md`, imagens 6 e 7).
