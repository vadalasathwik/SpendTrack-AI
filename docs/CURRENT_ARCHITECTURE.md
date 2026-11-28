# Current Architecture Audit

**Audit scope:** source/configuration inspection only on 2026-11-27. No database, deployment, application source, or user financial data was changed. “Existing” below means verified in this repository; “proposed” is explicitly labelled elsewhere.

## Runtime topology (existing)

```mermaid
flowchart LR
  B[Browser / installed PWA] -->|Bearer JWT + cookie refresh| E[Express API]
  B -->|encrypted cache + queue| IDB[(IndexedDB)]
  B -->|preferences/profile/keys| LS[localStorage]
  E --> P[(PostgreSQL via Prisma)]
  E --> G[Google OAuth profile]
  E --> AI[Gemini chat / vision]
  E -. legacy/incomplete .-> F[Firestore + JSON workspace files]
```

## Frontend

- **Stack:** React 19, TypeScript, Vite, Tailwind, React Router, Recharts; entry is `src/main.tsx`, composition/state orchestration is largely in `src/App.tsx`.
- **Navigation:** hash/path normalization and the main navigation live in `src/App.tsx`. Primary tabs are Home/Dashboard, Transactions, Planner, Wallet, AI, Budget, Analytics, Notebook, Inbox, Wealth, EMI, Investments, Savings, Recurring, Categories, Health, Net Worth, Goals, CFO, Portfolio, Gold, Insurance, Documents, Salary, Tax, QR Vault, Receipt Scanner, Settings, and Family. Individual views are `src/pages/*.tsx`; global mobile/navigation components include `src/components/ui/FloatingDock.tsx`, `src/components/MobileMoreDrawer.tsx`, and `src/components/QuickAddFAB.tsx`.
- **Data flow:** `src/services/api.ts` provides authenticated fetch methods; `src/App.tsx` loads API data, hydrates cache, then passes state/handlers into pages. Several UI/API types diverge from Prisma names (`itemName`/`totalPrice` vs. `title`/`amount`), creating mapping and correctness risk.
- **AI:** browser local parser `src/services/localAiParser.ts`; server Gemini chat `server/services/geminiService.ts`; receipt vision/OCR `server/services/receipt.service.ts` called by `/api/receipt/scan`; document summaries `server/services/documentVault.service.ts`. Gemini key is server environment configuration. The chat endpoint sends client-supplied expenses/recurring/category data to Gemini.

## Backend and API

- **Stack:** Express in `server/app.ts`; development starts Vite middleware from `server.ts`; production serves `dist/`; Vercel entry is `api/index.ts`.
- **Protection:** `/api/auth/*` is mounted before `authenticateJWT`; the middleware in `server/auth/jwt.ts` protects remaining `/api/*`. Services derive `userId` from the validated JWT in `server/routes.ts` and most Prisma services scope lookups by it.
- **API surface:** `server/routes.ts` implements CRUD/read endpoints for receipts, budgets, expenses, categories, recurring items, income, reminders, investments, savings, EMIs, notes, goals, assets/liabilities, inbox, accounts/ledger, documents, reports and specialist dashboards. It also exposes AI chat, receipt scan, OCR, backup and imports. Route inventory: `rg 'router\.(get|post|put|patch|delete)' server/routes.ts`.
- **Middleware:** Helmet (CSP disabled), compression, CORS allow-list, JSON limits, request IDs, Express and in-memory rate limits are configured in `server/app.ts` and `server/middleware/rateLimit.ts`. In-memory limit maps are not shared across PM2/Docker/Vercel instances.

## Authentication and Google OAuth (existing)

- Login begins at `GET /api/auth/google`, then `server/services/auth.service.ts#generateGoogleAuthUrl`; scopes are only `userinfo.profile` and `userinfo.email`.
- Callback exchanges the code, obtains Google profile data, upserts `User`, creates a 15-minute JWT and a seven-day random refresh token. The refresh-token SHA-256 hash is persisted in `Session`; the raw token is set as an HTTP-only cookie. The browser retains access token only in memory and profile metadata in localStorage (`src/services/authService.ts`).
- **Security defects:** OAuth state/PKCE are absent; callback redirects the access token in URL fragment; `/api/auth/debug` returns OAuth client ID/configuration metadata; `server/services/auth.service.ts` contains a production fallback signing secret that differs from `server/auth/jwt.ts`; `docker-compose.yml` contains committed default database/JWT/pgAdmin passwords and exposes PostgreSQL/pgAdmin ports. `signOutApp` clears auth state but does not clear cached financial data.

## PostgreSQL / Prisma (existing)

`prisma/schema.prisma` uses PostgreSQL and Prisma. `User` is the ownership root. `Session`, `Category`, `Expense`, `MonthlyBudget`, `RecurringExpense`, `Income`, `EmiItem`, `InvestmentItem`, `SavingItem`, `FinancialNote`, `Reminder`, goals, assets/liabilities, holdings, insurance, documents, salary, family, accounts, envelopes, rules, audit logs, reconciliation, property/vehicle, watchlist, receipts and category budgets all reference a user (mostly cascade delete). `Expense` and `RecurringExpense` reference `Category`; `Receipt` owns cascade-deleted `ReceiptItem`s. The unique monthly-budget compound key and recurring `[userId,nextRun]` index are useful. Many monetary fields use `Float`, unsuitable for exact financial arithmetic.

## Deployment (existing configuration, not verified live)

- `Dockerfile` builds Vite + bundled Express and runs as non-root on port 3000.
- `docker-compose.yml` defines application, PostgreSQL 16 volume, and pgAdmin. Nginx proxy configuration is in `nginx.conf`; HTTPS is only a commented template.
- `vercel.json` rewrites `/api/*` to the Express serverless entry and all other paths to SPA HTML. `ecosystem.config.js` also supports PM2 cluster mode.
- These mutually overlapping deployment targets require an explicit supported-production choice and configuration parity tests.

## PWA (existing)

`vite.config.ts` configures `vite-plugin-pwa` with auto-update, precache of build assets up to 5 MiB, SPA navigation fallback excluding `/api`, and one-year CacheFirst caching for Google Fonts. `src/main.tsx` calls `registerSW({ immediate: true })`; `src/components/PWAInstallPrompt.tsx` handles installation and session-only dismissal. This supports app-shell offline loading but does **not** cache API responses, perform service-worker background sync, or guarantee attachment availability offline.

## High-priority architecture risks

1. Secrets and predictable credentials are committed in `docker-compose.yml`; rotate before production use.
2. JWT fallback inconsistency can cause tokens issued by one auth path not to validate under another when `JWT_SECRET` is absent.
3. Offline caches are device-wide and not user-namespaced; a logout/login on a shared browser can reveal cached prior-user finance data.
4. Existing UI fields assert Calendar sync, but no Calendar API package, scope, endpoint, or server event call exists.
5. Legacy JSON/Firestore/workspace code (`server/services/dataStore.ts`, `server/services/workspaceStore.ts`, `server/database/firestore.ts`) introduces non-authoritative storage paths.
