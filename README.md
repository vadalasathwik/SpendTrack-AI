# SpendTrack AI

SpendTrack AI is a mobile-first, installable personal-finance PWA for recording spending, planning commitments and understanding cash flow. V1.0.0 is a device-local Production release ([live app](https://spend-track-ai-five.vercel.app/)): financial records are stored in owner-scoped IndexedDB repositories, with encrypted Secure Vault data and encrypted attachment storage using OPFS where available and an IndexedDB Blob fallback.

## V1 capabilities

- Permanent Dark-mode PWA experience with Home, Daily, Plan, Grow and Vault workspaces.
- Google OAuth sign-in with state/PKCE-protected server flow.
- Offline-first local expense, income, recurring-bill, investment, savings and calculator workflows.
- Device-local AI CFO tools with confirmation before financial mutations.
- Receipt scanning/review when the Gemini service is available.
- EMI and salary calculators with local persistence.
- Secure Vault records protected with Web Crypto and owner-scoped keys.
- Encrypted backup preview/export and restore workflows where enabled.
- Responsive Chromium/WebKit coverage and installable PWA assets.

Device-local records do not automatically synchronize between phones. A user-controlled backup/export or a future sync adapter is required to move data between devices.

## Technology

React 19, TypeScript, Vite, Tailwind CSS, Express, Vercel serverless routing, IndexedDB, OPFS with Blob fallback, Web Crypto AES-GCM/PBKDF2, Google OAuth, Gemini via `@google/genai`, Playwright, and Node test runner.

## Prerequisites

- Node.js 22+ (Node 26 is used in the verified local environment)
- npm 11+
- A modern Chromium or WebKit browser for PWA testing

Install dependencies:

```bash
npm install
```

Create `.env.local` for local development. Use environment variable names only; never commit values:

```text
APP_URL=
JWT_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GEMINI_API_KEY=
GEMINI_TEXT_MODEL=
GEMINI_VISION_MODEL=
LOCAL_FIRST_MODE=true
VITE_LOCAL_FIRST_MODE=true
```

The local-first runtime can run without `DATABASE_URL`. `JWT_SECRET` remains mandatory for server startup. Gemini is optional for deterministic local CFO tools but required for provider-backed receipt/AI operations.

## Commands

```bash
npm run dev       # local development server
npm run build     # Vite production build and server bundle
npm run lint      # TypeScript validation
npm test          # unit tests
npm run test:e2e:chromium
npm run test:e2e:webkit
```

The isolated local-first Playwright configuration uses synthetic test sessions and does not require PostgreSQL. Database-backed integration tests are separate and must never target Production.

## Security and privacy model

Google OAuth is used for authentication; the application does not handle Google passwords. Financial records in local-first mode are owner-scoped in IndexedDB. Secure Vault values and configured attachment payloads use Web Crypto authenticated encryption. OPFS and IndexedDB are origin-scoped and quota-managed, not a substitute for user-controlled backups. Browser clearing, uninstall, device loss and storage eviction can remove local records; export backups before changing devices.

The app does not claim that every browser record or every legacy artifact is encrypted. Legacy encoded backups are not necessarily encrypted, and unsupported/unknown-owner legacy records are quarantined rather than silently imported. First sign-in, OAuth renewal and provider-backed Gemini features require connectivity; previously authorized local calculations and records remain available offline subject to browser storage availability.

## Deferred to V1.1

- Automatic cross-device synchronization and conflict-free cloud replication.
- Dedicated Google Calendar event synchronization.
- Full attachment/document catalog and advanced Wallet migration.
- Native Capacitor/SQLite adapter.
- Production telemetry improvements and expanded physical-device automation.

## Deployment notes

The database-free V1 is deployed through Vercel with `main` reserved for Production and feature branches targeting protected Preview deployments. Configure the environment variables above in the appropriate Vercel scopes, register the exact Google OAuth callback for each deployment domain, and keep `DATABASE_URL` absent for the local-first runtime. Verify Deployment Protection before sharing a Preview URL. Do not promote a Preview to Production without physical-device acceptance and a current dependency/security review.

## Release verification

Production commit `5d82b9d` passed all 18 owner-reported Production acceptance checks, including physical iPhone and Android PWA use. Attachment backup execution remains deferred; attachment storage foundations are not a complete document catalog.

## License and legal

Use the in-app Privacy Policy and Terms of Service links for the current product disclosures. This project is a personal-finance tool, not financial, tax or investment advice.
