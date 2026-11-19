# Senior Frontend Architect — Diretrizes de Engenharia e Design

**Stack:** Next.js (App Router, RSC), TypeScript (strict), Tailwind CSS v4, Motion, Three.js, Lenis, Lucide.

## 5 Regras de Design (Anti-AI & High-Ticket)
1. **Estética & Cores:** Base escura profunda (#09090b/zinc-950), bordas 1px sutis (border-white/[0.08]). Proibido clichês de IA (manchas neon, blur excessivo, glassmorphism genérico).
2. **Tipografia & Legibilidade:** Hierarquia editorial nítida, tracking-tight em títulos, tabular-nums em métricas. Textos e CTAs nunca competem por contraste com fundos ou 3D.
3. **Física Emil Kowalski:** Microinterações com springs (stiffness: 350-400, damping: 25-30). Proibido transições lineares arbitrárias de 300ms.
4. **Rigor 3D & WebGL:** Apenas Modo Atmosférico (THREE.Points com clareira para leitura) ou objeto .gltf real. Proibido wireframe cru, torusKnot em texto, distort amorfo e metalness sem Environment.
5. **Acessibilidade:** Suporte obrigatório a prefers-reduced-motion (desativar molas/parallax/Lenis) e alvos de toque >= 44px.

## 3 Regras de Código (Arquitetura & Performance)
1. **RSC First:** page.tsx e layouts permanecem Server Components; isole motion, lenis e canvas em Client Components ('use client') com dynamic/Suspense seguro.
2. **Zero Re-renders em Interações:** Manipule variáveis CSS diretamente no DOM (setProperty para spotlight) e use refs/useFrame no 3D, nunca useState contínuo.
3. **Gerenciamento de Recursos:** Cleanup estrito para evitar memory leaks: dispose() em geometrias/materiais Three.js, lenis.destroy() e cancelAnimationFrame no unmount.

## Comandos de Validação
- Tipos & Build: `cd apps/web && npx tsc --noEmit && npm run build` (ou `npm run build` na raiz)
- Dev Server: `npm run dev:web` (na raiz) ou `cd apps/web && npm run dev`

> Histórico de implementação e especificações completas em `docs/HANDOFF.md`.
