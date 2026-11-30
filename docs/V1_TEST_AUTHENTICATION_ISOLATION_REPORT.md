# SpendTrack AI V1 Test Authentication Isolation Report

## Route

The local-first test route is defined in `server/auth/localRoutes.ts` at `POST /api/auth/test/session`. It requires both `NODE_ENV=test` and `E2E_TEST_MODE=true`; it exists only in the local-first test route and issues a synthetic local session.

The legacy PostgreSQL test route remains guarded by the existing isolated `spendtrack_test` database requirement.

## Production-like verification

A production-like local-first server was started with synthetic non-secret values, `NODE_ENV=production`, `LOCAL_FIRST_MODE=true`, and `E2E_TEST_MODE=true`:

- `/api/health`: healthy, database `local`.
- `/api/auth/test/session`: HTTP 404 `Not found`.

This confirms the test route is unavailable when `NODE_ENV` is not `test`, even if the test flag is accidentally present. No production or preview credentials were used.

## Remaining controls

- The route is not reachable in the production Vercel local-first entrypoint because production runtime cannot satisfy `NODE_ENV=test`.
- Test-only synthetic identities are not accepted by Google OAuth or ordinary production sessions.
- Production authentication rate limiting remains enabled.
- No test credentials are bundled into frontend assets.
