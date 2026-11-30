# SpendTrack AI V1 Encrypted Backup and Restore Implementation Report

## Format

The version-2 `SPENDTRACK_DEVICE_BACKUP` envelope contains only format, version, salt, IV, and ciphertext. The encrypted payload contains owner identity, schema version, timestamp, manifest counts, authoritative financial records, and enabled Vault records. AES-GCM additional authenticated data binds the format and version.

OAuth tokens, refresh tokens, JWTs, Gemini keys, server credentials, plaintext passphrases, and unwrapped device keys are excluded.

## Export

`SecureVaultPage` provides a backup passphrase field and a mobile-compatible download fallback. Export requires an authenticated owner and unlocked secure storage. The backup passphrase is held only for the operation.

## Restore

Users select a `.stbackup`, enter the backup passphrase, preview record counts, confirm explicitly, and merge records without overwriting existing IDs. Wrong passphrases, tampering, unsupported versions, malformed payloads, and cross-owner backups are rejected.

## Acceptance evidence

The dedicated local-first suite passed 6/6 across Chromium and WebKit, including clean-context export/restore of a synthetic UPI record and raw ciphertext verification.

This is not yet a complete disaster-recovery package because attachments, calculators, Wallet records, and legacy stores are not included.
