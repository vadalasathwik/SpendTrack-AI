# Sprint 1 Security Baseline and User Data Protection Report

**Status:** implemented on branch `feature/sprint-1-security-baseline`; no commit, push, deployment, database migration, credential rotation, or user-data deletion was performed.

## Original issues

- Tracked `docker-compose.yml` contained predictable database, JWT and pgAdmin credentials; PostgreSQL and pgAdmin were host-published.
- JWT signing had two different fallback-secret implementations (`server/auth/jwt.ts` and `server/services/auth.service.ts`).
- Google authorization lacked `state` and PKCE; an OAuth debug endpoint and OAuth configuration log were exposed; callback redirects used unvalidated raw configuration.
- Browser financial cache, write queue, QR vault and Wallet localStorage were unscoped, and logout did not prevent a later account from reading prior local data.
- `src/utils/backupEncryption.ts` represented Base64 encoding with a hard-coded passkey as encryption.
- Production configuration was not centrally validated. CORS, cookie handling and security headers existed but needed hardening review.

## Implemented fixes

### Configuration and deployment

- Added `server/config/env.ts`. Production startup now requires `DATABASE_URL`, `JWT_SECRET`, HTTPS `APP_URL`, and paired Google client credentials when either is configured.
- Removed tracked credentials from `docker-compose.yml`; it now requires values from ignored `.env.local`/environment. PostgreSQL is network-only and pgAdmin is restricted to the `devtools` profile with no host port.
- Updated `.env.example` to placeholders only and added required Docker development variables. `.gitignore` already excludes `.env*` while allowing `.env.example`.
- Added no-referrer policy through Helmet; retained existing CSP behavior to avoid an untested breaking change. Nginx HTTPS remains deployment-operated: its TLS block is still a template and must be enabled before production exposure.

### Authentication

- Unified JWT secret resolution: auth service now imports `getJwtSecret` from `server/auth/jwt.ts`; production cannot use any fallback secret.
- Implemented short-lived OAuth `state` and PKCE S256 verifier in a secure, HTTP-only, SameSite=Lax cookie. Callback validates state, expiry and code before token exchange, then clears the authorization cookie.
- Removed `/api/auth/debug`, OAuth configuration logging and full callback error logging. Callback redirect now derives from the validated `getAppUrl()` origin.
- Retained Google profile/email sign-in and the existing HTTP-only seven-day refresh-cookie / fifteen-minute access JWT lifecycle. Direct authorization-code POST is rejected because it cannot satisfy the browser state/PKCE binding; existing ID-token POST remains for compatibility.

### Browser data protection

- `SpendTrackOfflineOSDB` caches and queue entries now receive an authenticated `ownerId`. Reads, deletes, queue processing and conflict resolution are scoped to the active user. Legacy entries without owner are preserved but intentionally hidden and never replayed.
- Cache replacement only replaces the active user's entries; it no longer clears other user partitions.
- `src/App.tsx` explicitly changes offline/QR scopes when authenticated user changes or logs out, and only hydrates a scoped cache after authentication.
- New `SpendTrackQRVault` records are owner-bound; legacy QR records remain intact but hidden. New Wallet UPI/bank localStorage records use `:<userId>` keys; legacy unscoped values are not read.
- `TrackPayOfflineDB` remains untouched and unused by current call sites. It is legacy/unscoped and remains disabled by lack of consumers; consolidation/migration is deferred.

### Backup safety

- New calls to `encryptBackupData` fail safely instead of emitting a falsely “encrypted” Base64 file. `decryptBackupData` retains recovery-only support for existing `TRACKPAY_ENC_V5` files. This sprint does not create a replacement encrypted backup format.

## Files changed

- `.env.example`, `docker-compose.yml`, `package.json`
- `server/config/env.ts`, `server/app.ts`, `server/auth/jwt.ts`, `server/auth/routes.ts`, `server/services/auth.service.ts`
- `src/App.tsx`, `src/services/offlineStore.ts`, `src/services/offlineSyncManager.ts`, `src/services/qrVaultStore.ts`, `src/pages/WalletPage.tsx`, `src/utils/backupEncryption.ts`
- `tests/security-baseline.test.ts`

## Required production environment

`DATABASE_URL`, `JWT_SECRET`, `APP_URL` (HTTPS), `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (together when Google sign-in is enabled), plus deployment-specific database and optional Gemini variables. Store these in the platform secret manager, never tracked files.

## Manual credential rotation checklist

1. Create new, unique production database, JWT, pgAdmin and Google client-secret values in the secret manager; do not paste them into Git, logs, tickets or this report.
2. Update production environment secrets and validate staging startup/configuration first.
3. Deploy a version that accepts only the new JWT secret; this invalidates existing access tokens and refresh sessions should be revoked deliberately after notice.
4. Rotate the PostgreSQL password using the managed database/provider procedure; update the application secret atomically and verify connection health.
5. Rotate/remove the old pgAdmin credential and remove any public administrative exposure.
6. Rotate Google OAuth client secret in Google Cloud Console, update server secret, verify callback URI and sign-in, then revoke the old secret.
7. Review access/audit logs, remove leaked values from CI/deployment history where possible, and document completion internally.

## Validation results

| Check | Result |
|---|---|
| Baseline branch | Created: `feature/sprint-1-security-baseline` |
| Initial typecheck | Blocked because dependencies were absent (`tsc: command not found`) |
| Dependencies | `npm ci` completed; Prisma generate completed after allowed local engine-cache access |
| New security tests | Passed: 5/5 (`npm test`) — missing production JWT config, invalid/expired JWTs, OAuth state/PKCE URL, offline ownership filter, no production JWT fallback |
| TypeScript | Passed: `npm run lint` |
| Production build | Passed: `npm run build`; only existing bundle-size warning |
| Docker Compose validation | Not run: Docker CLI is unavailable in this environment (`docker: No such file or directory`) |

## Remaining vulnerabilities, limitations and next work

- Database-backed authorization is manually audited and service methods predominantly scope `userId`, but end-to-end two-user API/Prisma IDOR tests have not yet been added. Add isolated Postgres test infrastructure before asserting complete coverage.
- Existing unowned local caches/vault records are intentionally inaccessible. A consented, user-confirmed migration/export/recovery flow is required; do not delete them automatically.
- Client-side AES keys remain in localStorage, queue payloads remain plaintext, and no authenticated-encryption backup/object-storage attachment solution exists. These are Sprint 2 work.
- The ID-token compatibility endpoint should ultimately be replaced with a single state/nonce-bound browser OAuth path after confirmed client usage.
- Rate limiting is still process-local, so production multi-instance deployment needs Redis/platform rate limiting.
- CSP was not enabled in this sprint; build a report-only policy and test third-party integrations before enforcement.

## Backward compatibility and deployment / rollback

- Google redirect sign-in remains supported; users initiating a new login must complete it within ten minutes in the same browser.
- Existing local-only unscoped financial/QR/Wallet records will not show after deployment by design. They are not deleted. Existing legacy backup decoding remains available, but new insecure backup creation is blocked.
- Deploy to staging with new production variables, validate login, refresh, logout, account switching, offline queue isolation, and database health. Deploy application before rotating database credentials; rotate secrets only after a rollback window is defined.
- Rollback application code does not delete data but can re-expose legacy local caches. If rolling back, communicate this risk and do not clear browser data. Keep a pre-deployment database backup and current server artifact until validation is complete.

## Recommended next sprint

Build the authoritative Bill/BillOccurrence/Payment model and server-side idempotent scheduler, then implement a versioned user-scoped IndexedDB migration plus authenticated encrypted backup and private attachment storage. Google Calendar authorization remains out of scope until those authoritative occurrence and token-storage foundations exist.
