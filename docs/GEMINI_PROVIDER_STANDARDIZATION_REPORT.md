# SpendTrack AI — Gemini Provider Standardization and Reliability Report

## Scope and safety

This report covers the Gemini provider standardization work on `feature/sprint-1-security-baseline`. No production database, Vercel project, user financial record, or real document was accessed or modified. Live capability checks used synthetic text and a synthetic 1×1 image only. The API key is intentionally not recorded here.

## Executive result

The backend now has one server-side Gemini configuration and client boundary. `GEMINI_API_KEY` is the only accepted credential; the legacy `API_KEY` fallback was removed. Text and vision defaults are both `gemini-3.5-flash-lite`, which was verified with the configured key for synthetic text and image/JSON requests. The previous `gemini-2.5-flash` path returned HTTP 404 for this key, so it is no longer a safe default. The live catalog exposed additional models, but availability is provider/account dependent (a synthetic request to `gemini-3.8-flash` returned HTTP 503/high demand).

## Configuration and model inventory

Canonical server-only variables:

| Variable | Required | Default | Use |
|---|---:|---|---|
| `GEMINI_API_KEY` | No for startup; required for live AI | none | Server credential only |
| `GEMINI_TEXT_MODEL` | No | `gemini-3.5-flash-lite` | Chat, CFO, planning, specialist text |
| `GEMINI_VISION_MODEL` | No | `gemini-3.5-flash-lite` | Receipt/OCR and image-capable requests |

Updated backend consumers include `geminiService.ts`, `aiCfo.service.ts`, `budgetPlannerService.ts`, `receipt.service.ts`, `dailyBrief.service.ts`, `aiWorkspace.service.ts`, `documentVault.service.ts`, `familyFinance.service.ts`, `gold.service.ts`, `insurance.service.ts`, `loanIntelligence.service.ts`, `market.service.ts`, `ocr.service.ts`, `portfolio.service.ts`, `salary.service.ts`, and `taxDashboard.service.ts`.

The UI no longer advertises obsolete model numbers; it uses provider-neutral labels such as “Gemini Vision” and “Gemini Intelligence”.

## Provider boundary and reliability behavior

`server/services/geminiProvider.ts` owns credential lookup, the shared `GoogleGenAI` client, model defaults, error classification, timeout handling, and bounded retries.

```mermaid
flowchart LR
  Route[Authenticated API route] --> Service[AI service]
  Service --> Provider[geminiProvider.ts]
  Provider --> Config[GEMINI_API_KEY + model env]
  Provider --> Retry[<=3 attempts, timeout, jitter]
  Retry --> Gemini[Google Gemini API]
  Service --> Fallback[Deterministic fallback / safe error]
```

Retry policy is bounded to at most three attempts, with a default 30-second operation timeout, exponential backoff plus jitter, and a `Retry-After` delay capped at 10 seconds. Authentication, malformed request, and unavailable-model failures are not retried. Timeout, transient 5xx/unavailable, and rate-limit failures are retryable. Error messages returned to callers are generic and do not include provider payloads or secrets.

The AI CFO keeps its deterministic response when Gemini is absent or unavailable. Specialist services retain their existing null/fallback behavior. Receipt processing retains its explicit unavailable/error handling. No Gemini path automatically creates or mutates financial records.

The receipt REST fallback now sends the key in the `x-goog-api-key` header rather than a URL query parameter, preventing accidental URL/proxy logging.

## Live capability verification

Results are separated from mocked tests:

| Check | Result |
|---|---|
| Model catalog request | HTTP 200; catalog returned models including `gemini-3.5-flash-lite`, `gemini-3.6-flash`, `gemini-3.8-flash`, `gemini-flash-lite-latest`, and `gemini-2.5-flash` |
| Synthetic text on `gemini-3.5-flash-lite` | HTTP 200; valid response and STOP finish reason |
| Synthetic image + JSON-only prompt on `gemini-3.5-flash-lite` | HTTP 200; valid response and STOP finish reason |
| Synthetic text on `gemini-2.5-flash` | HTTP 404; model no longer available to new users |
| Synthetic text on `gemini-3.8-flash` | HTTP 503; temporary high-demand/unavailable response |
| Deliberately invalid key | HTTP 400; rejected as invalid |

No real financial or personal data was sent. Response text was not copied into repository files or this report.

## Security and privacy verification

- `GEMINI_API_KEY` is read only on the server from `process.env`.
- The key is absent from frontend source and built assets in the checked tree.
- Logger sanitization covers authorization, token, JWT, Google token, Gemini API key, API key, secret, and password-like fields.
- API responses and user-facing errors use generic provider messages.
- `.env.local` remains ignored by Git; it was not staged or committed.
- `.env.example` contains placeholders and model names only.
- The provider never accepts the legacy `API_KEY` variable.

## Deterministic automated verification

`tests/gemini-provider.test.ts` covers default model selection, authentication/model/rate/transient/timeout classification, secret-free errors, bounded retry attempts, no retry for permanent authentication failures, and bounded `Retry-After` handling.

Latest results:

- Unit tests: **18 passed, 0 failed** (including provider and natural-language CFO tests).
- TypeScript check: **passed**.
- Production build: **passed**; existing large-chunk warning remains.
- Full Playwright suite: **66 passed** (33 Chromium, 33 WebKit).
- `git diff --check`: **passed**.

## Changed files

New: `server/services/geminiProvider.ts`, `tests/gemini-provider.test.ts`, and this report.

Updated provider consumers: `server/services/aiCfo.service.ts`, `aiWorkspace.service.ts`, `budgetPlannerService.ts`, `dailyBrief.service.ts`, `documentVault.service.ts`, `familyFinance.service.ts`, `geminiService.ts`, `gold.service.ts`, `insurance.service.ts`, `loanIntelligence.service.ts`, `market.service.ts`, `ocr.service.ts`, `portfolio.service.ts`, `receipt.service.ts`, `salary.service.ts`, and `taxDashboard.service.ts`.

Configuration/UI updates: `.env.example`, `src/pages/ReceiptScannerPage.tsx`, `src/pages/AiExecutiveWorkspacePage.tsx`, `src/pages/BudgetAIPage.tsx`, and `src/components/ReceiptScannerModal.tsx`. Local `.env.local` contains the verified model selections but remains ignored and uncommitted.

## Limitations and follow-up

All specialist SDK generation calls now route through `generateGeminiContent`. The receipt service retains a separate REST fallback because it supports a provider-compatible recovery path after SDK failure; its primary SDK request uses the shared bounded retry/timeout helper. Provider model availability, quota, and pricing can change after this audit; the 503 result for `gemini-3.8-flash` should not be interpreted as a permanent model rejection.

Before staging/production rollout:

1. Set `GEMINI_API_KEY`, `GEMINI_TEXT_MODEL`, and `GEMINI_VISION_MODEL` independently in Vercel Preview and Production; never expose them as `VITE_` variables.
2. Re-run the synthetic smoke checks after each environment/model change.
3. Add explicit UI availability states and metrics for rate limits, model-unavailable responses, and provider outages.
4. Incrementally move remaining direct specialist calls behind the shared retry/timeout helper, preserving each service’s deterministic fallback.
5. Confirm the selected model’s pricing and regional availability before enabling high-volume receipt/OCR use.

This work is verification and provider standardization only. No commit, push, deployment, migration, or production credential change was performed.
