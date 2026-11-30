# SpendTrack AI V1 Live Preview Acceptance Report

## User-confirmed passing workflows

Google Sign-In, Home, Daily, Plan, Grow, Vault, calculators, offline persistence, PWA installation, mobile navigation, backup/restore, AI CFO, and synthetic financial CRUD were reported passing on desktop, iPhone and Android.

## Resolved local-first issues

- Receipt review now saves through the canonical encrypted local financial repository.
- Receipt image attachment staging is not performed in V1; attachment backup remains explicitly excluded.
- Receipt payloads preserve merchant, payable amount, tax, currency, invoice, payment method, category and review metadata where available.
- Light/Dark selectors are available in Settings and Profile; AMOLED/System options are removed.

## Evidence

- Focused receipt/theme suite: 4/4 passed across Chromium and WebKit.
- Vault/calculator recovery suite: 8/8 passed across Chromium and WebKit.
- Existing regression suite: 74/74 passed before adding the focused suite; the combined run reached 76 passing tests with two flaky receipt assertions caused by an IndexedDB inspection handle, then the focused suite passed after deterministic database closure.
- Unit tests: 37 passed, 1 intentional skip. TypeScript/lint/build/diff check passed.

## Remaining live gates

The new candidate is pushed as `930e321223da512466a6e388bdec1f87f684b295`. Live Preview OAuth callback completion and physical-device rerun after this fix remain required; the protected Preview returned SSO HTTP 302 to unauthenticated tooling. Attachment recovery acceptance also remains required. No real financial data was used.
