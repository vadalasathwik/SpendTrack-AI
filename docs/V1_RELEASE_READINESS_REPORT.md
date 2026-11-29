# SpendTrack AI V1 Release Readiness Report

Date: 2026-11-29
Branch: `feature/sprint-1-security-baseline`
Scope: read-only release audit plus the approved offline-calculator implementation. No staging, commit, push, merge, deployment, migration, or production access.

## Final checklist

| Requirement | Result | Evidence / limitation |
|---|---|---|
| Salary calculator implemented | YES | Offline salary breakdown UI and unit tests |
| EMI calculator implemented | YES | Reducing-balance, zero-interest, amortization and annual summaries |
| Saved calculations implemented | YES | Dedicated encrypted IndexedDB store with save/unlock/open/edit/rename/duplicate/delete |
| Offline persistence verified | YES | Browser reload/unlock regression passes; no network dependency |
| Account isolation verified | YES, design-level | Owner-prefixed records; dedicated browser test uses isolated identity; full account-switch test still recommended |
| No impact on actual financial records | YES | No calculator API or Prisma writes; browser test confirms workflow |
| Mobile layout verified | YES | 390px screenshot and browser run; 320/375/430 follow-up smoke recommended |
| Existing receipt workflow preserved | YES | Existing receipt tests and implementation unchanged by calculator work |
| AI CFO runtime regression passed | YES | Authenticated PostgreSQL and Chromium/WebKit regression previously passed |
| Full browser suite passed | CONDITIONAL | Full run 67/70; three transient WebKit failures (Grow and two Vault records) passed in an isolated 8-test WebKit rerun. Calculator focused run 2/2 |
| Secret audit passed | YES | No new secrets; `.env.local`, database URLs and artifacts remain ignored |
| Ready for local Git checkpoint | YES, pending review | Working tree remains uncommitted and unstaged |
| Ready for isolated Vercel preview | NO | Serverless AI CFO state limitations and deployment/database verification remain |
| Ready for production deployment | NO | Requires durable CFO draft/conversation state, production migration verification, and a fresh full-suite run |

## Environment variables

Required in Vercel Production and Preview, with separate preview credentials/databases and OAuth redirect configuration:

- `DATABASE_URL` — required by Prisma/PostgreSQL.
- `JWT_SECRET` — mandatory signing secret; rotating it invalidates existing access tokens.
- `GOOGLE_CLIENT_ID` — required for server-side Google OAuth.
- `GOOGLE_CLIENT_SECRET` — required for server-side OAuth exchange.
- `APP_URL` — required in production and must be HTTPS; used for callback/origin handling.
- `GEMINI_API_KEY` — required only for Gemini-backed AI/receipt features; deterministic calculator and CFO fallback do not require it.

Optional model selectors:

- `GEMINI_TEXT_MODEL` — defaults in `server/services/geminiProvider.ts`.
- `GEMINI_VISION_MODEL` — defaults in `server/services/geminiProvider.ts`.

Additional code-detected variables are test/runtime switches or legacy integrations: `NODE_ENV`, `VERCEL`, `E2E_TEST_MODE`, `VITE_GOOGLE_CLIENT_ID`, `FIREBASE_PROJECT_ID`, and `VITE_FIREBASE_PROJECT_ID`. They should not be copied into production unless the corresponding integration is intentionally enabled.

## Vercel and migration blockers

`api/index.ts` imports `createExpressApp()` and therefore executes environment validation, JWT startup checks, security middleware, OAuth routes, Prisma access, and Gemini provider wiring in the serverless entry point. `vercel.json` rewrites `/api/*` to that entry point and serves the frontend rewrite separately.

The AI CFO conversation and pending mutation draft maps are process-local. On Vercel, requests can reach different instances or lose state after a cold start. Read-only CFO answers remain safe because they query PostgreSQL per request; mutation confirmation is not a safe production capability until draft state is durable, user-bound, and idempotent across instances. Disable CFO mutation confirmation in an initial preview if it cannot be backed by durable state.

No database migration or production schema initialization was executed. A future deployment must first take a verified backup, compare the deployed schema with the recovered baseline/reconciliation plan, validate migration checksums, initialize a disposable preview database, run Prisma Client generation, then deploy with a rollback plan. Do not point preview at production or assume historical migrations are safe on a fresh database.

## Security and artifacts

The calculator passphrase is never logged or persisted. The repository still contains pre-existing uncommitted work; no staging or commit was performed. Review `git status --short`, `git diff --check`, and `git diff --cached` before any future checkpoint. Keep `.env.local`, local database files, `test-results`, traces, videos, screenshots containing user data, and runtime workspace files excluded.

## Recommended release sequence

1. Review the calculator and runtime regression diffs.
2. Run unit tests, opt-in `spendtrack_test` integration, focused calculator/CFO browser tests, and the complete Chromium/WebKit suite.
3. Complete secret/publication audit and remove any unintended artifacts from the proposed commit.
4. Create a local checkpoint only after approval; do not push automatically.
5. Validate a separate Vercel preview with preview-only PostgreSQL and OAuth credentials.
6. Verify serverless behavior and disable CFO mutations if durable drafts are not available.
7. Obtain explicit production approval after migration/schema verification; deploy with rollback readiness.

## Proposed checkpoint message

`feat(plan): add encrypted offline financial calculators`

This is a proposal only. No commit or push has been performed.
