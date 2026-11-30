# SpendTrack AI V1 Final Git Checkpoint Report

## Checkpoint

- Branch: `feature/local-first-v1`
- Pre-commit HEAD: `bfbd7dc94ae10053c75c6b2619b310cb1bad6187`
- Remote feature branch before commit: same `bfbd7dc...`
- Remote `main`: `2dfddee6e382e18298fe5db4f3e62bf4ff41b517`
- Commit authorized: local only; no push, merge, or deployment.

## Attachment release decision

Attachment storage and portable helper code are preserved, but backup execution explicitly excludes attachments for V1. The exclusion remains until dedicated integrity, ownership, tampering, quota, and interrupted-restore browser tests are accepted. Existing attachment records are not deleted.

Legacy Wallet migration, document catalog, receipt catalog, and legacy migration UI remain disabled in local-first mode. Direct local-first API guards continue to reject server-backed receipt/document/backup operations.

## OAuth decision

State, PKCE S256, same-origin HttpOnly cookie binding, expiry checks, and callback validation remain enabled. Local production-like verification passed, but live Preview callback verification is still an external acceptance gate; no Google Cloud or Vercel settings were changed.

## Security/runtime verification

- `/api/health`: HTTP 200, `database: local`.
- `/api/auth/test/session`: HTTP 404 in production-like mode.
- Protected expense request without authentication: HTTP 401.
- `npm run lint`: PASS.
- Unit tests: 37 passed, 1 intentional skip.
- Standard browser suite: 74/74 passed across Chromium and WebKit.
- Dedicated Vault/calculator recovery suite: 8/8 passed across Chromium and WebKit.
- Production build: PASS.
- `git diff --check`: PASS.
- `npm audit --omit=dev`: BLOCKED by unavailable registry DNS (`registry.npmjs.org`); no fresh audit result is claimed.

## Staging policy

Only reviewed source, tests, configuration, and documentation are eligible for this checkpoint. Environment files, credentials, financial records, runtime workspace data, backup files, browser state, screenshots, traces, and test-results are excluded by repository rules and are not staged.

The checkpoint is suitable for controlled synthetic-data staging, not public production, until live Preview OAuth, physical-device acceptance, and the attachment recovery gate are complete.
