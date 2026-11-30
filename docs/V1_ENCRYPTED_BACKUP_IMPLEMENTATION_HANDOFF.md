# SpendTrack AI V1 Encrypted Backup Implementation Handoff

## Inventory required for a complete backup

The backup package must enumerate expenses, income, categories, budgets, recurring bills, reminders, investments, savings, loans/EMIs, calculator scenarios, UPI records, QR records, bank accounts, Wallet records, document metadata, and encrypted attachment bytes.

## Current blockers

- Existing backup export does not package the new secure Vault store.
- OPFS files and IndexedDB Blob fallbacks need a common manifest and restore journal.
- Filenames and sensitive attachment metadata need authenticated encrypted packaging.
- Restore needs preview, conflict handling, duplicate prevention, interrupted-write recovery, and missing-attachment detection.
- Quota, tamper, wrong-passphrase, WebKit, and hardware tests are outstanding.

Complete backup/restore remains disabled. Do not advertise an export as complete while any Vault category or attachment store is excluded.

## Sprint 16C acceptance gate

Use a versioned user-passphrase-encrypted package, preview before writes, stage all writes, compensate on failure, preserve existing records, and verify the restored package in Chromium and WebKit before enabling the UI.
