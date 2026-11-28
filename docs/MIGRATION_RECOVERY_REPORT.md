# Migration Recovery Report

## Confirmed findings (2026-11-28)

Only the approved local database `spendtrack_test` was accessed. It was confirmed empty before migration. `spendtrack_dev`, `ai_career_copilot`, remote, and production databases were not accessed or modified.

Command executed against the test database:

```sh
DATABASE_URL='postgresql://<user>:<password>@127.0.0.1:5432/spendtrack_test?schema=public' npx prisma migrate deploy
```

It failed on `20260916_add_financial_notebook` with PostgreSQL `42P01: relation "User" does not exist`. Prisma’s `_prisma_migrations` contains one failed record for that migration and no successful migrations.

## Root cause

The first baseline migration is `20260916063519_create_models`, which creates `User`, `Category`, and `Expense`. Three subsequent migrations use an invalid/nonstandard eight-digit prefix:

1. `20260916_add_monthly_budget`
2. `20260916_add_financial_notebook`
3. `20260916_add_recurring_expenses`

Prisma applies `20260916_add_financial_notebook` before the 14-digit baseline directory, so its `Income` foreign key to `User` fails. Git history confirms the baseline was committed first, then the malformed names were added later; the directory naming—not intended feature order—is the immediate fresh-install failure.

The current `prisma/schema.prisma` also contains many models (sessions, receipts, documents, accounts, assets, insurance, etc.) absent from every tracked migration. Therefore merely renaming the three historical directories would still leave a fresh database materially behind the intended schema.

## Safe strategy proposal (requires approval)

Do **not** edit, delete, rename, reorder, or checksum-change historical migrations that may be recorded in deployed databases.

Create a new, correctly timestamped **baseline/reconciliation migration strategy** only after deciding how existing deployments were created:

- If deployed databases used `prisma db push`, capture/compare their schema and introduce a baseline marker/reconciliation procedure without replaying historical migrations.
- If deployed databases used these migrations, inspect only their migration metadata through approved operational access later; do not alter them in place.
- For fresh installs/tests, add a reviewed baseline that creates the complete current schema, with a documented, separate existing-database baseline procedure. This may require a new migration lineage rather than coexisting with the broken one.

No `db push`, reset, migration edit, test database drop/recreate, or development database initialization was performed after discovery, because a validated migration strategy does not yet exist.

## Validated reconciliation baseline

The generated, versioned snapshot is `prisma/baseline/20261128_current_schema_baseline.sql` (generated with `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`). It creates the complete current datamodel—enums, tables, indexes, unique constraints and foreign keys—without executing the incorrectly ordered historical migrations.

After recreating only `spendtrack_test`, the baseline applied successfully and `prisma migrate diff --from-url <test-url> --to-schema-datamodel prisma/schema.prisma --exit-code` returned **No difference detected**. Only then were the four historical migrations marked applied in the test database. `prisma migrate status` is clean and a second `prisma migrate deploy` reports no pending migrations.

Fresh-install procedure: create empty database → apply reviewed baseline SQL → verify Prisma schema diff is empty → reconcile the preserved historical migration names with `prisma migrate resolve --applied` → use normal `migrate deploy` for future correctly timestamped migrations. This intentionally never executes the malformed folders.

Existing deployment procedure: take backup; record `_prisma_migrations` names/checksums; compare live schema to the baseline/current schema; resolve drift before any history reconciliation; apply baseline only if schema is absent; mark a migration only after its net changes are verified; retain the backup and rollback by restoring it, not by editing migration history. Do not run this procedure against production without an approved runbook.

`spendtrack_dev` remains untouched pending approval.
