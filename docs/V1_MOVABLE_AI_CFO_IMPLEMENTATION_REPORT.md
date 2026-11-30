# V1 Movable AI CFO Implementation Report

## Status: PASS

The AI CFO launcher was previously fixed. Sprint 16H.3 completed the missing movable behavior:

- Pointer/touch and mouse dragging use pointer capture.
- A drag threshold prevents accidental assistant opening.
- Position is clamped to usable viewport boundaries and reapplied on resize.
- Position persists in `localStorage` under `spendtrack_ai_cfo_position` across route changes, refreshes and PWA restarts.
- Keyboard arrows (Shift for larger steps) provide accessible repositioning.
- Profile contains a “Reset position” action using the same reset event.
- Existing AI CFO prompts, local parser, draft confirmation and cancellation behavior are unchanged.
- The launcher remains above the bottom dock and uses safe top/left bounds rather than obscuring the viewport edge.

Implementation files:

- `src/components/FloatingAiCopilot.tsx`
- `src/utils/aiCfoPosition.ts`
- `src/components/ProfileSheet.tsx`

## Browser evidence

The focused acceptance test passed in both Chromium and WebKit: **4/4** total checks, including drag, persisted position after reload, reset event, equal-width dock validation and authenticated Back navigation.

Screenshots:

- `docs/assets/theme/final-ui/chromium-ai-cfo-default.png`
- `docs/assets/theme/final-ui/chromium-ai-cfo-left.png`
- `docs/assets/theme/final-ui/chromium-ai-cfo-repositioned.png`
- `docs/assets/theme/final-ui/chromium-mobile-ai-cfo-default.png`
- `docs/assets/theme/final-ui/chromium-mobile-ai-cfo-left.png`
- `docs/assets/theme/final-ui/chromium-mobile-ai-cfo-repositioned.png`

The automated fixture did not capture the Profile drawer itself because its synthetic onboarding state can intercept the desktop profile entry; the reset control is implemented and the shared reset event was verified. Manual Profile screenshot verification remains required.
