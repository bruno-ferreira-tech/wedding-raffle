# Auditoria de detalhes do front end

Data: 2026-12-06. Quatro subagentes leram o código sem rodar o app. Os itens marcados com (conferido) foram verificados à mão depois.

## Feito em 2026-12-06

Itens 1, 2, 4, 5 (títulos por tela e "Gravata de {casal}" em /e/[slug]), 7, parte do 8 (html em noite; body e color-scheme ainda marfim/light) e 11 (noindex nas rotas privadas e de rascunho; robots.ts e sitemap.ts ainda não).
Item 3 dispensado: o botão de simular só aparece quando o provedor de PIX é o falso, de propósito.
Depois: prévia do WhatsApp (6) com cartão em `_og/cartao.tsx` (geral e por festa), metadataBase via NEXT_PUBLIC_SITE_URL, not-found, error e global-error (9).
Pendentes deste bloco: decidir o título da home (10), robots.ts e sitemap.ts, loading.tsx.
Bloco 2 feito: 12 (toast noite), 13 (`lib/useCopiar.ts` no PIX e no painel, com ícone e toast de falha), 14 (autofill em `.entrada`), 15, 16 (seleção global; barra, accent e caret em `.pagina`), 17 (estados de `.simular` e `.botaoClaro`; `aria-busy` nos botões de envio, cursor de progresso só quando ocupado). Também o placeholder subiu para 56% (item 34).
Pendentes do bloco 2: 18 a 21.
Bloco 3 feito: 22 ("plataforma" fora da home e do painel; sobra só em componentes antigos fora de uso), 24, 25 (maxLength 40; telão em até duas linhas), 26 (`lib/pix.ts`, teclado por tipo de chave; PIN não mexido), 28 e 29 (`lib/texto.ts`), código bônus em maiúsculas.
Não mexido de propósito: 23 (voz do convidado, decisão de marca), 27 ("R$ 10" nos botões de valor inteiro está certo em pt-BR).
Ainda há "rifa" na `/abertura` (rascunho) e vocabulário antigo em `/padrinho` e `/telao` (rotas antigas, aguardando decisão).

## Bloco 0: bugs de dinheiro (antes de qualquer polimento)

1. (conferido) Saque lê valor errado: `_painel/PainelNoivos.tsx:47` troca só a vírgula; "1.234,56" vira R$ 1,23. Placeholder em `:417` usa toFixed.
2. Duplo envio do pagamento: `_festa/FestaConvidado.tsx:231` e `:579`. O `disabled` só entra depois do render; duplo toque ou Enter rápido pode criar dois pedidos e dois PIX. Falta trava síncrona.
3. Botão "Simular PIX (teste)" visível ao convidado: `_festa/PedidoConvidado.tsx:223`.

## Bloco 1: identidade no navegador

4. Sem favicon, icon.svg, apple-icon e manifest (confirmado: nada em `src/app` nem em `public`). Sugestão de ícone: quadrado noite #0B1730, gravata seda #1A2A56 com listras ouro #C99A3F, sem texto, legível em 16 px.
5. Todas as abas com o mesmo título: só a home, abertura, nova e herois definem título. Falta template "%s · Corta-Gravata" no `layout.tsx:23` e título por tela (Entrar, Criar rifa, Painel, Telão, Padrinho, Pedido). `login/page.tsx` é client component e não pode exportar metadata.
6. Prévia no WhatsApp: sem openGraph, twitter, metadataBase nem opengraph-image. Ideal ter prévia dinâmica em `/e/[slug]` com nome dos noivos.
7. Sem theme-color: a barra do navegador no celular fica clara sobre o produto azul.
8. Fundo base creme: `styles/globals.css:60` e `:105` (color-scheme light). Aparece flash creme no overscroll, no carregamento e na troca de rota.
9. Sem not-found, error, global-error e loading: erro ou 404 cai na tela branca padrão do Next.
10. Título da home diz "paga a lua de mel" e o layout diz "no PIX": escolher um posicionamento.
11. Rotas privadas e de rascunho sem noindex (painel, telão, padrinho, pedido, herois, nova, abertura). Sem robots.ts e sitemap.ts.

## Bloco 2: estados e microinterações

12. Toast marfim sobre noite: `components/ui/sonner.tsx` usa next-themes sem ThemeProvider. Fixar tema escuro com tokens da marca.
13. Copiar PIX sem feedback visível de sucesso ou falha: `_festa/PedidoConvidado.tsx:111-121`. Copiar do painel sem catch: `_painel/PainelNoivos.tsx:111-115`. Timers não limpos.
14. Autofill pinta os campos de amarelo ou branco: nenhum `:-webkit-autofill` no projeto.
15. Sem `-webkit-tap-highlight-color`: piscada azul ao tocar no celular.
16. Seleção de texto em azul royal (`layout.tsx:35`), scrollbar clara do sistema, accent-color e caret fora da paleta.
17. Botões finais do pagamento (`.simular`, `.botaoClaro` em `_festa/pedido.module.css`) sem hover, active, disabled e loading.
18. Imagens sem width e height (layout shift): `DesafiosConvidado.tsx:243`, `FotosPadrinho.tsx:300`, `DesafiosNoivos.tsx:263`, `telao/Telao.tsx:306`.
19. Telão sem estado de reconexão nem de vazio: `_telao/TelaoFesta.tsx`.
20. Classes herdadas do tema marfim (`.wedding-button`, `.wedding-card-interactive` em `globals.css:130-190`) com hover exagerado e azul.
21. Raios, durações e easings sem escala (10, 12, 8, 6, 2 px; 300 a 1400 ms). Keyframes `respira` e `pulso` duplicados em três módulos.

## Bloco 3: texto e formulários

22. Palavra proibida "plataforma" em 5 lugares (landing e painel).
23. Convidado é tratado por "vocês" (`FestaConvidado.tsx:538`, `PedidoConvidado.tsx:119` e outros). Definir: noivos e padrinhos em "vocês", convidado em "você".
24. E-mail sem autoCapitalize none, autoCorrect off e spellCheck off (`CadastroTela.tsx`, `login/page.tsx`).
25. Nomes sem autoCapitalize words e sem maxLength; nome longo vai cortado no telão (ellipsis em uma linha).
26. Chave PIX sem teclado e máscara por tipo; PIN sem padrão único nos três lugares.
27. Valores "R$ {v}" montados à mão fora do `formatBRL`; campo de valor sem prefixo R$ visível.
28. Plural de "pedaço" copiado em 6 arquivos; centralizar.
29. Datas sem timeZone America/Sao_Paulo; "Ex:" e "Ex.:" misturados.

## Bloco 4: acessibilidade e toque

30. Diálogo da câmera sem foco inicial, Esc e retorno de foco: `_festa/CameraAoVivo.tsx:81`.
31. Faixa do vencedor no telão só dispensável com mouse: `_telao/TelaoFesta.tsx:521`.
32. Abas das faixas com role=tab sem navegação por setas: `FestaConvidado.tsx:393-399`.
33. Alvos de toque pequenos: botões da ficha 36 px (`festa.module.css:498`), segmento 42 px, alça da gaveta 20 px.
34. Contraste baixo: placeholder 36% (`acesso.module.css:249`), pedaço pago 28% (`festa.module.css:309`).
35. Rodapé do padrinho e barra do configurar sem safe-area do iPhone.
36. Movimento reduzido ignorado em `split-text.tsx`, `lib/confetti.ts` e no telão legado.

## Pergunta aberta

As rotas `/telao`, `/padrinho` e `/pedido/[id]` (código antigo, vocabulário de cartela e bilhete) ainda são usadas ou foram substituídas por `/e/[slug]/...`? Se foram substituídas, redirecionar ou apagar resolve vários itens de uma vez.
