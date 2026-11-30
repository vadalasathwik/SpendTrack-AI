# SpendTrack AI V1 Feature Freeze and Release Scope

## Frozen V1 scope

The restricted local-first V1 release includes device-local financial records, encrypted Vault records (UPI, QR and bank), saved EMI and salary calculator scenarios, encrypted backup/restore, deterministic local financial tools, Google OAuth, Gemini-assisted features, PWA installation and offline-first navigation.

## Explicitly deferred

Legacy Wallet migration, document/receipt catalog UI, OPFS attachment browsing, hosted PostgreSQL financial synchronization, Google Calendar synchronization, and native Capacitor/SQLite packaging remain outside this release. Existing legacy data is preserved and is not silently imported.

## Release rule

Only synthetic data is used for acceptance. Any feature that cannot prove ownership, encryption, restore integrity, or offline behavior remains disabled or clearly labeled as deferred.
