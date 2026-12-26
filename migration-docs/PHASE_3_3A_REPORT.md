# CampusOne Phase 3.3A

Started on clean main at `f2ba7f0d5e9ad10aa4ff51c3f454ff729efc16d2`. Work remains local and unstaged. [Checklist and checkpoint history](UI_MIGRATION_STATUS.md) · [Verification data](PHASE_3_3A_VERIFICATION.json) · [Reference](baseline-post-stabilization/)

## Ownership

The Vite build retains the original document, CSS, SDK, configuration and script order except for the Phase 3.1 utility substitution and removal of the original login tag. At the final js/app.js URL, Vite serves the React bundle compiled from `src/main.tsx`. The previous 118 outputs become 117 because the login component is now inside this bundle. The original vanilla sources are preserved. A static server pointed at the repository root still runs them. Development uses React development diagnostics and StrictMode. Both modes mount once on DOMContentLoaded into #app.

- `src/ApplicationShell.tsx` subscribes to one external router store. Login, the three signed-in layout branches, title, role, workspace, overlay and host hierarchy are React-owned. The initial empty root waits for Auth. The committed effect owns connection and disposal. A cancelled mount never registers a second observer. The first development startup check failed with the earlier layout-effect connection. Moving connection to the passive effect retained StrictMode and passed the original startup-count checks.
- `src/LoginView.tsx` supplies the actual TSX form with the original IDs, text, classes, styles, logo fallback, native constraints, password toggle and reset prompt. Uncontrolled fields preserve browser input and autofill. A ref guards same-turn submissions. The submit state drives the spinner and failure label. React draws the existing Lucide paths without data-lucide on its SVG nodes so the global replacement pass cannot detach React children. The service observer owns successful login navigation.
- `src/routing/router.ts` coordinates Auth, URL hashes, role allowlists, category routes, invalid route fallbacks, forced password routing, history, notifications, menu actions, scoped cleanup and UID-keyed student preferences. It restores the existing session mirror, checks the SDK user before rendering, and rejects obsolete asynchronous render results by generation. The active route suppresses its own hash echo without a timer. Explicit calls still support the legacy settings denial. The student attendance shortcut retains workspace history. Session and workspace keys remain unchanged.
- `src/compatibility/views.d.ts` supplies typed contracts. `src/compatibility/LegacyViewHost.tsx` confines HTML insertion to childless header, breadcrumb, sidebar and main hosts. It populates the container before running the original route-specific post-render hooks. Intentional content refreshes get a new content identity. StrictMode replays skip committed content. Chart instances on replaced canvases are disposed. Existing body-level modals and toasts still belong to UIService.
- Temporary legacy navigation templates and search/dropdown handlers stay in the router. Phase 3.3B owns their future component conversion and the dashboards. Login is the only converted view file out of 52. The remaining 51 scripts still load as legacy code, including password change, old and alternate controllers, modules and modal helpers. Preserve window.App and content hosting through the ERP and LMS conversions. Phase 3.4 owns final bridge retirement. No dashboard, ERP or LMS view source was changed.

## Verification

- Strict checking, build and output audit passed. Each of the 43 typed services matched both its previous source hash and built hash. All 178 utility cases and nine service equivalence batches passed. The structural call checks passed. Standard npm dev and preview served the shell on loopback ports 5173 and 4173. Private files, inactive seeder and retired login script returned 404. An invalid Host returned 403.
- All 101 original checks passed in isolated runs. The three suites passed 19, 21 and 12 cases, plus 35 browser regressions and 14 stabilization cases. Both Vite modes passed five dashboards, session restoration, student ERP/LMS navigation and same-document account switching. One Auth subscriber, one root, correct identities, listener balance and logout cleanup were checked.
- All 18 additional shell cases passed, including invalid input and credentials, password reset through the emulator, forced password change and success redirect, duplicate submit protection, pending UI, direct protected hashes, invalid and unauthorized redirects, obsolete render suppression, browser history, repeated workspace changes, logout, re-login and SDK sign-out. Ten additional checks covered delayed data, local notification snapshots, stable subscription keys and retained profile content. Only synthetic documents were used. The intentional bad password produced one Auth emulator HTTP 400 and the corresponding browser error. The existing missing quiz warning and navigation aborts remain recorded. No unexpected console errors, React warnings, missing assets or failed requests remained in verified cases.
- The first comparison found a missing 23-character action on the empty librarian dashboard. Previously the button appeared after an unrelated notification rerender. The compatibility host now observes the existing statistics placeholder once, disconnects, and requests a redraw only for a resolved empty library. That redraw uses cached statistics. The button was verified without invoking it. Dashboard and notification center consumers still receive real updates. Other active forms keep their content during notification changes.
- The full sweep covered all 85 role-route pairs. After the correction, targeted runs replaced the librarian captures in both foundation modes and the librarian route sweep. The latest bundle also ran the asynchronous update cases for administrator, student and librarian. Unaffected results were retained. The JSON records the initial and final bundle hashes.
- All 893 stabilized images were paired using the same fixtures and seven viewport sizes where present. All 129 states matched route, text length, workspace, flags and chart, table and form counts. No missing captures or width findings. 694 pairs were byte-identical and 748 had no pixel with a channel delta above 16. All seven login images matched exactly. The maximum was 6.0039% of faculty/balance-current-1440x900.jpg. No masking or replacement of baseline evidence. The dashboard and route sweeps use an advancing reference-date clock. Deadline and stabilization regressions use the ordinary clock.
- The earlier comparison runner also checked 98 pairs including 28 dashboard, workspace and identity captures in the two Vite modes. These overlap the main sweep. Fourteen supplemental offline pairs compared the original scripts to React before bootstrap and during pending login. All seven blank images and five of seven pending images were identical. The largest pending difference was 0.0863%. Neither browser issued a real login in this supplemental test.
- The guidance scan reported only the same five backup findings. Git review found only the listed changes on main with nothing staged.

### Visual review

The largest difference showed the same faculty leave values (3 of 5 remaining, 2 used) with a different calendar date and a horizontal offset during resize. In the 360 and 390 pixel persistent class captures, the same two records appeared in reverse order. The legacy query has no explicit sort and the records have generated IDs. The 768 pixel attendance filters wrapped differently during resizing.

A separate comparison used the preserved application and the React build on the same date, with 650 ms to settle after each resize. The admin dashboard matched byte for byte. Differences above the same threshold were confined to the logo in attendance history (648 pixels, 0.0824%) and the Leave Balance tab label (100 pixels, 0.0077%). The wrapping and offset differences did not persist. These three pairs supplement the original 893 comparisons. The JSON includes both sets.

## Reproduction

Use cached browser assets and emulator prerequisites in [SESSION_HANDOFF.md](SESSION_HANDOFF.md). The browser runner restricts requests to loopback and cached public assets. It blocks service workers and remote submissions. Use sequential fresh emulator runs. The original suite loaders, browser diagnostics and hash checks remain active. Outputs go under tests/migration/node_modules/.runtime/results/phase33a separately from the baseline and prior phases.

```bash
npm run typecheck
npm run build
node tests/migration/build31.mjs
node tests/migration/utilities.cjs
CAMPUS_VITE=preview bash tests/migration/run.sh suites
CAMPUS_VITE=preview PHASE25=checks bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=stabilize bash tests/migration/run.sh browser
CAMPUS_BASELINE_DATE=1 CAMPUS_VITE=dev PHASE25=foundation bash tests/migration/run.sh browser
CAMPUS_BASELINE_DATE=1 CAMPUS_VITE=preview PHASE25=foundation bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=shell bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=updates bash tests/migration/run.sh browser
CAMPUS_BASELINE_DATE=1 CAMPUS_VITE=preview PHASE25=post BASELINE_EXTRA=2 bash tests/migration/run.sh browser
CAMPUS_BASELINE_DATE=1 CAMPUS_VITE=preview PHASE25=post bash tests/migration/run.sh browser
node tests/migration/loading33a.cjs
node tests/migration/verify33a.cjs
PHASE25=settled bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=settled bash tests/migration/run.sh browser
d=tests/migration/node_modules/.runtime/results/phase33a
node tests/migration/compare.cjs "$d/vite-preview/settled" "$d/original/settled"
```

The combined verifier runs the service equivalence, operations and earlier regression verifiers and checks every role manifest and paired image hash. Use `CAPTURE_ROLE=LIBRARIAN` with existing complete foundation or post manifests to recheck that role alone. For manual server checks use npm run dev and npm run preview on loopback. Load /?uat=1 only with isolated emulators. The ordinary URL uses the existing project.

## Files and limits

In addition to the six application files above, this work changes vite.config.mts and tests/migration/{browser.cjs,build31.mjs,foundation.cjs,suites.cjs,verify31.cjs}. New tests are shell33a.cjs, updates33a.cjs, loading33a.cjs and verify33a.cjs. Migration rules, plan, status and handoff reference this report, the UI checklist and JSON evidence. No dependency, service implementation, original UI, CSS, Firebase configuration, rules, backend, asset or baseline changes.

The screenshots are Chromium captures at resized viewport dimensions. Physical devices, other browser engines, real password email delivery, push, Storage, hosted Workers, third-party services, production data and production indexes were not exercised. Earlier [stabilization](STABILIZATION_REPORT.md) and [service limitations](PHASE_3_2_REPORT.md) remain. The shell guards its own pending commits. Asynchronous work internal to unconverted controllers remains under those controllers' ownership. These checks do not establish every timing or account combination.

Phase 3.3A is ready for review. Phase 3.3B needs separate authorization. No Git state changes, public tunnels, production operations or deployment.
