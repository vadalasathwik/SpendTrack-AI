# SpendTrack AI — V1 Deployed Browser Acceptance Report

Date: 2026-11-29
Scope: Phase 1 public deployment verification only
Origin: `https://spend-track-ai-five.vercel.app`

## Phase 1 result

The public deployment is reachable and serves the PWA shell, but OAuth client configuration is not yet aligned with the expected client. Authenticated synthetic-data testing was intentionally not started.

| Check | Result | Observed evidence |
|---|---|---|
| Application availability | PASS | Production page returned HTTP 200; title `SpendTrack AI` |
| Health endpoint | PASS | `status: healthy`, `database: local`, version `7.2.0` |
| OAuth initiation | PARTIAL | HTTP 302; state and PKCE present |
| OAuth client configuration | FAIL | Live client prefix is `986915`, not the expected corrected client prefix `986191` |
| OAuth redirect URI | PASS | Exact production callback URI was generated |
| PWA manifest | PASS | HTTP 200; standalone display, root start URL, 3 icons |
| Service worker | PASS | `/sw.js` HTTP 200; deployed script present (2,197 bytes) |
| Public browser console | FAIL/PREVIEW NOTE | One expected unauthenticated 401 from `/api/auth/refresh` is logged as a console error |
| Failed network requests | PASS | No Playwright request failures observed |
| Authenticated workflows | BLOCKED | Requires user-controlled Google Sign-In and approval to create synthetic records |
| Mobile emulation | BLOCKED | Deferred until authenticated testing approval |

## OAuth runtime evidence

The deployed `/api/auth/google` endpoint returned a Google authorization redirect with:

```text
client ID prefix: 986915…
redirect_uri: https://spend-track-ai-five.vercel.app/api/auth/google/callback
state: present (value not printed)
PKCE challenge: present (value not printed)
```

The redirect URI is correct and same-origin. The live client ID still does not match the expected `986191...` client. This is a deployment environment/client-selection issue, not a missing state or PKCE implementation.

## Browser diagnostics

An isolated, fresh Playwright Chromium context visited the public page without signing in or clearing any existing user storage. Observed:

- HTTP 200 page load.
- Login UI visible.
- Manifest link detected.
- One service-worker registration detected.
- One console error caused by the expected unauthenticated `POST /api/auth/refresh` returning 401.
- No failed Playwright network requests.

No credentials, OAuth tokens, cookies, state values, PKCE verifiers, or financial records were accessed or printed.

## Updated OAuth acceptance criteria (Prompt 15A.1 / 15C)

The current acceptance criterion is the public client ID supplied for the new “SpendTrack AI V1” Google Cloud project, not the previously discussed `986191` value.

Read-only live comparison:

| Check | Result |
|---|---|
| Supplied client ID prefix | `916066` |
| Live deployed client ID prefix | `986191` |
| Exact client ID match | **FAIL** |
| Production callback match | **PASS** |
| State present | **PASS** |
| PKCE present | **PASS** |

The latest live deployment now uses the authoritative client beginning with `691606`. The callback remains exactly:

```text
https://spend-track-ai-five.vercel.app/api/auth/google/callback
```

The exact client ID now matches the authoritative value character-for-character. An isolated headed Playwright browser was opened for manual Google Sign-In, but the 180-second manual interaction window expired before authentication completed. Authenticated session persistence therefore remains unverified; no credential change was recommended or made.

## Required blocker before authenticated acceptance

Update the Vercel Production `GOOGLE_CLIENT_ID` to the intended `986191...apps.googleusercontent.com` client and deploy the matching `GOOGLE_CLIENT_SECRET` for that same Google OAuth client. Then repeat the read-only OAuth initiation check and confirm the live client prefix changes to `986191`.

Register this exact Google Cloud authorized redirect URI on that same client:

```text
https://spend-track-ai-five.vercel.app/api/auth/google/callback
```

Do not weaken state/PKCE validation or mix a client ID with a different client secret.

## Deferred phases

The following were not run because the request requires approval before authenticated testing and synthetic record creation:

- Google Sign-In browser interaction.
- Home, Daily, Plan, Grow, Vault, AI CFO, receipt, storage, backup, logout, and account-isolation workflows.
- Chromium/WebKit mobile viewport acceptance at 320, 375, 390, and 430 px.
- Offline and installed-PWA behavioral checks.
- Screenshots containing application data.

## Release recommendation

**STOPPED AFTER PHASE 1.** The public shell and database-free runtime are healthy, but authenticated acceptance is blocked by the live OAuth client mismatch. No source code, credentials, databases, browser storage, commits, pushes, or deployments were modified.
