# SpendTrack AI V1 Deployment Isolation Verification

## Decision

The local-first Vercel boundary is now explicit and maintainable. The only file under the repository's `api/` function discovery directory is `api/index.ts`, which statically imports `server/localFirstApp.ts`. The preserved legacy entrypoint is `server/legacyServerlessEntry.ts`, outside automatic Vercel function discovery.

No Vercel settings, production credentials, database, or deployment were changed.

## Repository function inventory

| Location | Status | Prisma reachable? |
| --- | --- | --- |
| `api/index.ts` | Deployed local-first function through current rewrites | No |
| `server/legacyServerlessEntry.ts` | Preserved opt-in legacy entry; not automatically discovered under `api/` | Yes, intentionally |

`vercel.json` rewrites `/api` and `/api/(.*)` to `/api/index`, then routes the SPA to `/index.html`. There is no rewrite to the legacy entry.

The previous `api/legacy.ts` file was removed because Vercel would normally discover every supported function file under `api/`; merely leaving it unreferenced would not establish deployment isolation.

## Bundle evidence

```text
local entry:  api/index.ts -> server/localFirstApp.ts
Prisma markers in local bundle: 0
legacy server markers in local bundle: 0

legacy entry: server/legacyServerlessEntry.ts -> server/app.ts
PrismaClient markers in legacy bundle: present (expected)
```

The local bundle was produced with esbuild using the same Node/serverless platform settings used by the project build. The legacy graph remains available for a separately reviewed database-backed deployment, but it is not part of the local-first function graph.

## What cannot be verified without Vercel access

- The deployed function inventory and exact installed package tree for a specific Vercel deployment cannot be read from this local repository alone.
- A Vercel dashboard/API inspection is required to prove the live deployment has no stale function from an older commit.
- The safe repository state is nevertheless deterministic: a fresh deployment from this tree has one discoverable `api/index.ts` function and no `api/legacy.ts`.

## Required Vercel checks before deployment

1. Confirm the deployment commit includes removal of `api/legacy.ts`.
2. Confirm Preview/Production build logs show `api/index.ts` as the API entry.
3. Request `/api/health`; expect `database: "local"`.
4. Confirm `/api/auth/google` uses the configured `APP_URL` callback and does not expose a database route.
5. Confirm no `DATABASE_URL` is configured for the local-first target.
6. Retain `server/legacyServerlessEntry.ts` only in source control; do not add it to `api/` or a rewrite without a separate deployment review.

## Isolation conclusion

**Repository-level isolation: PASS.** **Live Vercel inventory: NOT VERIFIED locally.** A fresh deployment from this tree is structurally isolated; stale deployment identity remains an operational verification item.
