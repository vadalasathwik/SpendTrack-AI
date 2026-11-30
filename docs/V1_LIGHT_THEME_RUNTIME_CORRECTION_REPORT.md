# Sprint 16H.2 — Light Theme Runtime Correction Report

## Scope and decision

This sprint corrected the remaining rendered Light-theme defects and completed the shell redesign. No database, credentials, encryption, storage records, PWA registration, or deployment settings were changed. The result is **ready for controlled visual preview verification**, not physical-device or production-release approval.

## Root cause

The remaining defects were runtime CSS composition issues, not a cache or service-worker failure. Several secondary screens and modal components still composed opaque `bg-slate-900`/`bg-slate-950` surfaces and white text directly, while the shared shell had already moved to semantic tokens. In Light mode those utilities produced dark cards, input areas, overlays, and AI panels. The profile drawer also retained a dark overlay and hard-coded sheet/section surfaces. Existing semantic assertions did not inspect all of those secondary surfaces.

## Corrections implemented

- Updated canonical theme tokens: Light accent `#047857`, Light AI accent `#6D28D9`, and Dark brand accent `#6EE7B7`; Dark AI contrast remains readable with a lighter purple token.
- Removed the obsolete `Finance OS` subtitle from the logo and sidebar branding.
- Header now presents SpendTrack AI branding, Search, and profile avatar; the reporting-period control is no longer duplicated in the global header.
- Added the existing date-range selector to Profile preferences. It continues to call the same `dateRange` state handler, so dashboard/planner calculations retain their existing behavior.
- Converted the Profile sheet backdrop, sheet, profile card, settings groups, and connected-device area to semantic theme surfaces without changing auth/session behavior.
- Expanded Playwright assertions to inspect computed colors for header, budget, AI, card, nav/dock, input/modal-related surfaces and to reject near-black Light surfaces/white Dark surfaces.
- Captured fresh synthetic-data Light/Dark evidence under `docs/assets/theme/final-ui/`, including desktop, mobile, tablet, calculator, receipt-review, and side-by-side dashboard comparisons.

## Verification results

| Check | Result |
|---|---|
| TypeScript/lint (`npm run lint`) | PASS |
| Unit tests | 37 passed, 1 intentional PostgreSQL-dependent skip |
| Production build | PASS; existing large-chunk warning only |
| `git diff --check` | PASS |
| Chromium + WebKit visual suite | 16/16 PASS (desktop and iPhone emulation) |
| Tablet evidence | PASS at 768×1024 Chromium viewport |
| Synthetic receipt review | PASS in Light and Dark |
| Data/storage safety | No database or user storage access; synthetic fixtures only |

## Evidence index

- `docs/assets/theme/final-ui/chromium-light-dashboard.png`
- `docs/assets/theme/final-ui/chromium-dark-dashboard.png`
- `docs/assets/theme/final-ui/chromium-mobile-light-dashboard.png`
- `docs/assets/theme/final-ui/chromium-mobile-dark-dashboard.png`
- `docs/assets/theme/final-ui/chromium-tablet-light-dashboard.png`
- `docs/assets/theme/final-ui/chromium-tablet-dark-dashboard.png`
- `docs/assets/theme/final-ui/comparison-desktop-dashboard.png`
- `docs/assets/theme/final-ui/comparison-mobile-dashboard.png`
- `docs/assets/theme/final-ui/comparison-tablet-dashboard.png`

All screenshots are synthetic and contain no credentials or personal financial records.

## Remaining limitations

- Hard-coded dark utilities remain in specialized legacy screens and are intentionally preserved where they represent explicit dark AI/receipt-processing controls; they should be migrated to semantic classes in a follow-up screen-by-screen pass if Light-mode review identifies a specific affected state.
- The standard PostgreSQL-backed browser suite was not run because this sprint prohibits database access.
- Browser emulation is not a substitute for physical iOS/Android safe-area and installed-PWA testing.
- The production build retains the pre-existing chunk-size warning.

## Manual acceptance checklist

1. Open Profile → Appearance and toggle Light/Dark; verify the sheet, header, nav, cards, dock and dialogs change immediately.
2. Open Profile → Reporting period, change the range, close Profile, and verify Home/Plan summaries use the selected range.
3. Check Home, Daily, Plan, Grow, Vault, Settings, EMI, Salary, Receipt review and AI CFO at 390px, 768px and desktop widths.
4. Refresh and reinstall/update the PWA without clearing storage; confirm theme and financial data remain unchanged.

No commit, push, deployment, migration, or destructive operation was performed.
