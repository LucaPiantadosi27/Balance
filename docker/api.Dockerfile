# syntax=docker/dockerfile:1

FROM node:22.24.0-alpine AS base
WORKDIR /app
RUN npm install -g pnpm@10.33.4

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY packages/shared/package.json packages/shared/package.json
COPY apps/api/package.json apps/api/package.json
COPY apps/api/prisma.config.ts apps/api/prisma.config.ts
COPY apps/api/prisma apps/api/prisma
COPY apps/web/package.json apps/web/package.json
RUN pnpm install --frozen-lockfile

FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
# BullMQ 6 treats ioredis as an optional peer. The API enables BullMQ whenever
# REDIS_URL is set, so the runtime image must include ioredis.
RUN pnpm --filter @balance/api add ioredis@5
RUN pnpm --filter @balance/shared build
RUN pnpm --filter @balance/api build

FROM node:22.24.0-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
RUN apk add --no-cache openssl \
  && addgroup -S balance \
  && adduser -S balance -G balance
COPY --from=build --chown=balance:balance /app/package.json /app/pnpm-workspace.yaml /app/.npmrc ./
COPY --from=build --chown=balance:balance /app/node_modules ./node_modules
COPY --from=build --chown=balance:balance /app/packages/shared ./packages/shared
COPY --from=build --chown=balance:balance /app/apps/api/package.json ./apps/api/package.json
COPY --from=build --chown=balance:balance /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build --chown=balance:balance /app/apps/api/dist ./apps/api/dist
COPY --from=build --chown=balance:balance /app/apps/api/prisma ./apps/api/prisma
COPY --from=build --chown=balance:balance /app/apps/api/prisma.config.ts ./apps/api/prisma.config.ts
COPY --from=build --chown=balance:balance /app/apps/api/src ./apps/api/src
COPY --from=build --chown=balance:balance /app/apps/api/tsconfig.json ./apps/api/tsconfig.json
COPY --chown=balance:balance docker/api-entrypoint.sh /app/docker/api-entrypoint.sh
RUN chmod +x /app/docker/api-entrypoint.sh
USER balance
EXPOSE 3000
CMD ["/app/docker/api-entrypoint.sh"]
