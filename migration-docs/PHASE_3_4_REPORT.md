# CampusOne · Phase 3.4 migration report

## Boundary

The starting tree was clean on main at 4eef759. The Vite application is the migration target. The original index and JavaScript remain the comparison entry. [Final inventory](FINAL_MIGRATION_INVENTORY.md) lists screen owners, per-service callers, static data, integration versions and every output. [Compatibility decisions](COMPATIBILITY_INVENTORY.md) give retention reasons. [Machine evidence](PHASE_3_4_VERIFICATION.json) records detailed outcomes. [Checkpoints](PHASE_3_4_STATUS.md) track recovery and intermediate findings.

## Architecture and removal decisions

The entry keeps the public configuration and CDN order. Vite transforms local UAT startup and role lookup from TypeScript at their original URLs. The public settings and catalog data are unchanged. Earlier synchronous utility and typed service scripts precede the React entry. The SDK observer restores authentication before the router publishes a protected screen. React StrictMode, the portal and the shared router singleton are preserved.

The pre-removal preview reported eight global renderers and no render or afterRender calls on the 85 established route visits. No role allowed the retired attendance assignment route. After removing the HTML host, its conditional branch, title and hook dispatcher, route generation doubles as a redraw revision. Existing listener cleanup runs on commit. React handles the settings denial and defensive page-missing state. The production output drops eight inactive controller tags, two unused component scripts and the mobile reference document. No original source was deleted.

Typed imports now share the current admin and student models, learning actions and quiz session reset. The production shell no longer writes diagnostic view models to window. The shared confirmation path uses a React body. The existing UIService string method still has a synchronous trusted HTML boundary. Its public contract was tested directly. Standalone UIService and authorization helpers retain fallback markup in the typed service sources. No active screen consumes their full-page HTML.

## Evidence and isolation

Tests used isolated demo-campusone Auth and Firestore, the loopback Worker, local fixtures, cached external assets and explicit doubles. No live Firebase operations, messages, real uploads, account changes or external submissions were requested. The original project values, rules, indexes, hosting, schemas, Worker and backend sources remain unchanged. The browser guard blocks external traffic and service workers. The existing Node guard checks project and emulator addresses.

- Development and preview exercised login, forced password handling, session restore, logout, account changes and all five dashboards. The shell suite also covers guarded navigation, workspace switching, stale transitions, auth loss and listener cleanup. Direct links, reload and browser history were exercised for 29 ERP routes.
- The 101 historical cases passed across 52 suite scenarios, 35 browser checks and 14 stabilization checks. Additional checks passed for 178 utility comparisons, nine differential service groups, 18 shell scenarios, ten asynchronous updates and 41 component cases. The service checks cover 43 typed scripts, 45 public names and 503 methods. Operation-tree comparisons include 14 batch calls, 12 transactions and 13 listener registrations. These are static call counts. Emulator readbacks and test doubles provide separate behavior evidence.
- White-box assertions still inspect real in-memory models. tests/migration/probes34.mjs adds observation hooks only to a local test bundle for checks, stabilization, shell, components and catalog, leave, marks and LMS probes. Production source contains no test switches. The full navigation audit, ordinary post captures, startup, integration and other workflow probes use the uninstrumented shell. The primary comparison includes the inherited checks and stabilization captures, so some images use the observed test build. Browser evidence distinguishes these runs.
- All five integration traces verified the default Firebase 10.8.1 app, Auth and Firestore identity, roles and service globals. Secondary app behavior uses emulator provisioning and differential doubles, including rollback paths. Storage, Messaging and the existing Functions SDK script remain in the original manifest. This adds no Functions dependency. The service worker remains byte-identical. Chart, Lucide, SheetJS, html2pdf and docx APIs were available, icons rendered and document fonts settled.
- Faculty and student XLSX template names and sheet contents were checked, including 10 and 27 columns respectively. The report CSV check verified its dated filename, period, ten headers in order, synthetic row, 75% calculation output and summary. The print probe intercepted a popup, compared the imported digital ID and QR rectangles, and observed focus, print and close. The Word export contained the expected XML labels. The rendered PDF showed Monday 09–10, DEMO101, Demo Subject and room MASTER33. Real printers and external transfers were not exercised.
- Vite's process lock blocked one overlapping static resource check. Running the npm scripts sequentially passed. Both modes served the 63 expected files plus the UAT entry request, with all 12 excluded paths returning 404. The strict typecheck, production build and output comparison passed. npm ls and an offline npm install dry run checked the installed dependency graph without reinstalling or upgrading. A fresh network install was not performed.
- The output totals 5,320,282 bytes. The React entry is 1,074,657 bytes, 225,537 gzipped. The utility bundle is 2,609 bytes, 1,313 gzipped. Vite reported no build warnings. The existing React entry is large. CDN pins and cache behavior are unchanged. No bundling optimization was attempted.
- No new any types or TypeScript suppression directives were added. The existing DocumentFields index signature remains permissive at the heterogeneous Firestore boundary. DOM inventory includes actual call sites and matching identifiers such as Catalog.afterRender, which reloads data and does not render HTML. The five guidance findings remain confined to js_backup_syntax_fix.

## Known limits

The existing exam-result creation failure, asynchronous result handling, faculty department selection, immediate logout interrupting reads, denied operations, mock catalogs and other previously documented service limitations remain. The write test reproduced the known result failure without unintended persistence. A missing quiz submission read can warn under the current rules. Existing student privacy, answer-key isolation, missing leave balances and persisted academic state remain regression targets. Assignment behavior remains the existing learning resource workflow. Library information screens retain their original scope.

Synthetic tests cannot establish live push registration, email, real Storage transfer, calendar credentials, deployed Worker grading or scheduling, production permissions, physical cameras or printers, all devices, user records, timing combinations or offline behavior. Phase 4 independent acceptance testing and Phase 5 cleanup have not started.

## Visual verification

The single primary comparison used 893 pairs in 129 states, covering the seven baseline viewport sizes where applicable. The inherited verifier checks file digests, dimensions, metadata and route order. Its existing procedure uses same-size targeted ERP captures for eleven states while also checking the raw capture hashes. The original images, channel threshold of 16 and comparator were preserved. No masks were added.

- 543 were byte-identical. A further 50 had no channel difference above 16. The remaining 300 had at least one above-threshold pixel. All seven login pairs matched exactly. All 42 dashboard pairs were included.
- Relative to Phase 3.3D, 812 capture hashes stayed unchanged. Six pairs returned to exact, six lost exact status and 69 changed while remaining different from the original. Five newly nonidentical student views had zero pixels above threshold. The faculty digital learning capture at 1024×768 changed by 0.05%, localized to the top bar at x 95–291 and y 21–40. Its exact raster cause remains unresolved.
- The largest difference was the 1440×900 faculty current balance at 6.9484%, previously 6.9354%. The settled comparison measured 0.0329%. The 4.0307% admin generated report difference was unchanged and the settled counterpart was exact. The 390×844 quiz cohort measured 0.7033%, previously 0.5508%. Dynamic deadlines and fixture dates vary. No claim is made that every residual pixel is explained.
- Additional independent comparisons gave 11/16 exact library, 12/22 LMS, 7/20 ERP review, 3/5 settled ERP, 12/14 loading and 0/1 collapsed sidebar. The 1.1823% supplemental pending-login case at 1440×900 was confined to the password focus and loading button region. Inspection showed the same content with a different button shade. The 22 ERP text checks matched. No functional or material layout regression was confirmed. Full visual parity remains unproven.
- The main logs recorded 32 aborted requests and two known missing-submission warnings. The inherited verifier rejects other unexpected events. Negative scenarios separately exercised invalid login, failed dashboard loading, invalid leave requests and duplicate operations. Two initial harness failures involved using a student download control on the admin page and inspecting a removed attendance global. Both corrected probes passed. The admin probe verifies the Storage double, persisted metadata and edit/delete operations. The student probe intercepts URL opening and checks the destination and window flags. Attendance readbacks use the selected class, subject and date from the actual form.

## Final technology audit

| Question | Finding and evidence |
| --- | --- |
| 1. React screen ownership | Yes. All 85 visits selected one React host with a route revision, across 34 admin, 14 faculty, 16 student, 8 lab assistant and 13 librarian paths. Login and workspace variants were exercised separately. |
| 2. Active legacy rendering | None found in Vite. No view scripts, renderers or invocations observed in the final sweep. |
| 3. Original business services required | No. All 43 served responses matched the TypeScript outputs and the preserved service hashes. |
| 4. First-party utilities migrated | Yes. Validation, AttendanceCalculator and QRGenerator are TypeScript. The UAT bootstrap and role lookup also compile from TypeScript. |
| 5. Unnecessary migration-created globals | None identified in production. The 15-name runtime absence check covers the removed models and helper globals. App and classic service and utility contracts remain intentional. |
| 6. Legacy view host required | No. LegacyViewHost and its router path are removed. The public string modal boundary cannot render an application route. |
| 7. Duplicate original services | None detected. One ordered script per service, with one observed load per role and a single default Firebase app. |
| 8. Operational roles | All five passed the exercised startup, dashboard and workflow checks. Live workflows have the limitations above. |
| 9. Route accounting | All 85 established role-route combinations were preserved. The retired attendance assignment branch was denied before removal. |
| 10. Unintended legacy distribution | None found. The output inventory matches the allowlist. All 52 vanilla view scripts and the inactive seeder are excluded. |
| 11. Temporary adapters | No temporary screen-rendering or diagnostic adapters remain active in production. The synchronous utility exports, shared UIService handlers and trusted string modal boundary serve preserved public contracts. White-box adapters are test-only. |
| 12. Remaining JavaScript | The shipped first-party source exceptions are unchanged public configuration, static data and the browser service worker. Other active scripts are compiled outputs or third-party integrations. Reference, test, tooling and backend files are classified in the inventory. |
| 13. Firebase and backend contracts | Preserved. No protected-resource changes found in the working tree. Original SDK versions, ordered service bytes, database operation trees and local readbacks were checked. |
| 14. Genuine React and strict TypeScript | Yes. Strict checking and the TSX render test passed. The shell, screen components, lifecycle hooks and portals are React implementations. Existing dynamic document typing is disclosed above. |
| 15. Readiness | Ready for separately authorized independent Phase 4 testing. Production readiness is unverified. No Phase 4 or 5 work has begun. |

## Evidence and recovery

The test cache is under tests/migration/node_modules/.runtime/results/phase34. The original and migrated entries were exercised sequentially against the demo project. The preflight command was `node tests/migration/verify33d.cjs --phase34 --preflight`. The full invocation without the preflight flag produced the comparison once. `node tests/migration/verify34.cjs <comparison.json>` combined that output with the build, inventory and integration evidence without repeating the image comparison. The old module inventory in the JSON describes the eight inherited Phase 3.3D mappings. The phase34 section and runtimeSummary describe the current audit.

Technology migration is complete for the approved frontend scope. Functional assurance applies to the enumerated tests. Visual verification covers the recorded states, with residual differences above. Independent acceptance and production release decisions remain separate. Stop on main with the work unstaged. No commit, push, deployment or destructive cleanup was performed.

## Working-tree changes

### Modified (44)

- `migration-docs/COMPATIBILITY_INVENTORY.md`
- `migration-docs/MIGRATION_PLAN.md`
- `migration-docs/MIGRATION_RULES.md`
- `migration-docs/MIGRATION_STATUS.md`
- `migration-docs/SESSION_HANDOFF.md`
- `src/compatibility/LegacyModalBody.tsx`
- `src/compatibility/views.d.ts`
- `src/dashboards/AdminDashboard.tsx`
- `src/dashboards/RouteContent.tsx`
- `src/dashboards/StudentDashboard.tsx`
- `src/dashboards/StudentData.ts`
- `src/erp/AdminLeaveView.tsx`
- `src/erp/Catalog.ts`
- `src/erp/ClassesView.tsx`
- `src/erp/DepartmentsView.tsx`
- `src/erp/FacultyLeaveView.tsx`
- `src/erp/LeaveApprovalView.tsx`
- `src/erp/MarkAttendanceView.tsx`
- `src/erp/MidTermMarksView.tsx`
- `src/erp/ProfileView.tsx`
- `src/erp/ReportsView.tsx`
- `src/erp/SubjectsView.tsx`
- `src/modules/DigitalLearningView.tsx`
- `src/modules/LibrarySettingsView.tsx`
- `src/modules/QuizView.tsx`
- `src/routing/router.ts`
- `src/types/services.d.ts`
- `src/ui/Headers.tsx`
- `src/ui/Overlays.tsx`
- `src/ui/Sidebars.tsx`
- `tests/migration/browser.cjs`
- `tests/migration/build31.mjs`
- `tests/migration/erp33c.cjs`
- `tests/migration/loading33a.cjs`
- `tests/migration/modules33d.cjs`
- `tests/migration/services32.cjs`
- `tests/migration/shell33a.cjs`
- `tests/migration/suites.cjs`
- `tests/migration/verify31.cjs`
- `tests/migration/verify33a.cjs`
- `tests/migration/verify33b.cjs`
- `tests/migration/verify33c.cjs`
- `tests/migration/verify33d.cjs`
- `vite.config.mts`

### Created (12)

- `migration-docs/FINAL_MIGRATION_INVENTORY.md`
- `migration-docs/PHASE_3_4_REPORT.md`
- `migration-docs/PHASE_3_4_STATUS.md`
- `migration-docs/PHASE_3_4_VERIFICATION.json`
- `src/config/localUatBootstrap.ts`
- `src/config/roleConfig.ts`
- `tests/migration/audit34.cjs`
- `tests/migration/files34.cjs`
- `tests/migration/integrations34.cjs`
- `tests/migration/probes34.mjs`
- `tests/migration/resources34.mjs`
- `tests/migration/verify34.cjs`

### Removed (1)

- `src/compatibility/LegacyViewHost.tsx`
