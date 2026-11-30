# SpendTrack AI V1 Local-First Architecture Separation

## Scope and decision

This implementation separates the database-free V1 preview runtime from the historical PostgreSQL/Prisma runtime. It does not delete, rewrite, migrate, or initialize any database, and it does not remove historical migrations or legacy routes.

The Vercel entrypoint is now explicitly local-first. The legacy database-backed application remains available through a separate opt-in entrypoint for a later migration or rollback plan.

## Changes implemented

| File | Change | Runtime effect |
| --- | --- | --- |
| `api/index.ts` | Static import of `createLocalFirstApp` | Vercel preview/production local-first bundle does not traverse the Prisma route graph |
| `server/legacyServerlessEntry.ts` | Explicit legacy entrypoint importing `createExpressApp` | Preserves the historical database-backed server outside Vercel's automatic `api/` function boundary |
| `server/localFirstApp.ts` | New database-free Express application | Provides health, local OAuth, workspace status and receipt-AI endpoints only |
| `server/auth/localRoutes.ts` | New stateless local OAuth/session routes | Google OAuth uses state + PKCE and signed short-lived access tokens with an httpOnly session cookie |
| `server/services/googleOAuth.service.ts` | Extracted OAuth URL/token exchange helper | No Prisma import; callback URI derives from `APP_URL` |
| `server.ts` | Selects local-first or legacy app before importing the app graph | Local development can exercise the same local-first server path with `LOCAL_FIRST_MODE=true` |
| `package.json` / `package-lock.json` | Prisma client moved to `devDependencies`; compatible runtime security updates retained | Local-first production dependency set no longer declares Prisma client |

No UI, financial calculation, IndexedDB schema, OPFS implementation, Google credentials, database record, migration, or production setting was changed.

## Before and after

```mermaid
flowchart LR
  subgraph Before[Before]
    V1[api/index.ts] --> APP[server/app.ts]
    APP --> ROUTES[server/routes.ts]
    ROUTES --> PRISMA[server/db/prisma.ts]
    PRISMA --> PG[(PostgreSQL)]
    APP --> LOCAL[local-first guards]
  end
  subgraph After[After]
    V2[api/index.ts] --> LFA[server/localFirstApp.ts]
    LFA --> LA[server/auth/localRoutes.ts]
    LFA --> AI[receipt.service / Gemini]
    LFA --> JWT[JWT + secure cookies]
    LEG[server/legacyServerlessEntry.ts] --> APP2[server/app.ts]
    APP2 --> ROUTES2[server/routes.ts]
    ROUTES2 --> PRISMA2[server/db/prisma.ts]
    PRISMA2 --> PG2[(PostgreSQL)]
  end
```

## Dependency graph classification

| Area | Classification | Evidence |
| --- | --- | --- |
| `server/localFirstApp.ts`, `server/auth/localRoutes.ts`, `server/services/googleOAuth.service.ts` | Required by local-first runtime | Static local entry imports these modules only |
| `server/app.ts`, `server/routes.ts`, `server/services/*` database services, `server/db/prisma.ts` | Legacy database-backed functionality | Imported by `server/legacyServerlessEntry.ts`; Prisma is referenced throughout the legacy route/service graph |
| `vite`, `vite-plugin-pwa`, `esbuild`, TypeScript | Build-time | Build scripts and Vite configuration |
| `@prisma/client`, `prisma` | Development/test and legacy build support | Both are now in `devDependencies`; legacy entry remains available but is not the local-first Vercel entry |
| `tests/ai-cfo-database.integration.test.ts` | Test-only database path | Existing test is intentionally skipped without a configured database |

The static local bundle was built with esbuild and inspected for `@prisma/client`, `PrismaClient`, `server/app`, and `server/routes` markers: none were present. The explicit legacy bundle contains the expected Prisma markers.

## Security and compatibility notes

- `LOCAL_FIRST_MODE=true` is required by the local app and `server/config/env.ts` does not require `DATABASE_URL` in that mode.
- `JWT_SECRET`, `APP_URL`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET` remain mandatory in production. No fallback JWT secret was restored.
- OAuth state is stored in an httpOnly, same-site cookie with a ten-minute lifetime; PKCE uses S256. The callback clears the state cookie before validation and rejects missing, expired, or mismatched state.
- The local app intentionally exposes only database-free endpoints. Financial CRUD remains device-local through the existing client repository; legacy financial API routes are not silently redirected to local storage.
- `server/legacyServerlessEntry.ts` is outside Vercel's automatic `api/` discovery boundary. It must not be copied into `api/` or exposed as a public route without a separately reviewed deployment target and database credentials.

## Verification results

| Check | Result |
| --- | --- |
| TypeScript (`npm run lint`) | PASS |
| Unit tests (`npm test`) | PASS: 36 passed, 1 intentional database integration skip |
| Production build (`npm run build`) | PASS; existing large frontend bundle warning remains |
| Local-first bundle Prisma scan | PASS: no Prisma/legacy markers |
| Legacy bundle Prisma scan | PASS: Prisma markers retained in explicit legacy bundle |
| Local startup with `LOCAL_FIRST_MODE=true`, blank `DATABASE_URL` | PASS; `/api/health` returned `status=healthy`, `database=local` |
| Chromium local-first tests | PASS: 2/2 |
| WebKit local-first tests | PASS: 2/2 |
| Full Playwright suite (`npm run test:e2e`) | INCOMPLETE in this run: the runner emitted the first 11 of 74 tests but did not return a final summary; no pass count is inferred. Generated tracked screenshots were restored to their pre-run state. |
| `git diff --check` | PASS |
| Network `npm audit --omit=dev` | BLOCKED by registry DNS in this environment |
| Offline cached `npm audit --omit=dev` | Reports 0 vulnerabilities; not a substitute for a fresh registry audit |
| Manual Google sign-in | BLOCKED/UNVERIFIED; headed session timed out without user completion |

## Remaining risks

1. Vercel must be configured with `LOCAL_FIRST_MODE=true`; an accidental legacy entry or stale deployment would reintroduce the Prisma graph.
2. The local-first server exposes receipt AI and OAuth only; adding a new server endpoint requires an explicit classification so database routes are not imported accidentally.
3. The legacy entry still has the historical Prisma advisories in development/legacy dependency paths. They are not claimed resolved merely by moving the client package.
4. A fresh online audit from the deployment environment is still required because registry access was unavailable locally.
5. Manual OAuth session persistence was not re-verified in this run because the headed browser window timed out without user interaction.

## Rollback

Rollback is non-destructive: restore the previously deployed commit or point a separately reviewed deployment at `server/legacyServerlessEntry.ts` with the required database environment. Do not change migration history, run `prisma migrate`, or point the local-first deployment at a production database as a rollback shortcut.

## Release readiness

**Local-first architecture separation: READY FOR REVIEW, NOT YET READY FOR PRODUCTION PROMOTION.** The code and automated local-first checks pass, but manual OAuth completion and a fresh online production audit remain outstanding.
