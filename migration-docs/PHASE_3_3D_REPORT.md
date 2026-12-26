# CampusOne · Phase 3.3D verification report

## Scope and evidence

Work resumed on main at 0177eaa. The commit label suggested completion but the router, built entry and Phase 3.3C ledger still identified eight active JavaScript controllers. Those eight are the denominator for this phase. Three LMS and five library implementations cover ten unique route IDs. Digital learning has two role-specific implementations and one library script supplies four existing information screens. No other active standalone view script was found. The router's settings denial and defensive page-missing messages also moved to TSX.

[Module ledger](REMAINING_VIEWS_MIGRATION_STATUS.md) records original and replacement paths, workflows and checkpoints. [Machine evidence](PHASE_3_3D_VERIFICATION.json) includes hashes, role routes, module checks and comparisons. See the [compatibility inventory](COMPATIBILITY_INVENTORY.md) for callers, retained paths and removal risks. Earlier reports and reference captures remain historical evidence.

## Workflow evidence and boundaries

- Resource and assignment checks used a synthetic subject, resource preview and student review. Admin resource operations used the real demo Firestore service and a local Storage double for file selection, size, path, progress, duplicate activation, metadata changes and deletion. Lab selection and cancellation stayed local. Assignments use the existing resource category, deadline and review workflow. No separate student assignment submission, marking or gradebook workflow was found.
- Quiz checks separate staff authoring and protected answer retrieval from student delivery. They exercise question add/remove, role denial, list and attempt transitions and the submission record. Deadline verification covers explicit times before, at and after the boundary. The original has no continuous countdown or automatic submission. The existing service's omitted clock argument can coerce null to zero. Explicit time checks do not prove every default call handles expiry. The missing student submission read can emit the existing permission warning. No service, deadline policy or rules were changed.
- Library checks cover the student portal, four information screens, required fields, book creation and two copies, loan issue, reissue and return, available stock, listener cleanup, saved settings and an unsaved reset. Existing information pages still offer no operational member, reservation, fine or report forms. Loan and inventory assertions read back persisted demo data. The timetable export also showed the expected Monday 09–10 DEMO101 slot in MASTER33.
- Emulator data stays in demo-campusone. These checks cannot validate deployed Worker scoring, real Storage transfers, email, push, scheduled reminders, real hardware, production network failures or every concurrent edit, permission combination and overdue transaction. The browser attempt covers the existing Firestore fallback and checks for one immutable pending record without a client score. It does not establish live grading.
- Existing limitations remain separate from migration regressions. See the [ERP report](PHASE_3_3C_REPORT.md) for result creation, asynchronous results handling, faculty department selection, immediate logout and denied reads. Existing unrelated mock catalogs and the lab notification positional call against an object service remain unchanged. Five legacy scan findings were confined to js_backup_syntax_fix.

## Verification method

The source audit followed index.html, Vite exclusions and dist/index.html through the hash router, role navigation, RouteContent and each page. The guarded attendance-assignments branch is the only remaining router path to legacy HTML. It is absent from active navigation and fails the active route allowlist. The original static reference still uses vanilla rendering. A separate overlay compatibility path and service helpers remain documented. No compatibility layer was removed.

The runtime probe attaches to the browser's network responses and verifies view bytes against dist. It enumerates callable global view renderers, wraps their render and afterRender hooks for the test, then checks each route's snapshot, content host and call history. An initial instrumentation attempt used the performance resource list. Playwright's installed clock returns an empty list for that API. That failed audit produced no route comparisons. The corrected probe uses response events with the same exact script list. One temporary offline emulator login during the targeted ERP visual run was retried for the affected roles.

Strict typecheck, production build, development and production smoke checks and the TSX render check passed. The build verifier checked 74 frontend outputs and the exact entry substitution. The emulator suites cover 52 service and behavior cases, 35 browser checks and 14 stabilization checks. Additional coverage includes 178 utility comparisons, 18 shell checks, 10 asynchronous checks, 41 shared component checks, 30 ERP implementations including the shared import dialog, 29 ERP navigation paths and 22 exact text comparisons. The service checks verify the retained TypeScript sources and served outputs. The migration uses the existing database methods. Code and operation checks plus demo readbacks cover the exercised paths. They cannot establish equivalence for every production data shape.

Supplemental probes exposed missing JSX spacing after 12 quiz form labels. Restoring it yielded identical 544-character builder metadata and matching label tokens. A student assignment preview initially matched two elements in the test. The probe now checks the dialog body. For timing investigation the original supplemental desktop builder image showed a sidebar partway through a mobile-to-desktop transition. The attempt images also showed different vertical positions. Additional settled captures use equal delays for both entries. The 893 reference images and the inherited pixel comparator are unchanged.

## Active rendering decision

**No active application screen in the migrated entry depends on a legacy JavaScript view renderer.** Eight of eight remaining view scripts were migrated and verified. Zero are partially migrated or blocked. Of 52 original view scripts, the build excludes 44 migrated ones. All eight retained scripts are inactive. The 85 role-route checks passed with one React content host each, no missing routes, no legacy hook invocations and no metadata or width failures. This conclusion applies to Vite. The reference entry remains intact. It does not imply that all JavaScript globals, compatibility mechanisms or string-based helpers can be removed.

The checks confirmed all 43 TypeScript service outputs, 503 methods and nine service groups. Operation inventory includes 14 batches, 12 transactions and 13 snapshot listener sites. Browser evidence records 31 aborted requests across the main comparison logs and two known missing-submission warnings. The verifier rejected any unexpected event. Separate failure injections remain labeled in their targeted logs. See moduleChecks, erp, operations, services and roles for the individual results.

### React route inventory

- ADMIN (34) — dashboard, mark-attendance, attendance-history, admin-lab-reports, digital-learning, quizzes, admin-leave-management, timetable, exam-results, mid-term-marks, holiday-calendar, digital-id, exam-form-management, students, faculty, admin-management, departments, subjects, classes, assignments, reports, notifications, profile, settings, change-password, admin-category/student-management, admin-category/faculty-management, admin-category/academic-management, admin-category/attendance, admin-category/examination, admin-category/digital-learning, admin-category/reports-analytics, admin-category/campus-operations, admin-category/system-administration
- FACULTY (14) — dashboard, mark-attendance, attendance-history, digital-learning, quizzes, leave-management, leave-approvals, timetable, mid-term-marks, holiday-calendar, digital-id, notifications, profile, change-password
- LAB_ASSISTANT (8) — dashboard, laboratory, digital-learning, lab-problem-report, my-lab-reports, notifications, profile, change-password
- LIBRARIAN (13) — library-dashboard, library-books, library-circulation, library-members, library-reservations, library-fines, library-reports, library-settings, notifications, profile, digital-id, holiday-calendar, change-password
- STUDENT (16) — dashboard, attendance-history, digital-learning, quizzes, timetable, exam-results, mid-term-marks, hall-ticket, holiday-calendar, library, exam-form, digital-id, notifications, profile, change-password, mark-attendance

## Visual comparison

The single primary comparison covered 893 pairs across 129 states and the established seven viewport sizes, including seven exact login captures and 42 dashboard comparisons. The existing ERP targeted recapture procedure verified the raw file digests and substituted corresponding same-size samples on the previously identified routes. No masks, reference changes or threshold changes were used.

- 543 pairs were byte-identical. Another 47 had no RGB channel difference above 16. The remaining 303 had at least one pixel above that threshold. Matching metadata alone was insufficient for acceptance.
- Against Phase 3.3C, 826 capture hashes stayed identical, 2 returned to exact, 15 lost exact status and 50 changed while remaining different from the baseline. Of the 15 newly nonidentical pairs, 5 had zero pixels above threshold. The other 10 ranged up to 0.106% and involved headers, menu states, reservation or policy text. The library settings differences at 390 and 1440 localized to the policy summary. Wording, values, line wrapping and controls matched on inspection. Minor glyph differences remain. The exact cause of every small raster difference is unresolved.
- The maximum was faculty balance-current at 1440, 6.9354% versus 6.934% previously. See the earlier ERP report for this dynamic state. The 2.2457% admin digital learning dashboard category at 768 was unchanged from Phase 3.3C. Student cohort quiz differences reached 0.5508% at 390. Inspection showed fixture dates and deadline minutes changing with the test clock while eligibility, marks and statuses matched.
- Additional independent original versus preview samples were 12/22 exact for LMS, 11/16 for library, 7/20 for ERP review, 3/5 settled ERP, 13/14 loading and 0/1 collapsed sidebar. Equal settling times and identical measured view and scroll positions reduced the maximum LMS difference from 14.4703% to 0.1437%. Both student attempts had 71 pixels of document scroll. Library differences reached 0.0507%. No remaining functional or material layout regression was confirmed. Physical devices, other browser engines, every hover, intermediate animation frame, validation combination and external integration state were not exhaustively compared.

## Reproduction and handoff

Use the established tests/migration/run.sh isolated harness sequentially with demo-campusone, local cached browser assets and the Phase 3.3D output paths. The existing shell, updates, foundation, components, stabilization and ERP groups are retained. ERP_GROUP adds library, lms and resources. Use the baseline clock for post, components, foundation and ERP. Reference and preview LMS, library, parity and review probes are paired. Browser logs and images are under tests/migration/node_modules/.runtime/results/phase33d. The tracked-format JSON records the individual results and hashes independently of the local cache. verify33d.cjs supports --targeted and --preflight before its final full invocation.

No unexpected protected changes were found. Original JavaScript, index, styles, dependency files, services, rules, schema, backend, workers and prior baseline evidence are unchanged. Ready for separately authorized Phase 3.4 compatibility review with the limits above. Stop here. Nothing staged, committed, pushed or deployed.

## Files in this working change

### Modified

- `migration-docs/MIGRATION_PLAN.md`
- `migration-docs/MIGRATION_RULES.md`
- `migration-docs/MIGRATION_STATUS.md`
- `migration-docs/SESSION_HANDOFF.md`
- `migration-docs/UI_MIGRATION_STATUS.md`
- `src/compatibility/views.d.ts`
- `src/dashboards/RouteContent.tsx`
- `src/routing/router.ts`
- `tests/migration/browser.cjs`
- `tests/migration/build31.mjs`
- `tests/migration/components33b.cjs`
- `tests/migration/erp33c.cjs`
- `tests/migration/loading33a.cjs`
- `tests/migration/shell33a.cjs`
- `tests/migration/suites.cjs`
- `tests/migration/verify31.cjs`
- `tests/migration/verify33a.cjs`
- `tests/migration/verify33b.cjs`
- `tests/migration/verify33c.cjs`
- `vite.config.mts`

### Created

- `migration-docs/COMPATIBILITY_INVENTORY.md`
- `migration-docs/PHASE_3_3D_REPORT.md`
- `migration-docs/PHASE_3_3D_VERIFICATION.json`
- `migration-docs/REMAINING_VIEWS_MIGRATION_STATUS.md`
- `src/modules/DigitalLearningLabAssistantView.tsx`
- `src/modules/DigitalLearningView.tsx`
- `src/modules/LearningPage.tsx`
- `src/modules/LibraryBooksView.tsx`
- `src/modules/LibraryCirculationView.tsx`
- `src/modules/LibraryPlaceholderViews.tsx`
- `src/modules/LibrarySettingsView.tsx`
- `src/modules/LibraryView.tsx`
- `src/modules/QuizView.tsx`
- `src/modules/RouteMessages.tsx`
- `src/modules/usePage.tsx`
- `tests/migration/modules33d.cjs`
- `tests/migration/verify33d.cjs`
