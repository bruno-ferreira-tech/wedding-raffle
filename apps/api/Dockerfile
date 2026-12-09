FROM node:22-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
RUN npm ci --workspace=@wedding/api --include-workspace-root && mkdir -p apps/api/node_modules

FROM base AS builder
COPY package.json package-lock.json ./
COPY apps/api/ ./apps/api/
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
RUN npm run build --workspace=@wedding/api

FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3001

WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules

COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY apps/api/drizzle ./apps/api/drizzle
# O seed (npm run db:setup) importa código fora de src/db; copia o src inteiro.
COPY apps/api/src ./apps/api/src

EXPOSE 3001

# A imagem aplica as migrações ao subir (com trava, seguro para várias réplicas).
ENV RUN_MIGRATIONS=true

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/health/ready || exit 1

CMD ["node", "apps/api/dist/main.js"]
