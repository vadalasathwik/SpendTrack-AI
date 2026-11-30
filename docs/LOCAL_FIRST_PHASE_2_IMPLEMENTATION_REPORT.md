# SpendTrack AI — Local-First Phase 2 Implementation Report

Date: 2026-11-29
Branch: `feature/local-first-v1`

## Outcome

Phase 2 establishes a database-independent authentication and AI boundary for the explicit server runtime flag `LOCAL_FIRST_MODE=true`. Existing PostgreSQL behavior remains the default when the flag is absent or false. No database, migration, production credential, deployment, commit, or push was changed.

| Area | Status | Evidence |
|---|---|---|
| Local-first server startup without PostgreSQL | PASS | Lazy Prisma proxy; health endpoint reports `database: local` |
| Google OAuth state and PKCE | PASS | Existing signed state cookie and S256 verifier retained; callback has stateless exchange path |
| Stable local owner | PASS | Owner is derived from verified Google `sub` as `google_<subject>`; email is not the owner key |
| Stateless access/session cookies | PASS | Short-lived access JWT and 7-day HTTP-only local session cookie |
| Local logout and refresh | PASS | Local cookie clear and stateless refresh path implemented |
| PostgreSQL auth compatibility | PASS | DB flow remains selected when `LOCAL_FIRST_MODE` is false |
| Local deterministic AI CFO | PASS | Floating copilot bypasses server CFO in local mode and uses local parser/context |
| Receipt review persistence | PARTIAL | Reviewed expense metadata uses local `onSave`; image/object attachment adapter remains Phase 3 |
| Specialist AI workflows | DEFERRED | Existing server/Prisma specialist endpoints are not falsely advertised as local-first |
| Offline authentication after session expiry | LIMITATION | A secure device-bound offline credential has not been introduced; see Phase 3 |

## Implemented files and behavior

- `server/config/env.ts`: added explicit `LOCAL_FIRST_MODE` runtime detection. Production still requires JWT, app URL, Google credentials, and requires `DATABASE_URL` unless local-first is explicitly selected.
- `server/db/prisma.ts`: Prisma Client is lazy. No `new PrismaClient()` is executed during local-first startup; accidental legacy database route use fails closed.
- `server/app.ts`: local health and workspace mode reporting; health does not ping PostgreSQL in local-first mode.
- `server/services/auth.service.ts`: added a Google OAuth code exchange that verifies the Google profile and does not access Prisma.
- `server/auth/routes.ts`: local-first Google ID-token and callback paths issue an owner-scoped stateless session. `/refresh`, `/logout`, `/logout-all`, `/me`, and session endpoints have explicit stateless behavior. Existing database-backed session rotation remains unchanged outside local-first mode.
- `server/auth/jwt.ts`: issuer/audience claims are accepted and validated for new stateless tokens while legacy tokens without those claims remain compatible.
- `src/components/FloatingAiCopilot.tsx`: local-first mode never calls the server CFO endpoint.
- `src/services/localAiParser.ts`: local actions describe device-local persistence rather than PostgreSQL persistence.
- `src/components/ReceiptScannerModal.tsx` and `src/components/AddExpenseModal.tsx`: local-first reviewed receipt records do not call the PostgreSQL receipt vault; attachment persistence is intentionally deferred.
- `.env.example`: documents `LOCAL_FIRST_MODE=false` as the safe default.

## Security model and limitations

The server trusts only a Google ID token verified against the configured Google client ID. The local owner key is based on the stable verified Google subject (`sub`), not editable browser profile fields. Local records remain owner-scoped by the repository key and encrypted envelope.

The local session is stateless by design: logout clears the browser cookie, but the server does not maintain a revocation list. Existing access tokens remain valid until their short expiry. “Logout all” can clear the current local cookie but cannot revoke already-issued stateless tokens on other devices. This is the expected trade-off for database-independent operation and must be shown in the security settings UI.

The current local repository key protection still depends on the existing browser encryption-key mechanism. It is not a device-bound hardware key, and it does not provide recovery if the key is lost. Phase 3 must add passphrase-wrapped key export/recovery before promising secure offline re-authentication.

## AI and privacy boundary

Deterministic local CFO questions operate on data already loaded into the browser and do not call Gemini. No financial context is sent to the server CFO route in local-first mode. Receipt OCR remains a server-side Gemini operation because the browser-side OCR replacement is outside this phase; only user-reviewed metadata is persisted locally. Receipt images need the Phase 3 attachment adapter (OPFS with IndexedDB fallback).

## Environment contract

Local-first server runtime:

```text
LOCAL_FIRST_MODE=true
JWT_SECRET=<required; never commit>
APP_URL=<local or HTTPS production origin>
GOOGLE_CLIENT_ID=<required for Google OAuth>
GOOGLE_CLIENT_SECRET=<required for OAuth code exchange>
GEMINI_API_KEY=<required only for receipt/AI provider routes>
DATABASE_URL=<unset in local-first mode>
```

The browser flag `VITE_LOCAL_FIRST_MODE=true` controls client routing, but it is not used as a server security decision. The server uses only the explicit server environment variable.

## Validation performed

- `npm run lint`: PASS (`tsc --noEmit`).
- `npm test`: PASS — 36 passed, 1 intentional skip, 37 total.
- `npm run build`: PASS. Existing Vite warning remains for the main bundle being over 500 kB.
- `git diff --check`: PASS.
- Local startup: PASS with `LOCAL_FIRST_MODE=true`, `DATABASE_URL` not required by validation. The server started on an isolated local port.
- Production-like startup: PASS with `NODE_ENV=production`, `LOCAL_FIRST_MODE=true`, `DATABASE_URL` explicitly unset, and an HTTPS placeholder `APP_URL`. A plain HTTP `APP_URL` was correctly rejected by the production safety check.
- `GET /api/health`: PASS, returned healthy/local response.
- Protected `/api/workspace/status` without a bearer token: correctly returned 401.
- No real Google OAuth or Gemini request was made in this phase; those require external credentials and provider access. No real financial data was sent.

## Remaining blockers before a production local-first release

1. Add secure offline re-authentication and passphrase-wrapped key recovery; do not treat editable localStorage owner/profile values as authentication.
2. Implement OPFS/private attachment storage, attachment metadata, quota handling, and encrypted backup/restore.
3. Add browser-level OAuth tests against a controlled Google test client and verify callback redirect/cookie behavior on the deployed origin.
4. Add local receipt deduplication and an atomic attachment-plus-expense commit protocol.
5. Audit and either port or explicitly disable every specialist workflow that still imports Prisma.
6. Add server-side rate-limit/outage tests for the receipt Gemini endpoint.

## Recommended next sprint

Phase 3 should focus on secure offline identity/key recovery and the attachment adapter (OPFS → IndexedDB Blob fallback), followed by browser tests for account switching, OAuth callback replay, local repository isolation, receipt deduplication, and backup restore. Only after those pass should local-first mode be enabled by default for a release channel.
