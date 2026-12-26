# CampusOne ERP migration · Phase 3.3C

26 December 2026 · main · f2ba7f0d5e9ad10aa4ff51c3f454ff729efc16d2

## Outcome

React and TypeScript now own all 29 ERP routes and one shared import dialog. All 30 discovered implementations have module-level verification. None are partially migrated or blocked at the controller level. Individual workflows still have limitations, including a confirmed service failure when creating exam results. Verification covers the scenarios listed in the [module inventory](ERP_MIGRATION_STATUS.md) and [machine evidence](PHASE_3_3C_VERIFICATION.json). It does not establish every possible business outcome.

The last module implemented was TimetableView. Recovery reconciled the pending student session, attendance editing, report, password, marks and viewport changes before closing the verification checkpoints. The next UI migration can use this working tree after authorization. Stop here. Phase 3.3D has not begun. Production release is outside this assessment.

## Runtime and files

The [inventory](ERP_MIGRATION_STATUS.md) maps each original file to its TSX component, roles, route, dependencies, controls and verification. The JSON records source hashes, component and action counts, role logs, changed files and the original and replacement script inventory.

- All 30 original ERP scripts remain reference files. Vite excludes them, the previous login script and five dashboard scripts. The React route table in RouteContent and the guarded router select the active components. Serving the original root directly still runs the reference application.
- The previous 38 active scripts leave three LMS scripts for digital learning, lab assistant learning and quizzes, plus five library scripts for the portal, books, circulation, placeholder views and settings. Eight inactive scripts remain preserved, including attendance assignments and seven older librarian controllers. The inventory lists each path. No separate fees controller was discovered. The hall ticket fee gate remains in place.
- The 30 TSX files contain 28 literal form elements. Other forms use shared dialogs or grouped controls. React owns their handlers, validation and feedback. Remaining data-action attributes are selectors. Catalog.ts, useRoster.ts, useLabReports.ts and routes.ts provide the shared ERP code. Existing UI overlays, styles and service APIs remain in use. LegacyViewHost and LegacyModalBody still support unmigrated consumers.
- Integration changes cover RouteContent, router, compatibility declarations, Overlays, two SDK and workflow type declarations, Vite output selection and the migration harness. See JSON files.created and files.modified for paths relative to the 3.3B checkpoint. Earlier unstaged work remains on main. The source hashes distinguish the primary verifier run from the additional visual review.
- No changes to original views, CSS, business services, dependency manifests, database schema, rules, backend, worker, deployment configuration or previous evidence. No unexpected protected changes appeared in the working tree review. Nothing was staged, committed, pushed or deployed.

## Verification

| Area | Observed result |
| --- | --- |
| Build | Strict typecheck and production build passed. Checked 82 output files, retained script digests and exclusion of duplicate controllers. Dev and preview reached all five dashboards. |
| Prior tests | All 101 passed across 52 suite cases, 35 browser checks and 14 stabilization checks. All 178 utility comparisons, nine service groups, 18 shell cases, ten asynchronous checks and 41 component cases passed. |
| Navigation | 85 role-route combinations across administrator 34, faculty 14, lab assistant 8, librarian 13 and student 16. Direct URL, reload, back and forward passed for all 29 ERP routes under an authorized role. Login, logout, session restoration, switching accounts, guarded access, student workspaces and deferred module navigation remained operational. |
| Services | All 43 typed service outputs matched the earlier source and served hashes. Static comparison covers 503 methods and operation counts including 14 batches, 12 transactions and 13 listener registrations. These are source counts. Runtime tests separately exercise writes, duplicate actions and cleanup. |
| State | Isolated demo-campusone Auth and Firestore plus the local leave worker. Readbacks covered catalog records, linked assignment authorization, student and admin accounts, attendance edits, working days, holidays, schedules, exam periods, notification receipts and password flags. Repeated submissions, scoped student profile reads, lab listener disposal and stale navigation were exercised. |
| Permissions and calculations | Tested missing balance, half-day duration, absent approval roles, required rejection remarks, publication, fee and approval gates, relocking, grade boundaries, role-dependent marks controls and report percentages. Preserved existing policy denials, hybrid storage and the original explicit mid-term preload behavior. |
| Data files | Reopened both XLSX templates and checked names, sheet order, 10 faculty and 27 student columns, two sample rows each and re-upload previews. Invalid CSV validation passed. Group and low-attendance CSV checks verified period, subject, rows, 50% and 100% values, 75% average and totals. Individual report data and chart values were checked on screen. |
| Timetable | Inspected Word XML for heading, year, room, code and subject. Rendered the PDF and verified Monday 09–10, Demo Subject, DEMO101, Demo FACULTY, MASTER33, semester 2 and section A. Verified names and signatures for both formats. |
| Browser | No unexpected errors, React warnings, missing assets or unresolved width failures in the accepted runs. The primary sweep recorded 32 aborted requests during navigation and two expected missing-quiz warnings. Targeted logs separately retain navigation cancellations, lab alert and expected local leave 400 and 409 responses. |

## Visual findings

One full comparison against the preserved Phase 2.6 reference paired all 893 images across 129 states, including 42 dashboard captures. All state metadata, viewport checks and image names matched. Seven login pairs were byte-identical. In total 556 pairs were byte-identical, 41 more had no pixel above the existing per-channel threshold of 16 and 296 contained differences above it. No masks or threshold changes were used.

Relative to 3.3B, 742 images retained the same bytes. Five became exact, 56 lost exact matches and 90 changed while remaining different from the reference. Those 146 non-exact changes include differences in text rendering, generated values, hover and transitions. The precise source of every changed pixel is unresolved. The JSON retains the per-image percentages and prior percentages.

The initial mobile exam results capture exposed a real defect. Removing inline JavaScript broke the old selector for wrapping filter controls. Restoring wrapping in React corrected the clipped action. Both 360 and 390 pixel captures now have zero pixels over threshold. Other corrections restored JSX spacing and mid-term initial state. The verifier checked 11 targeted replacements at all seven widths, including the preceding dialogs for the original form counts. Both original and replacement capture sets remain separate.

- The largest pair, faculty current balance at 1440, differed on 6.934% of pixels. Five same-session comparisons after transitions produced three exact matches for the dashboard, attendance history and generated report, zero pixels above threshold for leave balance and 0.0285% for the system category.
- A second comparison controlled pointer and viewport timing for 20 desktop and mobile pairs. All 20 had matching metadata, no width issues and clean browser logs. Seven matched exactly, including both sizes for faculty leave, admin attendance and admin exam results. The remaining 13 differed by at most 0.182%. Notification differences included the push-permission text region. Student result and history differences were below 0.01%. No missing content or confirmed remaining layout regression was found in this review. Exact pixel parity remains unproven.
- Separate loading comparisons had 13 exact pairs out of 14. The pending desktop capture differed by 0.0615%. The collapsed sidebar differed by 0.1698%. Untested visual cases include physical print output, every possible populated dataset, transient states and external permission prompts.

## Limits and handoff

- **Exam results** remain affected by the existing service calling find on an unresolved getAllResults promise. The test confirmed a valid creation attempt fails and writes no record. Invalid marks and grade boundaries passed. Do not infer successful creation, update or unpublish from the migrated screen. No service modification was authorized.
- **Staff and marks** retain the original empty department list in the faculty add dialog and the search-first mid-term initial state. The marks probe exercises the explicit preload separately. Full faculty provisioning through that dialog and complete grade entry and publication remain unverified.
- **Workflow limits** include final positive leave approval, all positive exam submission and review paths, full bulk-import execution, promotion execution, destructive maintenance, all laboratory equipment combinations and every permission permutation. Checks used synthetic users only. No live push delivery, real camera, Google Calendar, external upload, production reset or physical printer was exercised. Existing bridges remain for later authorized work.
- **Reproduction** uses the existing migration harness and cached assets. Run isolated demo emulators sequentially. Use the established dev and preview foundation, preview suites, shell, updates, components, post, detail, checks, stabilization and loading probes. For ERP set CAMPUS_BASELINE_DATE=1, CAMPUS_VITE=preview and PHASE25=erp with each ERP_GROUP listed under JSON erp, then run bash tests/migration/run.sh browser. The local worker is used for leave. The files group needs unzip and pdftoppm. The original and preview settled and collapsed probes feed tests/migration/verify33c.cjs. The additional review group runs in original and preview modes and uses compare.cjs on their two erp/review directories. The JSON includes manual review and inventory annotations. Do not overwrite previous phase evidence.
- The modern web scan reported five existing findings confined to js_backup_syntax_fix. No new finding was identified in the active UI.
