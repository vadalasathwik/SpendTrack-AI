# SpendTrack AI V1 Controlled Preview Deployment Report

## Decision

**NOT PUSHED — pre-push gate blocked.** The required fresh `npm audit --omit=dev` could not reach `registry.npmjs.org` because DNS resolution failed (`ENOTFOUND`). The deployment was therefore not initiated.

## Git checkpoint

- Branch: `feature/local-first-v1`
- Local commit: `56f78896363312bea00bdd74e56cc20f0f67364c`
- Remote feature branch before this task: `bfbd7dc94ae10053c75c6b2619b310cb1bad6187`
- Remote `main`: `2dfddee6e382e18298fe5db4f3e62bf4ff41b517`
- Local divergence: one commit ahead of remote feature branch
- Working tree was clean before this report was created

## Deployment verification

No Vercel API/settings access was available in this environment. Team, project, branch tracking, Preview protection, deployment identifiers, build status, and Production isolation were not independently verified. The expected Preview URL remains:

`https://spend-track-ai-git-feature-local-first-v1-self-cc2b.vercel.app/`

No push, Preview deployment, Production deployment, credential change, or database access occurred.

## Required manual gate

After registry access is restored, rerun `npm audit --omit=dev`. Then verify Vercel team `self-cc2b`, project `spend-track-ai`, Production branch `main`, Preview protection, and the exact Preview environment variables before approving a later push.

## Feature restrictions

Attachment backup/restore execution, Wallet migration, document/receipt catalogs, and legacy migration remain disabled. Existing records and source modules were preserved.

## Manual pre-deployment evidence (user-provided)

The owner verified in the Vercel dashboard: team `self-cc2b`, project `spend-track-ai`, Production branch `main`, Preview tracking for unassigned branches, Vercel Authentication with Standard Protection, and no password/trusted-IP/share-link exceptions. Production and Preview environment assignments were verified without exposing secret values. `DATABASE_URL` is not required.

The owner also ran `npm ping --registry=https://registry.npmjs.org` and `npm audit --omit=dev` locally. The reported result was `PONG 425ms` and `found 0 vulnerabilities`. This is user-provided evidence, not an audit executed by this environment. Package manifests and lockfiles were unchanged before this documentation commit.

## Push/deployment record

- Push completed: `feature/local-first-v1`.
- Remote feature commit: `97b5feb2b2668550856c3fefa397b97af3a60d83`.
- Remote `main` remained `2dfddee6e382e18298fe5db4f3e62bf4ff41b517`.
- Expected Preview URL: `https://spend-track-ai-git-feature-local-first-v1-self-cc2b.vercel.app/`.
- Preview requests returned a Vercel SSO redirect (`HTTP 302`) with `x-frame-options: DENY`, confirming Deployment Protection is active. No protection bypass was attempted.
- A Vercel deployment ID and build log were not available without dashboard/API access.

The public Production health endpoint remained reachable and returned HTTP 200 with `status: healthy`, `database: local`, version `7.2.0`. No Production promotion was performed.

## Live Preview acceptance

Blocked by Deployment Protection for unauthenticated tooling. Preview health, manifest, service worker, OAuth initiation, and function inventory require an owner-controlled authenticated browser session. No live OAuth success is claimed.
