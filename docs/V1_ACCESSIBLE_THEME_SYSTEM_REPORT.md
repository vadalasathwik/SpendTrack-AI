# SpendTrack AI V1 Accessible Theme System

## Implemented

- Exactly two selectable themes remain: Light and Dark.
- Legacy `amoled` values migrate to Dark.
- Legacy `system` values resolve once using `prefers-color-scheme` and are saved as Light or Dark.
- Legacy `trackpay_theme` storage is read for compatibility with the current `spendtrack_theme_mode` key.
- Theme is applied during initial state construction and on changes to reduce startup flashing.
- AMOLED class output and System controls were removed.
- Focus-visible outlines and reduced-motion handling were added globally.

## Semantic tokens

`src/index.css` now defines semantic background, card, border, primary/secondary text, action, income, expense, and focus tokens for Light and Dark. The palette uses dark text on light surfaces and light text on dark surfaces rather than relying on low-opacity decorative colors.

## Accessibility review

Calculator controls use labels, `aria-expanded`, `aria-pressed`, status/alert regions, table captions/headers, and non-color text labels for repayment split. Buttons and inputs use minimum 44px touch heights in the redesigned calculator. Existing workspace screens retain their keyboard navigation and safe-area layout.

Automated TypeScript, unit, and full Chromium/WebKit regression checks pass (74 browser tests; 36 unit passes and 1 intentional skip). A complete WCAG scanner and physical screen-reader audit were not available in this run; those remain manual acceptance tasks.

## Changed files

- `src/utils/theme.ts`
- `src/App.tsx`
- `src/pages/SettingsPage.tsx`
- `src/index.css`

## Remaining accessibility work

Some legacy Settings/security surfaces still use dark-specific utility classes and should receive a dedicated contrast pass before a broad public release. No sensitive Vault feature was enabled as part of this work.
