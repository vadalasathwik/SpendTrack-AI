# Sprint 1.7A.1 QR Persistence Debug Report

## Reproduction and stage findings

The focused Chromium test was rerun serially against port 3100 and `spendtrack_test` only.

1. Test authentication, Vault render, onboarding dismissal and dialog opening succeeded.
2. The original fixture failure was traced to the isolated server running with `NODE_ENV=test` while `server.ts` only enabled Vite for `development`. It served a stale `dist` bundle, so tests did not exercise current source.
3. `server.ts` now uses Vite for every non-production runtime. Production remains the only static-`dist` runtime.
4. With current source, the modal fields became reachable. Explicit `htmlFor`/`id` pairs were added for the pass-name and UPI controls.
5. The valid form reports browser validity `true`, and the save button is enabled and owned by the expected form.
6. After the browser click, the modal remains visible; it does not show loading, validation error, or a persistence error. The first incomplete stage is the React save-action state transition, before QR generation, encryption, IndexedDB open, or transaction execution can be verified.

## Confirmed fixes

- Test environment no longer serves stale production assets for `NODE_ENV=test`.
- QR form labels now correctly associate visible labels to inputs.
- Temporary diagnostics were removed after use; no QR payload, UPI value, token, or key was logged.

## Unresolved blocker

The source-level `onClick={handleSubmit}` path is rendered but did not advance the loading state in Chromium. Since the handler does not enter QR generation, no credible conclusion about AES-GCM encryption, IndexedDB transaction completion, scope filtering, reload persistence, or deletion can be made. No security control was removed and no in-memory/mock substitution was introduced.

## Browser evidence

- Focused Chromium test: failed at modal-close assertion after save click.
- Browser console: only Vite development websocket connection warnings; no QR encryption or IndexedDB error was emitted.
- Failure artifacts: `test-results/qr-vault-QR-pass-saves-to--fc436-survives-reload-and-deletes-chromium/` (screenshot, video, trace and error context).
- WebKit was not rerun because Chromium remains blocked before persistence.

## Commands

```sh
npx playwright test e2e/qr-vault.spec.ts --project=chromium
npx playwright show-trace test-results/qr-vault-QR-pass-saves-to--fc436-survives-reload-and-deletes-chromium/trace.zip
```

## Status

**Incomplete / blocked.** The necessary next diagnostic is to instrument the actual React event callback at module execution time (without retaining sensitive logs), or reproduce with browser devtools while preserving the isolated test server. Sprint 1.3A remains not ready.
