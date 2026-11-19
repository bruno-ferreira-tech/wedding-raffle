# Handoff do Projeto: Landing Page Industrial de Alto Padrão ("High-Ticket Web")

> **Documento de Contexto e Continuidade para Agentes de IA**  
> **Data de Atualização:** 25/09/2026 (ou 2026.09.25)  
> **Diretório da Aplicação:** `mvp_landing_page/high-ticket-web`  
> **Repositório:** `wedding-raffle`

---

## 1. Visão Geral e Objetivo do Projeto

Estamos construindo uma landing page moderna com acabamento industrial de altíssimo valor percebido (**"high-ticket aesthetic" / "cara de site caro"**), inspirada na excelência visual e engenharia de interfaces de empresas como **Vercel, Linear, Apple e Raycast**.

### Princípios de Design & Anti-AI Slop:
- **Zero Clichês de IA:** Proibidos fundos com manchas neon roxas/azuis aleatórias, vidro translúcido exagerado em todos os cantos, ou textos robóticos genéricos.
- **Paleta Sóbria & Editorial:** Fundos grafite profundos (`#09090b` / `zinc-950`), bordas nítidas de 1px semitransparentes (`border-white/[0.08]` e `border-zinc-800/80`), tipografia display refinada com kerning apertado (`tracking-tight`) e números tabulares (`tabular-nums`).
- **Microinterações Físicas:** Transições de estado com física de mola realística (padrão Emil Kowalski: `type: "spring", stiffness: 400, damping: 25-30`), nunca curvas arbitrárias de 300ms lineares.
- **Acessibilidade Vestibular Estrita:** Todas as animações e transições consultam dinamicamente `prefers-reduced-motion`, desativando molas amplas para usuários com sensibilidade a movimento.

---

## 2. Tech Stack & Dependências Principais

- **Framework:** Next.js 16.3+ (App Router, Turbopack, React 19, Server Components por padrão).
- **Tipagem:** TypeScript com checagem estrita (`strict: true`).
- **Estilização:** Tailwind CSS v4 (`@theme inline`, tokens CSS modernos).
- **Tipografia:** Fonte `Geist` e `Geist_Mono` via `next/font/google`.
- **UI Motion & Física:** `motion` (`motion/react` v13+) com `layoutId` e `AnimatePresence`.
- **3D & WebGL:** Three.js (`three` v0.186+) + React Three Fiber (`@react-three/fiber` v9+) + `@react-three/drei`.
- **Inércia de Rolagem:** `lenis` v1.3+ com `requestAnimationFrame` desacoplado.
- **Ícones:** `lucide-react`.

---

## 3. Diretrizes Rígidas do Agente (Frontend Orchestrator)

As regras do agente estão formalizadas em [`AGENTS.md`](file:///c:/Users/bruno/workspace/wedding-raffle/AGENTS.md) e na skill [`.agents/skills/frontend-orchestrator/SKILL.md`](file:///c:/Users/bruno/workspace/wedding-raffle/.agents/skills/frontend-orchestrator/SKILL.md).

### Protocolo de Resposta:
O protocolo prolixo de 3 partes foi removido para acelerar o desenvolvimento e manter as interações diretas e de alto valor.

### Diretrizes Rígidas para 3D & WebGL (Anti-Adivinhação):
1. **Proibições Estritas:**
   - NUNCA use `torusKnotGeometry`, `torusGeometry` ou malhas em `wireframe` cruas em backgrounds de texto.
   - NUNCA use `MeshDistortMaterial` em esferas isoladas para tentar criar "esculturas orgânicas" procedurais (gera manchas amorfas sem acabamento).
   - NUNCA instancie materiais reflexivos (`metalness > 0.5`) sem carregar explicitamente um `<Environment preset="..." />` ou mapa HDRI.
2. **Padrões de 3D Aceitos:**
   - **Modo Atmosférico (Padrão para Landing Pages):** Campo de partículas discreto (`THREE.Points`), grelha de coordenadas em perspectiva ou gradiente de ruído sutil.
   - **Modo Objeto/Showcase:** Apenas se houver um arquivo `.gltf` / `.spline` real no projeto carregado via `useGLTF`. Caso não exista asset modelado, use o Modo Atmosférico.
   - **Modo 2.5D de Interface:** Mockups de produto com CSS 3D (`transform-style: preserve-3d`, rotação em X/Y e iluminação direcional sutil).
3. **Critério de Legibilidade:** O 3D NUNCA deve competir por contraste com o H1 ou CTAs principais.

---

## 4. O Que Foi Construído e Implementado Até Agora

### 1. Tipografia Global e Resolução de Fontes (`src/app/layout.tsx` e `globals.css`)
- **Problema Corrigido:** O navegador caía em fallback serifado (*Times New Roman*) por desacoplamento de variáveis entre o Next.js e o Tailwind v4.
- **Solução Implementada:** Mapeamento explícito de `Geist` para a variável `--font-sans` no `layout.tsx`, com suporte a `--font-geist-sans` no `globals.css` e aplicação das classes `font-sans antialiased` no `<body>`.

### 2. Camada 3D Desacoplada com Partículas Morfológicas (`src/components/canvas/HeroScene.tsx`)
- **Padrão:** Client Component (`'use client'`) importado dinamicamente com fallback no `page.tsx` (`dynamic(() => import(...))` protegido por hidratação e ciclo de vida).
- **Estrutura 3D & Shader Customizado:**
  - Primitivo `<points>` com `ShaderMaterial` customizado e **6.000 partículas em 1 único draw call**.
  - **3 Formas Morfológicas** em atributos de buffer (`aPosA`, `aPosB`, `aPosC`):
    1. *Grade em Perspectiva:* Grid arquitetural que recua no horizonte com clareira no cone frontal de leitura.
    2. *Esfera Atmosférica:* Distribuição por espiral de Fibonacci com raio interno $\ge 2.2$ para negative space.
    3. *Anel Orbital / Giroscópio:* Torus chanfrado com inclinação tridimensional (~28° X, ~22° Z).
  - **Uniform `uProgress` (0 a 2):** Interpolação suave em dois estágios no vertex shader (`mix(aPosA, aPosB, ...)` e `mix(aPosB, aPosC, ...)`).
  - **Sincronização GSAP ScrollTrigger + Lenis:** Controlado com `scrub: 1` sincronizado diretamente via `lenis.on('scroll', ScrollTrigger.update)` e loop alimentado pelo `gsap.ticker`.
  - **Estética & Restrições Anti-AI:** Cor neutra `#a1a1aa`, opacidade controlada ($0.42 \le 0.45$), sem Bloom, sem materiais reflexivos e com clareira central preservando contraste estrito com o H1 e CTAs.
  - **Acessibilidade:** Se `prefers-reduced-motion` estiver ativo, o ScrollTrigger e animações são desativados, renderizando a forma estática a 60fps sem consumo excessivo.
  - **Cleanup sem Leaks:** Descarte rigoroso de `BufferGeometry`, `ShaderMaterial`, e remoção de triggers e listeners GSAP/Lenis.

### 3. Header Flutuante & Menu Mobile Completo (`src/components/layout/Navbar.tsx`)
- **Header Desktop:**
  - Barra suspensa centralizada em pílula (`max-w-4xl`), com `bg-zinc-950/70 backdrop-blur-md` e borda `border-white/[0.08]`.
  - O wrapper externo tem `pointer-events-none` e a barra tem `pointer-events-auto`, permitindo clicar livremente na Hero ao redor do menu.
  - Logo tipográfico: `INDUSTRIAL SYS`.
  - Botão de ação com mola tátil (`whileTap={{ scale: 0.97 }}`).
- **Navegação Móvel (Drawer / Dropdown):**
  - Trigger com ícones `Menu` / `X` visível em `< md:` com microinteração `whileTap={{ scale: 0.92 }}`.
  - Menu suspenso via `AnimatePresence` com mola `{ type: "spring", stiffness: 400, damping: 30 }`.
  - Alvos de toque acessíveis ($\ge 44\text{px}$ de altura), auto-fechamento ao clicar em link, backdrop para clique fora e listener para fechar com a tecla `Escape`.

### 4. Bento Grid Modular com Efeito Spotlight Linear/Vercel (`src/components/sections/BentoGrid.tsx`)
- **Grid Assimétrico de 4 Cards:**
  - Card 1 (2 cols): Telemetria de Borda Global (latência p99 de 11.4ms, matriz de 4 regiões GRU/IAD/FRA/NRT).
  - Card 2 (1 col): Uptime SLA Determinístico (99.995%, timeline de 30 dias operacionais).
  - Card 3 (1 col): Pipelines Concorrentes Tipados (4.2M evt/s, micro terminal V8 Isolates).
  - Card 4 (2 cols): Criptografia & Enclave Zero-Trust (TLS 1.3 Strict, AES-256-GCM, HMAC-SHA512).
- **Arquitetura Spotlight com Zero Re-renders:**
  - Sem `useState` para coordenadas. `onMouseMove` injeta diretamente `--mouse-x` e `--mouse-y` via `currentTarget.style.setProperty`.
  - `onMouseEnter` / `onMouseLeave` alternam `--spotlight-opacity`.
  - Camada de borda com `p-[1px]` e gradiente radial de 400px; superfície interna em `bg-zinc-950/80 backdrop-blur-md` com margem de 1px criando a linha de luz perimétrica.
  - Fallback automático para telas touch desativando o gradiente via `[@media(hover:none)]:hidden`.

### 5. Showcase de Código & Terminal Interativo (`src/components/sections/CodeShowcase.tsx`)
- **Abas Fluidas via Motion:** Alternância entre `CLI Deploy`, `TypeScript SDK` e `Schema Engine`.
- Pílula ativa animada com `layoutId="activeTabIndicator"` e física de mola (`stiffness: 400`, `damping: 30`).
- Terminal minimalista com botões traffic light monocromáticos e contador de linhas.
- Botão de cópia de comando com microinteração elástica em `AnimatePresence` (`stiffness: 500`, `damping: 25`), trocando temporariamente o ícone por um checkmark esmeralda.

### 6. Rodapé Industrial Minimalista (`src/components/layout/Footer.tsx`)
- Implementado como **Server Component puro (`RSC`)** com 0 KB de JavaScript.
- Indicador de status operacional em tempo real via CSS puro (`animate-ping`, "Todos os sistemas operacionais").
- 5 colunas com navegação para arquitetura, compliance (SOC2, ISO 27001) e repositório.
- Linha de copyright tipográfica em `font-mono text-xs`.

### 7. Provedor de Inércia de Rolagem (`src/components/providers/SmoothScrollProvider.tsx`)
- Instanciação de `Lenis` com `lerp: 0.1`, `duration: 1.2` e `smoothWheel: true`.
- Respeito estrito a `prefers-reduced-motion` (não inicializa ou destrói a instância caso o usuário prefira movimento reduzido).
- Cleanup de `cancelAnimationFrame` e `lenis.destroy()`.
- Envolvido em torno do `{children}` no [`layout.tsx`](file:///c:/Users/bruno/workspace/wedding-raffle/mvp_landing_page/high-ticket-web/src/app/layout.tsx), mantendo o layout como Server Component.

### 8. Página Principal Orquestrada (`src/app/page.tsx`)
- Server Component (`RSC`) puro, combinando o fluxo final de alta conversão:
  - `<Navbar />` (Header flutuante)
  - `<HeroSection />` com `<HeroActions />` (CTA primário de mola e link secundário)
  - `<BentoGrid />` (Grid de telemetria com Spotlight e título alinhado à esquerda)
  - `<CodeShowcase />` (Layout de 2 colunas: abas verticais à esquerda e terminal à direita)
  - `<Pricing />` (Tabela de preços com switcher mensal/anual e iluminação de borda)
  - `<WaitlistForm />` (Formulário de acesso com Server Action, 4 estados e molas)
  - `<Footer />` (Rodapé institucional)

### 9. Sistema de Design Tokens Impeccable (`globals.css` e `src/lib/tokens.ts`)
- **Escala Tipográfica Fluida:** `--text-display`, `--text-h1`, `--text-h2`, `--text-body`, `--text-mono` (Open Props reference).
- **Easings & Springs Nomeados:** `--ease-smooth`, `--ease-snappy`, `--ease-subtle`, `--ease-spring-snappy`, `--ease-spring-gentle` em CSS + `SPRINGS` (`snappy`, `gentle`, `elastic`) tipados em `tokens.ts`.
- **Níveis de Sombra & Borda:** 4 níveis (`subtle`, `card`, `float`, `elevated`) com alinhamento visual de alta fidelidade e rim highlights.
- **Espaçamento de Seção:** `--spacing-section-py`, `--spacing-section-header`, `--spacing-section-gap`, `--spacing-section-px`.
- **Refatoração Completa:** `Navbar`, `BentoGrid` e `CodeShowcase` migrados para consumir estritamente os tokens, eliminando valores literais arbitrários.

### 10. Painel do Produto em CSS 3D (`src/components/sections/ProductMockup.tsx`)
- **Arquitetura 3D Tátil:** `preserve-3d` com inclinação dinâmica nos eixos X e Y ($\pm 6^\circ$) usando `useMotionValue` + `useSpring` (`stiffness: 300, damping: 30`).
- **Iluminação Direcional Suave:** Camada de luz especular via gradiente radial móvel sincronizado à inclinação do cursor.
- **Reaproveitamento de Dados:** Telemetria de 320+ PoPs, latência de 11.4ms (matriz GRU/IAD/FRA/NRT), uptime de 99.995%, concorrência de 4.2M evt/s e atestação SGX.
- **Acessibilidade & Ergonomia:** Touch (`hover: none`) e `prefers-reduced-motion` desativam a inclinação, mantendo o painel perfeitamente estático com Zero CLS.

### 11. Seção de Precificação Industrial (`src/components/sections/Pricing.tsx`)
- **Arquitetura & Design Anti-AI:** 3 níveis de plano (Developer, Scale e Enterprise) alinhados à identidade técnica sombria, sem degradês neon saturados ou artifícios genéricos.
- **Destaque do Plano Recomendado (Scale):** Emoldurado por um contorno de luz sutil (`bg-gradient-to-b from-white/25 via-white/10 to-transparent`), feixe especular de 1px no topo e contraste sóbrio (`border-white/[0.08]`).
- **Switcher de Faturamento Mensal / Anual:** Pílula deslizante com `layoutId="billingIndicator"`, física de mola suave (`stiffness: 400`, `damping: 30`, via `SPRINGS.gentle`) e desconto de 20% no ciclo anual.
- **Tipografia & Métrica:** Valores formatados estritamente com `tabular-nums` para evitar saltos visuais na troca de periodicidade.
- **Acessibilidade Tátil:** Alvos de toque $\ge 44\text{px}$ em todos os botões e seletores (`min-h-[44px]`).

### 12. Formulário de Lista de Espera & Server Action (`src/components/sections/WaitlistForm.tsx` e `src/actions/waitlist.ts`)
- **Validação com Zod no Servidor:** Validação estrita de formato RFC, limites de caracteres e sanitização de dados no arquivo com `"use server"`.
- **Progressive Enhancement:** Opera nativamente sem JavaScript via HTTP POST padrão do HTML (`<form action={formAction} method="POST">`), recebendo estado renderizado pelo Next.js.
- **4 Estados Transparentes:**
  - `idle`: Campo de e-mail estilizado com kerning mono, placeholder técnico e botão de ação com mola `SPRINGS.snappy`.
  - `loading`: Desativação de campos, indicador giratório `Loader2` e anúncio acessível com `aria-busy="true"`.
  - `success`: Card celebratório com confirmação, indicador `#posição` em `tabular-nums`, confirmação de e-mail e botão com mola para cadastrar outro e-mail.
  - `error`: Banner de alerta com contraste nítido (`border-red-900/60 bg-red-950/30 text-red-300`) contendo a mensagem exata retornada pelo Zod.
- **Acessibilidade & Microinterações:** Container com `aria-live="polite"` e `role="status"`/`role="alert"`, transições com molas Emil Kowalski (`SPRINGS.gentle`/`snappy`), suporte total a `useReducedMotion` e alvos de toque $\ge 44\text{px}$.

---

## 5. Estrutura de Arquivos Criados / Modificados

```
mvp_landing_page/high-ticket-web/
├── src/
│   ├── actions/
│   │   └── waitlist.ts                    # Server Action com validação Zod e Progressive Enhancement
│   ├── app/
│   │   ├── layout.tsx                     # RootLayout (RSC) com Geist e SmoothScrollProvider
│   │   ├── page.tsx                       # HomePage (RSC) orquestrando todas as seções
│   │   └── globals.css                    # Tokens Tailwind v4 (@theme) e resolução de fontes
│   ├── lib/
│   │   └── tokens.ts                      # Design tokens de física de molas (SPRINGS/EASINGS)
│   └── components/
│       ├── canvas/
│       │   └── HeroScene.tsx              # Client Component R3F (ParticleField 6.000 pts morfológicas)
│       ├── layout/
│       │   ├── Navbar.tsx                 # Client Component flutuante com menu mobile e tokens
│       │   └── Footer.tsx                 # Server Component (RSC) industrial
│       ├── providers/
│       │   └── SmoothScrollProvider.tsx   # Client Component provedor de Lenis + GSAP ticker
│       └── sections/
│           ├── HeroActions.tsx            # Botões de ação do Hero (CTA primário com mola + link secundário)
│           ├── ProductMockup.tsx          # Painel do produto em CSS 3D com molas e luz direcional
│           ├── BentoGrid.tsx              # Grid assimétrico com cards Spotlight e tokens
│           ├── CodeShowcase.tsx           # Terminal interativo com abas layoutId e tokens
│           ├── Pricing.tsx                # Seção de precificação com switcher layoutId e luz sutil
│           └── WaitlistForm.tsx           # Formulário de acesso com Server Action, 4 estados e molas
.agents/
├── rules/
│   └── frontend-orchestration.md          # Regras gerais do orchestrator
└── skills/
    ├── frontend-orchestrator/SKILL.md     # Skill formal com regras 3D anti-adivinhação
    └── creative-technologist/SKILL.md     # Skill de design engineering
AGENTS.md                                  # Prompt e regras do orchestrator na raiz do repo
```

---

## 6. Comandos de Validação e Execução

Para executar ou validar a aplicação, navegue até a pasta da web:

```bash
cd mvp_landing_page/high-ticket-web

# 1. Checagem estrita de tipos TypeScript (deve retornar 0 erros):
npx.cmd tsc --noEmit

# 2. Build de produção completo com Turbopack (SSG estático):
npm.cmd run build

# 3. Execução do servidor de desenvolvimento:
npm.cmd run dev
```

*Status verificado:* `npx.cmd tsc --noEmit` retorna **0 erros** e `npm.cmd run build` conclui com todas as rotas estáticas pré-renderizadas com sucesso.

---

## 7. Correções do Checklist de Design System & Acessibilidade

Executadas rigorosamente na ordem de prioridade solicitada:

1. **Contraste WCAG AA:**
   - Textos legíveis migrados de `text-zinc-500` para `text-zinc-400` (e `text-zinc-600` para `text-zinc-500`), garantindo contraste mínimo de 7.7:1 sobre `bg-zinc-950` em `Pricing.tsx`, `WaitlistForm.tsx`, `CodeShowcase.tsx`, `BentoGrid.tsx` e `Footer.tsx`.
2. **Foco Visível Acessível:**
   - Adicionado `focus-visible:ring-2 focus-visible:ring-zinc-400 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950` em todos os links e botões do `Footer` e no menu mobile da `Navbar`.
3. **Redução de Movimento (Vestibular):**
   - Inserido `motion-reduce:animate-none` em todas as ocorrências de `animate-ping` e `animate-pulse` (`Footer.tsx`, `BentoGrid.tsx`, `ProductMockup.tsx`).
4. **Prevenção de CLS no Code Showcase:**
   - Fixado `min-h-[500px]` no corpo do terminal de `CodeShowcase.tsx`, estabilizando a altura entre abas com diferentes contagens de linhas (`cli` com 10 vs `sdk` com 18 linhas).
5. **Bundle Splitting & Otimização do Layout Raiz:**
   - Desacoplado GSAP e ScrollTrigger de `SmoothScrollProvider.tsx`, rodando o Lenis via `requestAnimationFrame` nativo.
   - GSAP e ScrollTrigger agora são carregados exclusivamente via `import()` dinâmico assíncrono dentro do `HeroScene.tsx`, eliminando ~75 KB de GSAP do bundle crítico inicial da aplicação.

---

## 8. Refatoração da HeroScene: Terreno em Perspectiva e Controle Estrito de Partículas

1. **ShaderMaterial com `gl_PointSize` Estritamente Limitado:**
   - Implementado `clamp(pointSize, 1.0, 3.0 * uPixelRatio)` no Vertex Shader, garantindo que nenhum ponto exceda 3px CSS mesmo em telas Retina/HiDPI, eliminando manchas borradas ou pontos gigantes perto da lente.
2. **Câmera Elevada e Terreno em Perspectiva na Metade Inferior:**
   - Câmera recuada e inclinada (`[0, 2.2, 7.8]`, `lookAt(0, -0.6, 0)`), eliminando o ângulo rasante.
   - O campo de 6.000 partículas se assenta como um terreno topográfico que ocupa harmonicamente a metade inferior da tela.
   - Desvanecimento (fade) composto: horizonte distante (`smoothstep(14.0, 7.2, -mvPosition.z)`), borda inferior próxima (`smoothstep(3.2, 5.0, -mvPosition.z)`) e bordas laterais (`smoothstep(6.5, 3.5, abs(pos.x))`).
3. **Clareira Central Absoluta (Anti-Competição de Contraste):**
   - Máscara de respiro em coordenadas de tela projetadas (`distText < 0.40`), garantindo 0 partículas e 0 opacidade sobre o H1 e os CTAs.
4. **Física e Microinterações:**
   - Parallax sutil e amortecido via `THREE.MathUtils.damp(..., 3.5, delta)` (física Emil Kowalski).
   - Cor `#a1a1aa`, opacidade base `0.40` (estritamente $\le 0.45$).
5. **Acessibilidade e Desempenho:**
   - `prefers-reduced-motion`: renderiza quadro perfeitamente estático e desativa ScrollTrigger e `useFrame`.
   - Cleanup completo de geometrias e materiais no unmount.

---

## 9. Próximos Passos Sugeridos para o Novo Agente

Se você for dar continuidade a este projeto, as seguintes tarefas são candidatos naturais para expansão:

1. **Seção de Prova Social / Depoimentos Técnicos:**
   - Adicionar uma seção de métricas com logotipos de empresas/tecnologias ou citações de engenheiros líderes com estética editorial sóbria.
2. **Integração Real de Banco de Dados para a Waitlist:**
   - Conectar o Server Action (`src/actions/waitlist.ts`) a um banco de dados relacional (ex: PostgreSQL / Drizzle / Prisma) ou serviço de e-mail transacional (ex: Resend).
3. **Metadados OpenGraph & SEO:**
   - Configurar `metadata` dinâmica no `layout.tsx` com `openGraph`, `twitter` cards e imagem social no padrão industrial.
