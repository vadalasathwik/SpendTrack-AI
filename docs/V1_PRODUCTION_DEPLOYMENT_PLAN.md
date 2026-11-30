# V1.0.0 Production Deployment Plan

1. Create a draft PR from `feature/local-first-v1` into `main` and review the complete diff.
2. Confirm Vercel Production tracks `main`, Preview protection is active, and no automatic promotion is configured.
3. Review current Production runtime logs and resolve/classify the historical 29% error rate.
4. Confirm Production `APP_URL`, Google OAuth callback, `LOCAL_FIRST_MODE=true`, `VITE_LOCAL_FIRST_MODE=true`, approved Gemini variables and absence of a required `DATABASE_URL`.
5. Confirm a recent encrypted/user-controlled backup exists before release.
6. Merge only after explicit approval, then monitor health, OAuth, login, PWA startup and error rates.

Production origin must remain unchanged so existing IndexedDB/OPFS/localStorage origins and owner-scoped records remain accessible. Never require uninstall/reinstall or clear browser storage.
