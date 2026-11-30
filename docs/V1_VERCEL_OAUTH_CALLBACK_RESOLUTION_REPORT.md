# SpendTrack AI V1 Vercel OAuth Callback Resolution

The local-first OAuth implementation stores state and PKCE verifier together in an HttpOnly, same-origin cookie, validates age and exact state at callback, clears the cookie, and issues the local session only after successful provider exchange. The synthetic production-like runtime returned `404` for the test-only session route, confirming the test bypass is not exposed in production mode.

Live Vercel callback verification was not executed in this pass. Before release, verify the Preview deployment's `APP_URL`, Google client ID, exact `/api/auth/google/callback` URI, cookie Secure/SameSite behavior, and OAuth consent-screen origin in the deployed environment.
