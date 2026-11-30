# SpendTrack AI V1 Controlled Deployment and Rollback Plan

## Deployment target

- Repository: `vadalasathwik/SpendTrack-AI`
- Branch: `feature/local-first-v1`
- Domain: `https://spend-track-ai-five.vercel.app`
- Runtime: database-free local-first Vercel preview
- Database: none; do not configure `DATABASE_URL`

## Required Vercel configuration

| Setting | Required value |
| --- | --- |
| Root directory | Repository root |
| Build command | `npm run build` |
| Output directory | `dist` |
| API rewrite | `/api` and `/api/(.*)` → `/api/index` |
| Local-first flag | `LOCAL_FIRST_MODE=true` |
| Frontend local-first flag | `VITE_LOCAL_FIRST_MODE=true` |
| OAuth origin | Exact deployment origin in `APP_URL` |
| OAuth callback | `<APP_URL>/api/auth/google/callback` |
| `DATABASE_URL` | Unset |

Required secret names remain unchanged: `JWT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GEMINI_API_KEY`, plus the configured Gemini model names. Values must be entered through Vercel’s environment settings and never committed.

## Preview versus Production

The feature branch should be treated as Preview only. A push can trigger an automatic Preview deployment only if the connected Vercel project continues to track unassigned branches as Preview. This cannot be verified from the local repository; confirm it in Vercel before pushing. Production branch tracking remains `main` and must not be changed.

## Pre-deployment checklist

1. Confirm the branch and local commit hash.
2. Confirm the working tree is clean.
3. Confirm Vercel Preview branch tracking and environment scope.
4. Confirm `DATABASE_URL` is absent from Preview and Production for this local-first target.
5. Confirm the deployed OAuth client/callback pair is unchanged.
6. Confirm the deployment has only the local-first `api/index.ts` function; no legacy entry is under `api/`.
7. Use synthetic records only.

## Post-deployment acceptance

- `/api/health` reports `status=healthy` and `database=local`.
- OAuth initiation has the expected client, exact callback, state, and S256 PKCE.
- Manual Google Sign-In completes on the deployed origin.
- Refresh preserves the authenticated Home session.
- Home, Daily, Plan, Grow, calculators, AI CFO, receipt scanning, offline persistence, and restricted Vault messaging work.
- PWA manifest and service worker load; offline navigation opens cached workspaces.
- No legacy database function is publicly reachable.
- Physical iPhone and Android checks are completed separately from browser emulation.

## Rollback

Rollback is limited to the Preview deployment: stop or remove the Preview deployment, or redeploy the prior known-good Preview commit. Do not promote to Production, add a database connection, rotate credentials, clear device storage, or expose the legacy Prisma entry as an emergency action.

If a production incident occurs after a separately approved promotion, revert to the prior production deployment through Vercel’s deployment rollback mechanism and preserve the device-local data. Do not run migrations or delete records as part of rollback.

## Current blockers

- Owner-provided fresh online audit: `npm audit --omit=dev` found 0 vulnerabilities. Full `npm audit` reported 11 development/build/legacy findings (5 high, 5 moderate, 1 low, 0 critical); these are maintenance-sprint items and do not enter the local-first serverless bundle.
- Live Vercel function inventory requires dashboard/API verification.
- Manual deployed OAuth persistence and physical-device acceptance remain pending.

## Manual Vercel verification required before push

The local repository cannot authenticate to the Vercel team/project dashboard, so the following must be checked manually in team `self-cc2b`, project `spend-track-ai`:

1. **Settings → Git:** repository is `vadalasathwik/SpendTrack-AI`; Production Branch is `main`; Preview deployments include unassigned feature branches.
2. **Settings → Deployments/Protection:** automatic Preview deployments are enabled; Preview protection does not prevent the owner’s synthetic-data acceptance flow; no rule promotes feature branches to Production.
3. **Domains:** `https://spend-track-ai-five.vercel.app` is assigned to Production only; no feature-branch domain is assigned as Production.
4. **Environment Variables:** `LOCAL_FIRST_MODE=true` and `VITE_LOCAL_FIRST_MODE=true` are present in Preview; `DATABASE_URL` is absent; OAuth/Gemini/JWT variables are scoped correctly without displaying values in screenshots.
5. **Functions/Deployment details:** only `api/index.ts` is discovered for the current commit; no `api/legacy.ts` function exists; the build references `dist` and the local-first API bundle.
6. **Deployment event:** after a later approved push, confirm the event is labeled Preview, not Production, and record its URL and commit hash.

Screenshots should include the relevant settings labels, branch/environment scope, deployment type, and function inventory while cropping all secret values, tokens, cookies, and personal data.
