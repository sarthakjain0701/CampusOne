# CampusOne Phase 3.1 · project foundation

Work began on clean main at `616513939d30fb69d555e48124323ad05162b2a8`. The migration reference remains [Phase 2.6](baseline-post-stabilization/). The Phase 3.1 change set introduces the frontend toolchain and three active TypeScript utilities. The existing shell still owns the page. No service, authentication flow, Firebase integration, component, route or view was converted.

## Toolchain and files

Node 22.22.1 and npm 9.2.0 were used. npm install produced a root lockfile. The existing Node maintenance scripts retain their CommonJS defaults. The Vite config uses an explicit ESM extension.

| Dependencies | Versions |
| --- | --- |
| react, react-dom | 19.3.1 each |
| typescript, vite, @vitejs/plugin-react | 7.1.2, 8.4.6, 6.4.0 |
| @types/react, @types/react-dom, @types/node | 19.3.4, 19.3.0, 22.20.8 |

New project files

- `package.json`, `package-lock.json`, `vite.config.mts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`. The root project references strict browser and Node projects. The browser project includes DOM, React JSX and vite/client declarations. Both use bundler resolution. The legacy script tree remains outside these projects.
- `src/types/academic.ts` defines document ID and session projections, the five active portal roles, student and faculty profiles, departments, academic classes, subjects, faculty assignments, attendance records and summaries, quiz schedules, exam results, leave applications and leave notifications. The types describe selected fields in existing service paths. Leave timestamps retain the caller's SDK type, ISO fallback and nullable state. Date-only exam fields and quiz epoch values remain distinct. No data was rewritten. Independent course schemas and full service-specific read and write variants are deferred pending the actual service review.
- `src/utils/validation.ts`, `src/utils/attendanceCalculator.ts`, `src/utils/qrGenerator.ts` and `src/compatibility/utilities.ts` implement the typed utilities and their global bindings.
- `tests/migration/build31.mjs`, `utilities.cjs`, `foundation.cjs` and `verify31.cjs` in the same test directory cover packaging, parity, browser startup and evidence comparison.
- This report and [machine-readable verification](PHASE_3_1_VERIFICATION.json) record the results. Generated dependencies, dist, browser profiles and intermediate captures are local only.

Modified files

- `.gitignore` excludes root dist and migration harness temporary files.
- `tests/migration/browser.cjs` adds opt-in Vite runs, isolated outputs and startup checks. `tests/phase_b_emulator_and_unit_tests.mjs` selects the built utilities for the VM when CAMPUS_VITE is set. All existing assertions remain.
- `migration-docs/MIGRATION_RULES.md`, `MIGRATION_PLAN.md`, `MIGRATION_STATUS.md` and `SESSION_HANDOFF.md` record approval, scope, checkpoints and resumption.

## Typed utility coverage

| Original in js/utils | Runtime callers | Behavior checked |
| --- | --- | --- |
| validation.js | admin, auth, class, department, exam form, exam result, faculty, holiday, learning, student and subject services | Required values, whitespace, email conversion, roll numbers, error wording and rule precedence |
| attendanceCalculator.js | attendance and report services | Numeric coercion, nonpositive totals, rounding near 75%, out-of-range counts and status |
| qrGenerator.js | student and faculty cards in digitalIdView | Exact matrices and SVG strings, geometry, colors, default options, library and fallback canvas paths, missing canvas/context, empty and Unicode payloads |

All three standalone utilities are active in both Vite modes. None remain under js/utils awaiting conversion. The QR matrix still uses the original deterministic character codes and placement. An unused local hash that never contributed to the result was omitted. No QR standard conversion or scanner guarantee is implied. There were no date or timezone helpers in these modules. Helpers embedded in services and views stay with those owners.

## Compatibility and retirement

1. Vite reads the original index.html and replaces exactly the three contiguous classic utility tags with one parser-blocking IIFE at the same location. The guard fails on an unexpected tag order. The bridge sets window.Validation, window.AttendanceCalculator and window.QRGenerator before the dataset and service scripts. There is no second initializer. The unchanged standalone static-server path continues using the original JS for historical comparison.
2. Vite serves only the frontend list and builds the same document and assets. The typed source directory is the server root. There is no general public directory. Development compiles the utility bundle on request. Refresh after a source edit and restart after changing the entry list. HMR is off during classic startup. Preview maps the root to index.html while preserving the UAT query. Both modes preserve the hash router. The reference HTML and /firebase-messaging-sw.js keep their paths.
3. React is installed with the React plugin and strict JSX support. A separate in-memory TSX test compiles and renders through React DOM. No production component owns any existing element yet. Keep the bridge through service and shell migration. Transfer DOM ownership only in approved Phase 3.3 work. Remove the global bridge, classic script substitution, temporary serving and VM selection paths in Phase 3.4 once replacement callers are verified. Keep explicit public-file controls.
4. Both servers bind to loopback. For manual ngrok use the Vite process setting `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS` with the exact user-controlled hostname only. No hostname is hardcoded. No tunnel was started. The existing UAT override applies only on localhost or 127.0.0.1. Outside loopback the normal Firebase project remains configured.

## Verification

- npm install, strict typecheck and production build passed. React TSX compilation and rendering passed. All 118 output files were verified, including 116 unchanged resources, the exact entry substitution and the typed utility bundle. No backend, environment files, private configuration, source maps, tests, documentation or backup directories appeared. Existing public Firebase web configuration is unchanged.
- Dev on 127.0.0.1 port 5173 and preview on port 4173 served the root UAT URL, scripts, CSS and messaging worker. Private path probes returned 404 and an unapproved Host returned 403 in both modes. A root preview 404 found during initial setup was corrected in the preview middleware.
- 178 comparisons ran against the built TypeScript and original JS in separate VM contexts. The isolated emulator runs passed 52 original scenarios, 35 Phase 2.5 checks and 14 Phase 2.6 checks. The original suites used the built VM utility path. The 49 additional checks ran in Chrome against preview.
- The original 893 images and stored manifests passed their integrity checks. This phase samples affected paths. The historical 85 role and route pairs were not all replayed.
- The legacy scan found only the same five entries under js_backup_syntax_fix/. They remain outside scope.

## Browser and visual results

Both modes passed login and reload restoration for each of the five roles, including the librarian's existing library-dashboard hash. The first test used the wrong librarian expectation. The corrected test follows the original route and passed in both modes. Each document logged one app startup and had one Firebase app, one utility script and one application root. Student ERP to LMS switching, return to ERP, digital ID and browser back navigation passed. No missing resources, unexpected console errors or blocked network requests were recorded in the final runs. Navigation interrupted some in-flight requests. The existing warning for a missing quiz submission under the ownership rule remains visible.

The comparison covers **98 images** against the stabilized baseline. There were 70 captures from prior regression scenarios at seven viewport sizes and 28 from the five dashboards, student LMS and digital ID in both modes at 1440×900 and 390×844. All recorded screen metadata matched. Sixty images were byte-identical and 63 had zero pixels with a color channel difference greater than 16. The largest difference, 6.6432% on the 1440×900 configured balance screen, was consistent with the existing sidebar transition after a viewport change. Class rows also appeared in different order with generated document IDs. Quiz times and rendering timing vary. No layout regression was identified. Comparing dev directly with preview, 13 of 14 pairs were byte-identical and the other had zero pixels over that threshold.

## Reproduction

From the repository root, run these commands in order. Dev and preview can be started separately using npm run dev and npm run preview. For automated checks use the harness, which starts its own loopback Vite instance on port 52749, routes UAT to fresh demo-campusone emulators and serves cached CDN responses. See the [handoff](SESSION_HANDOFF.md) for cache and port prerequisites.

```bash
npm install
npm run typecheck
npm run build
node tests/migration/build31.mjs
node tests/migration/utilities.cjs
python3 -B tests/migration/verify-post.py migration-docs/baseline-post-stabilization --stabilized
CAMPUS_VITE=preview bash tests/migration/run.sh suites
CAMPUS_VITE=preview PHASE25=checks bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=stabilize bash tests/migration/run.sh browser
CAMPUS_VITE=dev PHASE25=foundation bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=foundation bash tests/migration/run.sh browser
node tests/migration/verify31.cjs
```

## Limits and handoff

Live providers, production data and indexes, external Worker submissions, real messaging delivery, physical devices and public tunnel behavior remain unverified. The [stabilization limits](STABILIZATION_REPORT.md) still apply. No backend, credentials, Firestore configuration, original frontend sources, CSS, assets, backups or historical evidence were edited. No Git changes were staged or committed and no deployment was performed. **Ready for Phase 3.2 review.** Stop until explicit Phase 3.2 approval.
