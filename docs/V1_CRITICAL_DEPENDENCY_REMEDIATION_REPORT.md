# SpendTrack AI — Critical Dependency Remediation Report

Date: 2026-11-29
Branch: `feature/local-first-v1`
Scope: focused compatible remediation; no commit, push, merge, deploy, database, credential, or Prisma removal

## Changes implemented

Only non-major, targeted dependency changes were made:

| Package/path | Before | After | Reason |
|---|---:|---:|---|
| `express` | 4.22.2 installed / `^4.21.2` declaration | 4.22.3 / `^4.22.3` | Compatible Express 4 patch |
| `body-parser` | 1.20.6 | 1.20.9 override | High advisory patched version |
| `proxy-addr` | 2.0.7 | 2.0.8 override | Critical IPv4-mapped IPv6 trust advisory |
| `qs` | 6.15.3/6.16.2 paths | 6.17.1 override | Query parsing advisories |
| `source-map-js` | 1.2.1 | 1.2.2 override | High build-tool advisory |
| `vite` | 6.4.3 | 6.4.6 / `^6.4.6` | Compatible Vite 6 security patch |
| `express-rate-limit` | 8.7.0 | 8.7.5 | Compatible patch; `ip-address` remained below patched range, so a narrow `ip-address` override was added |
| `ip-address` | 10.7.2 | 10.7.7 override | Moderate advisory patched version |

`package-lock.json` was updated through normal `npm install --ignore-scripts`. No major Prisma, Vite, PWA, Express, or Gemini upgrade was performed.

## Vulnerability counts

| Audit | Before | After |
|---|---:|---:|
| `npm audit` total | 17 (1 critical, 8 high, 7 moderate, 1 low) | 11 (0 critical, 5 high, 5 moderate, 1 low) |
| `npm audit --omit=dev` total | 10 (1 critical, 7 high, 2 moderate) | 4 (0 critical, 4 high, 0 moderate) |

The critical runtime `proxy-addr`, high `body-parser`, query-string `qs`, source-map, and `ip-address` findings were removed from the resulting audit. The remaining production highs are all Prisma-bound: `prisma`, `@prisma/config`, `deepmerge-ts`, and `effect`.

## Remaining blocker

The Prisma advisory range includes the current Prisma 6 line. The application still contains many legacy Prisma imports and routes, while local-first runtime safety depends on keeping that compatibility path isolated. Resolving these four remaining highs requires either a compatible patched Prisma release outside the advisory range or an approved Prisma major/route-graph cleanup. Prisma 7+ and Prisma removal were explicitly out of scope, so no unsafe upgrade was attempted.

## Installation-script review

Scripts were not globally approved. `npm install-scripts ls` reports:

- `@google/genai`: declared no-op preinstall; inspect before allowing.
- `@prisma/client`, `@prisma/engines`, `prisma`: engine/client generation and compatibility scripts; required only for legacy DB mode.
- `esbuild` (two versions): native binary installation; required by Vite/server build tooling.
- `protobufjs`: postinstall; transitive under Gemini SDK.
- `fsevents`: optional platform install script.

The remediation install used `--ignore-scripts`; a clean CI/Vercel install must explicitly allow only trusted required scripts after policy review.

## Verification results

- Fresh live production OAuth: PASS — exact client ID, production callback, state, PKCE.
- Production health: PASS — healthy/local database-free runtime.
- `npm audit`: PASS for zero critical; remaining Prisma highs documented.
- `npm audit --omit=dev`: 4 high Prisma-bound findings remain.
- TypeScript (`npm run lint`): PASS.
- Unit tests: 36 passed, 1 intentional skip.
- Production build: PASS with existing >500 kB main-chunk warning.
- Focused Chromium/WebKit local-first tests: 4/4 PASS.
- `git diff --check`: PASS.
- Headed Playwright manual Google Sign-In: BLOCKED by manual interaction timeout; no authentication result claimed.

## Compatibility and release status

The targeted updates preserve the current Express 4, Vite 6, PWA plugin, Gemini SDK, local encryption, and local-first repository interfaces. No financial calculations or UI were changed. The remaining Prisma highs prevent a zero-high production audit, but they are isolated from the explicit local-first runtime and require an architectural/major-version decision before further remediation.

Release readiness: **NOT READY FOR PUBLIC PRODUCTION**. Local-first preview verification may continue after the OAuth manual-login step is completed, with Prisma-backed specialist workflows remaining disabled or isolated.
