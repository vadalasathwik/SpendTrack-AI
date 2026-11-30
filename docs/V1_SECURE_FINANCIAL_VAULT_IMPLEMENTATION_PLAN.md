# SpendTrack AI V1 Secure Financial Vault Implementation Plan

## Current decision

Financial Vault remains intentionally unavailable in local-first Preview. This sprint does not remove the restriction or enable sensitive workflows.

## Existing pieces to preserve

- Passphrase-protected key manager in `src/services/secureStorageKeyManager.ts`.
- AES-GCM encrypted local repository in `src/services/localFinancialRepository.ts`.
- IndexedDB stores and owner-scoped records.
- OPFS/IndexedDB attachment abstractions and legacy QR/Wallet stores.
- Backup preview/restore and integrity checks in `src/services/localBackupService.ts`.

## Remaining work before enablement

1. Define one canonical owner-scoped schema for UPI, bank, wallet, receipt, document, and attachment records.
2. Require an unlocked authenticated encryption key for every read/write path; test locked, wrong-passphrase, logout, and account-switch cases.
3. Complete migration previews for `SpendTrackQRVault`, Wallet records, legacy localStorage, and attachment fallbacks without automatic ownership assignment.
4. Verify OPFS capability detection and IndexedDB Blob fallback on Safari/WebKit, private browsing, quota errors, and uninstall/reinstall scenarios.
5. Add negative IDOR/account-isolation tests across every Vault record type.
6. Add encrypted backup/restore tests for tampering, duplicate imports, interrupted restore, and missing attachments.
7. Add safe deletion and quarantine rules; preserve originals until verified recovery.
8. Run a staged synthetic-data acceptance matrix on Chromium, WebKit, iPhone, and Android hardware.

## Enablement gate

Do not enable Financial Vault until encryption, owner isolation, migration/recovery, backup integrity, quota/error handling, and negative security tests all pass. The current fail-closed messaging is the correct behavior for incomplete sensitive storage.
