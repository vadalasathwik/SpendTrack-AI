# SpendTrack AI V1 Controlled Preview Deployment Report

## Push result

The authorized feature branch push completed successfully:

```text
To https://github.com/vadalasathwik/SpendTrack-AI.git
1794c76..bfbd7dc  feature/local-first-v1 -> feature/local-first-v1
```

| Item | Result |
| --- | --- |
| Branch | `feature/local-first-v1` |
| Pushed commit | `bfbd7dc94ae10053c75c6b2619b310cb1bad6187` |
| Previous remote commit | `1794c760e71319faa216c08c1bdf617e2d04ae54` |
| Main | Unchanged at `2dfddee6e382e18298fe5db4f3e62bf4ff41b517` |
| Upstream | Configured as `origin/feature/local-first-v1` |
| Vercel project | `self-cc2b/spend-track-ai` |

## Vercel deployment evidence

The public GitHub commit-status API reported:

```text
Context: Vercel – spend-track-ai
State: success
Description: Deployment has completed
Deployment record: https://vercel.com/self-cc2b/spend-track-ai/Ba61wnpFGJd9bLqtGR3BFZ3FBWre
```

This is a Preview deployment based on the manually verified project configuration: Production branch is `main`, feature branches are Preview-tracked, and no production promotion was authorized.

The known branch alias is:

```text
https://spend-track-ai-git-feature-local-first-v1-self-cc2b.vercel.app
```

That alias is protected. A read-only request to `/api/health` returned HTTP 302 to Vercel SSO rather than exposing the application. No SSO bypass, cookie reuse, or authentication circumvention was attempted. The exact unprotected deployment URL could not be verified from this environment.

Production remained separate and unchanged. A read-only request to `https://spend-track-ai-five.vercel.app/api/health` returned HTTP 200 with JSON content, confirming the production domain was not redirected to the feature deployment.

## Repository/function isolation

- Only `api/index.ts` exists under `api/`.
- `server/legacyServerlessEntry.ts` remains outside Vercel automatic API discovery.
- The local-first API bundle scan contains no Prisma or legacy route markers.
- No database URL was added or used.

Live function inventory could not be inspected because Preview protection blocked the deployment response. Verify it from the Vercel deployment details page before synthetic acceptance.

## Required protected-preview acceptance

After opening the protected Preview as an authorized project member, verify:

1. `/api/health` returns `status=healthy` and `database=local`.
2. OAuth client ID, Preview callback, state, and S256 PKCE are correct.
3. PWA manifest and service worker load.
4. Lazy workspace chunks load and no console/network errors occur.
5. No legacy database function is present.
6. Manual Google Sign-In and refresh persistence work.
7. Synthetic-only Home, Daily, Plan, Grow, calculators, AI CFO, receipt scan, offline, and restricted Vault flows pass.

## Rollback

If the Preview build is defective, stop using the Preview deployment and redeploy the previous known-good Preview commit through Vercel. Do not promote it, change the Production domain, add `DATABASE_URL`, alter credentials, or expose the legacy Prisma entry.

## Current deployment decision

- Push: **COMPLETE**.
- Vercel build status: **SUCCESS** according to GitHub’s Vercel status.
- Preview isolation: **CONFIGURATIONALLY CONFIRMED; live response protected by SSO**.
- Production changed: **NO evidence of change**.
- Preview functional acceptance: **BLOCKED until an authorized user opens the protected Preview**.
