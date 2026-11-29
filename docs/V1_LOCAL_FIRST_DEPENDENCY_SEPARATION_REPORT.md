# SpendTrack AI — Local-First Dependency Separation Report

Date: 2026-11-29
Branch: `feature/local-first-v1`
Scope: analysis only; no Prisma removal, route relocation, database access, commit, push, or deployment

## Checkpoint protection

The existing uncommitted remediation remains intact:

- `package.json`: Express/Vite/express-rate-limit compatible updates and narrow security overrides.
- `package-lock.json`: corresponding lockfile changes.
- Four existing dependency/OAuth reports remain unmodified except for the current report additions.
- No source, browser storage, financial data, credentials, or databases were changed.

## Current architecture

The current Vercel entry point is:

```text
api/index.ts
  └─ imports server/app.ts
       ├─ imports server/auth/routes.ts
       ├─ imports server/routes.ts
       ├─ imports receipt/Gemini services
       └─ imports server/db/prisma.ts
```

`server/db/prisma.ts` now uses a lazy proxy and throws if a Prisma property is accessed in `LOCAL_FIRST_MODE`, so local-first startup does not instantiate Prisma or connect to PostgreSQL. However, the module graph still imports Prisma types/client and all legacy route/service modules. This is runtime isolation, not dependency-graph removal.

## Prisma dependency classification

### Required by local-first runtime

- No Prisma model operations are required for local financial CRUD, local AI CFO deterministic tools, local encryption, local attachments, or local calculators.
- `server/auth/routes.ts` and `server/services/auth.service.ts` are required for legacy DB mode but use the stateless branch in local-first mode.
- `server/app.ts` and the shared middleware are required, but currently import the legacy route graph eagerly.

### Legacy database-backed functionality

The following are Prisma-backed service families and must remain available for legacy mode until explicitly migrated or isolated: expenses/categories/budgets, income, reminders/recurring, investments/savings/loans, accounts, goals/notes, analytics/cashflow, AI CFO server tools, document/insurance/family/estate/vault services, imports/backups, reports, tax/health/wealth/portfolio/gold/property/vehicle, and audit/notification/automation services.

The complete source scan found Prisma imports in approximately 71 server files, including `server/routes.ts`, authentication routes, the health route, and most `server/services/*` modules.

### Build-time dependency

- `@prisma/client` and `prisma` remain package dependencies because TypeScript/server compilation and legacy route imports resolve them.
- Prisma native engines and generated client installation scripts remain present.
- The current esbuild server bundle externalizes packages, but the Vercel function still resolves the imported server graph.

### Test-only dependency

- `tests/ai-cfo-database.integration.test.ts` directly imports Prisma and is intended for the isolated PostgreSQL test environment.
- E2E test-session fixtures use the legacy DB auth path only in the disposable test configuration.

### Unused/unknown

No Prisma package can be safely classified as unused while the shared `api/index.ts → server/app.ts → server/routes.ts` graph remains intact. Package-only removal would break compilation or legacy-mode imports.

## Why complete removal is substantial

Removing Prisma from the local-first production dependency graph requires a route-graph split, not a package.json edit:

1. Extract a `server/local-first-app.ts` containing only health, stateless auth, Gemini/receipt endpoints, middleware, and explicit local-first guards.
2. Keep `server/legacy-db-app.ts` containing `server/routes.ts` and all Prisma-backed services.
3. Make `api/index.ts` select the local-first app through an explicit server environment flag without importing the legacy graph at module evaluation time.
4. Provide a separate legacy deployment entry or compatibility command for database mode.
5. Split shared auth helpers so stateless OAuth does not import Prisma services.
6. Run a production bundle/module-graph scan proving no Prisma package is reachable from the local-first entry.
7. Preserve migrations, Prisma schema, legacy tests, and rollback path.

This is a substantial architectural change touching the server entry point and route registration. It should not be attempted as a hidden dependency cleanup in this remediation sprint without approval of the separate-entry design.

## Current audit state

After approved compatible remediation:

- Production audit: 4 high, 0 critical, 0 moderate.
- Remaining high findings: `prisma`, `@prisma/config`, `deepmerge-ts`, `effect`.
- All four are Prisma-bound in the current graph.
- Prisma 6 remains within the reported advisory range; a major upgrade or removal was not performed.

## Authentication verification

A fresh isolated headed Playwright browser was opened with a 10-minute manual sign-in window. The browser reached the production login page, but manual authentication had not completed at the time of this report; no authenticated Home or refresh persistence result is claimed. No credentials, tokens, cookies, or browser storage were exposed or cleared.

## Regression state

Already verified before this separation analysis:

- TypeScript: passed.
- Unit tests: 36 passed, 1 intentional skip.
- Focused Chromium/WebKit local-first tests: 4/4 passed.
- Production build: passed.
- Database-free startup with `DATABASE_URL` unset: passed.
- OAuth initiation: exact client/callback/state/PKCE passed.

## Recommendation and approval gate

### Superseding implementation note

The approved follow-up separation was implemented after this analysis. `api/index.ts` now statically imports `server/localFirstApp.ts`, while `server/legacyServerlessEntry.ts` preserves the database-backed entrypoint outside Vercel's automatic function discovery boundary. The local-first bundle scan contains no Prisma or legacy-route markers; see `docs/V1_LOCAL_FIRST_ARCHITECTURE_SEPARATION_IMPLEMENTATION_REPORT.md` for the authoritative implementation and test results. The remaining Prisma findings continue to apply to the explicit legacy entrypoint and are not claimed resolved for that runtime.
