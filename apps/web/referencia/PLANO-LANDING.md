# Plano da landing page do Corta-Gravata

Plano para eu (Claude) ler no começo de cada sessão e seguir à risca. Também serve para o usuário auditar: cada etapa tem uma prova que fica registrada em `referencia/auditoria-landing.md`.

Escrito em 17/11/2026, depois de a hero Fita ser aprovada como direção e de o design system azul e dourado ficar pronto.

## 1. Antes de qualquer coisa, em toda sessão

1. Ler este arquivo inteiro.
2. Ler `apps/web/DESIGN.md`. É o contrato visual. Nenhuma seção inventa cor, fonte, raio ou sombra fora dele. Se faltar um token, eu acrescento ao DESIGN.md e a `src/styles/design-system.css` primeiro e aviso o usuário.
3. Ler `referencia/auditoria-landing.md` para saber em que seção paramos e o que ficou pendente.
4. Ler `referencia/decisoes.md` para não repetir o que já foi rejeitado.
5. Regra da empresa: código só quando a mensagem do usuário trouxer a palavra-chave de autorização. Subagentes não escrevem código; podem pesquisar e criticar. Subagentes sempre no modelo Sonnet.

## 2. Objetivo

Refazer a página inicial (`/`) inteira sobre o design system azul e dourado, seção por seção, partindo da hero Fita (`/herois/fita`). Ao final, `/` mostra a nova landing; as rotas `/herois/*` continuam como histórico de comparação até o usuário mandar apagar.

Fora do escopo deste plano: backend (há uma auditoria com riscos graves de dinheiro e segurança, a ser tratada depois da landing, por decisão do usuário em 17/11/2026), painel dos noivos, telas do convidado.

## 3. Skills e o papel de cada uma

Usar só estas. Carregar a skill no momento da etapa, não todas de uma vez.

### Para construir

| Skill | Papel | Quando carregar |
|---|---|---|
| `metodo-referencia` | Processo: uma seção por vez, referência travada, até três defeitos por rodada, até três rodadas, usuário fecha antes da próxima | Início de cada seção |
| `sites-3d` | Só a parte técnica: estrutura Next.js, rolagem com GSAP ou CSS, cena 3D. A direção visual dela **não** vale aqui; quem manda é o DESIGN.md | Seções com cena ou movimento (abertura, telão) |
| `modern-web-guidance` | Padrão moderno de HTML, CSS e JS antes de escrever solução caseira. Buscar com consulta curta em inglês e citar o guia aplicado no fim da entrega | Ao implementar cada seção |
| `emil-design-eng` | Tempo, curva e resposta de cada interação | Seções com algo para mexer |
| `ui-forager` | Achar componente pronto que encaixe (controle deslizante, acordeão). Os tokens continuam vindo do DESIGN.md | Pontualmente |
| `test-driven-development` | Só para lógica: cálculo do simulador (taxa de 4,9%, líquido, arredondamento) | Seção simulador |

### Para criticar

| Skill | O que pega | Como rodar |
|---|---|---|
| `avoid-ai-design` | Cara de IA. Rodar o scanner (`node <skill>/scripts/detect.mjs <arquivos>`) e conferir os padrões SD1 a SD8 e o teste de silhueta | Fim de cada seção e na página inteira |
| `impeccable` (modo crítica) | Hierarquia, espaçamento, tipografia, ritmo, o que parece datado | Fim de cada seção e na página inteira |
| `web-design-guidelines` | Acessibilidade e UX: foco, contraste, alvo de toque, movimento reduzido, formulário | Fim de cada seção |
| `verification-before-completion` | Nada é entregue sem prova: prints, testes, console | Antes de mostrar qualquer seção |

### Fora, de propósito

- `design-taste-frontend`: sobrepõe o impeccable.
- `brainstorming`: pergunta uma coisa por vez; o usuário pediu para eu não perguntar escolha de gosto.
- `produto-web`: é para sistema logado.
- `subagent-driven-development`: não instalada; subagente não escreve código.

## 4. Seções, na ordem

O conteúdo de cada seção vem dos arquivos atuais em `src/app/_landing/` e do `PRODUCT.md`; o visual vem do DESIGN.md. Não inventar prova social, números de clientes ou depoimentos.

| # | Seção | Fundo | O que o visitante faz | Origem do conteúdo | Assinatura |
|---|---|---|---|---|---|
| 1 | Abertura | papel | Corta a gravata deitada, troca o tecido | `_herois/FitaHeroi.tsx` (pronta, só migrar) | Fita métrica sob a gravata |
| 2 | Telão ao vivo | noite | Simula um PIX e vê a lista e o total subirem | `_landing/Telao.tsx` | Total em dourado; gravata do telão encolhe |
| 3 | Simulador | papel | Ajusta convidados, valor do número e números por convidado; lê o líquido | `_landing/Simulador.tsx` | Fita métrica como barra do resultado |
| 4 | A noite | papel | Lê os quatro momentos (escolher, pagar, telão, sorteio) | Capítulos de `_herois/CapitulosHeroi.tsx` | Horários da festa, não 01/02/03 |
| 5 | Dúvidas | papel claro | Abre as seis perguntas | `_landing/Duvidas.tsx` | Acordeão nativo |
| 6 | Fechamento e rodapé | noite | Cria a rifa | `_landing/Landing.tsx` (`Fechamento`) | Fita métrica completa, toda vendida |

Regras de composição da página inteira:
- Nunca dois fundos escuros seguidos.
- Fita métrica no máximo uma vez por tela.
- Até 7 telas de rolagem no total, sem indicador de capítulos.
- Cada seção com um título; nenhum rótulo em caixa alta espaçada.

## 5. Roteiro de cada seção

Repetir para cada seção da tabela acima.

1. **Ler.** Arquivo de origem, DESIGN.md, a seção anterior já pronta.
2. **Referência.** Pela `metodo-referencia`, escrever em uma frase qual é a referência da seção e o que não será copiado. Se o usuário já deu uma, usar a dele.
3. **Guia técnico.** Rodar `modern-web-guidance search` para o padrão da seção (ex.: "range slider input", "accordion details summary", "live region updates") e ler o guia.
4. **Construir.** Só essa seção, em `src/app/_landing/`, usando só tokens `--cg-*`. Manter o comportamento e os testes existentes; ajustar os testes quando o texto mudar.
5. **Prova.** Prints em 360x740, 768x1024, 1024x768, 1440x900 e 1920x1080; checar rolagem lateral e sobreposição por script; console sem erro.
5b. **Primeira impressão** (acrescentado em 17/11/2026, depois de o usuário rejeitar a abertura). Olhando o print de 1920 e o de 360, responder por escrito, antes da crítica das skills:
   - O que o olho vê primeiro, segundo e terceiro? É a ordem que a seção quer?
   - Os blocos de texto formam um grupo só, alinhados a um eixo, ou estão espalhados pelos cantos?
   - Se há algo para mexer, existe um sinal visual no próprio objeto (não uma frase) que faz a pessoa querer tocar?
   - Cada elemento decorativo significa algo que a pessoa entende sem explicação? Se não, sai.
   - A marca no topo parece uma marca ou um texto qualquer?
6. **Crítica.** Na ordem: scanner do `avoid-ai-design`, crítica do `impeccable`, checklist do `web-design-guidelines`. Escrever no máximo três defeitos, do mais grave ao menos grave.
7. **Corrigir.** Até três rodadas. Se na terceira ainda houver defeito de hierarquia, parar e dizer ao usuário o que não fecha.
8. **Verificar.** `npx tsc --noEmit`, `npx eslint` nos arquivos tocados, `npx vitest run src/app/_landing`. Pela `verification-before-completion`, só afirmar que passou com a saída na mão.
9. **Registrar.** Preencher a linha da seção em `referencia/auditoria-landing.md`.
10. **Mostrar.** Prints e a lista de defeitos corrigidos e não corrigidos. Esperar o usuário fechar a seção antes da próxima.

## 6. Crítica final da página inteira

Depois da seção 6:

1. Prints da página inteira nas quatro larguras.
2. `avoid-ai-design` na página inteira, incluindo o teste de silhueta e o de deriva entre seções (catálogo X1).
3. `impeccable` olhando ritmo entre seções, repetição de padrões e peso da fita métrica.
4. `web-design-guidelines` com navegação por teclado do começo ao fim.
5. Teste com movimento reduzido ligado.
6. `npm run build` do app web.
7. Registrar tudo no fim do arquivo de auditoria.

## 7. Critérios para dizer que uma seção está pronta

- Usa só tokens do DESIGN.md.
- Scanner sem P0 e sem padrão SD que o DESIGN.md não permita.
- Contraste AA em todo texto; alvos de toque de 44 px.
- Sem rolagem lateral e sem sobreposição em nenhuma das quatro larguras.
- Tipos, lint e testes passando, com a saída registrada.
- O usuário fechou a seção.

## 8. O que não fazer

- Não refazer várias seções de uma vez.
- Não usar vários agentes construindo em paralelo.
- Não trocar o conceito da gravata nem a paleta sem o usuário pedir.
- Não copiar textos, marcas ou imagens das referências.
- Não commitar sem o usuário pedir.
