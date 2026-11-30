# Sprint 16I — Dark-Only Appearance Report

## Product decision

SpendTrack AI is intentionally **Dark-mode-only**. Light, System and AMOLED are legacy preference values that migrate to Dark; operating-system appearance is not consulted.

## Implementation

- `src/utils/theme.ts` always returns/applies `dark`, updating only `spendtrack_theme_mode`.
- `index.html` applies `data-theme="dark"`, the `dark` class and dark color scheme before React starts, preventing startup flashes.
- Profile no longer renders Appearance or theme buttons. Reporting period, AI CFO reset, storage/security, backup/restore, account and sign-out remain.
- Settings no longer exposes Appearance, theme mode, theme preset, AMOLED or System controls. Currency and non-theme settings remain.
- Manifest, Vite PWA metadata and browser meta tags use `#0F172A`.
- Financial, encryption, storage and authentication behavior is unchanged.

## Fresh verification

- TypeScript/lint: PASS.
- Unit tests: 37 passed, 1 intentional PostgreSQL-dependent skip.
- Production build: PASS; existing large-chunk warning remains.
- `git diff --check`: PASS.
- Dark-only receipt/theme test: PASS in Chromium and WebKit.
- AI CFO drag/persistence/reset and Back navigation: 4/4 PASS desktop; 4/4 PASS mobile across Chromium/WebKit.
- Dark workspace/theme checks passed for the executed Chromium/WebKit desktop/mobile matrix.
- Synthetic receipt persistence, vault, calculators and offline fixtures use no database or real records.

## Final Dark evidence

Screenshots are under `docs/assets/theme/final-ui/`:

- `chromium-dark-dashboard.png`, `chromium-dark-expenses.png`, `chromium-dark-planner.png`, `chromium-dark-wealth.png`, `chromium-dark-wallet.png`
- `chromium-mobile-dark-dashboard.png`, `chromium-mobile-dark-expenses.png`, `chromium-mobile-dark-planner.png`, `chromium-mobile-dark-wealth.png`, `chromium-mobile-dark-wallet.png`
- `chromium-tablet-dark-dashboard.png`
- `comparison-desktop-dashboard.png`, `comparison-mobile-dashboard.png`, `comparison-tablet-dashboard.png`
- AI CFO default/left/repositioned captures for Chromium, mobile Chromium and WebKit.

## Remaining acceptance

Physical iPhone/Android installed-PWA verification remains manual. PostgreSQL-backed browser tests remain intentionally skipped under the database-free constraint. No Preview push or production deployment was performed.
