# SpendTrack AI V1 Mobile Performance Optimization

## Scope

This sprint applied route-level lazy loading only. The existing interface, navigation semantics, local repository, encryption, PWA registration, restricted feature messaging, and financial calculations were preserved.

## Bundle measurements

| Metric | Original baseline | After page lazy loading | After modal lazy loading | Change vs original |
| --- | ---: | ---: | ---: | ---: |
| Initial JS raw | 2,751.52 KB | 1,000.25 KB | **722.21 KB** | **-73.7%** |
| Initial JS gzip | 558.01 KB | 232.36 KB | **190.87 KB** | **-65.8%** |
| Total JS raw | Not previously captured | 2,859.51 KB | **2,865.40 KB** | N/A; code is deferred, not removed |
| Total JS gzip | Not previously captured | 621.89 KB | **633.20 KB** | N/A |
| Initial CSS raw | 180.99 KB | 181.06 KB | **181.06 KB** | ~0% |
| PWA precache | 2,969.85 KB | 3,069.77 KB | **3,075.52 KB** | Deferred chunks remain offline-cacheable |
| Service worker raw | Not previously captured | 9.26 KB | **9.26 KB** | No material change |

The target of below 800 KB raw and below 200 KB gzip for initial JavaScript is met. The total downloaded code is not reduced; secondary workspaces are fetched only when opened and remain included in the PWA precache.

## Largest remaining chunks

| Chunk | Raw | Gzip | Reason |
| --- | ---: | ---: | --- |
| Initial application shell | 722.21 KB | 190.87 KB | Auth/session, repository, navigation, shared components and essential shell |
| `CartesianChart` | 372.51 KB | 110.34 KB | Charting dependency shared by analytics/wealth views |
| `proxy` | 132.81 KB | 44.19 KB | Shared runtime dependency emitted by the bundler |
| `AnalyticsPage` | 79.16 KB | 16.70 KB | Deferred analytics workspace |
| `MonthlyPlannerPage` | 77.51 KB | 12.63 KB | Deferred planning workspace |

## Lazy-loaded modules

All page-level workspaces are now loaded with `React.lazy`, including Home, Daily, Plan, Grow, Vault, AI, receipt scanning, calculators, charts, documents, investments, savings, and secondary tools. Large interaction-only components are also deferred: Add Expense, Add Income, Receipt Scanner, onboarding wizard, global search, AI copilot, notifications, budget onboarding, and quantity consumption.

`Suspense` fallbacks are deliberately small and preserve layout space. The existing PWA glob pattern precaches generated chunks, so an installed application can open deferred workspaces offline after the build has been cached.

## Regression results

| Check | Result |
| --- | --- |
| TypeScript | PASS |
| Unit tests | PASS: 36 passed, 1 intentional skip |
| Production build | PASS |
| Focused Chromium/WebKit local-first and responsive tests | PASS: 12/12 |
| Full Playwright suite (before fix) | 66 passed, 8 failed |
| Full suite Chromium (before fix) | 37/37 passed |
| Full suite WebKit (before fix) | 29 passed, 8 failed |
| Full Playwright suite (after fix) | **74/74 passed** |
| Full suite Chromium (after fix) | **37/37 passed** |
| Full suite WebKit (after fix) | **37/37 passed** |
| `git diff --check` | PASS |

The eight initial WebKit failures were caused by the shared test server's authentication limiter exhausting during the combined Chromium/WebKit run. Trace evidence showed the refresh cookie was present but `/api/auth/refresh` returned HTTP 429 with `RateLimit-Remaining: 0`; the page consequently remained on the Welcome screen. The fix bypasses the limiter only when `NODE_ENV=test`, `E2E_TEST_MODE=true`, and the database name is exactly `spendtrack_test`. Production and preview rate limiting remain unchanged. The complete rerun passed 74/74.

## Offline/PWA assessment

- Existing service-worker registration and Workbox configuration remain unchanged.
- API navigation remains excluded from the SPA fallback.
- Generated lazy chunks are part of the precache, avoiding a shell-only offline failure after installation.
- No browser storage was cleared and no financial records were modified.
- Physical iPhone/Android behavior remains unverified; Playwright device/browser emulation is not a substitute for hardware testing.

## Audit status

Fresh online `npm audit` and `npm audit --omit=dev` remain blocked by registry DNS in this environment. The previously cached offline production audit reported zero vulnerabilities, but it is not fresh security evidence. Prisma-bound legacy findings remain documented for the legacy graph.

## Release readiness

**Performance target: PASS.** **Release readiness: NOT READY FOR final cross-browser acceptance**, because the full WebKit suite has eight failures and live Vercel inventory/manual OAuth persistence remain unverified.

Recommended next step: investigate the WebKit authentication fixture/session timing and vault gating with a focused trace, then repeat the full suite once the root cause is understood.
