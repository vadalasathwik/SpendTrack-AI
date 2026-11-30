# Production Runtime Error Review

## Status: NOT TESTED — telemetry unavailable

No authorized Vercel runtime-log connector or deployment dashboard access was available in this environment. The reported 29% Production error rate cannot therefore be classified as historical authentication/configuration failures versus current runtime defects.

### Manual review procedure

1. Open Vercel → team `self-cc2b` → project `spend-track-ai` → Production deployment.
2. Open **Logs** / **Observability** and select the period containing the 29% report.
3. Filter by status 4xx/5xx and group by route/function.
4. Separately inspect `/api/auth/google`, `/api/auth/google/callback`, `/api/health`, and static asset/service-worker requests.
5. Compare timestamps against the OAuth credential/APP_URL correction and the dark-only Preview checkpoint.
6. Record request volume, unique error counts, status code, deployment ID, region and sanitized message. Do not export cookies, tokens, financial payloads or secrets.
7. Treat a high rate of 302 SSO protection responses as access protection, not application failure; inspect authenticated function logs separately.

No Production settings, credentials, deployments or data were changed.
