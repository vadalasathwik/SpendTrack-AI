# Design System

## Foundations

- Use a restrained surface hierarchy: page background, one primary card surface, subtle divider; avoid decorative gradients and card nesting.
- Typography: readable system/Plus Jakarta fallback; 12–14px supporting text, 16px body, 20–24px section headings, 28px maximum page heading. Use tabular figures for amounts.
- Spacing: 4px base; 8/12/16/24/32px steps. Minimum interactive target 44×44px (48px preferred on mobile).
- Currency: `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })`; dates use concise local forms such as `27 Nov 2026`.

## Semantic tokens

| Purpose | Light / dark guidance |
|---|---|
| Primary action | Deep emerald / bright emerald, accessible text contrast |
| Income / success | Green, never the only status indicator |
| Expense / destructive | Red with explicit label/icon |
| Due / warning | Amber |
| Info / pending | Blue |
| Offline / disabled | Neutral slate, explanatory copy |

Respect `prefers-color-scheme` and existing `src/utils/theme.ts`; do not hard-code light text on arbitrary backgrounds. Meet WCAG AA contrast.

## Component rules

- One primary action per view; secondary actions use text/outline treatment.
- Inputs have persistent labels, visible errors, clear required state and local date/currency formatting.
- Financial summary cards show label, amount, comparison/as-of date and a single action.
- Transaction rows: date, merchant/title, category, account/payment method, signed amount, sync state; long text truncates visually but remains accessible.
- Bills use status chips (Upcoming, Due, Overdue, Paid, Skipped), never color alone.
- Empty/loading/error/offline states explain what happened and provide a safe next action.
- Use bottom sheets for focused mobile tasks; dialogs must trap focus, have a visible close control and avoid scroll lock bugs.

## Responsive standards

Use single-column mobile-first layouts, safe-area padding (`env(safe-area-inset-*)`), `100dvh`, no horizontal overflow, and keyboard-safe fixed actions. Desktop adds density and side navigation; it must not create a different information architecture.
