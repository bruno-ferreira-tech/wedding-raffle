# Auditoria da landing

Registro que eu (Claude) preencho ao fim de cada seção, seguindo `referencia/PLANO-LANDING.md`. Serve para o usuário conferir se o plano foi seguido e com que resultado.

## Resumo

| # | Seção | Estado | Fechada pelo usuário em |
|---|---|---|---|
| 1 | Abertura | reaberta em 17/11/2026: usuário rejeitou logo, ordem dos textos, régua e falta de convite ao corte | |
| 2 | Telão ao vivo | construída em `/nova` | 17/11/2026 |
| 3 | Simulador | construída em `/nova`, aguardando o usuário | |
| 4 | A noite | não começada | |
| 5 | Dúvidas | não começada | |
| 6 | Fechamento e rodapé | não começada | |
| Final | Página inteira | não começada | |

## Modelo de registro por seção

Copiar este bloco para cada seção.

```
### Seção N: nome

Data:
Arquivos tocados:
Referência usada e o que não foi copiado:
Guias da modern-web-guidance aplicados (id e o que mudou):

Prova
- Prints: 360 / 768 / 1024 / 1440 (onde estão)
- Rolagem lateral: sim ou não em cada largura
- Sobreposições encontradas:
- Console:

Crítica
- avoid-ai-design (saída do scanner e padrões SD vistos):
- impeccable (até três defeitos):
- web-design-guidelines (itens que falharam):

Rodadas de correção (até três):
1.
2.
3.

Verificação (saída real)
- tsc:
- eslint:
- vitest:

Pendências que ficaram:
Veredito do usuário:
```

## Seção 1: Abertura (registro retroativo, 17/11/2026)

Data: 16 e 17/11/2026
Arquivos tocados: `src/app/_herois/FitaHeroi.tsx`, `src/app/_herois/GravataPalco.tsx`, `src/app/herois/herois.css`, `src/styles/design-system.css`, `DESIGN.md`
Referência: mesa de alfaiate e fita métrica (objeto real); convite em papel azul algodão. Nada copiado de site.
Guias aplicados: `form-factor-adaptation` (alvos de 44 px, `text-wrap`); `scrollytelling` usado só na rota Capítulos.

Prova
- Prints em 1440x900 e 375x812 conferidos na sessão; 768 e 1024 conferidos antes da troca para o design system azul, ainda não depois.
- Rolagem lateral: não, em 375 e 1440.

Crítica
- avoid-ai-design, antes: SD5 (meia frase do título em itálico colorido) e SD4 (rótulos em caixa alta espaçada). Depois: 0 achados.
- impeccable: ainda não rodado nesta seção.
- web-design-guidelines: ainda não rodado nesta seção.

Verificação
- tsc: sem erros (16/11/2026).
- eslint: sem avisos nas heros (16/11/2026).
- vitest: 6 de 6 na página inicial antiga (16/11/2026).

Pendências que ficaram: rodar impeccable e web-design-guidelines; conferir 768 e 1024 no azul; migrar para `/`.
Veredito do usuário: aprovou a direção ("Na fita mesmo") e o tom de azul marinho; achou a tela ainda genérica antes do design system.

## Seção 2: Telão ao vivo

Data: 17/11/2026
Arquivos tocados: `src/app/_landing/SecaoTelao.tsx` (novo), `src/styles/landing-nova.css` (novo), `src/app/nova/` (rota nova com abertura e telão), `src/app/_herois/comum.tsx` e `FitaHeroi.tsx` (barra sem troca de versões fora da comparação), `DESIGN.md` (componente botão sobre noite).
Referência usada: o próprio telão do produto (`src/app/telao/Telao.tsx`) e a projeção num salão escuro. A gravata do telão é a mesma silhueta deitada da abertura. Nada copiado de site externo.
Guias da modern-web-guidance aplicados:
- `animate-element-entry-exit`: compra nova entra com `@starting-style` (opacidade e deslocamento), sem biblioteca, e sem deslocamento com movimento reduzido.
- `accessibility`, seção Live Regions: uma única região `role="status"`, que anuncia só a compra pedida pelo visitante; as compras automáticas não são anunciadas, para não virar ruído.

Prova
- Medidas por script em 360x740, 768x1024, 1024x768 e 1440x900: sem rolagem lateral e nenhum elemento fora da tela nas quatro.
- Prints conferidos nas quatro larguras no painel do navegador do app; não foram salvos em arquivo.
- Console: sem erro novo depois de recarregar. Os erros listados são antigos, de edições anteriores; a contagem ficou em 32 antes e depois de recarregar.
- Interação: pausar a festa automática congelou a contagem em 115 de 200 por 4 segundos; "Simular um PIX" levou a 117 e anunciou "PIX de R$ 40,00 recebido. Total R$ 2.340,00."

Crítica
- avoid-ai-design: scanner com 0 achados antes e depois das correções.
- impeccable, três defeitos do mais grave ao menos grave:
  1. Acessibilidade: a festa automática se atualizava sem fim, sem jeito de pausar (WCAG 2.2.2). Corrigido: o indicador "ao vivo" virou botão de pausar e continuar.
  2. Celular: o botão "Simular um PIX" vinha antes do telão, e o efeito acontecia fora da vista. Corrigido: no celular o botão vem depois do telão; no desktop continua na coluna do texto.
  3. Hierarquia: a gravata do telão, assunto da seção, estava menor que o total. Corrigido em parte: coluna do telão maior (4 por 8), desenho recortado mais justo e contorno vendido mais apagado. No desktop ficou maior; no celular segue pequena (58 px de altura).
- web-design-guidelines: foco visível em dourado claro sobre noite; alvos de toque de 44 px, botão de pausa incluído; movimento reduzido desliga a festa automática, o piscar do "ao vivo" e o deslocamento da lista; texto secundário sobre noite com contraste acima de AA.

Rodadas de correção: 1, com os três defeitos acima.

Verificação (saída real, 17/11/2026)
- tsc: sem erros.
- eslint: 0 erros; 1 aviso de diretiva sem uso, removida depois.
- vitest: 6 de 6 passando. São os testes da página inicial antiga; o telão novo ainda não tem teste próprio.

Pendências que ficaram:
- Gravata do telão pequena no celular.
- Teste automatizado do telão novo.
- Coluna de texto estreita no desktop; o título quebra em quatro linhas.
Veredito do usuário: "Acho que está bom" (17/11/2026). Seção fechada; as pendências acima ficam para a crítica final da página inteira.

## Seção 3: Simulador

Data: 17/11/2026
Arquivos tocados: `src/app/_landing/simulacao.ts` e `simulacao.test.ts` (novos, conta e testes), `src/app/_landing/SecaoSimulador.tsx` (novo), `src/styles/landing-nova.css`, `src/app/nova/page.tsx`.
Referência usada: a conta real do servidor (`apps/api/src/orders/orders.service.ts:546`, `Math.round` da taxa por pedido) e a fita métrica do DESIGN.md como medida da cartela de 2.000 números.
Guias da modern-web-guidance aplicados:
- `slider`: controle nativo `input type="range"`, valor formatado em `aria-valuetext`, trilho e preenchimento por variável CSS; o trilho tem contraste acima de 3:1 com o papel.
- `accessibility`, seção Live Regions: um anúncio só, 700 ms depois que a pessoa para de mexer, em vez de anunciar cada passo da régua.

Testes antes do código (test-driven-development)
- 6 testes da conta escritos primeiro. Contra um esboço vazio, 5 falharam com o motivo certo ("expected +0 to be 300" e semelhantes); o sexto ("não marca como limitado") passou porque o esboço devolvia falso. É um teste de guarda, não prova sozinho.
- Depois da implementação: 6 de 6.
- Ressalva escrita no código e na tela: o servidor arredonda por pedido; o simulador trata cada número como um pedido, então é estimativa.

Prova
- Medidas por script em 360, 768, 1024 e 1440: sem rolagem lateral, nenhum elemento fora, réguas com 44 px de altura.
- Teclado: foco na régua de convidados e seta para a direita 5 vezes levou de 150 para 200 pessoas, o valor para R$ 7.608,00 e o anúncio "Chega na conta de vocês: R$ 7.608,00."
- No celular, o resultado fica antes das réguas.

Crítica
- avoid-ai-design: 0 achados.
- impeccable, dois defeitos (não achei um terceiro que valesse):
  1. O progresso da régua não se lia: parte cheia em tinta e resto em tinta suave, quase iguais. Corrigido: o resto virou marcas de régua.
  2. No celular o resultado vinha depois das três réguas, então mexer não mostrava efeito. Corrigido: resultado antes das réguas.
- web-design-guidelines: foco visível em tinta; alvo de toque de 44 px; movimento reduzido tira a animação da fita; dinheiro em dourado escuro (5,4:1), porque o dourado puro não passa AA no papel.

Rodadas de correção: 1.

Verificação (saída real, 17/11/2026)
- tsc: sem erros.
- eslint: sem avisos nos arquivos tocados.
- vitest na landing: 12 de 12. Suíte inteira do app web: 25 de 25 em 8 arquivos.

Pendências que ficaram: nenhuma conhecida nesta seção.
Veredito do usuário:

## Reabertura da seção 1, a pedido do usuário (17/11/2026)

O usuário viu a abertura em tela larga (cerca de 1900 px) e rejeitou:
1. O logo no canto superior esquerdo: só o nome em texto pequeno, sem marca.
2. Textos espalhados, sem ordem visual: rótulo solto, título à esquerda, convite isolado à direita, vão grande até a gravata.
3. A régua: os números 1 a 8 da régua não batem com os pedaços 08 a 01 da gravata, nem na ordem nem na posição, então ela não tem sentido.
4. A frase "Toque na gravata para cortar a ponta" no lugar de um indicativo visual que leve a pessoa a tocar na gravata.

Por que minha crítica não pegou: o scanner só vê padrões no código, e eu conferi tokens, contraste e medidas, não a composição em 1920 px nem se a régua significava algo. Nenhuma das três skills de crítica foi usada nesta seção com o olhar de "o que a pessoa vê e faz nos primeiros três segundos".
Mudança no plano: acrescentar a largura 1920 e um teste de primeira impressão a toda seção (ver PLANO-LANDING.md, seção 5).

### Rodada de correção da abertura (17/11/2026)

Arquivos tocados: `src/app/_herois/FitaHeroi.tsx`, `GravataPalco.tsx` (linha de corte e destaque do próximo pedaço), `comum.tsx` (símbolo da marca), `src/app/herois/herois.css`.

O que mudou, ponto a ponto:
1. Marca: símbolo desenhado (gravata com a ponta cortada no picote dourado) ao lado do nome em Bodoni, maior.
2. Ordem visual: rótulo, título, apoio e botões num bloco só, alinhado à margem da marca e centrado na altura. A gravata entra deitada pela direita e a ponta aponta para o texto; os números agora leem 01 a 08 da esquerda para a direita.
3. Régua: saiu da abertura. Fica só no simulador, onde mede a cartela de 2.000 números.
4. Convite ao corte: tracejado dourado sobre a costura do próximo pedaço, com uma tesoura que vai e volta até o primeiro corte; o pedaço da ponta se ergue quando o mouse passa; o cursor vira tesoura. A frase "Toque na gravata" saiu. Valor arrecadado, contagem, tesoura de teclado e tecidos ficam numa etiqueta presa logo abaixo da linha de corte.

Defeito de código achado no caminho: as variáveis que a cena escreve na página (`--olhar-x`, `--balanco` e as novas de corte) nunca eram escritas, porque a comparação inicial era com NaN, que dá sempre falso. Isso também desligava, sem eu ter percebido, a paralaxe do texto nas heros da rodada 1. Corrigido iniciando com infinito.

Primeira impressão (passo 5b), olhando 1920 e 375
- Ordem do olho: título, depois a massa escura da gravata, depois a tesoura na ponta, depois a etiqueta com o valor, por último o botão. O botão principal fica abaixo do título e alinhado a ele; é a quinta coisa vista, o que me parece aceitável numa página que quer primeiro mostrar a ideia.
- Textos: um bloco só no desktop. No celular, título ao lado da gravata e convite embaixo, na área do polegar.
- Sinal no objeto: sim, tracejado e tesoura na própria ponta, sem frase.
- Decoração com sentido: o tracejado é o corte; a etiqueta é o dinheiro. Não sobrou elemento sem função.
- Marca: agora tem símbolo; ainda é pequena e simples, e não passou por um designer de marca.

Prova
- Medidas por script em 375, 768, 1024, 1440 e 1920: sem rolagem lateral, etiqueta sem encostar no texto e dentro da tela.
- Em 1024 a gravata invadia o título; corrigido encolhendo a gravata em telas largas de proporção média.
- No tablet havia um vão grande até o texto; corrigido com gravata maior no tablet.
- Clique na ponta em 1440: o pedaço caiu, a etiqueta foi a "R$ 20,00, 1 de 8 pedaços" e a tesoura parou de pulsar.

Crítica
- avoid-ai-design: 0 achados nos arquivos da abertura. O scanner acusou rótulos em caixa alta em `herois.css`, mas todos nas heros de comparação antigas (Ateliê, Gala, Brinde, Vitrine, Capítulos), não na landing.
- impeccable: (1) em 1920 sobra uma faixa vazia no quarto de baixo da tela; (2) o fim da gravata do lado direito mostra a costura do nó cortada pela borda, um pouco seca. Os dois ficaram como pendência.
- web-design-guidelines: a tesoura animada é decorativa (`aria-hidden`); o corte pelo teclado está no botão da etiqueta; movimento reduzido para a tesoura e o tracejado; alvos de 44 px.

Verificação (saída real)
- tsc: sem erros. eslint nas heros e em `/nova`: sem avisos. Suíte do app web: 25 de 25.

Pendências: faixa vazia embaixo em 1920; borda direita da gravata; no celular os tecidos ficam escondidos (só aparecem a partir de 640 px).
Veredito do usuário:

## Abertura, rodada Aura (16/11/2026)

Motivo: o usuário comparou com os templates da Aura e disse que a nossa parecia amadora. Diagnóstico registrado: título fino e pequeno (Bodoni 400, 75 px), 40% da tela vazia, topo quase vazio, só 2 bordas e 1 sombra na seção, fundo chapado sem profundidade.

Referência travada: estrutura do Doh Donuts (aura.build). Copiado: a estrutura (título pesado ocupando a altura, objeto grande saindo pela borda, menu em pílula, selo com ponto, última linha do título em outra cor). Não copiado: textos, marca, cores, o donut.

O que mudou:
- Fundo royal com luz atrás da gravata; texto em papel claro.
- Título "Corte a gravata no PIX." em Bodoni 800, até 18,5 svh, sombra dura curta em noite; última linha em ouro claro e itálico (SD5 aceito de propósito, com comentário de ignorar).
- Barra própria: marca com subtítulo e menu em pílula (O telão, Quanto rende, Entrar). A seção do telão ganhou id="telao".
- Botão em pílula ouro claro com canhoto e sombra dura.
- Gravata maior entrando pela direita; no celular ela também fica deitada, numa faixa reservada entre o título e o convite.
- No largo, a etiqueta de valor virou cartão fixo no canto inferior direito.
- GravataPalco aceita topo.tablet.

Prova: prints em 360x740, 375x812, 768x1024, 1024x768, 1440x900 e 1920x1080; sem rolagem lateral em 360; três cortes pelo botão somaram R$ 60,00. tsc e eslint com saída 0. Scanner: 0 achados depois do comentário.

Pendente: o usuário fechar. Regra do plano "nunca dois fundos escuros seguidos" fica tensionada (abertura royal, telão noite); avaliar ao ver a página inteira.
