# SpendTrack AI V1 Final Release Handoff

Date: 2026-11-29
Branch: `feature/sprint-1-security-baseline`

## Outcome

| Area | Status |
|---|---|
| Plan simplification | PASS |
| Calculator functionality | PASS |
| Offline storage | PASS |
| Mobile layout | PASS |
| Financial isolation | PASS |
| Local Git checkpoint | PENDING until this report is reviewed and committed |
| Safe to push feature branch | CONDITIONAL |
| Ready for isolated mobile preview | NO — preview infrastructure and OAuth isolation must be confirmed |
| Ready for production | NO |

## Plan change

The default Plan view is now mobile-first: Plan heading, recurring-bill action, up to three recurring-bill previews, direct Salary and EMI calculator cards, saved-calculation access, and a privacy footer. Timeline, calendar, all commitment filters, recurring-bill management, reminders, and calculators remain available through “More planning tools” or the existing navigation. No records are marked paid or overdue and no primary navigation item changed.

Synthetic screenshots:

- [Plan/calculator desktop capture](assets/financial-calculators-desktop.png)
- [Plan/calculator mobile capture](assets/financial-calculators-mobile.png)

## Verification

- Unit tests: 36 passed; 1 intentional PostgreSQL test skipped unless explicitly enabled.
- TypeScript: passed.
- Production build: passed; existing Vite warning about the large main chunk remains.
- `git diff --check`: passed.
- Focused Plan/responsive/access tests: passed in Chromium and WebKit.
- Focused calculator test: passed in Chromium and WebKit (2/2).
- Authenticated AI CFO PostgreSQL regression: passed against isolated `spendtrack_test`.
- Full Playwright run: 67/70 passed. The three WebKit failures were the known intermittent Grow secondary-action and two Vault local-record workflows; corresponding Chromium tests passed and isolated WebKit reruns have passed previously. This is not reported as a clean 70/70 run.

## Calculator preservation

EMI reducing-balance, zero-interest, amortization, annual summaries, salary calculations, PBKDF2/AES-GCM protection, owner-scoped IndexedDB storage, offline operation, and save/unlock/edit/rename/duplicate/delete behavior remain intact. Calculators never write actual financial records or call Gemini.

## Vercel preview checklist

Set separate preview values for every deployment; never use a local Mac connection string or production credentials:

```text
DATABASE_URL
JWT_SECRET
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
APP_URL
GEMINI_API_KEY
GEMINI_TEXT_MODEL
GEMINI_VISION_MODEL
```

`DATABASE_URL` must point to a separate hosted PostgreSQL preview database. Initialize only from the approved recovered baseline/reconciliation procedure after a backup and schema comparison; do not run historical migrations blindly. Generate Prisma Client during the build and verify the serverless `/api/index` entry point against the preview database.

For a preview URL such as `https://<preview-deployment>.vercel.app`, configure Google OAuth with that exact HTTPS origin and callback URL `https://<preview-deployment>.vercel.app/api/auth/google/callback` (plus the local callback only for local development). Do not change Google Cloud settings as part of this checkpoint.

## Serverless CFO restriction

On Vercel, AI CFO record creation and draft confirmation are blocked server-side because conversation/draft state is process-local and cannot guarantee durable confirmation or duplicate prevention across instances. Read-only authenticated CFO queries remain available; the API returns `CFO_MUTATIONS_DISABLED` with an actionable message. No Redis, schema change, or new infrastructure was introduced.

## Secret/publication audit

No secret values were printed or added. `.env*`, local databases, runtime workspace data, Playwright artifacts, build output, and test results remain ignored. The scanned repository content contains placeholders and synthetic fixtures only. The runtime `server/data/workspaces.json` remains local and untracked. Existing historical exposure is not rewritten here; any previously active credential must be rotated separately.

## Checkpoint and next commands

The exact checkpoint hash is recorded by the local commit created after this report’s review. Before pushing, verify the hash and staged contents:

```bash
git status --short --branch
git show --stat --oneline HEAD
git diff --check
git ls-files | rg '(^|/)(\.env|test-results|playwright-report|server/data/workspaces\.json)'
git push -u origin feature/sprint-1-security-baseline
```

The push command is intentionally not executed. Confirm Vercel preview project/database isolation, environment-variable inheritance, OAuth callbacks, and iPhone validation before running it. Production release requires a separate approval.
