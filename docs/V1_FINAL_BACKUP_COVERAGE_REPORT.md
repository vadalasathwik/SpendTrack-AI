# SpendTrack AI V1 Final Backup Coverage Report

## Current coverage

| Data | Export | Restore | Evidence |
| --- | --- | --- | --- |
| Financial repository entities | Yes | Yes | Existing and clean-context synthetic tests |
| UPI, QR, bank records | Yes | Yes | 6/6 dedicated tests per browser |
| Saved calculators | Yes when calculator passphrase is supplied | Yes when target calculator passphrase is supplied | Dedicated Chromium and WebKit synthetic UI recovery tests pass |
| Encrypted attachments | No (explicitly excluded in V1 backup execution) | No | Portable primitives remain preserved but disabled pending dedicated recovery tests |
| Legacy Wallet/migration | No | No | Explicitly excluded and preserved |
| OPFS/Blob catalog | Metadata/content primitives only | Not advertised as complete | Catalog and interruption testing pending |

Backups show an encrypted manifest with counts, calculator count, zero attachments, and explicit exclusions. The UI does not claim complete coverage while excluded categories remain.
