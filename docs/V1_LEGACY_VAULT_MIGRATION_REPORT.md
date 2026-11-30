# SpendTrack AI V1 Legacy Vault Migration Report

## Legacy sources inspected

- `SpendTrackQRVault` IndexedDB.
- `spendtrack_vault_upis` and `spendtrack_vault_bank_records` localStorage records.
- Existing Wallet/QR compatibility encryption and keys.
- Attachment metadata and legacy receipt/document paths.

## Current migration policy

- Legacy records are preserved.
- Unknown or missing ownership is quarantined.
- No unscoped mutation or payment operation is replayed.
- No legacy encryption key is deleted or regenerated.
- No record is silently assigned to the current account.
- The existing `legacyRecovery.ts` preview remains read-only for ambiguous Vault records.

## Required migration workflow before enablement

1. Discover and display counts without modifying source stores.
2. Establish ownership from a trustworthy authenticated subject or explicit user verification.
3. Show a record-level preview and require confirmation.
4. Decrypt with the legacy key only in memory, re-encrypt into `SecureVaultStore`, and verify a read-back.
5. Record a deterministic source fingerprint to prevent duplicate imports.
6. Quarantine unreadable or ambiguous records.
7. Retain originals until the user explicitly approves cleanup after backup verification.

No automatic migration or cleanup was performed in this sprint.
