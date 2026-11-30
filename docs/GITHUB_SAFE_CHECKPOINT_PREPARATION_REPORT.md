# SpendTrack AI — Safe GitHub Checkpoint Preparation Report

**Date:** 2026-11-29
**Repository:** `/Users/sathwik/Developer/SpendTrack-AI`
**Branch:** `feature/sprint-1-security-baseline`

This preparation pass did not commit, stage, push, merge, rebase, deploy, migrate, reset a database, modify `spendtrack_dev`, access production, access `ai_career_copilot`, rotate credentials, or delete artifacts/records.

## Decision

1. **SAFE TO COMMIT LOCALLY: NO — pending index removal and sensitive-file disposition.** `server/data/workspaces.json` is now classified as runtime-generated user data. The local file is preserved, but it remains tracked until the separately approved `git rm --cached` command is executed. No values are reproduced here.
2. **SAFE TO PUSH FEATURE BRANCH: CONDITIONAL.** The generated-artifact blocker is fixed in `.gitignore`, but pushing remains conditional on removing the runtime workspace file from the index, a reviewed allow-list, a clean staged secret scan, and GitHub remote availability.
3. **SAFE TO MERGE INTO MAIN: NO.** The feature work is not committed as a bounded reviewable series, production state is unverified, and dependency/release blockers remain.
4. **SAFE TO DEPLOY TO PRODUCTION: NO.** Production database/schema compatibility, live Vercel behavior, OAuth callback configuration, and production dependency remediation are not verified.

## 1. Git ignore changes

`.gitignore` was updated for checkpoint hygiene to ignore:

- Playwright `test-results/` and `playwright-report/`;
- Playwright auth state, traces, HAR files, and videos;
- local database files and dumps (`*.db`, `*.sqlite*`, `*.dump`, `*.backup`, `*.bak`);
- local backup directories;
- runtime `server/data/workspaces.json` (the local file itself was not deleted);
- coverage output, temporary directories, and temporary files.

Existing rules continue to ignore `node_modules/`, `build/`, `dist/`, coverage, logs, OS files, and `.env*` while explicitly retaining `.env.example`.

Verification:

- `.env.local`, `dist/`, `test-results/`, and `playwright-report/` are now reported as ignored (`!!`).
- No tracked file matches the new local-artifact patterns.
- `server/data/workspaces.json` is intentionally still tracked for preservation until the approved index-removal command is run; `.gitignore` does not untrack it automatically.
- Legitimate public PWA assets, Playwright configuration, test source, application source, Prisma schema, historical migrations, and documentation remain eligible for review.
- Local artifacts were not deleted.

## 2. Secret and sensitive-data audit

The audit covered tracked files, standard untracked files, ignored generated artifacts, source, tests, configuration, and documentation. Output was restricted to filenames/categories; secret values, emails, URLs, IDs, and artifact contents were not printed.

### Safe/expected findings

- `.env.local` is present locally and ignored. It contains local database, JWT, OAuth, and application settings; it is not tracked.
- `.env.example` contains placeholders only.
- Playwright config contains a disposable `spendtrack_test` URL and test-only JWT value. It is a test fixture, not a production secret, but must remain confined to test configuration.
- Unit tests use synthetic test credentials and `example.test` identities.
- The baseline SQL is DDL-only: no `INSERT` statements, real users, financial rows, passwords, or connection credentials were found.
- `server/data/store.json` contains empty transaction collections and static category metadata, not personal financial records.

### Checkpoint blocker

- **Tracked `server/data/workspaces.json` contains a real user record and Google spreadsheet/Drive identifiers.** It is runtime-generated legacy workspace data, not required startup configuration. It must be removed from the Git index (without deleting the local file) before publication. If the identifiers were real, rotate/revoke associated Google access; do not publish the file unchanged.
- Existing legal/privacy pages contain a support email. This appears intentional application contact information, but confirm it is the desired public address.
- Generated screenshots/HTML reports may contain user-like records or diagnostic URLs. They are now ignored and are excluded from the proposed commit.

### Historical Docker credentials

`origin/main` historically contained literal application database/JWT/PostgreSQL/pgAdmin values in `docker-compose.yml`. The current working-tree Compose file uses environment substitutions and makes pgAdmin opt-in. This prevents adding those literals through the proposed Compose change, but does not erase Git history or other copies.

If those historical values were real or used outside disposable local development, rotate/revoke:

1. PostgreSQL user password and any database connection credentials;
2. JWT signing secret, with planned session invalidation;
3. Google OAuth client secret;
4. Any copied pgAdmin/admin credential.

Review GitHub history, forks, CI logs, container logs, and backups. No rotation or history rewrite was performed.

## 3. Sensitive workspace-file resolution

`server/services/workspaceStore.ts` lazily reads `server/data/workspaces.json` on first access and writes it only when `saveWorkspace()` is called. It creates `server/data/` when absent, treats a missing file as an empty store, and is not imported by the active Express app/auth/API route graph. It is reached by the legacy `server/database/firestore.ts` adapter, which is not part of the current Prisma-backed startup path. The local file is therefore preserved as recoverable legacy/runtime data but excluded from future commits.

The repository now contains `server/data/workspaces.example.json` with an empty array (`[]`) as a safe structural example. It contains no mock user. The exact future index-removal command is:

```bash
git rm --cached -- server/data/workspaces.json
```

That command was **not executed**. It removes only the tracked index entry; the local runtime file remains on disk. Verify with `git status --short` and `test -f server/data/workspaces.json` before any commit.

## 4. Test infrastructure safety

Static review confirms the test-only authentication path is gated by all of:

- `NODE_ENV === "test"`;
- `E2E_TEST_MODE === "true"`;
- database pathname exactly `spendtrack_test`.

The gate is in `server/auth/routes.ts:44` and the route is `POST /api/auth/test/session` at `server/auth/routes.ts:257`. The auth limiter bypass for this route is independently gated in `server/app.ts:99`. `playwright.config.ts` supplies the isolated loopback URL, test database, and test-only JWT value. The route cannot be enabled by merely setting `E2E_TEST_MODE` in production because the strict `NODE_ENV` and database checks also have to pass.

The Vercel entry (`api/index.ts`) uses the same `createExpressApp()` and therefore the same route guard. No production auth bypass was found in the static review. Live Google OAuth was not exercised.

Remaining test-safety requirements:

- Never point Playwright at `spendtrack_dev` or a production URL.
- Keep the `spendtrack_test` assertion in any future fixture.
- Keep test users synthetic and isolated.
- Do not place test credentials in frontend `VITE_*` variables or the production bundle.

## 5. Baseline and recovery review

- `prisma/baseline/20261128_current_schema_baseline.sql` is a schema-only snapshot matching the 32-model/3-enum Prisma datamodel; it contains no user rows or credentials.
- Historical migration directories were not changed.
- `docs/MIGRATION_RECOVERY_REPORT.md` restricts validation to disposable `spendtrack_test`, documents the malformed historical ordering, and says not to apply reconciliation to production without an approved runbook.
- No migration was run during this preparation pass, and no database was modified.
- The baseline is not automatically executed by `vercel.json`, `api/index.ts`, `server.ts`, or the package scripts. Vercel still requires an explicit, separately reviewed database deployment process.

## 6. Complete diff and branch review

Current branch remains `feature/sprint-1-security-baseline`. `HEAD`, `main`, and the local `origin/main` ref remain at `2dfddee`; `git rev-list --left-right --count origin/main...HEAD` is `0 0`. All Sprint 1/Sprint 1.7A work is still uncommitted.

The requested `git fetch origin` command completed without changing the worktree, but the subsequent GitHub branch query still could not resolve `github.com`. The remote feature branch is therefore **unverified**, not absent.

Tracked modifications are concentrated in:

- security/startup/OAuth/API services (`server.ts`, `server/app.ts`, `server/auth/`, `server/routes.ts`, `server/services/`);
- UI and synchronization (`src/App.tsx`, finance pages/components, API/offline/QR services);
- environment/deployment (`.env.example`, `.gitignore`, `docker-compose.yml`, package manifests).

Untracked review candidates are:

- `server/config/`, finance components/utilities, legacy recovery service;
- `prisma/baseline/`;
- `tests/`, selected `e2e/`, and `playwright.config.ts`;
- reviewed `docs/`.

No deleted files were reported by `git diff --name-status`.

## 7. Proposed commit structure

Do not use `git add .`. The practical review sequence is:

### Commit 1 — security/config baseline

Suggested message: `feat(security): enforce environment and ownership boundaries`

Review and stage only the auth/startup/config files, ownership-scoped server services, `.env.example`, `.gitignore`, Compose substitutions, and matching lockfile/package changes.

### Commit 2 — offline isolation and recovery

Suggested message: `feat(offline): isolate local stores and document recovery`

Review and stage `src/services/offlineStore.ts`, `offlineSyncManager.ts`, `qrVaultStore.ts`, `legacyRecovery.ts`, backup/validation utilities, and the corresponding security/recovery tests/docs.

### Commit 3 — workspace/UI functional changes

Suggested message: `feat(ui): complete daily, plan, grow, and vault workflows`

Review and stage the page/component/App changes, including investment/savings forms and income edit/delete synchronization.

### Commit 4 — tests and documentation

Suggested message: `test: add browser regression coverage and verification reports`

Stage reviewed unit/e2e tests, `playwright.config.ts`, and documentation. Exclude generated reports, screenshots, traces, videos, and local data.

The exact commit boundaries can be adjusted during review; the important controls are explicit staging and a separate review of the sensitive workspace JSON.

## 8. Proposed file allow-list / exclusions

### Candidate include groups

- Security/config: `.gitignore`, `.env.example`, `docker-compose.yml`, `package.json`, `package-lock.json`, `server.ts`, `server/app.ts`, `server/auth/`, `server/config/`, relevant API/services.
- Offline/recovery: `src/services/offlineStore.ts`, `src/services/offlineSyncManager.ts`, `src/services/qrVaultStore.ts`, `src/services/legacyRecovery.ts`, `src/utils/backupEncryption.ts`, `src/utils/qrValidation.ts`.
- UI: reviewed changed `src/App.tsx`, pages, components, finance forms, and `src/services/api.ts`.
- Schema/docs/tests: `prisma/schema.prisma` (if unchanged, no need to stage), reviewed `prisma/baseline/`, selected `docs/`, `tests/`, `e2e/`, and `playwright.config.ts`.

### Exclude from the checkpoint

- `.env.local`, `.env`, `.env.test`, `.env.production`;
- `test-results/`, `playwright-report/`, screenshots, videos, traces, HAR/auth state;
- `dist/`, `build/`, coverage, logs, temp files, local DB/dumps/backups;
- any fixture or documentation containing personal financial data or live credentials;
- `server/data/workspaces.json` (remove from the index with the approved command; preserve locally).

## 9. Automatic deployment risk

Repository inspection found `vercel.json` and `api/index.ts`, but no GitHub Actions workflow or other repository-side deployment workflow. A push could still trigger a Vercel Git integration preview if the GitHub repository is connected in the Vercel dashboard; dashboard settings were not available and were not changed.

The dashboard must be checked before pushing:

- whether feature branches create previews;
- whether preview builds inherit production environment variables;
- whether preview `DATABASE_URL` points to an isolated database;
- whether preview OAuth callbacks use a safe preview origin;
- whether preview deployments can reach production PostgreSQL.

Until verified, treat a feature push as potentially capable of creating an automatic preview. No preview was triggered.

## 10. Verification results

| Check | Result |
|---|---|
| `npm test` | **PASS — 10/10** |
| `npm run lint` / TypeScript | **PASS** |
| `npm run build` | **PASS**, with existing >500 kB main-chunk warning |
| `git diff --check` | **PASS** |
| Full Playwright Chromium + WebKit | **PASS — 66/66** (33 Chromium, 33 WebKit; 2.3 minutes) |
| Database migrations | **NOT RUN**, per restriction |
| Production database | **NOT ACCESSED**, per restriction |
| Live Google OAuth | **NOT RUN** |
| GitHub branch query | **BLOCKED** by unresolved GitHub DNS/network |

## 11. Exact commands for later approval

These commands were not executed except for the read-only status/diff checks shown above:

```bash
# Verify hygiene and branch before staging
git status --short --branch
git diff --check
git diff --name-status
git check-ignore -v .env.local test-results playwright-report dist

# Preserve local runtime data while removing it from the future commit
git rm --cached -- server/data/workspaces.json

# Review and stage only an approved allow-list; never use git add .
git add .gitignore .env.example docker-compose.yml package.json package-lock.json
git add server.ts server/app.ts server/auth server/config server/routes.ts server/services
git add src/App.tsx src/components src/pages src/services src/utils
git add tests e2e playwright.config.ts prisma/baseline docs/<approved-files>.md

# Explicitly verify staged content and absence of secrets
git diff --cached --check
git diff --cached --name-status
git diff --cached -- .env.local .env .env.test .env.production server/data/workspaces.json

# Only after review and explicit approval
git commit -m "<approved message>"
git push -u origin feature/sprint-1-security-baseline
```

The `git add src/components`/`src/pages` examples are intentionally shorthand for a review step; replace them with exact reviewed paths before execution. The command must not stage `server/data/workspaces.json` until its disposition is approved.

## Remaining blockers

1. Execute the approved index removal for `server/data/workspaces.json`, preserve the local file, and rotate/revoke associated Google access if its identifiers were real.
2. Verify Vercel dashboard preview environment isolation and automatic deployment settings.
3. Resolve or formally risk-accept the production dependency audit (10 production findings: 1 critical, 7 high, 2 moderate) without `npm audit fix --force` or unapproved Prisma/Vite breaking upgrades.
4. Pin and verify the Vercel Node runtime and run an approved preview test.
5. Obtain an approved read-only production schema/migration-history comparison.
6. Confirm the historical Docker credentials were disposable or complete the separately approved rotation procedure.

Stop here for approval. No commit or push is authorized by this report.
