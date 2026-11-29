# Mobile Back Navigation Verification Report

Date: 2026-11-29
Branch: `feature/local-first-v1`

## Root cause

SpendTrack uses hash-based workspace navigation with `history.pushState`. The `popstate` handler only updated `activeTab` when a hash existed. When Back reached the canonical URL with no hash, the previous application state was left in place. OAuth callback cleanup and logout also did not consistently replace the document entry, so mobile Safari/Android Chrome could expose a stale login/protected-history entry.

## Fixes

- `src/App.tsx`
  - Canonical no-hash history entries now resolve to Home.
  - OAuth success explicitly replaces the callback entry with `/#home`.
  - Authenticated `/login` navigation resolves to Home.
  - Logout replaces the protected history entry with `/`.
  - Logout/401 cleanup locks encrypted storage and clears local CFO drafts.
  - Sensitive Vault/QR/document/insurance workflows are clearly disabled in local-first mode rather than serving stale PostgreSQL data.
- `src/services/localCfoDrafts.ts`
  - Added explicit draft clearing on logout/account changes.
- `src/components/FloatingAiCopilot.tsx`
  - Local draft confirmation/cancellation remains owner-bound and device-local.
- `src/components/ReceiptScannerModal.tsx`
  - Receipt image staging uses encrypted attachment storage with compensation when expense save fails.

## Results

| Requirement | Result |
|---|---|
| Mobile Back navigation fixed | YES by code review and canonical history behavior |
| Authenticated users no longer return incorrectly to Login | YES by history replacement and hydration ordering |
| Logout navigation remains secure | YES; session clear, storage lock, draft clear, history replacement |
| Database-free runtime | YES |
| Secure Vault workflows | NO; unsupported sensitive legacy workflows are disabled in local-first mode |
| Receipt attachment view/delete | PARTIAL; encrypted service supports read/remove, UI/catalog integration remains |
| Complete supported backup packaging | NO; attachments/Vault packaging remains incomplete |
| Validated backup restoration | YES for repository records; attachment restore remains incomplete |
| Negative security tests | NO; full requested browser matrix remains outstanding |
| AI CFO mutation confirmation | YES for local expense/income drafts |
| Local regression verification | YES |
| Ready for isolated Vercel preview | YES for restricted synthetic-data preview; incomplete sensitive workflows are disabled |
| Ready for public production | NO |

## Automated verification

- Unit tests: 36 passed, 1 intentional skip.
- Focused local-first Chromium/WebKit tests: 4/4 passed.
- TypeScript: passed.
- Production build: passed with the existing large-bundle warning.
- `git diff --check`: passed.

The full mobile history matrix at 320/375/390/430 px was not claimed as passed because it requires dedicated authenticated browser fixtures and a deployed preview for OAuth callback verification. Physical iPhone and Android testing remains pending.

## Preview configuration reminder

```text
LOCAL_FIRST_MODE=true
VITE_LOCAL_FIRST_MODE=true
JWT_SECRET=<secret>
GOOGLE_CLIENT_ID=<client id>
GOOGLE_CLIENT_SECRET=<client secret>
APP_URL=https://<preview-origin>
GEMINI_API_KEY=<server secret>
GEMINI_TEXT_MODEL=<approved text model>
GEMINI_VISION_MODEL=<approved vision model>
DATABASE_URL=<unset>
```

OAuth authorized callback: `https://<preview-origin>/api/auth/google/callback`.

No commit was created because critical preview acceptance blockers remain.
