# Especificação: telas de acesso (cadastro e entrar)

Fase 3 da `guia-frontend`. Escrita e aprovada em 18/11/2026; construída no mesmo dia. Fontes: `guia/briefing.md`, `guia/especificacao.md` (abertura da mesa), `DESIGN.md`, código atual em `src/app/cadastro/page.tsx` e `src/app/login/page.tsx`.

## 1. O que existe hoje e o que muda

As duas telas atuais usam o tema antigo (shadcn com classes `wedding-*`), cartão centralizado, rótulos em caixa alta espaçada e o vocabulário de rifa. Visualmente não conversam com a landing da mesa.

Problemas de produto encontrados no cadastro atual, que a tela nova resolve:

| Problema | Onde | Risco |
|---|---|---|
| Cria a festa com **R$ 20 fixo** por pedaço | `ticketPriceCents: 2000` | Contradiz a decisão de que o valor é do casal |
| Cria a festa com **1.000 pedaços fixos** | `totalNumbers: 1000` | O casal não escolhe o tamanho da gravata |
| Cria a festa com **PIN de padrinho `1234`** para todo mundo | `padrinhoPin: '1234'` | **Segurança:** qualquer pessoa que souber o padrão registra venda em dinheiro em qualquer festa |
| Senha mínima de 6 caracteres | validação no cliente | Fraco para uma conta que saca dinheiro; o servidor precisa da mesma regra |
| Mensagem "Sua rifa foi criada" | `toast.success` | Palavra proibida |

O PIN fixo é o mais grave e deve ser corrigido mesmo que o visual fique para depois.

## 2. A ideia

As telas de acesso são a continuação da mesa: mesmo fundo noite, mesma gravata. O formulário fica num bloco à esquerda; à direita, a gravata da própria festa sendo montada enquanto o casal preenche. É o mesmo princípio da abertura: o visitante mexe e vê o resultado.

**Regra de ouro:** nenhuma tela de acesso pode parecer de outro produto. Mesmo fundo, mesmos tipos, mesma marca, mesmo botão dourado da abertura.

## 3. Cadastro em dois passos (`/cadastro`)

Uma rota só, dois passos na mesma tela, com o passo atual escrito em texto ("Passo 1 de 2"), sem barra de progresso decorativa.

**Passo 1. A gravata de vocês** (vem primeiro porque é a parte divertida e prende o casal):

* Nomes do casal: campo de texto, exemplo "Marina e Bruno".
* Data da festa: campo de data.
* Valor de cada pedaço: o mesmo seletor da abertura (R$ 10, 20, 50) mais "Outro valor" com campo numérico de R$ 5 a R$ 500.
* Quantos pedaços: 100, 200, 500, 1.000 ou 2.000 em botões; padrão 500.
* À direita (no celular, acima do formulário e menor): a foto da gravata com o nome do casal escrito em Bodoni abaixo, o valor do pedaço e "Se todos forem vendidos: R$ X". O número muda na hora.
* Botão: "Continuar".

**Passo 2. A conta:**

* E-mail.
* Senha, com mínimo de 10 caracteres e o botão "mostrar" dentro do campo.
* WhatsApp (opcional), com a máscara (11) 99999-9999.
* PIN do padrinho: 4 dígitos **escolhidos pelo casal**, com a frase "Os padrinhos usam esse PIN para registrar quem paga em dinheiro." O PIN 1234 e sequências como 0000 e 1111 são recusados.
* Caixa de aceite dos termos e da política de privacidade (links; os textos não existem ainda).
* Botão: "Criar a gravata de vocês". Durante o envio: "Criando a gravata…".
* Link: "Voltar" para o passo 1, sem perder o que foi preenchido.

Depois de criar: vai para `/dashboard` com a mensagem "A gravata de vocês está pronta."

## 4. Entrar (`/login`)

* Título em Bodoni: "Bem-vindos de volta."
* E-mail, senha com "mostrar" e o link "Esqueci a senha" (a rota de recuperação não existe; o link fica escondido até existir).
* Botão: "Entrar no painel".
* Abaixo: "Ainda não têm a gravata? Criar a gravata de vocês".
* À direita: a mesa da abertura, parada, sem corte, com o véu noite por cima. Serve de lembrança do produto, não de interação.

## 5. Visual

Tokens do `DESIGN.md`, nenhum novo.

* Fundo `--cg-noite`; formulário sobre um painel `--cg-papel-claro` com cantos de 6 px (`--cg-cartao`), largura de 28rem, padding de 40 px (24 px no celular).
* Título do formulário: Bodoni 400, 2,25rem. Rótulos: Hanken 500, 14 px, em caixa normal (nada de maiúsculas espaçadas). Campos com 52 px de altura, borda `--cg-linha` de 1 px, foco com contorno `--cg-tinta` de 2 px.
* Erros embaixo de cada campo, em texto, ligados ao campo por `aria-describedby`; nada de caixa vermelha genérica no fim.
* Botão principal igual ao da abertura: 56 px, ouro, texto noite.
* Barra do topo igual à da abertura (símbolo das faixas e "Corta-Gravata"), sem os links de seção.

## 6. Movimento

Só o necessário: troca de passo com deslizamento de 24 px e opacidade em 300 ms; o valor total da gravata conta até o número novo em 400 ms. Com movimento reduzido, troca direta.

## 7. Acessibilidade e formulário

* Cada campo com `label`, `autocomplete` certo (`email`, `new-password`, `current-password`, `tel`), `inputmode="numeric"` no PIN e no valor.
* Ao avançar de passo, o foco vai para o título do passo novo.
* Ao errar, o foco vai para o primeiro campo com erro.
* Alvos de 44 px no mínimo.

## 8. Como conferir

1. Prints em 375 × 812 e 1440 × 900 dos dois passos do cadastro, do login e de cada estado de erro.
2. Navegação só por teclado do começo ao fim do cadastro.
3. Criar uma conta de teste no servidor local e conferir que a festa nasce com o valor, o tamanho e o PIN escolhidos.
4. Tipos, lint e testes passando.

## 9. O que depende do servidor

A API atual (`createDashboardEvent`) já recebe `ticketPriceCents`, `totalNumbers` e `padrinhoPin`, então o passo 1 e o PIN não exigem mudança no servidor. Falta conferir se o servidor exige a senha mínima e se recusa PINs fracos; se não, a regra só no navegador é contornável.

## Versão construída em 19/11/2026

Depois de quatro versões rejeitadas, o cliente escolheu as referências 4 e 6 do 21st.dev (`guia/referencias-cadastro-21st.png`):

* formulário à esquerda com os passos "1 · A gravata" e "2 · A conta" no topo;
* à direita, a prévia do telão da festa (`src/app/_acesso/PreviaFesta.tsx`), que usa o nome, o valor e o tamanho escolhidos e simula PIX chegando;
* passo 1: nomes e data na mesma linha, valor em seletor com "Outro", tamanho em seletor;
* passo 2: botão "Continuar com Google" desativado com "em breve" (falta a rota no servidor e as credenciais OAuth do cliente), e-mail, senha, WhatsApp e PIN lado a lado, aceite;
* entrar no mesmo modelo, com a prévia de exemplo.

