# SpendTrack AI — Local-First Phase 3 Secure Storage Report

Date: 2026-11-29
Branch: `feature/local-first-v1`

## Implementation summary

Phase 3 adds the secure-storage primitives and a user-facing Settings workflow without introducing another financial database:

- `src/services/secureStorageKeyManager.ts` stores only PBKDF2/AES-GCM wrapping metadata in IndexedDB. A random 256-bit data key is generated once, wrapped with a passphrase-derived AES-256-GCM key, and retained unwrapped only in memory.
- `src/utils/localAesCrypto.ts` uses the secure unlocked key whenever secure storage has been configured. Existing legacy raw-key envelopes remain readable through the compatibility path until explicitly migrated; no plaintext fallback is used by the authoritative repository.
- `src/services/attachmentStorage.ts` provides owner-scoped encrypted attachment save/read/replace/delete/list operations, OPFS capability detection, and encrypted IndexedDB fallback.
- `src/services/localBackupService.ts` provides a versioned `.stbackup` format, PBKDF2/AES-GCM authenticated encryption, preview, owner validation, duplicate skipping, and atomic repository restoration.
- `src/pages/SettingsPage.tsx` adds setup/unlock/lock, encrypted export, encrypted restore preview/confirmation, and a best-effort persistent-storage request inside the existing Security & Data tab.

No databases, migrations, production services, credentials, or legacy browser stores were deleted or modified.

## Acceptance matrix

| Requirement | Result | Notes |
|---|---|---|
| Secure encryption key management | YES for configured storage | PBKDF2-SHA-256 (310,000 iterations), random salt, AES-256-GCM wrapping, in-memory unlock key |
| No plaintext fallback in active sensitive path | YES | Strict financial repository rejects plaintext; old compatibility helpers remain legacy-only |
| Secure local unlock | YES | Setup, confirm, unlock, lock, inactivity timeout |
| Previously authorized offline access | PARTIAL | Works after local unlock; secure offline re-authentication UX is passphrase-based |
| OPFS attachment storage | YES | Capability detection and opaque owner-scoped IDs |
| IndexedDB Blob fallback | YES | Encrypted envelope only; no plaintext fallback |
| Receipt image persistence | NO | Attachment service exists, but receipt UI still needs full metadata/attachment atomic integration |
| Secure Vault storage | PARTIAL | New attachment path is encrypted; legacy QR/Wallet stores require explicit migration |
| Encrypted backup export | YES | User-controlled passphrase; no server upload or OAuth/JWT/API secrets |
| Validated backup restore | YES | Format, version, authenticated decryption, preview, owner match, duplicate skip, atomic create batches |
| Duplicate import prevention | YES | Existing IDs are skipped and repository mutation ledger remains available |
| Legacy data preservation | YES | No legacy store/key deletion or automatic replay |
| Account isolation | YES | Owner-scoped financial repository and backup owner check |
| Database-free startup | YES | Phase 2 lazy Prisma boundary remains active |
| AI CFO local financial accuracy | YES for deterministic supported intents | Existing local parser/evaluation suite remains green |
| AI CFO mutation confirmation | PARTIAL | Local parser writes supported actions directly; explicit confirmation UI is still required for all local mutations |
| Chromium and WebKit verification | YES for existing local-first suite | 4 focused tests passed; attachment/backup browser tests remain to be added |
| Vercel preview readiness | CONDITIONAL | Requires explicit local-first server env and HTTPS `APP_URL`; real OAuth callback must be tested on the preview origin |

## Recovery and migration safety

Legacy `SpendTrackOfflineOSDB`, `SpendTrackQRVault`, `TrackPayOfflineDB`, Wallet localStorage, and old encoded backups are not deleted. Ambiguous ownership remains quarantined by the existing recovery workflow. The new backup service imports only records whose owner matches the currently verified local owner and never overwrites an existing ID.

Existing legacy raw-key envelopes are compatibility data. A future migration should require the user to unlock/configure secure storage, decrypt each legacy envelope, re-encrypt with the wrapped data key, verify reads, and retain the original until verification succeeds. No automatic key regeneration is safe.

## Known limitations

1. Receipt UI does not yet atomically bind an encrypted image attachment to the reviewed expense record.
2. Legacy QR and Wallet stores still use their existing compatibility encryption and need explicit owner-aware migration.
3. Backup currently includes the authoritative financial repository entities; Vault-specific records and attachment payloads need a follow-up packaging adapter.
4. Browser quota/eviction is surfaced as an error but cannot be prevented. Physical iPhone and Android testing is still required.
5. The local AI parser’s supported mutation phrases remain direct-write paths; a confirmation/draft layer is required before claiming full acceptance.

## Verification

- `npm run lint`: PASS.
- `npm test`: PASS — 36 passed, 1 intentional skip.
- Focused Chromium/WebKit local-first tests: PASS — 4/4.
- `npm run build`: PASS, with the existing large-bundle warning.
- `git diff --check`: PASS.
- No real financial records or production databases were accessed.
