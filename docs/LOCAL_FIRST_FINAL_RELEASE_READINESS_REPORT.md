# SpendTrack AI — Local-First Final Release Readiness

## Decision

**NOT READY FOR FINAL RELEASE APPROVAL.** The database-independent runtime and core encrypted local repository are functional, but receipt attachment atomicity, legacy Vault migration, complete local CFO confirmation, and physical-device verification remain release blockers.

## Blocking work

- Complete reviewed-receipt → encrypted attachment → expense metadata atomic workflow.
- Migrate QR/Wallet/Vault records through explicit owner verification and secure key unlock.
- Add confirmation/draft semantics for every local AI mutation.
- Add negative browser tests for wrong passphrase, tampered backup, quota failure, missing OPFS file, interrupted restore, locked storage, and cross-account restore.
- Test iPhone Safari/installed PWA and Android Chrome on physical devices.
- Run real Google OAuth callback testing against the intended Vercel preview origin.

## Required environment variables

Local-first server runtime:

```text
LOCAL_FIRST_MODE=true
JWT_SECRET=<required secret>
APP_URL=<HTTPS origin in production/preview>
GOOGLE_CLIENT_ID=<required for OAuth>
GOOGLE_CLIENT_SECRET=<required for OAuth code exchange>
GEMINI_API_KEY=<required only for server Gemini/receipt routes>
DATABASE_URL=<unset in local-first mode>
```

Browser build:

```text
VITE_LOCAL_FIRST_MODE=true
VITE_API_URL=<same-origin or approved API origin>
```

No secret values are included in this report.

## Safe next implementation order

1. Receipt attachment integration and atomic recovery journal.
2. Secure Vault migration and legacy envelope re-encryption.
3. Local AI mutation drafts and explicit confirmations.
4. Backup attachment packaging and interrupted-restore recovery tests.
5. Physical-device and Vercel preview acceptance testing.

No commit, push, merge, deploy, database migration, or destructive cleanup was performed.
