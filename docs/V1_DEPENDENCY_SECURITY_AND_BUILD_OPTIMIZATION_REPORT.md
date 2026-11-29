# SpendTrack AI — OAuth, Dependency Security and Build Optimization Report

Date: 2026-11-29
Branch: `feature/local-first-v1`
Scope: read-only investigation; no dependency, source, credential, database, commit, push, or deployment changes

## Phase 1 — live OAuth verification

The production health endpoint returned a healthy database-free response:

```json
{"status":"healthy","database":"local","version":"7.2.0"}
```

The production OAuth initiation endpoint returned HTTP 302 with state and PKCE present and the exact expected callback:

```text
redirect_uri=https://spend-track-ai-five.vercel.app/api/auth/google/callback
```

The supplied authoritative client ID begins `691606`, but the live runtime client ID begins `696066`; the exact lengths also differ. Therefore exact client-ID acceptance **FAILS** and manual headed OAuth testing was not started. The callback, state, and PKCE checks pass. This remains a Vercel Production environment/deployment identity issue, not a source-code redirect or state-validation issue.

## Phase 2 — dependency audit results

Read-only commands completed against the current lockfile/node_modules:

- `npm audit`: 17 vulnerabilities — 1 critical, 8 high, 7 moderate, 1 low.
- `npm audit --omit=dev`: 10 vulnerabilities — 1 critical, 7 high, 2 moderate.
- `npm ls glob node-domexception esbuild protobufjs`: completed.
- `npm explain glob node-domexception esbuild`: completed.
- `npm outdated --json`: completed.
- `npm install-scripts ls`: completed with npm 11.20.0.

### Findings and reachability

| Package/advisory | Path | Severity | Assessment |
|---|---|---:|---|
| `proxy-addr` | Express dependency | Critical | Runtime server dependency; investigate/update before public production. No exploit was executed. |
| `body-parser` | Express dependency | High | Runtime request parsing; current route limits reduce exposure but do not replace a patched dependency. |
| `qs` | Express/query-string dependency | Moderate | Runtime transitive dependency; update through compatible Express chain. |
| `source-map-js` | Vite/tooling chain | High | Build/development exposure; not shipped as an application runtime API dependency based on current tree. |
| `vite` | Direct dev dependency | High | Build/dev-server issues; production bundle is generated before deployment, but upgrade requires compatibility testing. |
| `glob` / `minimatch` / `brace-expansion` | `vite-plugin-pwa → workbox-build` | Moderate/high transitive | Build-time PWA generation path. Do not blindly upgrade the PWA plugin major version. |
| `deepmerge-ts` / `effect` / `fast-uri` | Prisma config chain | High/moderate | Prisma tooling/config path; local-first runtime does not initialize Prisma, but packages remain installed and build-visible. |
| `ip-address` | Transitive dependency | Moderate | No direct application import found in the inspected tree; verify after safe lockfile remediation. |
| `node-domexception` | `google-auth-library → gaxios → node-fetch → fetch-blob` | Deprecated | Transitive compatibility package; no direct application dependency. |

The audit reports identify package/version reachability, not proof that every advisory is exploitable through this application. No `npm audit fix --force` was run.

## Installation scripts

`npm install-scripts ls` reports seven packages not covered by allowScripts:

- `esbuild@0.25.12`, `esbuild@0.28.2`: native binary postinstall.
- `prisma@6.16.2`: preinstall compatibility script.
- `@prisma/engines@6.16.2`, `@prisma/client@6.16.2`: Prisma engine/client postinstall.
- `protobufjs@7.6.6`: postinstall.
- `@google/genai@2.21.0`: declared no-op preinstall.

No scripts were approved. Each should be reviewed and allowlisted only if the package remains required after dependency cleanup.

The reported `cache-dir` warning is not sourced from a repository `.npmrc`; no project `.npmrc` or `cache-dir` declaration was found. It is likely Vercel/npm environment configuration and should be removed from the Vercel build configuration or global npm config, not guessed at in source.

## Prisma assessment

Prisma remains a direct dependency and is imported by many legacy database-backed services/routes, including authentication fallback, expenses, budgets, reminders, investments, loans, vault/document services, AI CFO server tools, and integration tests. `api/index.ts` imports `createExpressApp`, whose route graph imports Prisma-backed modules.

The lazy Prisma proxy prevents `new PrismaClient()` and database access when `LOCAL_FIRST_MODE=true`, and the deployed health endpoint confirms local mode. It does not remove Prisma from installation or server bundle resolution. Removing Prisma safely requires a separate route-graph split or a dedicated local-first server entry point plus legacy-mode verification; it must not be done as a package-only deletion.

## Build and bundle assessment

Current production build:

- Initial JavaScript asset: approximately 2.6 MB raw / 558 KB gzip.
- Service worker: approximately 8 KB.
- Manifest: approximately 4 KB.
- Vite warning: main chunk exceeds 500 KB.
- PWA precache includes the large main bundle; the configured 5 MB per-file limit does not solve startup cost.

The largest structural issue is eager page/module imports from `src/App.tsx`. Home, Daily, Plan, Grow, Vault, calculators, specialist tools, and secondary pages are bundled together. Recommended safe optimization is route/tab-level `React.lazy` with a loading boundary, while keeping core local repository, auth, service-worker shell, and offline calculator code in the initial chunk. Do not merely increase `chunkSizeWarningLimit`.

Recommended order:

1. Lazy-load secondary tools and specialist pages.
2. Split charting/animation-heavy modules from Home/Daily.
3. Keep local-first repository and unlock services available offline.
4. Re-check PWA precache and offline navigation after each split.
5. Only then consider compatible Vite/esbuild updates.

## Release decision

- OAuth runtime exact-client acceptance: **NOT PASSING** (`696066` live vs `691606` supplied).
- Dependency remediation: **NOT IMPLEMENTED**; approval is required before updates.
- Prisma cleanup: **ASSESSMENT ONLY**; no removal is safe without route-graph separation.
- Build optimization: **ASSESSMENT ONLY**; no source changes made.
- Public production readiness: **NO** while critical runtime dependency findings and OAuth client discrepancy remain unresolved.

No credentials, tokens, state, PKCE values, financial records, databases, source files, dependencies, or Vercel settings were modified.
