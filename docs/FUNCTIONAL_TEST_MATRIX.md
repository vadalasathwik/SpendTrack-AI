# Functional Test Matrix

| Workspace | Scenario | Browser/dependency | Actual result | Status |
| --- | --- | --- | --- | --- |
| Home | Authenticated dashboard render | Chromium, WebKit / test DB | Rendered without boundary or page error | Pass |
| Daily | Authenticated transaction page render | Chromium, WebKit / test DB | Rendered without boundary or page error | Pass |
| Plan | Authenticated planner render | Chromium, WebKit / test DB | Rendered without boundary or page error | Pass |
| Grow | Simplified Investments/Savings render | Chromium, WebKit / test DB | Only Investments and Savings are shown in primary Grow navigation | Pass |
| Grow | **Add Investment** action opens standalone form | Chromium, WebKit / test DB | First click opens the focused investment form in Grow and shows `Save investment` | Pass |
| Grow | Standalone Add Investment form | Chromium, WebKit / PostgreSQL test DB | Focused form opens in Grow; Notebook, income, loan and diary sections are absent; create/edit/delete/cancel persist correctly | Pass |
| Grow | Investment create, reload and delete | Chromium, WebKit / PostgreSQL test DB | Creates a real investment through the UI, reloads it from the API, and deletes it | Pass |
| Grow | Internal section navigation | Chromium, WebKit / test DB | Investments and Savings are the only primary Grow sections; secondary tools are absent | Pass |
| Grow | Investment edit | Chromium, WebKit / PostgreSQL test DB | Edit updates the original owned record through `PUT /api/investments/:id` | Pass |
| Grow | Investment delete confirmation | Chromium, WebKit / PostgreSQL test DB | Delete requires confirmation and remains deleted after reload | Pass |
| Grow | Responsive layout | Chromium, WebKit / 320–1440px | Seven required viewport widths show no horizontal overflow | Pass |
| Grow | Savings create, edit, delete and reload | Chromium, WebKit / PostgreSQL test DB | Financial Notebook savings plan persists, edits the original row, confirms deletion, and remains deleted after reload | Pass |
| Grow | Standalone Add Savings form | Chromium, WebKit / PostgreSQL test DB | Focused savings form opens in Grow; unrelated Notebook sections are absent; create/edit/delete persist correctly | Pass |
| Grow | Assets/liabilities create, delete and reload | Chromium, WebKit / PostgreSQL test DB | Net Worth forms persist records and no seeded property/vehicle demo records appear for a fresh test user | Pass |
| Vault | Authenticated vault render | Chromium, WebKit / test DB | Rendered without boundary or page error | Pass |
| Vault | QR generate/save/reload/delete | Chromium, WebKit / actual IndexedDB | Real visible Save click persists a user-scoped encrypted QR, survives reload, and deletion survives reload | Pass |
| Vault | QR malformed UPI validation | Chromium, WebKit / local validation | Error shown; dialog remains open and no pass is saved | Pass |
| Vault | UPI create, reload persistence and delete | Chromium, WebKit / user-scoped localStorage | Record appears, survives reload, then deletes through the confirmation flow | Pass |
| Vault | Bank create, masking and reload persistence | Chromium, WebKit / user-scoped localStorage | Account value is masked by default, reveal requires explicit action, record survives reload | Pass |
| Plan | **Add recurring bill** action opens existing form | Chromium, WebKit / test DB | First click opens the existing recurring-expense form | Pass |
| Daily | Expense create/edit/delete, validation, filters and reload | Chromium, WebKit / PostgreSQL test DB | Real expense persists, edits, reloads, deletes; search and clear filters work; invalid amount and cancel do not create records | Pass |
| Daily | Income create, reload and classification | Chromium, WebKit / PostgreSQL test DB | Real income persists and appears only under Income with positive classification | Pass |
| Daily/Home | Income edit, delete, cancel and synchronization | Chromium, WebKit / PostgreSQL test DB | Income edit updates the original record; cancel preserves it; delete removes only the selected record and Home updates without reload | Pass |
| Daily/Home | Expense create/edit/delete synchronization without refresh | Chromium, WebKit / PostgreSQL test DB | Home totals and recent transactions reflect Daily mutations using shared state and persisted creation-order tie-breaking | Pass |
| Plan | Recurring bill create/edit/delete and reload | Chromium, WebKit / PostgreSQL test DB | Scheduled subscription persists and edits/deletes without being marked paid | Pass |
| Plan | Reminder create/complete/delete and reload | Chromium, WebKit / PostgreSQL test DB | Reminder persists, completion state survives reload, and deletion works | Pass |
| Plan | Overall budget target create/reload | Chromium, WebKit / PostgreSQL test DB | Budget target persists; utilization remains based on actual spending | Pass |
| Grow | Asset/liability edit | Authenticated browser/API | Update endpoints do not exist; unsupported edit controls are intentionally absent | Blocked (API gap) |
| Vault | UPI/bank/documents/backup flows | Browser storage/API | Not yet automated | Not tested |
| All primary | Seven viewport responsive checks | Chromium/WebKit | Seven widths passed in each engine; no horizontal overflow | Pass |
| Google OAuth | Provider callback | Google | Intentionally excluded from fixture | Blocked (provider test) |
