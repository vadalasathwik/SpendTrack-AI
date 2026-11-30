# V1 WebKit Theme Stabilization Report

## Root cause

The visual suite exposed two timing defects in the test/runtime boundary. `App.tsx` passed a newly-created `onFinish` callback to `SplashScreen` on every render; `SplashScreen` correctly treats that callback as an effect dependency, so repeated authentication/data renders could restart its timer. In addition, the budget onboarding dialog can appear asynchronously after authentication hydration. WebKit’s slower hydration made both pointer-intercepting overlays visible when the test attempted to change theme.

This was not a service-worker or authentication bypass issue. The test logs specifically showed the splash `z-[100]` overlay and `BudgetOnboardingModal` intercepting the Light/Dark control.

## Fixes

- `src/App.tsx` now memoizes the splash completion callback with `useCallback`, preventing timer restarts.
- `e2e/theme-visual-acceptance.spec.ts` now waits for an explicit splash-ready condition and dismisses the asynchronously appearing onboarding dialog only in the synthetic test fixture.
- `playwright.local-first.config.ts` explicitly separates Chromium mobile from WebKit mobile and blocks service workers only for WebKit visual isolation; production PWA registration is unchanged.

## Results

- WebKit desktop visual suite: 3/3 passed.
- WebKit mobile visual suite: 3/3 passed at the iPhone 13 emulated viewport.
- Final WebKit rerun after responsive header changes: 6/6 passed (desktop and mobile projects).
- Chromium desktop visual suite: 3/3 passed.
- Chromium mobile visual suite: 3/3 passed.
- Dedicated receipt, secure-vault and calculator regression suites: 14/14 passed across Chromium and WebKit.

## Limitation

Browser emulation is not physical installed-PWA testing. Actual iOS Safari/PWA and Android Chrome installation, storage eviction and service-worker update behavior still require manual device acceptance.
