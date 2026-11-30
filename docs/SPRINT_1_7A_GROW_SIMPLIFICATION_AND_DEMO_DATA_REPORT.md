# Sprint 1.7A — Grow Simplification and Demo-Data Investigation

Date: 2026-11-28

## Root cause of the persistent records

Repository search found no current hardcoded copies of the reported property or vehicle names and amounts. The previous seed functions were the source:

- `server/services/property.service.ts` inserted “Prime Residency Apartment 3BHK” and “Greenfield Villa Plot (Plot #42)” when a user had no properties.
- `server/services/vehicle.service.ts` inserted “Hyundai Creta SX (O) Turbo” and “Royal Enfield Hunter 350” when a user had no vehicles.

Those automatic seed functions have now been removed. Existing records were not deleted.

Read-only local database checks confirmed:

- `spendtrack_dev`: 2 matching property rows and 2 matching vehicle rows remain.
- `spendtrack_test`: 0 matching property rows and 0 matching vehicle rows.

Therefore the user-visible records are persisted legacy development data, not current fallback rendering. No evidence indicates that service-worker or stale build assets created the records. A targeted cleanup of the four development rows requires explicit approval and has not been performed.

## Grow structure after simplification

Grow now presents only:

- **Investments** — the persisted investment list and contextual Add Investment action.
- **Savings** — current savings records, targets, monthly contributions, and contextual Add Savings action routed to the existing Financial Notebook form.

The Overview, Assets, Liabilities, and Allocation tabs and duplicate overview action grid are no longer rendered in primary Grow navigation. The primary navigation remains Home, Daily, Plan, Grow, Vault.

Net Worth, property, vehicle, and loan tools remain available through their existing secondary workspaces. Asset and liability update APIs still do not exist, so unsupported edit controls were not fabricated.

## Financial integrity corrections

- Monthly investment contributions are not treated as current portfolio value in Net Worth.
- Hardcoded Net Worth growth of 3.8% is unavailable until historical data exists.
- Vehicle resale defaults and AI resale-window wording were removed from new/secondary flows.
- Fixed savings contribution recommendations were replaced with an insufficient-data explanation.

## Verification

- Baseline full Playwright suite before standalone-form coverage: **44/44 passed** (Chromium 22/22, WebKit 22/22).
- Latest full Playwright suite after standalone-form coverage: **46/46 passed** (Chromium 23/23, WebKit 23/23).
- Investment CRUD and reload: passed in both engines.
- Savings CRUD and reload: passed in both engines.
- Asset/liability persistence and no-seed check: passed in both engines.
- QR, UPI, bank, Plan, and responsive regressions: preserved and passed.
- Unit tests: 10/10 passed.
- TypeScript/lint, production build, and whitespace checks passed.

## Remaining blockers

- The four persisted `spendtrack_dev` demo rows remain pending explicit cleanup approval.
- Asset and liability edit endpoints are still missing.
- Full Daily, Plan, offline account-switching, and real Google OAuth provider workflows remain separate verification work.
