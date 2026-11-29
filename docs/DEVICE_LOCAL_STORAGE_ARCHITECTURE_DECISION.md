# SpendTrack AI — Device-Local Storage Architecture Decision

Date: 2026-11-29
Branch: `feature/local-first-v1`
Decision scope: architecture only; no source, database, credential, record or Git-history changes.

## Decision

Recommend **Approach B: IndexedDB for authoritative structured records plus OPFS for large encrypted attachments, with an IndexedDB Blob fallback**.

This is the shortest safe path to an iPhone/Android PWA because it preserves the browser-native data model already present in SpendTrack AI, avoids introducing a WASM/SQLite runtime into the first mobile release, and leaves a clean repository boundary for a future Capacitor/SQLite adapter. Approach A is acceptable as a temporary bootstrap, but storing receipt/document blobs in IndexedDB alone creates avoidable quota and transaction pressure. Approach C is the right native direction later, not the lowest-risk first PWA release.

## Current architecture versus target

```mermaid
flowchart LR
  UI[React workspaces] --> API[SpendTrackApi]
  API --> PGAPI[Express routes]
  PGAPI --> PG[(Prisma/PostgreSQL authority today)]
  UI --> Cache[offlineStore cache + write queue]
  Cache --> IDB[(IndexedDB today: cache, not authority)]
  Calc[Financial calculators] --> CalcDB[(Encrypted calculator IDB)]
```

```mermaid
flowchart LR
  UI[React workspaces] --> Repo[LocalFinancialRepository]
  Repo --> IDB[(Versioned IndexedDB authority)]
  Repo --> OPFS[(Encrypted attachment files)]
  Repo -. fallback .-> Blob[Encrypted IndexedDB Blob store]
  CFO[Deterministic local CFO tools] --> Repo
  Receipt[User-requested scan] --> API[Stateless Vercel provider API]
  API --> Gemini[Gemini; minimal context only]
  Backup[Encrypted export/import] --> File[User-selected files]
  Native[Future Capacitor adapter] -. same interface .-> Repo
```

PostgreSQL/Prisma, historical migrations and existing server routes remain preserved as an inactive/recovery adapter until local authority has been verified. They are not deleted or silently migrated.

## Approach comparison

| Approach | Strengths | Risks / cost | Decision |
|---|---|---|---|
| **A. IndexedDB only** | Existing browser technology; easiest iOS/Android coverage; atomic object-store transactions; no WASM bundle | Large receipt/document blobs compete with records and quota; export and streaming are less convenient; existing stores must still be consolidated | Good bootstrap, but not preferred final PWA storage |
| **B. IndexedDB + OPFS** | Keeps typed records/indexes in IDB; efficient large encrypted files; OPFS is origin-private and supported in modern Safari/Chrome; Blob fallback is straightforward | OPFS is still quota-managed and origin-scoped; feature/method detection and fallback tests are required; files are not user-visible without export | **Recommended initial release** |
| **C. OPFS + SQLite** | Strong relational transactions, future Capacitor/SQLite conceptual alignment, efficient queries | SQLite WASM/OPFS VFS adds runtime and migration complexity; Safari/version-specific worker/VFS issues; more difficult recovery and bundle/runtime debugging | Future native/second-phase option |

## Browser and PWA compatibility

OPFS is available in secure contexts and is broadly supported in modern browsers. WebKit documents OPFS support in Safari/iOS beginning around iOS 15.2, with `getFile()` behavior called out for iOS 15.4; method-level support still varies, so the adapter must probe each operation and use the Blob fallback. See [WebKit’s OPFS announcement](https://webkit.org/blog/12257/the-file-system-access-api-with-origin-private-file-system/) and [MDN OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system).

Chrome Android support is suitable for the target modern Android baseline, but the same capability probe and fallback are required. OPFS is origin-private, not a user-visible folder, and must not be treated as a backup. It is subject to the same quota/eviction regime as IndexedDB and Cache Storage. Safari may evict unused origin data, and storage pressure can evict non-persistent origins; request `navigator.storage.persist()` where supported, report the result, and always provide export reminders. See [MDN storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) and [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/).

Required runtime probes:

- HTTPS/secure context.
- IndexedDB open/upgrade/transaction support.
- `navigator.storage.getDirectory` and required OPFS handle methods.
- Blob read/write fallback.
- quota estimate and persistence request.
- private-browsing/blocked-storage failure with a clear recovery message.

The service worker should cache only the application shell/assets. It must never be the financial-record authority.

## Reuse versus replacement

| Existing module | Decision | Rationale / required work |
|---|---|---|
| `src/services/offlineStore.ts` / `SpendTrackOfflineOSDB` | **Reuse concepts, replace authority layer** | Owner filtering and encrypted cache patterns are useful, but stores cover only a subset of entities and `write_queue` is designed for server sync. Add a versioned repository rather than treating this cache as complete. |
| `src/services/offlineSyncManager.ts` | **Replace in local-first mode** | It calls `SpendTrackApi` on reconnect. Keep conflict/status UI concepts, but disable server replay and route mutations to local atomic commits. |
| `src/services/offlineStorage.ts` / `TrackPayOfflineDB` | **Quarantine/compatibility only** | It falls back to plaintext `localStorage` and has no financial owner model. Do not use as authority; provide explicit recovery preview. |
| `src/services/qrVaultStore.ts` / `SpendTrackQRVault` | **Reuse with adapter and key migration** | Existing owner filtering and encrypted payloads are valuable. Move behind repository interface and preserve legacy records until verified. |
| `src/services/calculatorStorage.ts` / `SpendTrackFinancialCalculatorsDB` | **Reuse unchanged** | Already separate, owner-keyed, passphrase-protected and intentionally not financial-record data. |
| `src/utils/localAesCrypto.ts` | **Replace fallback, retain migration reader** | Current code stores a raw AES key in `localStorage` and has plaintext fallback. New repository must fail closed; legacy encoded records require a migration/recovery path. |
| `src/utils/qrCrypto.ts` | **Replace plaintext fallback, retain legacy reader** | `PLAIN:` fallback is not acceptable for new writes. Preserve read-only legacy recovery and require explicit re-encryption. |
| `localStorage` profile/theme/preferences | **Reuse for non-sensitive preferences only** | Never store financial records, encryption keys, OAuth tokens or backup material there. |
| Service-worker Cache Storage | **Reuse for shell only** | No financial records or attachments. |
| Prisma/server routes | **Preserve, make inactive** | Needed for recovery, historical deployments and future optional cloud adapter. Remove from local-first runtime bundle only after dependency isolation is tested. |

## Repository and data model

Define a typed interface such as `LocalFinancialRepository` with entity methods for expenses, income, categories, budgets, recurring bills, reminders, investments, savings, goals, loans/EMIs, notebook records, accounts and receipt metadata. Every record must contain:

- stable UUID/mutation ID;
- `ownerKey` derived from verified Google `sub` (never a frontend arbitrary ID);
- `createdAt`, `updatedAt`, schema/formula version;
- optional attachment references, never raw large blobs in normal records;
- indexes for owner/date/category/account/recurrence.

Use one versioned database with object stores and indexes, and one IDB readwrite transaction for a mutation plus its mutation ledger. Upgrade by copy/verify, not destructive rename. Use idempotency keys to prevent duplicate local AI CFO confirmations and import duplicates.

## Attachments

Store receipt images, documents and encrypted attachment payloads in OPFS under an owner-scoped directory and content-addressed filename. Store only metadata and a hash in IndexedDB. Encrypt before writing, authenticate metadata as additional authenticated data where practical, and delete only after a verified record/reference update. If OPFS is unavailable or a file is small, write the same encrypted bytes to an IndexedDB Blob store. Never silently downgrade to plaintext or `localStorage`.

OPFS data is not user-visible and is not a backup. The UI must expose export status, quota warnings and “export now” recovery guidance.

## Key management and account isolation

Use a user-controlled recovery passphrase to derive a wrapping key with PBKDF2 (or a reviewed memory-hard KDF when platform support permits), then wrap a randomly generated per-device data key. Store only the wrapped key and KDF parameters in the local database. Do not store the passphrase or raw data key in localStorage. Keep the unwrapped key in memory only, clear it on logout/lock, and use the verified Google subject as the owner namespace.

This does not protect an unlocked device from a malicious same-origin script; CSP, dependency review and XSS defenses remain required. Browser clearing, storage eviction, PWA uninstall, device loss and forgotten passphrases can still destroy access unless the user has an encrypted export.

## Authentication and offline limits

Stateless Vercel APIs can handle Google OAuth callback/token verification and Gemini proxying, but they cannot provide database-backed refresh-token revocation and rotation guarantees without another durable server store. The local-first release should use a short-lived signed HTTP-only session bound to verified Google `sub`, explicit expiry and safe logout, and document that revocation is limited by session lifetime. Already-authorized users may use local records/calculators offline; first login, session renewal, Google revocation checks and Gemini/receipt scanning require connectivity.

## AI CFO local execution

Move the deterministic tool registry and date/category/amount calculations to the repository. Read-only questions execute locally against actual records. Gemini receives only a bounded intent/context payload when online; it never receives the full database and never writes records. Mutating prompts create a local draft with a stable mutation ID, require explicit review/confirmation, and commit through the same atomic local transaction. Conversation context is device-local and may be cleared independently.

Receipt scanning remains an explicitly user-triggered server call. The reviewed result and expense are saved locally; offline scanning should explain that provider access is unavailable rather than pretending it succeeded.

## Backup and recovery

Implement a versioned encrypted export containing records, attachment references/bytes as selected, KDF/wrapped-key metadata, owner binding, schema version and integrity manifest. Import must:

1. decrypt and authenticate before showing a preview;
2. verify owner binding or require explicit recovery confirmation;
3. detect IDs/hashes already present and offer skip/duplicate policy;
4. never replace current data silently;
5. preserve the source file and legacy stores until verification;
6. quarantine unknown-owner records and unsupported versions.

The recovery UI must preview legacy `SpendTrackOfflineOSDB`, `SpendTrackQRVault`, `TrackPayOfflineDB`, wallet localStorage and pending mutations. Unknown ownership is never automatically assigned or replayed.

## Phased implementation plan

| Phase | Scope / affected modules | Estimate | Acceptance criteria |
|---|---|---:|---|
| 0. Contract and inventory | `src/types.ts`, `offlineStore.ts`, `qrVaultStore.ts`, `offlineStorage.ts`, `offlineSyncManager.ts`, `App.tsx`, API call inventory | 1–2 days | Entity/owner/mutation matrix; no hidden server writes; legacy stores catalogued |
| 1. Repository foundation | New `src/services/localFinancialRepository.ts`, schema/version module, IDB transactions, owner indexes, mutation ledger | 3–5 days | CRUD/property tests for every entity; atomic update/delete; reload persistence; account isolation |
| 2. Attachments and crypto | New attachment adapter (OPFS + Blob fallback), replace insecure new-write fallbacks in `localAesCrypto.ts`/`qrCrypto.ts` | 2–4 days | Capability matrix passes Chromium/WebKit; fail-closed crypto; quota/error handling |
| 3. UI integration | `App.tsx`, `api.ts` boundary, all financial pages/forms, `offlineSyncManager.ts` | 4–7 days | Home/Daily/Plan/Grow/Vault use local repository; no financial API calls in local mode; existing workflows preserved |
| 4. Local CFO/receipt path | `localAiParser.ts`, AI CFO components/services, receipt scanner components, local draft ledger | 3–5 days | All listed read tools use real local records; confirmed mutation exactly once; receipt review saves locally |
| 5. Auth, backup and recovery | `server/auth/routes.ts`, auth service, new export/import service/UI, legacy recovery | 3–5 days | Offline authorized session behavior documented; encrypted round-trip; tamper/duplicate/unknown-owner tests |
| 6. Vercel/mobile release gate | `api/index.ts`, `server/app.ts`, env validation, PWA config, Playwright Chromium/WebKit | 2–4 days | `DATABASE_URL` unset; no Prisma import/connection in local runtime; mobile matrix and offline reload pass |

These are estimates, not authorization to begin implementation. The shortest safe release is B with a narrow initial attachment scope and no cloud sync; C should wait for Capacitor/native packaging.

## Final acceptance decision

- **Recommended initial architecture:** IndexedDB authority + OPFS encrypted attachments + IndexedDB Blob fallback.
- **IndexedDB only:** acceptable temporary fallback, not preferred for large attachments.
- **OPFS + SQLite:** future Capacitor/native adapter, not initial PWA.
- **Current application ready for this architecture:** No; the repository and all financial UI/API paths must be implemented and verified first.
- **No changes made:** confirmed. No database, credential, financial record, Git history, commit, push or deployment was modified.
