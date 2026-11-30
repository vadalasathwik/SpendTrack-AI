# SpendTrack AI V1 Visual Acceptance Report

## Test matrix

The new `e2e/theme-visual-acceptance.spec.ts` uses the isolated local-first test server and the synthetic `/api/auth/test/session` endpoint. It visits Home, Daily, Plan, Grow, Vault, Settings, AI CFO and Receipt Scanner in both Light and Dark modes, captures screenshots, verifies semantic token contrast, and checks shared desktop shell surfaces.

| Browser | Result | Coverage |
|---|---|---|
| Chromium desktop | 3/3 PASS | all listed workspaces, both modes, calculators and synthetic receipt review |
| Chromium mobile | 3/3 PASS | iPhone-sized emulation, both modes, responsive screenshots |
| WebKit desktop | 3/3 PASS | Home/Daily/Plan/Settings, calculators and synthetic receipt review |
| WebKit mobile | 3/3 PASS | iPhone-sized emulation, Home/Daily/Plan/Settings, calculators and synthetic receipt review |

The original WebKit failure was reproduced and fixed: the splash completion callback was unstable across renders and onboarding appeared asynchronously after hydration. The dedicated fixture now waits for explicit readiness and the callback is memoized in `src/App.tsx`.

The final four-project run executed 16 tests (four checks per project) with 16/16 passing, including responsive overflow checks at 320, 360, 390, 414, 430, 768, 1024 and 1440px assertions. A dedicated Chromium 768×1024 run also captured tablet Light/Dark evidence.

Computed surface assertions reject white card surfaces in Dark mode and near-black card surfaces in Light mode; semantic text contrast is asserted at 4.5:1 or better.

## Visual findings

Light-mode Home no longer renders a dark budget card, dark KPI strip, dark progress rail, or dark AI banner. Sidebar, profile panel, header, mobile dock and high-visibility vault banners now follow the active semantic surface. Dark mode retains elevated surfaces and readable secondary text. Mobile inspection also corrected header control crowding: brand, search and profile controls now fit without overlap; the reporting-period selector is available from Profile preferences, the nonessential sync badge is hidden below the small-screen breakpoint, and the AI CFO launcher sits above the bottom dock.

## Manual acceptance checklist

- Toggle Light/Dark in Settings and verify immediate update.
- Reload and verify the selected mode persists.
- Check Home, Daily, Plan, Grow and Vault at 390px and desktop widths.
- Check dialogs, receipt review and calculator inputs for readable foreground/background and visible focus rings.
- Install/update the PWA and verify the theme remains local to the origin.
- Repeat the visual run after any future startup/modal lifecycle changes.
- Review 320px and 414px captures before physical-device acceptance; emulation cannot prove safe-area behavior on every handset.

## Full current regression evidence

- Unit: 37 passed, 1 intentional skip.
- TypeScript/lint: PASS.
- Production build: PASS.
- `git diff --check`: PASS.
- Receipt/theme, secure-vault and calculator suites: 14/14 passed across Chromium and WebKit.
- Standard database-backed browser suite: not run because this sprint prohibits database access.
