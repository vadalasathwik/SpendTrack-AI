# SpendTrack AI Local-First Vercel Release Handoff

Date: 2026-11-29
Branch: `feature/local-first-v1`
Decision: **NOT READY FOR VERCEL PREVIEW**

## Why the preview is blocked

The current Vercel entry point (`api/index.ts`) imports `createExpressApp()`, which imports Prisma-backed routes and validates a production `DATABASE_URL`. The browser application immediately calls authenticated API methods for workspace hydration and mutations. Making `DATABASE_URL` optional in environment validation alone would not remove runtime Prisma/API dependence and would leave financial writes unavailable or misleading.

The current server also uses database-backed OAuth user/session persistence. AI CFO read tools and receipt persistence are server-backed. These must be replaced or explicitly disabled before claiming local-first operation.

## Required environment variables after the target architecture is actually implemented

```text
JWT_SECRET
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
APP_URL
GEMINI_API_KEY
GEMINI_TEXT_MODEL
GEMINI_VISION_MODEL
```

`DATABASE_URL` is intentionally absent from the intended local-first Vercel environment, but it cannot be removed from the current implementation safely. Gemini model selectors are optional only if the provider defaults remain valid; Gemini is not required for offline calculators or deterministic offline CFO questions, but is required for receipt scanning and any enabled provider-backed intent/response path.

## Vercel/runtime requirements

- Frontend must hydrate from the local repository without calling private financial APIs at startup.
- `api/index.ts` must expose only database-independent auth/provider endpoints or be removed from the local-first deployment bundle.
- Google OAuth callbacks must use the exact HTTPS preview origin and `/api/auth/google/callback`; authorized origins and redirect URIs must be configured separately for each preview.
- Gemini and OAuth secrets must remain server-only and never use `VITE_` variables.
- PWA manifest, service worker, static rewrites and offline shell still require a production build verification.
- Receipt scanning requires an explicit online/error state because Gemini remains server-side.
- Serverless AI CFO mutation confirmation must remain disabled until local durable mutation state is implemented; process-local maps are not safe confirmation storage.

## Verification status

The prior checkpoint verified the PostgreSQL-backed application, calculators, receipt regressions, mobile UI and full browser suite with known intermittent WebKit failures. No valid no-`DATABASE_URL` run exists because the application still depends on API-backed hydration and Prisma routes. Therefore the following gates remain unverified: local CRUD authority, reload persistence for every financial entity, local AI CFO data retrieval, local receipt persistence, local backup/restore, stateless auth isolation, and Vercel startup without Prisma.

## Safe next commands after implementation approval

```bash
git switch feature/local-first-v1
npm test
npm run lint
npm run build
DATABASE_URL='' npm run test:e2e
git diff --check
```

These commands should be run only after the repository adapter and local-first browser fixtures exist. Do not run `npm audit fix --force`, migrations, production database commands, or a Vercel deployment as part of this handoff.

## Acceptance decision

1. Runs without `DATABASE_URL`: **NO**
2. No runtime PostgreSQL dependency: **NO**
3. Local financial authority: **NO**
4. Reload/offline persistence for all records: **NOT VERIFIED**
5. Local AI CFO: **NO**
6. Receipt persistence locally: **NO**
7. Calculators preserved: **YES**
8. Account isolation: **partially verified for existing caches/calculators; target repository not implemented**
9. Backup/restore: **not verified for the target architecture**
10. Mobile browser coverage: **YES for current architecture**
11. Vercel preview ready: **NO**

No commit, push, merge, deployment, hosted database creation, migration, or production access was performed for this architecture change.
