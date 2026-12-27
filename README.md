# Balance

Personal and shared finance monorepo: NestJS API, Angular PWA, and shared TypeScript contracts.

Architecture, SRS, and the planned database schema live in [`docs/architecture/srs-architettura-db.md`](docs/architecture/srs-architettura-db.md).

## Requirements

- Node.js `^22.22.3`, `^24.15.0`, or `>=26`
- pnpm `10.33.4`
- Docker and Docker Compose (for PostgreSQL, Redis, and Mailpit)

## Quickstart

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm --filter @balance/shared build
pnpm --filter @balance/api start:dev
```

In a second terminal:

```bash
pnpm --filter @balance/web start
```

- Web: http://localhost:4200
- API health: http://localhost:3000/api/v1/health
- OpenAPI (non-production): http://localhost:3000/api/docs
- Mailpit UI: http://localhost:8025

## Workspace scripts

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm test
```

| Path | Package | Role |
| --- | --- | --- |
| `apps/api` | `@balance/api` | NestJS API, Prisma, Swagger |
| `apps/web` | `@balance/web` | Angular standalone PWA |
| `packages/shared` | `@balance/shared` | Enums, Zod schemas, money helpers |

## Local services

`docker compose up -d` starts:

- PostgreSQL 16 on `5432`
- Redis 7 on `6379`
- Mailpit SMTP `1025` and UI `8025`

Copy `.env.example` to `.env` and replace the JWT placeholders before any shared environment.

## Full stack with Docker

The `app` Compose profile builds and starts the API and web containers on top of the local services. The API container runs `prisma migrate deploy` and `prisma db seed` before listening. The web container serves the Angular build and proxies `/api/` to `api:3000`, including cookies for `HttpOnly` refresh tokens.

```bash
cp .env.example .env
docker compose --profile app up -d --build
```

- Web: http://localhost:8080
- API (direct): http://localhost:3000/api/v1/health
- API (via nginx): http://localhost:8080/api/v1/health
- Seeded login: `luca@balance.local` / `Password123!`

`API_NODE_ENV` defaults to `development` so refresh cookies work over local HTTP. Use `production` only behind HTTPS.

Stop the stack with `docker compose --profile app down`.
