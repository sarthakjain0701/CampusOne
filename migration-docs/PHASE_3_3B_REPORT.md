# CampusOne Phase 3.3B

[Verification data](PHASE_3_3B_VERIFICATION.json) · [Inventory and checkpoint history](UI_MIGRATION_STATUS.md) · [Stabilized reference](baseline-post-stabilization/)

## Results and readiness

All 101 prior cases passed (52 original suite cases, 35 browser checks, 14 stabilization cases), plus 178 utility comparisons, nine service groups, 18 shell checks, ten asynchronous update checks and 41 new component checks. Both Vite modes passed startup, restoration and role switching. Verified 85 role-route pairs in preview, including the nine administrator categories. The 43 typed services matched the earlier source and served hashes. The earlier verifier also compared 98 overlapping captures. The scan found five existing patterns in the untouched backup directory.

All 129 states matched the prior metadata. Paired all 893 images at seven viewport sizes where available, including 42 dashboard captures. 607 were byte-identical and 652 had no pixel above the original threshold. 7 of seven login images were byte-identical. In a separate 14-pair offline bootstrap and pending-login check, 13 were identical. A separate collapsed faculty comparison differed on 0.1698% of pixels, concentrated on the notification button that retained hover and focus after interaction.

The first desktop admin comparison exposed a missing space between adjacent inline elements. Restoring the space in AdminDashboard.tsx fixed the institution label position and text length. Both admin foundation runs were repeated. Earlier unaffected tests were retained. An interim dev compile and competing preview process interrupted two early runs. Both were resolved before the final captures. The component test waits for timetable completion and verifies the assignments tab after the legacy view consumes its parameter.

### Visual findings

286 pairs differed in bytes. Among these, 45 had no pixel exceeding the channel threshold. The largest difference was 6.9395% on faculty/balance-current-1440x900.jpg. The first screen showed a horizontal offset at the transitioning sidebar. Generated reports had a small vertical offset. The administrator category capture showed a hovered card with a raised border at tablet width. Record ordering, reference dates, pointer position, focus and animation timing can affect snapshots. The per-file results retain all differences.

Compared five high-variance states again with the preserved application and the React build on the same date after allowing resize transitions to settle. Attendance history, generated reports and the admin dashboard matched byte for byte. System Administration differed on 224 pixels (0.0285%) and leave balance on 79 pixels (0.0061%). The larger layout shifts did not persist. No confirmed visual regression remains. Exact causes of the residual pixels and every other nonidentical pair were not individually established. The tests establish parity for the checked content and interactions, with the visual limits above.

Ready for Phase 3.3C review, pending separate authorization. Work remains unstaged on main. No deployment, commit, push or backend edits.

## Runtime and ownership

The existing StrictMode React root in src/main.tsx now renders the shared overlays alongside ApplicationShell. Vite still serves the compiled app at js/app.js. The original static entry and its scripts remain intact. The five dashboard tags are excluded from both Vite modes. The build audit checks the resulting HTML, script order and 112 outputs. The earlier 43 TypeScript service files are unchanged.

| Original implementation | Active implementation | Scope |
|---|---|---|
| js/app.js and Phase 3.3A temporary navigation | src/ApplicationShell.tsx, src/ui/Layouts.tsx, Sidebars.tsx, Headers.tsx and src/routing/router.ts | Three role layouts, drawer, overlay, links and submenus, workspace switch, search results, profile, notification dropdown, dismissal and breadcrumbs. Existing role checks and history remain in the router |
| LoginView icons and repeated Lucide markup | src/ui/Icon.tsx and src/LoginView.tsx | Same loaded paths and emblem fallback. The global icon pass cannot replace React SVG children |
| UIService commands | src/ui/Overlays.tsx and src/compatibility/LegacyModalBody.tsx | React portal with one backdrop, immediate form access, footer callbacks, confirmation, cancellation, toast ordering, timeout and exit. Preserve original click and keyboard behavior. No new backdrop dismissal, focus trap or Escape behavior for the shared modal |
| js/views/dashboardAdmin.js | src/dashboards/AdminDashboard.tsx | Welcome banner, six live counts, retries, authorized modules and nine category routes |
| js/views/dashboardFaculty.js | src/dashboards/FacultyDashboard.tsx | Existing sequential loads, class schedule, shortcuts and Chart.js bar chart. Keeps original illustrative data and settings. Canvas ref and effect cleanup prevent stale chart reuse |
| js/views/dashboardLabAssistant.js | src/dashboards/LabAssistantDashboard.tsx and src/ui/DashboardWidgets.tsx | Report counts, hover behavior, recent five, status formatting and empty table. Shares loading UI with faculty |
| js/views/dashboardLibrarian.js | src/dashboards/LibrarianDashboard.tsx | Statistics, skeletons and conditional action. The former placeholder observer is gone. The demo action was never invoked |
| js/views/dashboardStudent.js | src/dashboards/StudentDashboard.tsx and StudentData.ts | ERP attendance, exams, fees availability, library and notices. LMS classes, resources, deadlines, progress, timetable and shortcuts. Shared summary cards. Direct reads retain filters and fallback order |

RouteContent.tsx selects a React dashboard after authorization or delegates a module to src/compatibility/LegacyViewHost.tsx. The existing route cleanup still runs on a committed visit. The session.ts hook defers loading until mount, cancels development replays and leaves prior dashboard data available across visits. Retired models cannot refresh the next account. Student workspace loads share the original profile resolution. The old controller computed subject analytics without ever inserting that panel in its output. The calculations remain, with no newly visible simulator.

The notification service retains the original scoped subscription and read receipt logic. Navigation uses already loaded data. Existing body HTML passed to UIService.openModal stays in its own childless React host. Native module inputs retain their values through toast and header updates. The skeleton string API, standalone logo helper and QR scanner have no active callers. No shared interactive table or pagination controller was found. Module-specific forms, tables, notification center and modals remain legacy.

## Compatibility and inventory

Of the 51 loaded legacy view scripts after 3.3A, five are now reference-only in Vite and 46 remain loaded. The JSON lists each path. 38 are reachable including the bulk import helper and library placeholders. The eight inactive scripts are attendanceAssignmentsView.js (no allowed menu route) and seven alternate librarian controllers under js/views/librarian other than librarySettingsView.js. No views partially converted or blocked. Login was already reference-only. No ERP or LMS module was migrated.

Keep the App API, module hooks, UIService signatures, HTML hosts and DashboardStudent profile sharing for the remaining module migrations. DashboardAdmin provides category metadata and test diagnostics. Neither global exposes legacy rendering. Retire bridges only after callers migrate and final cleanup is approved. No work beyond 3.3B is authorized.

## Verification procedure

All browser workflows use the isolated demo-campusone project, local Auth and Firestore emulators and the loopback time endpoint. Browser routing uses cached public assets, blocks other networks, service workers and WebSockets, and checks the project ID before login. Disposable role, academic and notification records exist only in the emulator. The extra component suite holds one initial read per role, tests a controlled failed admin read and retry, and uses three student attendance records, a timetable slot and three LMS resources. The main sweep uses the original fixtures. Run from the repository root with the cached tools described in SESSION_HANDOFF.md. Run server probes individually on loopback and stop each before starting another Vite process.

```bash
npm run typecheck
npm run build
node tests/migration/build31.mjs
node tests/migration/utilities.cjs
npm run dev -- --host 127.0.0.1
npm run preview -- --host 127.0.0.1
CAMPUS_VITE=preview bash tests/migration/run.sh suites
CAMPUS_BASELINE_DATE=1 CAMPUS_VITE=dev PHASE25=foundation bash tests/migration/run.sh browser
CAMPUS_BASELINE_DATE=1 CAMPUS_VITE=preview PHASE25=foundation bash tests/migration/run.sh browser
for suite in shell updates checks stabilize
do
  CAMPUS_VITE=preview PHASE25="$suite" bash tests/migration/run.sh browser
done
CAMPUS_BASELINE_DATE=1 CAMPUS_VITE=preview PHASE25=components bash tests/migration/run.sh browser
CAMPUS_BASELINE_DATE=1 PHASE25=collapsed bash tests/migration/run.sh browser
CAMPUS_BASELINE_DATE=1 CAMPUS_VITE=preview PHASE25=post BASELINE_EXTRA=2 bash tests/migration/run.sh browser
CAMPUS_BASELINE_DATE=1 CAMPUS_VITE=preview PHASE25=post bash tests/migration/run.sh browser
node tests/migration/loading33a.cjs
PHASE25=settled bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=settled bash tests/migration/run.sh browser
d=tests/migration/node_modules/.runtime/results/phase33b
node tests/migration/compare.cjs "$d/vite-preview/settled" "$d/original/settled"
node tests/migration/verify33b.cjs
modern-web-guidance legacy-scan . --json
```

Use CAPTURE_ROLE for focused foundation, component or post rechecks after the full manifests exist. The main post sweep uses three isolated browser contexts. Vite captures wait 300 ms after resizing. Screenshots, manifests and intermediate tests are separate in tests/migration/node_modules/.runtime/results/phase33b. The verifier checks reference and candidate hashes and compares decoded pixels using the existing per-channel delta of 16. No baseline regeneration, masks or exemptions for dynamic pixels.

## Scope limits

Chromium viewport resizing does not establish physical-device or cross-engine behavior. Real mail delivery, push, Storage, third-party integrations, production indexes, external Workers, real accounts and the library seeder were not exercised. Listener keys, chart disposal and DOM cleanup were checked in targeted flows. No exhaustive heap leak analysis. Existing asynchronous exam-result behavior remains out of scope. A focused early admin test logged a denied read around immediate logout, consistent with the previous pending-read limitation. The complete foundation and corrected admin runs finished without that error. The normal bad-password and missing quiz diagnostics and the intentional test failure remain visible in evidence.

## File audit relative to the resumed tree

- Created src/ui/{Layouts,Headers,Sidebars,Icon,DashboardWidgets,Overlays}.tsx, src/dashboards/{RouteContent,AdminDashboard,FacultyDashboard,LabAssistantDashboard,LibrarianDashboard,StudentDashboard}.tsx, src/dashboards/{session,StudentData}.ts and src/compatibility/LegacyModalBody.tsx.
- Updated src/{main,ApplicationShell,LoginView}.tsx, src/routing/router.ts, src/compatibility/{LegacyViewHost.tsx,views.d.ts} and vite.config.mts.
- Created tests/migration/{components33b,verify33b}.cjs. Updated browser.cjs, build31.mjs, suites.cjs, loading33a.cjs, verify31.cjs and verify33a.cjs in that directory. Retained the earlier uncommitted foundation, shell and update tests.
- Added this report and the verification JSON. Updated MIGRATION_RULES, MIGRATION_PLAN, UI_MIGRATION_STATUS, MIGRATION_STATUS and SESSION_HANDOFF. No unexpected changes to protected files or earlier evidence.
