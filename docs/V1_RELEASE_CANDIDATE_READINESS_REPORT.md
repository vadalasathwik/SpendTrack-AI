# SpendTrack AI V1 Release Candidate Readiness

## Decision

**Local-first release candidate: READY FOR CONTROLLED STAGING REVIEW.**

It is not approved for production promotion yet because live Vercel function inventory, fresh online dependency audit, and manual deployed Google Sign-In/session persistence remain operational checks outside this local run.

## Evidence

- Local-first Vercel entry statically excludes Prisma; no legacy entry remains under `api/`.
- Initial JavaScript: 722.21 KB raw / 190.87 KB gzip.
- PWA precache: approximately 3.08 MB including deferred workspace chunks.
- TypeScript: PASS.
- Unit tests: 36 passed, 1 intentional skip.
- Full Playwright: **74/74 passed** (Chromium 37/37, WebKit 37/37).
- Production build: PASS.
- `git diff --check`: PASS.
- Database-free health/startup and local-first repository tests: PASS.

## Files changed in this verification phase

- `src/App.tsx` — route/modal lazy loading and Suspense boundaries.
- `server/app.ts` — disposable E2E-only auth limiter isolation.
- `server/legacyServerlessEntry.ts` — legacy entry outside Vercel `api/` discovery.
- Removed `api/legacy.ts`.
- Performance, deployment-isolation, architecture-separation, and readiness reports.

## Remaining blockers and checks

1. Run fresh `npm audit` and `npm audit --omit=dev` from a network-enabled environment; local registry DNS remains unavailable.
2. Verify the actual Vercel deployment function inventory and confirm no stale `api/legacy` function exists.
3. Complete manual Google Sign-In on the deployed origin and verify refresh/session persistence. Do not launch another timed session without user availability.
4. Test installed PWA behavior on physical iPhone and Android hardware.
5. Keep the legacy Prisma entry isolated and do not expose it through current local-first rewrites.

## Deployment recommendation

Proceed only to controlled synthetic-data staging after the operational checks above. Do not merge, promote, or deploy to production from this uncommitted work.
