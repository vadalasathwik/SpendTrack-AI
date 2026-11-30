# SpendTrack AI V1 Local-First Deployment Configuration

This is the deployment contract for the database-free V1 preview. It is documentation only; no Vercel settings or credentials were changed.

## Vercel project

| Setting | Value |
| --- | --- |
| Framework preset | Vite (or Other with the commands below) |
| Root directory | Repository root `/` |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| API entrypoint | `api/index.ts` |
| API rewrites | `/api` and `/api/(.*)` to `/api/index` |
| SPA rewrite | `/(.*)` to `/index.html` after API rewrites |
| Production database | None; do not set `DATABASE_URL` for this target |

`api/index.ts` statically imports only `server/localFirstApp.ts`. The legacy entrypoint is retained at `server/legacyServerlessEntry.ts`, outside Vercel's automatic `api/` function discovery boundary.

## Required environment variables

Set these in both Preview and Production scopes as appropriate. Values are secrets or deployment-specific and must never be committed.

```text
LOCAL_FIRST_MODE=true
VITE_LOCAL_FIRST_MODE=true
APP_URL=https://<exact-deployment-origin>
JWT_SECRET=<long-random-secret>
GOOGLE_CLIENT_ID=<web-client-id>
GOOGLE_CLIENT_SECRET=<web-client-secret>
GEMINI_API_KEY=<provider-key>
GEMINI_TEXT_MODEL=<approved-text-model>
GEMINI_VISION_MODEL=<approved-vision-model>
```

`DATABASE_URL` should remain unset for the local-first target. `APP_URL` must exactly match the origin used by the browser; production OAuth requires HTTPS. Register the callback as:

```text
https://<exact-deployment-origin>/api/auth/google/callback
```

Preview deployments need their own callback registration or a stable preview domain. Do not use a wildcard callback.

## PWA and static assets

The existing Vite PWA build generates `dist/manifest.webmanifest`, `dist/sw.js`, and Workbox assets. The service worker must not cache API responses or OAuth callback responses. API routes remain excluded by the Vite PWA denylist.

## Operational checks

Before enabling a preview:

1. Confirm the deployment branch and exact `APP_URL`.
2. Request `/api/health`; expect `{ "status": "healthy", "database": "local" }`.
3. Request `/api/auth/google`; inspect only that the authorization URL has the configured client, exact callback, state, and S256 PKCE challenge. Never log state or cookies.
4. Confirm the built local API bundle has no Prisma markers (`@prisma/client`, `PrismaClient`, or legacy route imports).
5. Run `npm audit --omit=dev` from a network-enabled environment and retain the report.

## Disabled or intentionally restricted functionality

The database-free preview does not expose the historical PostgreSQL CRUD/reporting routes, server-side session registry, or database-backed financial persistence. Device-local financial workflows remain the source of truth. A future server-side feature must be designed as local-first or explicitly deployed through the isolated legacy target.

## Rollback and incident response

Rollback to the prior preview deployment or disable the preview branch. Do not add `DATABASE_URL` to this target as an emergency fix, and do not copy `server/legacyServerlessEntry.ts` into `api/` or expose it through the local-first rewrites without a reviewed database and authorization plan.
