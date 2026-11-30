# SpendTrack AI V1 Complete Device Storage Report

## Storage inventory

| Store | Current role | Status |
| --- | --- | --- |
| `SpendTrackLocalFinancialDB` | Encrypted owner-scoped financial entities | Authoritative for local-first financial records |
| `SpendTrackSecureVaultDB` | Encrypted UPI, QR, and bank records | Authoritative for enabled Vault categories |
| `SpendTrackAttachmentDB` | Encrypted attachment metadata and Blob fallback | Primitive available; catalog/backup integration incomplete |
| OPFS `spendtrack-attachments` | Encrypted attachment bytes where supported | Not included in complete restore yet |
| `SpendTrackFinancialCalculatorsDB` | Passphrase-encrypted saved scenarios | Separate store; not yet included in the unified backup |
| Legacy QR/Wallet stores and localStorage | Historical compatibility data | Preserved, hidden or migration-gated |
| Service-worker Cache Storage | Application shell/assets | Never treated as financial authority |

## Implemented in this sprint

- User-facing encrypted backup controls in `SecureVaultPage`.
- Version 2 authenticated `.stbackup` payloads with PBKDF2-SHA256 (310,000 iterations), random salt, random IV, AES-256-GCM, encrypted manifest, and authenticated format/version metadata.
- Structured financial records plus enabled UPI, QR, and bank Vault records are exported and restored with safe merge semantics.
- Clean-context Chromium/WebKit restore test passes with synthetic data.

## Still disabled or incomplete

Wallet migration, document/receipt catalog integration, OPFS/Blob attachment packaging, calculator inclusion, legacy migration UI, and complete cross-storage atomic restore remain open. The UI explicitly discloses these exclusions.
