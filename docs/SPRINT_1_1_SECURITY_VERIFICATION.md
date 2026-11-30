# Sprint 1.1 Security Verification

## Decision: NOT READY FOR STAGING

The branch has improved security controls and passes its available unit/build checks, but it is **not ready for staging** until isolated PostgreSQL-backed authorization tests and real browser OAuth/offline tests pass. Docker is unavailable and no local PostgreSQL server is running in this environment; therefore those tests were not executed.

## Verified implementation review and fixes

- **Fixed:** refresh tokens now rotate at `/api/auth/refresh`; a compare-and-swap update rejects concurrent reuse of the old token. The server reissues the secure cookie. Logout and logout-all clear the same cookie attributes.
- **Fixed:** `JWT_SECRET` is mandatory in every runtime, eliminating the remaining development fallback.
- **Fixed:** account update had an IDOR: `updateAccount` updated by ID without owner check. It now verifies `{id,userId}`.
- **Fixed:** expenses could connect a category ID owned by another user. Create/update now require a category owned by the authenticated user. Spending rules now validate referenced account ownership.
- **Fixed:** account switching now clears finance state before scoped cache/API hydration, preventing a prior account’s rendered values from flashing.
- **Verified:** OAuth uses random state + PKCE S256, ten-minute expiry, state cookie clearing before exchange, origin-normalized redirect URI, and no debug endpoint/log. Callback replay is blocked because the state cookie is consumed before code exchange.
- **Verified limitation:** direct ID-token sign-in remains for backward compatibility and does not use redirect state/PKCE; it validates Google signature/audience. Migrate it after client-usage confirmation.

## Authorization coverage

Static review confirms authenticated route middleware runs before financial APIs and services generally filter ownership for expenses, income, budgets, investments, EMI, savings, reminders, recurring items, receipts, documents, goals, accounts, and backup export/restore. The newly found account/category/rule reference checks were fixed above. Static review is **not** a substitute for the required two-user database test.

### Database integration blocker and local commands

`docker` is not installed; `pg_isready -h localhost -p 5432 -d postgres` returned “no response.” No production database was contacted.

To run isolated tests locally, create a disposable database and set only a test URL, then run migrations and an integration test suite:

```sh
createdb spendtrack_security_test
export DATABASE_URL='postgresql://<user>:<password>@localhost:5432/spendtrack_security_test?schema=public'
export JWT_SECRET='<test-only-random-value>'
npx prisma migrate deploy
npm test
dropdb spendtrack_security_test
```

Or, after Docker is installed, use a dedicated compose/test override with a distinct named volume and test-only credentials. Never point these commands at production. Required two-user scenarios: User B must receive no User A result and no mutation for expenses, income, category budgets, investments, EMIs, reminders, recurring records, receipts, documents, goals, accounts, category/account references, export, and restore.

## Legacy recovery workflow

`src/services/legacyRecovery.ts` performs read-only previews and explicit confirmed recovery for legacy browser data.

- `SpendTrackOfflineOSDB`: only records decrypted in the original browser whose payload `userId` exactly matches the signed-in account are marked **verified**. Explicit confirmation imports them into the scoped cache; original records remain untouched. Legacy `write_queue` entries are quarantined and never replayed.
- `SpendTrackQRVault`: legacy QR ciphertext lacks trustworthy account ownership metadata; it is quarantined for manual export/inspection only.
- `TrackPayOfflineDB`: cache/queue data has no authenticated owner; it is quarantined.
- Legacy Wallet UPI/bank localStorage has no owner; it is quarantined.
- Existing AES keys are neither changed nor deleted. Recovery requires the originating browser profile, otherwise ciphertext is unreadable.
- Legacy `TRACKPAY_ENC_V5` backups remain decodable but are explicitly encoded plaintext, not encrypted. New exports through the misleading encoder are blocked. Invalid/tampered files fail parsing/decryption.

There is intentionally no automatic owner assignment, mutation replay, deletion, or overwrite. UI exposure of the preview/confirmation flow is still required before staging; this service is the safe recovery backend for that panel.

## Test results

| Tier | Result |
|---|---|
| Unit tests (`npm test`) | Passed 6/6: production config, invalid/expired JWT, OAuth URL state/PKCE, cache ownership predicate, no JWT fallback, legacy backup recovery/blocking |
| TypeScript (`npm run lint`) | Passed |
| Production build (`npm run build`) | Passed; existing large-bundle warning |
| Database integration / two-user IDOR | Blocked: no Docker, no reachable local PostgreSQL |
| Browser integration / service worker | Not run: no browser test harness configured |
| Real Google OAuth | Not run: would require a dedicated test client and browser callback |
| Docker Compose | Blocked: Docker CLI absent |

## Deployment readiness checklist

- Configure `DATABASE_URL`, `JWT_SECRET`, HTTPS `APP_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, database/pgAdmin variables in a secret manager. `NODE_ENV=production` is required for production enforcement.
- Enable TLS at the reverse proxy and forward `X-Forwarded-Proto`; never host PostgreSQL/pgAdmin publicly.
- Back up the database with the provider-native snapshot/restore process before deployment; test restore on a separate database.
- Register exactly `https://<host>/api/auth/google/callback` in Google Cloud; verify consent screen, authorized origins, and secret rotation.
- Rotating `JWT_SECRET` invalidates existing access tokens; rotate/revoke refresh sessions intentionally and communicate re-login expectations.
- Roll back only application artifacts/configuration; do not roll back via destructive database operations. A code rollback may re-expose legacy unscoped browser data, so do not use it after user recovery begins.

## Manual verification required before staging

1. Complete a real Google sign-in; test missing/tampered/expired state and callback replay in a test OAuth client.
2. Test refresh rotation, two concurrent refreshes, logout, logout-all and cookie flags over HTTPS.
3. Run isolated two-user PostgreSQL API tests for every listed module and foreign resource reference.
4. In two browser profiles, create User A offline expense/QR/Wallet data, switch to B, verify no exposure/replay, return to A, and prove exactly-once sync (currently idempotency remains a limitation for offline creates).
5. Validate legacy recovery preview and confirm only verified data imports; export/quarantine all unknown records before future migration.

## Recommended Sprint 2

First add the recovery panel and browser/database test harness. Then implement a versioned, user-scoped IndexedDB migration, operation idempotency keys, retry/dead-letter behavior, authenticated encrypted backups, and private attachment storage. Do not start Google Calendar synchronization until the authoritative bill occurrence and secure token-storage foundations are complete.
