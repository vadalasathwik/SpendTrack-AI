# SpendTrack AI V1 Final Manual Acceptance Checklist

Use synthetic financial data only.

## Receipt workflow

- [ ] Scan a synthetic receipt and confirm merchant, item lines, tax/discount metadata and final payable amount.
- [ ] Save while secure storage is unlocked; verify exactly one expense in Daily and Home totals.
- [ ] Refresh/restart and verify persistence.
- [ ] Lock secure storage, repeat confirmation, and verify the review remains visible.
- [ ] Use the inline passphrase field and `Unlock & retry`; verify exactly one expense is created.
- [ ] Confirm attachment backup/restore is clearly excluded.

## Theme workflow

- [ ] Locate Light/Dark in Profile and Settings; confirm no AMOLED/System options.
- [ ] Switch both modes and verify Home, Daily, Plan, Grow, Vault, calculators, receipt review and AI CFO.
- [ ] Refresh, go offline, and restart the installed PWA; confirm preference persistence.
- [ ] Repeat on installed iPhone and Android PWAs at mobile widths.

## Regression smoke

- [ ] Google Sign-In and refresh persistence.
- [ ] Home navigation and Back button.
- [ ] Manual expense/income CRUD.
- [ ] Vault unlock and existing record persistence.
- [ ] Encrypted structured-data/calculator backup availability.
