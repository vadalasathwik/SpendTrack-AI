# SpendTrack AI V1 Backup Security and Data Integrity Report

## Security properties

- PBKDF2-SHA256 with 310,000 iterations and random salt.
- AES-256-GCM with a fresh random IV per backup.
- Format/version authenticated as additional data.
- Encrypted manifest and owner identity.
- No credentials, API keys, session tokens, plaintext passphrases, or unwrapped device keys.
- Wrong passphrase and tampered ciphertext fail closed.
- Cross-owner restore is rejected.
- Existing records are not silently overwritten.

## Integrity and recovery limitations

The current restore is atomic for the IndexedDB financial mutation batch, but not cross-storage atomic with OPFS, attachment Blob stores, or calculator databases. Those stores are therefore not advertised as covered by the current backup. No automatic cleanup or legacy deletion occurs.

## Final validation

- Unit tests: 37 passed, 1 intentional skip.
- Dedicated Vault/backup suite: 6 passed per browser engine.
- Full Chromium/WebKit regression: 74/74 passed.
- TypeScript, production build, and `git diff --check`: PASS.
- Physical-device testing: not performed.

## Release decision

The structured-record backup is suitable for controlled synthetic-data testing. Public release of “complete backup” remains blocked until attachments, calculators, Wallet migration, and cross-storage recovery are integrated and tested.
