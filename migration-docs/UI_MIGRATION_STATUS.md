## Phase 3.3D · MIGRATED AND VERIFIED

Stop here on main at 0177eaa. Keep all unstaged work, original sources, protected services, CSS and evidence. No Phase 3.4 implementation, Git mutation or deployment authorized.

All eight remaining active scripts now have React replacements across ten route IDs. The 85 role-route checks found zero active legacy view renderers. Eight inactive scripts remain loaded. Compatibility work is deferred. The static entry remains the original reference.

All 101 previous regression checks passed. 543 of 893 reference captures matched byte for byte. Review the [report](PHASE_3_3D_REPORT.md) for differences and coverage limits. See [verification](PHASE_3_3D_VERIFICATION.json), [module ledger](REMAINING_VIEWS_MIGRATION_STATUS.md) and [compatibility inventory](COMPATIBILITY_INVENTORY.md).

Earlier checkpoints below are historical.

<!-- D checkpoint -->
## Phase 3.3C completed · 26 December 2026

Stay on main at f2ba7f0d. Preserve the unstaged work and all original evidence. Stop here. Phase 3.3D has not started and requires separate approval. No staging, commit, push or deployment.

React owns all 29 ERP routes and the shared import dialog. Vite excludes the corresponding 30 original scripts. Eight active LMS and library scripts and eight inactive scripts remain. Preserve the compatibility hosts and 43 TypeScript services. See the [module checkpoints](ERP_MIGRATION_STATUS.md), [report](PHASE_3_3C_REPORT.md) and [verification data](PHASE_3_3C_VERIFICATION.json).

Strict checking and production build passed. Local verification covered 101 regression cases, 178 utility comparisons, nine service groups, 28 shell and async checks, 41 component cases, targeted ERP checks and 85 role-route combinations. All 129 states matched baseline metadata. 556 of 893 image pairs matched byte for byte. The report details visual differences, untested actions and the pre-existing exam-result creation failure. No production access or changes to backend, rules, schema or CSS.

Earlier phase records below are historical. The current status above supersedes earlier stop points.

<!-- C checkpoint -->
# CampusOne UI migration checklist

## Phase 3.3B complete

### Runtime inventory before conversion

All rows depend on the unchanged index CSS cascade, including styles.css, erp-overrides.css, role, workspace and responsive rules, and the original inline styles. All start as LEGACY AND INTENTIONALLY PRESERVED until the checkpoints below supersede them. The shell itself is already active. The router owns history, session, guards and one notification subscription. Dashboards have no separate snapshot listeners. Preserve the existing service caches and date, error, loading and empty branches.

| Source and caller | Target and CSS families | Events, data and lifetime |
|---|---|---|
| src/ApplicationShell.tsx via main.tsx | AuthenticatedScreen, shared drawer, .main-layout, admin-shell, stu-shell | One store subscription, layout keyed to navigation, persistent legacy host for partial refreshes |
| src/routing/router.ts via shell | StaffSidebar, StudentSidebar, .sidebar, .stu-nav-* | role allowlist, workspace submenus, direct links, profile, logout, active route, desktop body class and mobile overlay |
| Same router | AdminHeader, AdminBreadcrumb, StudentHeader, StaffHeader, .admin-*, .stu-*, .navbar | authorized category and course search, Enter, Escape, document dismissal, profile, switching and logout. Existing notificationService cache, dropdown, markAsRead and related route |
| src/services/uiService.ts called by login, router, services and legacy modules | Shared overlays, .modal-*, .toast* | imperative open/close, custom footer, confirm, cancel, timeout and 300 ms exit. Legacy body HTML remains isolated. getSkeletonLoader is a string API without active callers |
| js/views/dashboardAdmin.js via dashboard and admin-category/* | AdminDashboard and categories, .admin-* | retry, category and module links. Student, faculty, subject, class, department sequential reads, notification counts, no active chart |
| js/views/dashboardFaculty.js via dashboard | FacultyDashboard, .stats-grid, facultyAttendanceChart | faculty, assignments, master schedule, class, subject, student and timetable services, attendance action. Chart.js after data, destroy on departure |
| js/views/dashboardLabAssistant.js via dashboard | LabAssistantDashboard, .stat-card and recent reports table | user reports, status and priority helpers, first five, module and logout actions |
| js/views/dashboardLibrarian.js via library-dashboard | LibrarianDashboard, .lib-* | LibraryService.getDashboardStats, placeholder then stats and conditional demo action. Do not execute seeder in tests |
| js/views/dashboardStudent.js via dashboard | StudentDashboard, ERP and LMS, .stu-* | profile, attendance, campus intelligence, library, exam, timetable, subjects and learning resources. Existing direct reads, parallel loads, retry, what-if, shortcuts, resource actions, notifications, UID reset and profile bridge |
| src/compatibility/LegacyViewHost.tsx | isolated #view-container | postRenderView, inactive subscription cleanup, stable content identity and chart disposal |
| js/components/logoComponent.js and qrScannerModal.js, js/views/librarian/libraryDashboardView.js | inactive scripts | no active shell or module caller found. Keep original globals for compatibility. No shared table or pagination controller exists. Module-specific markup remains legacy |

**Checkpoint 1** · Mapped runtime, callbacks, services, CSS and data dependencies. Phase 3.3A is active with 51 legacy view scripts.

Verification · Reviewed main, previous evidence, routes and active callers. No runtime changes yet.

Next · Extract layout elements, then convert navigation and shared UI before activating dashboards.

**Checkpoint 2** · Extracted src/ui/Layouts.tsx and DrawerOverlay from ApplicationShell.tsx. Layouts active. Legacy navigation and all 51 scripts still active as before.

Verification · Typecheck passed. Visual retest pending navigation.

Next · Replace sidebar, header, breadcrumb and dropdown templates.

**Checkpoint 3** · Sidebars.tsx, Icon.tsx and Layouts.tsx now render staff and student links, submenus and shared Lucide paths. LoginView uses the extracted icon. Existing routing allowlists retained.

Verification · Strict typecheck passed. Interaction and screenshot verification pending.

Next · Complete headers, drawer and notification integration.

**Checkpoint 4** · Headers.tsx, router.ts and LegacyViewHost.tsx now use React headers, search, profiles, breadcrumbs and notification items. Removed legacy navigation host. Dashboard scripts still active.

Verification · Strict typecheck passed. No new service subscription. Targeted foundation check pending.

Next · Run foundation in dev, then migrate shared dialogs and toasts.

**Checkpoint 5** · Added typed DashboardWidgets.tsx for the shared loading panel and lab statistics, and LegacyModalBody.tsx for module-supplied forms. Activation follows with consumers.

Verification · Checked native input, icon and existing service contracts. Browser coverage pending.

Next · Attach portals to the existing root, retaining synchronous UIService invocation.

**Checkpoint 6** · SharedOverlays portal in Overlays.tsx and main.tsx now implements UIService commands, confirmation callbacks and toast timers. Original typed service files unchanged. Dashboard conversion pending.

Verification · Typecheck passed. Pre-dashboard dev foundation passed all roles. 14 image pairs, 8 identical, maximum 0.2121%. Test output now under phase33b, previous phases retained. Modal tests pending.

Next · Migrate admin dashboard and category routes, then remaining role models and views.

**Checkpoint 7** · AdminDashboard.tsx, session.ts and RouteContent.tsx plus router, views.d.ts, Layouts, Vite and build31.mjs replace admin controller with session data and TSX category, welcome and statistics views. 50 legacy scripts.

Verification · Typecheck and admin startup/restore passed. Targeted desktop difference 0.1719%. Later immediate sign-out logged a denied student read. Investigate alongside final session run. Baseline preserved.

Next · Activate lab and library dashboards. Retain session-specific data and conditional library button.

**Checkpoint 8a** · LabAssistantDashboard.tsx active with ReportCard, DashboardLoading, original status counts and recent table. Updated route, runtime and build allowlists. 49 legacy scripts.

Verification · Strict typecheck passed. Screenshots and interactions pending.

Next · Activate librarian statistics and remove placeholder observer.

**Checkpoint 8b** · LibrarianDashboard.tsx active with one pending request, React statistics, zero-book action and original seeder invocation only on click. Removed legacy host observer. 48 legacy scripts.

Verification · Typecheck passed. Targeted staff captures in progress. No seeder invoked.

Next · Convert faculty schedule, chart and action controls.

**Checkpoint 8c** · Activated FacultyDashboard.tsx with existing service sequence, chart canvas ref and scoped cleanup. 47 legacy scripts. Student controller still loaded.

Verification · Typecheck passed, lab dev foundation passed. Librarian first run hit incomplete dev compile during faculty edits. Rechecking librarian and faculty.

Next · Finish student ERP/LMS model and functional components, then integrate and build.

**Checkpoint 8d** · StudentDashboard.tsx and StudentData.ts active for ERP and LMS, timetable, summary cards and actions. Vite and build31 omit all five previous dashboard tags. 46 legacy view scripts remain loaded. Admin and student globals expose data only.

Verification · Typecheck and build audit passed all 112 outputs. Lab, librarian and faculty foundation reruns passed, largest staff difference 0.2181%. Running complete development and preview checks. Original subjectAndIntelHtml is computed but never displayed, so no new panel added.

Next · Add component interaction, chart and compatibility tests. Run full baseline comparison with separate phase33b output.

**Checkpoint 9** · IN PROGRESS. Resumed after 8d. Found and retained components33b.cjs, verify33b.cjs, test runner changes and the admin banner spacing fix. Phase 3.3B results under tests/migration/node_modules/.runtime/results/phase33b.

Verification · 112 build outputs, 178 utilities, 52 suite cases, 35 checks, 14 stabilization, 18 shell and 10 updates passed. Both server probes passed separately. 14 offline pairs. Scan found five backup-only patterns. First complete post attempt blocked by competing preview lock before capture.

Next · Finish components, original collapsed and both admin foundation retests. Retry preview post alone, audit manifests and run verify33b.cjs.

**Checkpoint 9 lifecycle** · MIGRATED AND VERIFIED for the faculty chart. New component checks cover original labels and values, resize, identity, destruction and three remounts. Modal, toast, notification, lab and library checks passed.

Verification · Admin 11, faculty 7, lab 7, librarian 7. Student passed the ERP branch then read LMS totals before checking the end of timetable loading. Added explicit loading wait. Student rerun pending.

Next · Finish isolated comparisons, rerun only student components, full preview post, verify33b.cjs and documentation.

**Checkpoint 10** · Shared React layouts and legacy host verified in browser regressions. Preserved module form values, report charts, callbacks and route guards. Fixed the inline admin banner space and confirmed both foundation reruns. No CSS changes.

Verification · verify31 passed including all 35 browser checks and 14 stabilization cases. Student fixture reached the assignments module. Its render consumes params.lmsSection, so the new test now checks the selected tab and cleared parameter. Focused rerun pending.

Next · Finish active preview post sweep. Run CAMPUS_BASELINE_DATE=1 CAPTURE_ROLE=STUDENT CAMPUS_VITE=preview PHASE25=components bash tests/migration/run.sh browser and node tests/migration/verify33b.cjs. Reconcile evidence and final handoff.

**Checkpoint 11 audit** · Full sweep completed, no missing states or metadata differences. All 41 component cases passed including the student LMS and legacy module handoff. Component service counts now distinguished by route.

Verification · All 893 screenshots on disk. Dashboard read once across repeated visits. Initial aggregate check saw previous student manifest before rerun, repeating verifier only.

Next · Finalize pixel review, write PHASE_3_3B_VERIFICATION.json and complete report and status. No capture regeneration needed.

**Checkpoint 11 complete** · MIGRATED AND VERIFIED. Shared layouts, navigation, overlays and all dashboards active. 38 active and eight inactive legacy scripts remain. [Report](PHASE_3_3B_REPORT.md) · [Evidence](PHASE_3_3B_VERIFICATION.json)

Verification · All 101 prior cases passed (52 original suite cases, 35 browser checks, 14 stabilization cases), plus 178 utility comparisons, nine service groups, 18 shell checks, ten asynchronous update checks and 41 new component checks. Both Vite modes passed startup, restoration and role switching. Verified 85 role-route pairs in preview, including the nine administrator categories. The 43 typed services matched the earlier source and served hashes. 893 paired captures, 607 byte-identical. See report for differences and limits.

Next · Stop. No Phase 3.3C authorization. Preserve all unstaged files on main.

<!-- B -->

[Detailed inventory and history](UI_MIGRATION_STATUS.md) · Earlier checkpoints below are historical. Preserve unstaged work on main. No production access, deployment or work beyond 3.3B.


Started on clean main at f2ba7f0d5e9ad10aa4ff51c3f454ff729efc16d2. Preserve the Phase 2.6 reference, 3.1 utilities and 3.2 services. No deployment, Git changes or work beyond 3.3A.

## Phase 3.3A historical responsibilities

- index.html provides #app, SDK, loopback bootstrap, utility bridge, DataStore, services and ordered view scripts. The original mount was a DOMContentLoaded callback in js/app.js.
- FirebaseService owns initialization, Auth observer, persistence and profile resolution. authService owns login, password reset and logout. Keep pas_session_user and pams_current_user. UIService owns body-level modals and toasts.
- The shell owns auth rendering, title, role and workspace attributes, hash/history coordination, role allowlists, admin categories, menu actions and dismissal events. Preserve the distinct direct URL and navigateTo guards, special settings denial and librarian landing page.
- Student workspace state uses campusone_student_ws_pref in sessionStorage keyed to the UID, history.state, last routes, learning parameters and the attendance shortcut.
- Preserve the five dashboards, change-password form and all module controllers. Hosts supply #view-container before afterRender, maintain once-per-visit loaders, reset route subscriptions and timers, and initialize icons and charts. Headers, sidebars and breadcrumbs stay legacy until 3.3B. Preserve window.App for services, inline actions and synchronous navigation.
- Checklist order covers mapping, React bootstrap, login/auth, routing, workspaces, compatibility and verification. Coupled implementations can be staged together. All seven checkpoints are required.

## Checkpoint 1

Mapped the original shell, login, guards, 52 view files and cleanup ownership. Vite still runs the Phase 3.2 entry.

Verification · Inspected script order and callers. Working tree clean before documentation.

Next · Stage bootstrap and TSX login. Wire the typed router and isolated legacy hosts before activating the new entry.

## Checkpoint 2

Created src/main.tsx with one DOMContentLoaded mount in StrictMode. Activation waits for login, routing and hosts. Original Vite runtime remains runnable.

Verification · Oxc entry transform verified one root call and StrictMode. Full typecheck pending integration.

Next · Implement login with native validation and a submission lock, then wire auth and routing.

## Checkpoint 3

Created src/LoginView.tsx using native inputs, TSX, the installed Lucide paths, Phase 3.2 auth and an immediate submit lock. Old login stays inactive only once the bundle is wired.

Verification · Oxc transform and original login ID checks passed. Browser checks pending.

Next · Stage hash, session and workspace coordination with typed global contracts.

## Checkpoint 4

Staged src/routing/router.ts and src/compatibility/views.d.ts with one session subscription, typed hash navigation, menus and controller contracts.

Verification · VM allowed all baseline non-category route pairs and denied an unknown route for each role. Category checks await real controllers.

Next · Check workspace restoration and finalize the legacy hosts.

## Checkpoint 5

Ported UID-specific ERP/LMS state, shared routes, history stamps, attendance return and last learning parameters in router.ts.

Verification · VM passed initial ERP, LMS restoration, attendance and different UID reset. Browser back/forward pending.

Next · Activate the application and verify all routing, login and shell checks in isolated browsers.

## Checkpoint 6

Integrated ApplicationShell.tsx, LegacyViewHost.tsx, main.tsx and router.ts via vite.config.mts. React owns the root, login, branches and host elements. Phase 3.2 code is unchanged. Updated build31 and browser, suites and verification paths for separate runs.

Verification · Strict checking and production build passed. Vite now replaces js/app.js, omits the legacy login tag and retains the other scripts. Browser and visual tests pending.

Next · Check the dev shell with isolated Auth and Firestore, then run preview regression, workspace, route and visual verification.

## Checkpoint 7 in progress

Reconciled the working tree against checkpoint 6. ApplicationShell now connects after StrictMode effect replay and the router primes the existing session mirror. Added tests/migration/shell33a.cjs and verify33a.cjs. Vite entry and isolated hosts active. No changes outside Phase 3.3A.

Verification · All five dev dashboards, 52 original suite checks, 35 browser regressions, 178 utility cases, nine service groups, strict checking and 117 build outputs passed. Results under tests/migration/node_modules/.runtime/results/phase33a.

Next · Finish the in-flight stabilization and final preview foundation runs. Run the new shell checks, 85-route capture and loading detail. Verify against 893 reference images, review changed files and finish the handoff.

## Checkpoint 7 verification

Added shell33a.cjs, loading33a.cjs, updates33a.cjs and verify33a.cjs under tests/migration. Active Vite shell uses the new React entry. StrictMode startup, notification updates and late view commits have explicit ownership. A missing empty-library action in the first captures led to a scoped compatibility observer in LegacyViewHost.tsx. No seeder executed.

Verification · 101 regression checks, 18 dedicated shell cases, utilities, service checks and both foundation runs executed. Login matched 7/7. Initial and pending states compared in 14 extra pairs. First metadata comparison failed on the librarian dashboard. The correction typechecks but awaits production bundling and focused reruns.

Next · Let the original route sweep finish. Build the library fix. Run the updates tests, librarian foundation and post captures, npm preview and combined verification. Finish reports and audit.

## Checkpoint 7 focused retest

All 85 route pairs and the seven-size loading detail completed. Dev and preview now show the conditional librarian action after existing statistics load. Scoped host observer disconnects after delivery and on cleanup. Updated plan, rules and handoff to identify remaining legacy ownership.

Verification · Both librarian dashboard text counts now match 381. Standard npm dev and preview probes passed. Legacy scan returned only the five untouched backup findings. Live notification tests and replacement librarian captures in progress.

Next · Finish updates and librarian post checks, run verify33a.cjs, review largest image differences and finalize the audit. Do not repeat the completed route sweep.

## Checkpoint 7 complete

All approved steps are verified. Three supplemental comparisons after resize confirmed matching layout with small residual differences in the logo and a tab label. The librarian action and real-time updates passed focused reruns. [Report](PHASE_3_3A_REPORT.md) lists every file and limit. [Verification](PHASE_3_3A_VERIFICATION.json) records all paired image hashes, 85 route pairs, role and workflow checks. Full legacy removal is deferred. Only the login UI has moved among the 52 view scripts. Do not begin 3.3B without separate approval.
