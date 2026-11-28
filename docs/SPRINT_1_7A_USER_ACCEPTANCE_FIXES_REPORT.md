# Sprint 1.7A — User Acceptance Fixes and Verification

Date: 2026-11-28

## Scope

This pass addressed the confirmed acceptance findings on the `feature/sprint-1-security-baseline` branch. No production database, `spendtrack_dev`, migration history, credentials, deployment, or user data was changed.

## Fixes completed

- Grow now renders allocation cards and the detailed breakdown only when the API returns verified positive income and allocation rows. Empty or zero-income accounts show an explicit unavailable state instead of estimated/sample values.
- Grow has a prominent **Add Investment** action. It opens the existing persisted Financial Notebook investment form.
- Investment form fields now expose accessible names and investment deletion has an accessible label.
- Plan’s **Add recurring bill** and **Add reminder** actions remain prominent and are covered by browser tests.
- Vault copy accurately distinguishes encrypted QR IndexedDB records from user-scoped local browser storage for UPI and bank records. It no longer implies that every Vault record uses the same encryption boundary.

## Browser results

Executed against the isolated `spendtrack_test` database with the local Playwright server on port 3100:

| Spec | Chromium | WebKit |
| --- | ---: | ---: |
| `e2e/grow-plan-access.spec.ts` | 2 passed | 2 passed |
| `e2e/investment-workflow.spec.ts` | 1 passed | 1 passed |
| Complete current suite (all specs) | 13 passed | 13 passed |

The investment workflow creates a real PostgreSQL-backed record, reloads it from the API, and deletes it. The test user’s budget is initialized only through the isolated test flow when required for deterministic onboarding behavior.

The complete current suite finished with **26/26 tests passing** (13 Chromium, 13 WebKit). This includes QR IndexedDB persistence and validation, UPI/bank local-record persistence, primary-route smoke checks, Grow empty-data handling, Plan action visibility, and investment persistence.

## Remaining findings

- Investment create, persistence, active/paused update backend behavior, and delete are implemented. The current Financial Notebook UI exposes the active/paused toggle but does not expose a complete edit form for title, provider, amount, type, or date. This remains pending product work rather than being represented as a passing edit workflow.
- Savings and other wealth modules still need dedicated CRUD browser coverage.
- Real Google OAuth provider callbacks remain intentionally excluded from automated tests; mocked/test-session coverage does not prove provider behavior.
- Broad responsive, offline account-switch, and full Daily/Plan CRUD batches remain separate verification work and must not be inferred from the focused passes above.

## Acceptance decision

The confirmed Grow mock-data issue and investment-access issue are fixed and verified in Chromium and WebKit. The branch is **not yet final-acceptance complete** until the remaining module coverage and investment edit UX are explicitly approved or implemented.
