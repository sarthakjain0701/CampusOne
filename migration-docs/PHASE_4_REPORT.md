# CampusOne · Phase 4 independent regression report

**One confirmed migration regression, one corrected, zero known open migration regressions.** React's Notification Center forgot the selected tab and repeated Firestore reads after each visit. The original, failing preview and corrected preview runs establish the cause and fix. No claim of complete parity or production clearance follows from this result.

Started on a clean main at 2450a9b1fc8883f42bf58f99bc700c6f28f7570d. The preceding handoff described the state before that commit. The original entry and scripts remain available directly. The starting inventory matched all 82 recorded source hashes. The authoritative reference remains migration-docs/baseline-post-stabilization. Phase 4 evidence is separate. No protected service, rule, backend, data model, hosting, CSS or reference change. No Git mutation, deployment, cleanup or Phase 5 work.

| Decision | Verdict |
|---|---|
| Technology migration completeness | PASS WITH DOCUMENTED LIMITATIONS |
| Functional equivalence | PASS WITH DOCUMENTED LIMITATIONS |
| Visual equivalence | PARTIALLY VERIFIED |
| Database behaviour preservation | PASS WITH DOCUMENTED LIMITATIONS |
| Automated verification coverage | PASS WITH DOCUMENTED LIMITATIONS |
| Live integration verification | NOT TESTED |
| Production readiness | BLOCKED |
| Phase 5 cleanup readiness | PARTIALLY VERIFIED |

## Accounting

- **44 active implementation units** comprise login, five dashboards, 30 ERP implementations including the shared import dialog, three LMS and five library implementations. **43** received a behavioral check beyond a route visit, including validation, data decisions, lifecycle, navigation or document generation. The shared library information component accounts for four display-only routes. A behavioral check does not establish every action on a page.
- **50 distinct hash targets**, **85 allowed role-route pairs**, **five roles**. All 255 guard decisions agreed with the baseline, including the invalid target per role. Restricted hash and reload, signed-out navigation, menu links, the 29 ERP direct route history checks and 22 paired ERP text cases were independently checked. No active legacy renderer was found. The public router and service contracts still serve compatibility purposes.
- **53 workflow scenarios** in the W rows of the [matrix](PHASE_4_TEST_MATRIX.md). Some are deliberately negative. Counts are kept separate from tests, route visits, inventory entries, screenshots and service groups.
- **405 enumerated automated checks, 405 passed, zero failed, skipped or blocked in the final run**. The inherited 101 comprise 52 Node and emulator cases, 35 Phase 2.5 and 14 Phase 2.6 checks. The other inherited cases are 178 utility comparisons, 18 shell, 10 asynchronous updates and 41 shared-component cases. **57 new** cases are named individually in the N rows. Original reference executions and repeats count once. Additional library assertions are included in the W scenarios. The nine differential service groups across 43 services and 503 exposed methods include structural coverage. Method count is not invocation coverage.
- **4 live or hardware verification groups blocked** under isolation. See X rows. An initial red notification regression, component retry and test infrastructure events are recorded in [known issues](KNOWN_ISSUES.md). Expected failures are evaluated for their actual effects. A green preservation check can reproduce an inherited defect.

## What ran

**Authentication and authorization.** Chrome exercised protected startup, invalid input and credentials, visibility, reset through the emulator, forced change, submit guard, restore, logout, session loss, five-role switching, workspace history and negative access. Session, SDK and local mirror matched across account transitions. The direct student rule probes used separate own and unrelated synthetic records. No live permissions were changed or inferred.

**ERP and database.** Verified server-side readbacks on catalog create, linked IDs, changes across login and reload, deletion, provisioning, administrator updates, attendance edits, holidays, timetable, exam periods, lab tickets, broadcasts and read receipts. Midterm service checks cover missing, zero, excess and duplicate inputs, saved marks, correction history, reload and soft deletion. A seeded result can be corrected, published, summarized and withdrawn. New result creation still fails. Hall-ticket eligibility and fee locks were exercised. The leave suite includes guarded approvals, rejection, cancellation, overlap, policy and ledger assertions. The UI verified a missing balance, half-day request, duplicate prevention and required rejection remarks. There is no authorization here for live transactions or new financial workflows.

**LMS.** Tested subject and resource listing, assignment review, file selection and cancellation, uploads through an isolated Storage double, metadata persistence, editing, removal and intercepted downloads. Quiz tests exercised draft, key separation, edit form, publication, cancellation, controlled deadline boundary, answer retention, one submission, eligibility, history, privacy and permission denial. The student flow uses the existing Firestore fallback. No independent learner assignment submission, resubmission, feedback controller or continuously running quiz auto-submit timer was found. Deadline labels and expiry guards were tested as implemented.

**Library.** Catalog title search, no matches, validation, two copies, issue, member linkage, browser refresh, due date, renewal, return, transaction identity, inventory and settings passed. The configured example gave 15 days and ₹2 per day. The overdue scenario gave ₹6 at three days. The configured borrowing limit was read, without certifying enforcement. The member, fines, reports and reservation placeholders are not full transaction screens. No separate book edit or deletion control was identified on the active catalog.

**Forms and files.** The machine inventory records JSX controls, handler names and dynamic geometry by image. Most old named actions retain their method names. Admin pagination uses useRoster.load, and timetable date input uses changeDate with computed day and calendar status. Static matches cannot prove every handler works. Parsed Data and Instructions sheets in both import templates, checked 10 and 27 columns, verified CSV headers, data, percentages and summary. Opened Word XML, checked institutional timetable labels and inspected the rasterized single landscape A4 PDF for DEMO101, room MASTER33 and weekday placement. The student ID test intercepted print with QR content. Full production bulk imports, promotion execution and external file transfers remain unverified.

**Visual and browser.** Of 893 primary comparisons across seven sizes, 548 were byte-identical and 345 differed. No pair differed only by file encoding. Of the 345 differing primary pairs, 51 show likely ordering, date or interaction effects and 294 remain unexplained. See [visual review](VISUAL_REGRESSION_REPORT.md) for decoded differences, additional pairs and unresolved cases. No pixel-perfect claim. Chromium ran the authenticated matrix. Firefox and WebKitGTK used real browser engines with local scripts, a blocked external network for page resources and pending login promises. Required fields, visibility, submit locking and initial width passed in both. No physical devices were used.

## Performance and recovery

These numbers describe the production preview on this host. DCL is the browser navigation time to DOMContentLoaded, in milliseconds. The median round trip includes two deliberate 450 ms waits. Last samples are after collection. Heap change compares first and sixth samples. Firestore counts are observed HTTP POST requests between samples, not billed reads.

|Role|Routes|DCL ms|Trip ms|Subscriptions|Intervals|Charts|Nodes|JS listeners|Heap Δ KiB|Firestore Δ|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| ADMIN | 34 | 521 | 935 | 4 | 1 | 0 | 659 | 332 | 187 | 0 |
| FACULTY | 14 | 642 | 935 | 4 | 1 | 1 | 481 | 340 | 191 | 0 |
| LAB_ASSISTANT | 8 | 519 | 930 | 4 | 1 | 0 | 413 | 331 | 234 | 0 |
| LIBRARIAN | 13 | 448 | 932 | 4 | 1 | 0 | 470 | 336 | 286 | 10 |
| STUDENT | 16 | 560 | 933 | 4 | 1 | 0 | 634 | 344 | 182 | 0 |

Balanced subscriptions, stable sampled DOM, intervals and browser listener counts and a single host held through repeated navigation. Modest heap increases are inconclusive over six samples. Library circulation registers again on re-entry and releases on exit. Notifications no longer cause repeated initial reads. The intentional offline server read failed and recovered after reconnect. Failed chart loading, session loss, pending navigation, retries and duplicate activation were checked. Aborted transport entries and the known absent quiz warning remain distinguishable in per-run logs. This sample cannot exclude rare races or retained detached objects.

## Build and isolation

Only the loopback demo-campusone project was used. Auth 9099, Firestore 8080, local worker 8787 and application 52749 are guarded. Cached dependency bytes fulfill matching browser requests. Unapproved destinations and websockets are blocked, service workers disabled, and production pushes, files, functions and worker operations excluded. The guarded runner unsets cloud credentials. External smoke used a login stub only. Some shell, stabilization, component, catalog, leave, marks and LMS tests use a test-only accessor build to inspect private controller state. Route, independent, integration and main production screenshot runs load the actual dist bundle. The test-only accessors are absent from the release artifact.

The offline dependency dry run and installed dependency check passed. TypeScript, JSX, build, development and preview checks passed. The 63-file inventory changed only in js/app.js. All 52 legacy view scripts were excluded. See [release requirements](PRODUCTION_READINESS.md) and the [evidence](PHASE_4_VERIFICATION.json). The pre-removal sample in phase34.audits is explicitly historical. No historical run is counted as a fresh acceptance case.

## Reproduction

Run from the root with the existing local dependencies, Java, Firebase emulators, browser cache and synthetic fixtures. Use an isolated results location for another attempt. Archive these Phase 4 files before reusing the harness. Do not run emulators concurrently on the same ports. Each line below summarizes the commands used, with the browser mode and group lists expanded separately.

```sh
export CAMPUS_PHASE4=1
R=tests/migration/node_modules/.runtime/results/phase4/phase34
npm install --dry-run --ignore-scripts --offline --no-fund --no-audit
npm ls --depth=0
npm run typecheck
npm run build
node tests/migration/build31.mjs
node tests/migration/utilities.cjs > "$R/utilities.log"
node tests/migration/resources34.mjs > "$R/resources.json"
node tests/migration/loading33a.cjs
/usr/bin/python3 tests/migration/engines4.py
bash tests/migration/run.sh suites
CAMPUS_VITE=preview bash tests/migration/run.sh suites
PHASE25=independent bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=independent bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=post AUDIT34=after CAMPUS_BASELINE_DATE=1 bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=erp ERP_GROUP=catalog CAMPUS_BASELINE_DATE=1 bash tests/migration/run.sh browser
node tests/migration/verify33d.cjs --phase34 --preflight
node tests/migration/verify33d.cjs --phase34 > "$R/comparison.json"
node tests/migration/verify34.cjs "$R/comparison.json" > "$R/verified.json"
node tests/migration/verify4.cjs
python3 tests/migration/regions4.py
```

Browser modes used with PHASE25 include independent, reopen, records and settled on both entries. Original also used collapsed and ERP groups lms library parity review. Preview used integrations shell checks stabilize components updates foundation post and ERP groups files resources catalog leave marks lms library roster attendance lab admin calendar exam period schedule writes navigation review parity visual. Foundation ran under dev too. Use CAMPUS_BASELINE_DATE=1 for ERP, components, foundation and post. The extra post detail run used BASELINE_EXTRA=2. Targeted retries used CAPTURE_ROLE. The suite also invokes services32.cjs, operations32.mjs and the nested earlier verifiers. R contains the session logs, first failures, captures and parsed artifacts. The final JSON embeds the material results. For audit reproduction keep start.json, before-fix, runs.log and the Phase 3.4 before-removal logs. These are historical inputs and cannot be regenerated by executing the corrected code alone. The first six original browser reference sessions predated the exit-code log and are evidenced by their role captures and paired assertions. The modern web scan found five archived findings only.

## Changed files

- migration-docs/MIGRATION_RULES.md
- migration-docs/MIGRATION_STATUS.md
- migration-docs/SESSION_HANDOFF.md
- src/erp/NotificationsView.tsx
- tests/migration/browser.cjs
- tests/migration/compare.cjs
- tests/migration/components33b.cjs
- tests/migration/loading33a.cjs
- tests/migration/modules33d.cjs
- tests/migration/run.sh
- tests/migration/suites.cjs
- tests/migration/verify31.cjs
- tests/migration/verify33a.cjs
- tests/migration/verify33b.cjs
- tests/migration/verify33c.cjs
- tests/migration/verify33d.cjs
- tests/migration/verify34.cjs
- migration-docs/KNOWN_ISSUES.md
- migration-docs/PHASE_4_REPORT.md
- migration-docs/PHASE_4_STATUS.md
- migration-docs/PHASE_4_TEST_MATRIX.md
- migration-docs/PHASE_4_VERIFICATION.json
- migration-docs/PRODUCTION_READINESS.md
- migration-docs/VISUAL_REGRESSION_REPORT.md
- tests/migration/engines4.py
- tests/migration/phase4.cjs
- tests/migration/pixels4.cjs
- tests/migration/records4.cjs
- tests/migration/regions4.py
- tests/migration/verify4.cjs
