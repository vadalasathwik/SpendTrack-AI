# SpendTrack AI v1.0.0

## Highlights

- Mobile-first installable PWA with permanent Dark appearance.
- Device-local IndexedDB financial repository with encrypted Secure Vault and OPFS/IndexedDB attachment paths where implemented.
- Home, Daily, Plan, Grow and Vault workspaces.
- Google OAuth authentication and local-first offline workflows.
- AI CFO with confirmation for financial mutations.
- Receipt review, EMI and salary calculators.
- Encrypted backup preview/restore flows where enabled.
- Minimal mobile login and responsive navigation.

## Security and privacy

Financial records remain origin/device-local in the V1 release and do not automatically sync between devices. Browser storage is quota-managed; users should export backups. Not every legacy artifact is encrypted, and unknown-owner legacy data is quarantined.

## Deferred to V1.1

Automatic cross-device sync, Google Calendar event synchronization, advanced attachment/document catalog, native Capacitor/SQLite adapter and expanded production telemetry.

Accepted Production commit: `5d82b9dc3c0d86d6bccc476996ab3b19eed7ca89`. Owner-reported Production acceptance: 18/18 passed. Live app: https://spend-track-ai-five.vercel.app/. Attachment backup execution remains deferred. Release publication is tracked separately on GitHub.
