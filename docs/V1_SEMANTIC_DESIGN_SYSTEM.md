# SpendTrack AI V1 Semantic Design System

## Theme contract

`src/utils/theme.ts` remains the single mode controller. It persists `light` or `dark`, applies `html.dark`, and sets `html[data-theme]`. Components should consume semantic variables instead of choosing a palette directly.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#F5F7FA` | `#0F172A` | app canvas |
| `--surface-elevated` | white | slate 800 | cards, header |
| `--surface-muted` | slate 50 | slate 900-ish | secondary surfaces |
| `--border` | slate 200 | slate 700 | dividers and controls |
| `--text-primary` | slate 900 | slate 50 | headings/body |
| `--text-secondary` | slate 600 | slate 300 | supporting copy |
| `--nav-bg` | white | slate 800 | desktop/mobile navigation |
| `--nav-active` | emerald 100 | emerald 900 | selected navigation |
| `--input-bg` | white | slate 950 | form controls |
| `--input-border` | slate 300 | slate 600 | form control borders |
| `--overlay` | translucent slate | translucent navy | dialogs |

Shared classes in `src/index.css` are `theme-card`, `theme-panel`, `theme-nav`, `theme-nav-active`, `theme-header`, `theme-input`, `theme-ai`, `theme-budget` and `theme-overlay`.

## Component rules

Use semantic classes for surfaces and tokenized text for headings/supporting copy. Keep status colors (income, expense, warning and danger) semantic and unchanged. Primary buttons continue to use the existing emerald action palette with explicit foreground contrast.

## PWA and accessibility

`vite-plugin-pwa` continues to precache the existing application and `src/main.tsx` continues to register the service worker. Theme preference is local and does not enter financial records. Focus-visible styles and reduced-motion behavior remain enabled. The visual test checks the resolved `--text-primary`/`--bg` pair at a 4.5:1 threshold.
