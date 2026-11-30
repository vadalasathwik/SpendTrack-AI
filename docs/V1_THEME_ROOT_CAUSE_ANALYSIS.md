# SpendTrack AI V1 Theme Root-Cause Analysis

## Verified root cause

The application already had a persisted `html[data-theme]` mode and CSS variables, but many page-level components continued to hard-code dark surfaces (`bg-slate-900`, `bg-slate-950`, dark gradients) and light-mode-incompatible text (`text-white`, `text-slate-300`). Utility classes therefore overrode the semantic background variables. The defect was most visible on the Home budget/AI cards, the desktop sidebar profile area, and vault/wealth hero banners.

The issue was presentation-only: no financial calculations, authentication, IndexedDB encryption, sync, backup, or API behavior was changed.

## Affected paths

- `src/index.css`: theme tokens and shared semantic primitives.
- `src/App.tsx`: desktop sidebar, header, profile panel and active navigation.
- `src/components/ui/FloatingDock.tsx`, `GlassCard.tsx`, `HeaderLogo.tsx`: shared navigation/card/branding primitives.
- `src/pages/FinanceHomePage.tsx`: budget, AI brief and KPI surfaces.
- `src/pages/FinanceHealthPage.tsx`, `WalletPage.tsx`, `QRVaultPage.tsx`, `ReceiptVaultPage.tsx`, `WealthAllocationPage.tsx`: high-visibility workspace banners.

## Safety conclusion

The correction is additive and reversible. Existing `dark` mode support, local preference persistence, PWA lifecycle and restricted local-first behavior remain intact.
