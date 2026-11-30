# SpendTrack AI V1 Vault Backup Integration Handoff

## Current state

The new Vault repository can enumerate encrypted structured records by owner and category, but complete backup/restore is not enabled. The existing backup service does not yet package Vault records, OPFS files, IndexedDB Blob fallbacks, metadata, and restore journaling as one verified unit.

## Sprint 16C requirements

1. Add a versioned Vault package containing encrypted records, attachment bytes, metadata, and source IDs.
2. Encrypt the package with the existing documented authenticated backup scheme.
3. Preview ownership, counts, sizes, conflicts, and missing attachments before writes.
4. Reject tampered, truncated, duplicate, wrong-passphrase, and interrupted packages.
5. Use staged writes and compensating cleanup while retaining existing data.
6. Test Chromium, WebKit, quota failures, offline restore, and physical-device storage behavior.

Until these pass, users must be warned that browser clearing, device loss, uninstall behavior, or storage eviction can permanently remove device-local Vault data.
