# Desafios da festa

Complemento do Corta-Gravata para o meio da festa. Estado: **proposta escrita em 22/11/2026, aguardando aceite.**

## A ideia em uma frase

Os noivos deixam alguns desafios prontos ("uma foto com a noiva"). O convidado cumpre o desafio, manda a foto pelo celular, o padrinho aprova, a foto sobe para o telão, e o convidado ganha **um pedaço bônus na próxima compra**.

## Por que

* A venda de pedaços tem um pico no começo e esfria. O desafio dá um motivo para o convidado voltar ao celular no meio da festa.
* O telão ganha conteúdo entre uma venda e outra.
* O bônus só vale junto com uma compra. A diversão puxa venda, em vez de tirar dinheiro dos noivos.
* De brinde, os noivos ficam com um álbum da festa feito pelos convidados.

## Regras

1. **Nenhuma foto vai ao telão sem aprovação.** Quem aprova é o padrinho, no modo padrinho, com o PIN que ele já usa. A aprovação também confirma que o desafio foi cumprido.
2. **O bônus é de 1 pedaço por desafio aprovado**, no máximo 1 por convidado em cada desafio.
3. **O bônus só vale numa compra paga.** O pedido com o bônus reserva 1 pedaço a mais, a preço zero. Se o PIX não for pago, o bônus volta a valer, até as vendas fecharem.
4. **Há um teto de bônus por festa.** Os noivos definem esse teto no painel. O padrão é 5% dos pedaços (25 numa gravata de 500). Quando o teto é atingido, os desafios continuam valendo foto no telão, mas sem bônus, e a tela avisa.
5. **O bônus vence quando as vendas fecham.** Não existe bônus no sorteio sem compra.
6. **As fotos são apagadas 30 dias depois da festa.** Antes disso, os noivos podem baixar o álbum. O convidado aceita, ao enviar, que a foto pode aparecer no telão.

7. **A IA decide o que é certo e o padrinho fica com as dúvidas** (ver "Moderação por IA"). A IA só aprova com certeza; o padrinho pode liberar o que ela barrou e tirar do telão o que ela aprovou. É melhor uma foto boa esperar do que uma foto ruim aparecer.

> Ponto em aberto: a parte legal. Não tenho certeza de que um pedaço sem custo extra, ganho junto com uma compra, não muda o enquadramento do sorteio. Vale uma consulta antes de lançar.

## As telas

### Painel dos noivos: aba "Desafios"
* Uma lista pronta para marcar, com 3 a 5 desafios ligados por padrão:
  * Uma foto com a noiva
  * Uma foto com o noivo
  * Um brinde com alguém que você conheceu hoje
  * A pior dança da pista
  * A mesa inteira numa foto só
  * Alguém usando um pedaço da gravata
* Opção de escrever um desafio próprio, com até 60 caracteres.
* Teto de bônus, com o padrão de 5%.
* Um contador: fotos recebidas, aprovadas e bônus usados.
* Um botão "Baixar o álbum", ativo depois da festa.

### Convidado: no link da festa
* Na página da festa, ao lado de "Escolher pedaços", entra a opção **"Desafios"**.
* Lista dos desafios abertos. Os que a pessoa já cumpriu aparecem marcados.
* Ao tocar num desafio, a câmera abre **dentro da página** (getUserMedia), sem opção de galeria, com o botão "Virar" para a câmera da frente. Assim uma foto antiga ou de outra festa não entra. A foto é reduzida no próprio celular, para no máximo 1600 px em JPEG, antes de subir.
* Se a câmera não abrir (permissão negada, navegador sem suporte, página sem HTTPS), aparece o motivo e o botão **"Escolher do celular"**. Essa foto segue o modo de aprovação que o casal escolheu, mas vai marcada **"Da galeria"** para o padrinho. A origem é o que o celular declara: aviso, não prova.
* **Foto repetida não entra.** O servidor calcula uma impressão digital visual da foto (dHash de 64 bits) e recusa, com 409, uma foto igual ou quase igual a outra já enviada na festa, de qualquer celular. Recompressão, redução e edição leve continuam sendo "a mesma foto" (até 5 bits de diferença); fotos diferentes medidas ficaram a 20 bits ou mais.
* **Outro navegador no mesmo celular** consegue um segundo bônus, porque o limite é por identificador guardado no navegador. Decisão de 30/11/2026: **manter assim**. Cada bônus fraudado exige uma foto nova aprovada e uma compra paga de 2 pedaços, e o teto da festa limita o total. Avaliados e deixados de lado: impressão digital do navegador (FingerprintJS aberto ou pago; não liga navegadores diferentes e pode confundir aparelhos iguais), código por WhatsApp no resgate do bônus (melhor opção se houver abuso real) e CPF de quem paga o PIX (depende do provedor escolhido).
* A pessoa informa o nome, que já vem preenchido se ela comprou antes, e envia.
* Estados da foto:
  * **Enviada:** "O padrinho vai olhar sua foto."
  * **Aprovada:** "Sua foto está no telão. Você ganhou 1 pedaço bônus na próxima compra." e um botão "Escolher pedaços".
  * **Recusada:** "Essa não entrou. Tente outra?", sem dizer o motivo.
* O bônus fica guardado neste celular e é aplicado sozinho na próxima compra. A tela de escolha mostra "+1 pedaço bônus" no resumo. Se a pessoa trocar de celular, ela tem um código curto, de 6 letras, para digitar.

### Padrinho: aba "Fotos"
* Uma fila de fotos, uma por vez e grande, com o nome da pessoa e o desafio.
* Embaixo da foto, a leitura da IA em uma linha: "Parece cumprir o desafio" ou "Não achei o brinde".
* Dois botões grandes: **"Vai pro telão"** e **"Não"**. Gesto de deslizar opcional.
* Um contador de pendentes na aba, para o padrinho ver que há fotos esperando.
* Uma lista separada, **"Barradas pela IA"**, com o motivo de cada uma. O padrinho pode liberar qualquer uma para o telão.
* Nos modos em que a IA aprova, cada foto que já foi ao telão tem o botão **"Tirar do telão"**.

## Moderação por IA

### Os três modos (o casal escolhe no painel)
1. **Padrinho aprova tudo.** Sem IA.
2. **A IA decide, o padrinho fica com as dúvidas.** É o padrão. A IA responde "aprovar", "duvida" ou "barrar". Aprovada e cumprindo o desafio vai direto ao telão; barrada vai para "Barradas"; dúvida, desafio não cumprido ou desafio que não dá para conferir chegam ao padrinho com a leitura dela. (Mudança de 29/11/2026: antes, toda foto esperava o padrinho.)
3. **A IA aprova sozinha.** Para festa sem padrinho disponível. O que a IA aprova vai direto ao telão; a dúvida é barrada; o padrinho pode tirar depois. O painel mostra um aviso claro ao escolher este modo.

### O que a IA barra
Barra só com certeza; o que for ambíguo vira "duvida" e vai ao padrinho. A IA só aprova com certeza. A lista vai no pedido para a IA, em português, e é ajustada com o tempo:
* nudez, roupa muito reveladora, gesto obsceno, ato sexual ou insinuação;
* bebida, cigarro ou droga em destaque, ou alguém aparentemente bêbado;
* alguém caído, chorando, de boca cheia, de olhos fechados, de costas sem querer ou num ângulo que favoreça zombaria;
* a noiva ou o noivo numa foto desfavorável;
* criança numa situação que exponha a criança;
* texto, cartaz, meme ou símbolo ofensivo dentro da imagem;
* gente ao fundo numa situação constrangedora;
* print de tela, foto de outra foto ou imagem baixada da internet.

### O que a IA confere no desafio
* Se a imagem mostra o que o desafio pede, quando dá para ver: um brinde, a pista de dança, a mesa inteira, um pedaço da gravata.
* Ela **não** identifica pessoas. "Foto com a noiva" vira "aparece alguém de vestido de noiva". Reconhecer rostos seria dado biométrico, e o produto não faz isso.
* Desafio que não dá para conferir pela imagem passa para o padrinho com "Não deu para conferir".

### A resposta da IA
Um JSON curto, validado antes de usar:
* `decisao`: `aprovar` ou `barrar`;
* `motivo`: uma frase para o padrinho, nunca mostrada ao convidado;
* `desafio`: `cumpre`, `nao_cumpre` ou `nao_da_para_saber`.

Resposta que não for esse JSON vale como "sem leitura": a foto vai para o padrinho. **Falha da IA nunca aprova uma foto**: se o serviço cair, demorar mais de 15 segundos ou responder errado, a foto cai na fila do padrinho, mesmo no modo 3.

### Aprender com o padrinho
Toda vez que o padrinho libera uma foto barrada ou recusa uma foto que a IA aprovou, a decisão fica registrada: o motivo da IA e a decisão dele, **sem a foto**. Esses casos servem para reescrever os critérios entre uma festa e outra. Não há treinamento de modelo.

### Provedor
* Gemini, pela biblioteca `@google/genai`, com um modelo rápido com visão. O modelo exato e o custo por foto são conferidos na tabela do Google antes de construir.
* A chave fica em `GEMINI_API_KEY` no `.env` da API, nunca no front nem no repositório.
* **Atenção à privacidade:** pelo que sei, no nível gratuito da API do Gemini o Google pode usar o conteúdo enviado para melhorar os produtos dele; no nível pago e no Vertex AI, não. Isso precisa ser confirmado nos termos atuais, e as fotos de convidados só devem ir para um nível que não use os dados. O texto de consentimento no envio diz que a foto passa por uma checagem automática.
* Sem a chave configurada, o produto funciona no modo 1, só com o padrinho.

### Telão
* Uma cena nova, **"Desafio cumprido"**. A foto aparece grande, com o nome da pessoa e o desafio, por 8 segundos.
* A cena se alterna com as vendas: venda nova tem prioridade e a foto espera.
* Quando há várias fotos na fila, o telão mostra uma por vez, sem repetir a mesma em menos de 10 minutos.
* A cena não aparece durante o sorteio.

## Por dentro (para a fase de código)

Tabelas novas na API:
* `challenges`: id, event_id, texto, ativo, ordem.
* `challenge_photos`: id, event_id, challenge_id, nome, arquivo, status (`pendente`, `aprovada`, `recusada`), token público, criado em, decidido em.
* `bonus_credits`: id, event_id, photo_id, código curto, status (`livre`, `reservado`, `usado`, `vencido`), order_id.
* `events`: coluna nova `bonus_cap_percent`, com padrão 5.
* `events`: coluna nova `moderation_mode` (`padrinho`, `ia_padrinho`, `ia`), com padrão `ia_padrinho` quando há chave da IA.
* `challenge_photos`: status novo `barrada`, e colunas `ai_decision`, `ai_reason`, `ai_challenge` e `ai_checked_at`.
* `moderation_feedback`: event_id, decisão da IA, motivo da IA, decisão do padrinho, criado em. Sem foto.

Moderação: roda logo depois do envio, fora da requisição do convidado (a resposta ao convidado não espera a IA). Uma fila em memória com no máximo 3 chamadas ao mesmo tempo, e o reconciliador pega fotos pendentes sem leitura depois de um reinício.

Pedidos: `orders` ganha `bonus_credit_id`. O pedido reserva N + 1 números, e `total_cents` continua sendo N vezes o valor. Quando o pedido expira, o crédito volta para `livre`. Quando é pago, vira `usado`.

Tempo real: o evento SSE `challenge.approved` leva o id da foto ao telão. O evento `challenge.submitted` leva o contador ao padrinho.

Arquivos: em produção, um armazenamento de objetos (S3 ou R2) com URL assinada. Em desenvolvimento, disco local. Limites de 5 MB por foto e 10 envios por convidado a cada 10 minutos. Uma rotina diária apaga as fotos de festas com mais de 30 dias.

## Ordem de construção

1. API: tabelas, envio de foto, aprovação e crédito de bônus, com testes. **Feito em 22/11/2026.**
1b. API: moderação por IA (Gemini), modos, lista de barradas e registro das discordâncias, com testes. **Feito em 26/11/2026.**
2. Padrinho: aba Fotos.
3. Telão: cena "Desafio cumprido".
4. Convidado: Desafios no link da festa e bônus na compra.
5. Painel: aba Desafios e álbum.
