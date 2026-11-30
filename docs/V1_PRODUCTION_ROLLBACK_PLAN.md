# V1.0.0 Production Rollback Plan

- Keep the previous known-good Vercel Production deployment available.
- If the new `main` deployment fails, use Vercel’s deployment rollback to the previous deployment; do not alter browser storage or database state.
- Revert the merge with a reviewed Git revert if a code correction is required; never force-push or rewrite history.
- Preserve the Production domain and OAuth callback while rolling back.
- Ask users to export a fresh device-local backup before any later corrective migration.
- Validate `/api/health`, OAuth initiation/callback, PWA manifest/service worker and local record visibility after rollback.
