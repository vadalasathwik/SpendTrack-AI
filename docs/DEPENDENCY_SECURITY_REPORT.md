# Dependency Security Report

Audit evidence from supplied JSON reports: 17 total findings; 10 production-tree findings (1 critical, 7 high, 2 moderate). No uncontrolled update was performed.

| Finding | Exposure / remediation |
|---|---|
| proxy-addr (critical) | Transitive Express request/IP parsing. Relevant because rate limits use `req.ip`; configure trusted proxy explicitly before any reverse-proxy deployment. Apply compatible Express/proxy dependency patch after reviewing lockfile update. |
| body-parser, qs | Express request parsing; body limits exist but malformed compressed/body inputs remain server-facing. Update compatible Express dependency tree. |
| Prisma → @prisma/config → deepmerge-ts/effect | Production-tree tooling dependency. Audit proposes Prisma 7.10.1 major upgrade; deferred—requires separate compatibility review. |
| vite/source-map-js | Development/build tooling; Vite dev server must never be publicly exposed. Apply compatible Vite patch when audit confirms nonbreaking version. |
| vite-plugin-pwa → workbox/glob/minimatch | Dev/build path; audit fix proposes PWA plugin 1.1.0 major downgrade. Deferred. |
| ip-address | Transitive; inspect patched parent before update. |

The runtime cannot independently refresh advisories because registry DNS is blocked. Run `npm audit`, `npm audit --omit=dev`, and `npm update <package>` manually after reviewing each resulting diff; never use `npm audit fix --force`. Install scripts reviewed: Prisma client/engines and esbuild are necessary native/client generators; Google GenAI preinstall is no-op; fsevents is macOS optional; protobufjs is transitive. No blanket approval was made.
