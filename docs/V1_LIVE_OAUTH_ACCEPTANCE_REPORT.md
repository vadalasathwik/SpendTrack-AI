# SpendTrack AI V1 Live OAuth Acceptance Report

## Status

Live OAuth acceptance is pending the newly authorized Preview deployment. The owner supplied verified Preview `APP_URL` and OAuth environment configuration; this does not constitute a completed live callback test.

## Local evidence

The local-first implementation retains OAuth state and PKCE S256 validation, same-origin HttpOnly transaction-cookie binding, expiry checks, and callback validation. Production-like local verification previously confirmed the test-only session route returns HTTP 404 when not running in test mode.

## Live acceptance required

On the protected Preview deployment, verify initiation, exact Preview callback URL, state, PKCE challenge, transaction-cookie survival, callback exchange, session creation, and Home navigation using manual Google Sign-In. Do not automate passwords or bypass Vercel protection.

Expected callback:

`https://spend-track-ai-git-feature-local-first-v1-self-cc2b.vercel.app/api/auth/google/callback`

The deployment must be tested without bypassing Vercel protection. Current unauthenticated Preview requests receive the expected Vercel SSO redirect, so the callback flow was not exercised. A successful result requires the complete callback and authenticated Home page, not only an authorization URL.
