# Balance — Personal Finance & Shared Spaces — SRS, ADR e Schema DB (v1)

## 1. Decisioni Architetturali (ADR)

| Tema | Decisione | Motivazione |
|---|---|---|
| Repository | Monorepo TypeScript (`pnpm` workspaces) | Tipi e schemi Zod/DTO condivisi tra API e frontend in `packages/shared`. |
| Backend | **NestJS** (Modular Monolith) + **Prisma** + **PostgreSQL 16** + **Redis 7 / BullMQ** | Architettura a moduli nativi, query analitiche solide su Postgres, pronto per futuro `pgvector`/AI, stack già rodato in team. |
| Frontend | **Angular** (standalone + Signals) + Tailwind CSS + Apache ECharts + PWA | Stack familiare a Luca; mobile-first PWA per inserimento rapido da smartphone. |
| Auth & Permessi | JWT access (breve) + refresh token in cookie `HttpOnly` + `WorkspaceRoleGuard` su route `/api/v1/workspaces/:workspaceId/...` | Isolamento garantito lato server per workspace; nessun pacchetto RBAC esterno necessario per 4 ruoli (`OWNER`, `ADMIN`, `MEMBER`, `VIEWER`). |
| Precisione monetaria | Interi in centesimi (`BIGINT`, campo `amountCents`) + `currency` (`CHAR(3)`, default `EUR`) | Evita errori di arrotondamento float/decimal negli split; regola resto: i centesimi di scarto vanno al pagante (o primo partecipante ordinato). |
| Trasferimenti | `TransactionType.TRANSFER` con coppia di movimenti o `transferAccountId` | Sposta saldo tra conti dello stesso workspace senza alterare entrate/uscite/budget. |
| Saldi condivisi | `transaction_splits` + `settlements` separati | I rimborsi tra membri non falsano le categorie di spesa né i budget; saldi netti calcolati con query aggregate indicizzate su `workspace_id`. |

## 2. Struttura del Monorepo

```text
balance/
├── apps/
│   ├── api/                 # NestJS (modules: auth, workspaces, accounts, categories, transactions, splits, settlements, subscriptions, reminders, budgets, analytics, forecast)
│   └── web/                 # Angular standalone + Signals + Tailwind + ECharts + PWA
├── packages/
│   └── shared/              # Tipi TS, enum, DTO/validatori condivisi (es. Zod)
├── docker/                  # Dockerfile api, web, nginx/caddy
├── docs/
│   ├── architecture/        # Questo documento + contratto API
│   └── adr/
├── .github/workflows/ci.yml # Lint, typecheck, test (Postgres + Redis), build Docker
├── docker-compose.yml
└── pnpm-workspace.yaml
```

## 3. Taglio MVP (SRS per Release)

### Release 1 — Core usabile da subito (Luca & Gaia)
1. **Auth & Profilo**: registrazione, login, refresh token, logout, cambio password.
2. **Workspaces**: workspace `PERSONAL` creato automaticamente alla registrazione; creazione workspace `SHARED` (coppia/gruppo); inviti via token/link copiabile (email opzionale); ruoli `OWNER`, `ADMIN`, `MEMBER`, `VIEWER`.
3. **Conti (`accounts`)**: conti manuali (conto corrente, carta, contanti, risparmio), saldo iniziale, saldo attuale calcolato, giroconti (`TRANSFER`).
4. **Categorie (`categories`)**: preset iniziale per workspace + CRUD categorie/sottocategorie (entrata/uscita, icona, colore).
5. **Transazioni (`transactions`)**: CRUD entrate/uscite/trasferimenti, filtri per periodo/categoria/conto/stato (`CONFIRMED`, `PLANNED`, `CANCELLED`), Quick Add.
6. **Spese condivise & Saldi**: `paidByUserId`, modalità split (`EQUAL`, `PERCENTAGE`, `EXACT`), `transaction_splits`, calcolo automatico "chi deve quanto a chi", registrazione `settlements`.
7. **Dashboard base**: 4 KPI (saldo, entrate, uscite, risparmio), filtro periodo globale, 2-3 grafici ECharts (entrate vs uscite, spese per categoria, andamento saldo).

### Release 2 — Automazione e Pianificazione
8. **Abbonamenti & Ricorrenze (`subscriptions`)**: frequenza, prossimo rinnovo, costo mensile/annuale normalizzato, job giornaliero BullMQ idempotente (`(subscriptionId, occurrenceDate)`), scelta tra auto-registrazione o conferma con 1 click.
9. **Scadenze & Promemoria (`reminders`)**: finanziari e generici, priorità, stato completato, vista lista + calendario, notifiche in-app (+ email se abilitata).
10. **Budget (`budgets`)**: limiti mensili/annuali per categoria o workspace, soglie avviso 50%/80%/100%.
11. **Previsioni deterministiche (`forecast`)**: proiezione saldo a 3/6/12 mesi da saldo attuale + transazioni pianificate + abbonamenti + media storica spese variabili.

### Post-MVP
- Multi-valuta con tassi di cambio, allegati S3/R2, simulazioni what-if avanzate, Open Banking PSD2, Assistente AI (nl-to-expense, query in linguaggio naturale, anomalie).

## 4. Schema Database (12 Tabelle Core — PostgreSQL / Prisma)

1. `users`: `id (uuid)`, `email (unique)`, `passwordHash`, `name`, `avatarUrl?`, `createdAt`, `updatedAt`.
2. `workspaces`: `id`, `name`, `type (PERSONAL | SHARED)`, `currency (default 'EUR')`, `color`, `icon`, `createdById`, `createdAt`, `updatedAt`.
3. `workspace_members`: `id`, `workspaceId`, `userId`, `role (OWNER | ADMIN | MEMBER | VIEWER)`, `joinedAt`. Unique `(workspaceId, userId)`.
4. `workspace_invitations`: `id`, `workspaceId`, `email?`, `role`, `token (unique)`, `invitedById`, `expiresAt`, `acceptedAt?`, `createdAt`.
5. `accounts`: `id`, `workspaceId`, `name`, `type (CHECKING | CARD | CASH | SAVINGS | OTHER)`, `initialBalanceCents (bigint)`, `currency`, `isArchived`, `createdAt`, `updatedAt`. Index `(workspaceId)`.
6. `categories`: `id`, `workspaceId`, `parentId?`, `name`, `kind (INCOME | EXPENSE)`, `icon`, `color`, `isArchived`. Index `(workspaceId, kind)`.
7. `transactions`: `id`, `workspaceId`, `accountId`, `transferAccountId?`, `categoryId?`, `createdById`, `paidByUserId?`, `type (INCOME | EXPENSE | TRANSFER)`, `status (CONFIRMED | PLANNED | CANCELLED)`, `amountCents (bigint)`, `currency`, `description`, `notes?`, `paymentMethod?`, `occurredAt`, `subscriptionId?`, `occurrenceDate?`, `createdAt`, `updatedAt`.
   - Indici: `(workspaceId, occurredAt)`, `(workspaceId, categoryId)`, `(workspaceId, accountId)`, unique parziale `(subscriptionId, occurrenceDate)` dove `subscriptionId IS NOT NULL`.
8. `transaction_splits`: `id`, `transactionId`, `userId`, `shareType (EQUAL | PERCENTAGE | EXACT)`, `percentage? (decimal 5,2)`, `amountCents (bigint)`. Unique `(transactionId, userId)`. Invariante applicativo: `SUM(amountCents) == transaction.amountCents`.
9. `settlements`: `id`, `workspaceId`, `fromUserId`, `toUserId`, `amountCents (bigint)`, `currency`, `note?`, `settledAt`, `createdById`, `createdAt`. Index `(workspaceId, settledAt)`.
10. `subscriptions`: `id`, `workspaceId`, `accountId?`, `categoryId?`, `paidByUserId?`, `name`, `amountCents (bigint)`, `currency`, `frequency (WEEKLY | MONTHLY | QUARTERLY | YEARLY | CUSTOM)`, `intervalDays?`, `startDate`, `nextRenewalDate`, `endDate?`, `autoCreateTransaction (bool)`, `remindDaysBefore (int)`, `isActive`, `createdAt`, `updatedAt`. Index `(workspaceId, nextRenewalDate)`.
11. `reminders`: `id`, `workspaceId`, `assignedToUserId?`, `title`, `description?`, `dueAt`, `priority (LOW | MEDIUM | HIGH)`, `amountCents?`, `recurrenceRule?`, `completedAt?`, `remindBeforeMinutes?`, `createdAt`, `updatedAt`. Index `(workspaceId, dueAt)`.
12. `budgets`: `id`, `workspaceId`, `categoryId?`, `period (MONTHLY | YEARLY)`, `amountCents (bigint)`, `rollover (bool)`, `alertThresholds (int[] default [50,80,100])`, `startsAt`, `endsAt?`, `createdAt`, `updatedAt`. Index `(workspaceId, categoryId)`.

*(Opzionale in R2: `notifications` per centro notifiche in-app e `refresh_tokens` per rotazione/revoca sessioni.)*

## 5. Convenzioni API REST

- Prefisso: `/api/v1`
- Auth: `/api/v1/auth/{register,login,refresh,logout,me}`
- Risorse workspace-scoped: `/api/v1/workspaces/:workspaceId/{accounts,categories,transactions,splits,settlements,subscriptions,reminders,budgets,dashboard,forecast}`
- Ogni endpoint workspace-scoped passa dal `WorkspaceRoleGuard`: verifica appartenenza dell'utente autenticato al `workspaceId` e ruolo minimo richiesto (`VIEWER` lettura, `MEMBER` scrittura dati, `ADMIN/OWNER` gestione membri/impostazioni).
- Documentazione OpenAPI generata con `@nestjs/swagger` su `/api/docs` (in dev), usata per tenere allineato `apps/web`.
