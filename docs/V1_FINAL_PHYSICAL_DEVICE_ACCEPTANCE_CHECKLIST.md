# V1 Final Physical Device Acceptance Checklist

## Manual acceptance required

- [ ] Open the protected Preview URL on iPhone Safari and Android Chrome after signing in through Vercel Deployment Protection.
- [ ] Confirm the app remains Dark-only after cold start, refresh, offline launch and PWA restart.
- [ ] Confirm no Light/System/AMOLED controls appear in Profile or Settings.
- [ ] Confirm Home, Daily, Plan, Grow and Vault navigation and Back behavior.
- [ ] Drag AI CFO, reload, navigate, restart the PWA and verify position persistence; use Profile → Reset position.
- [ ] Verify reporting-period selection from Profile.
- [ ] Verify receipt unlock/retry, encrypted save, Vault, calculators, backup preview/restore and offline financial persistence with synthetic data.
- [ ] Check safe-area spacing, keyboard/input obstruction, dock overlap and browser controls.

## Current evidence

Desktop/mobile browser emulation passed the database-free Dark-only and AI CFO/navigation suites. Physical-device behavior is not proven until the protected Preview is manually opened. Do not clear existing device storage or reinstall the PWA.
