# CampusOne migration plan

[Rules](MIGRATION_RULES.md) · [Inventory and status](MIGRATION_STATUS.md) · [Baseline evidence](BASELINE_REPORT.md) · [Resume](SESSION_HANDOFF.md)

## Corrected reference after Phase 2.6

Stay on main, explicitly authorized without a new branch. The current authorization ends with Phase 3.4. The [foundation report](PHASE_3_1_REPORT.md) covers the initial conversion. The [service inventory](SERVICE_MIGRATION_STATUS.md) tracks the TypeScript runtime and deferred work. Follow the [UI checklist](UI_MIGRATION_STATUS.md). Further UI work requires fresh approval. Compare each future unit against [Phase 2.6 evidence](baseline-post-stabilization/) and the current vanilla sources, using [stabilization report](STABILIZATION_REPORT.md) for differences and exceptions. Keep Phase 2 and 2.5 evidence for investigation only.

In particular, verify student-only attendance across email and UID records, one load per visit for quiz, leave and academic controllers, refresh and subscription cleanup, resolved report data and both CSV downloads, assigned laboratory navigation, reachable dialogs and local table scrolling. Recheck all six formerly unstable route pairs. Preserve scoped quiz queries and immutable submissions, the uninitialized balance state, persistent academic records and linked-record checks. Include the new emulator cases in later verification.

## Scope and architecture over cda9405

CampusOne is Poornima's role-based education ERP and LMS. The goal is an in-place frontend stack conversion with unchanged behavior, pixels, URLs, Firebase data and backend protocols. The latest approval ends with the Phase 3.1 foundation. The implementation order below is subject to the four boundaries in the latest brief.

The repository has a single operational HTML entry document. The standalone mobile UI reference is a second, independent document. Preserve its direct URL and embedded artwork. The live shell uses 105 ordered local classic scripts from 106 JS files under js/, plus 11 remote scripts. There are 44 service files, 52 view files including eight librarian variants, three utilities, two components, three configuration files, one existing mock dataset and one application controller. Counting the entry, four CSS files and messaging worker gives 112 frontend files, including dormant sources. Keep the old backup tree outside the conversion.

The entry initializes configuration, loopback overrides, helpers, existing datasets, DataStore, services and views before App.init on DOMContentLoaded. App renders HTML strings, replaces the shell or view container, populates Lucide icons and runs postRenderView. Global state outlives many navigations. App also owns history, dropdowns, key handling, account switching, window title and scoped cleanup. Views also perform direct Firestore access, including DashboardStudent, DigitalLearningView, its lab variant, LibraryView and ChangePasswordView.

Five portal roles use three shell designs, five dashboard controllers and two student workspaces. The 40 distinct menu IDs and 42 dispatch IDs have a union of 42. Nine admin category slugs add distinct hash destinations. Login is separate. This inventory includes disconnections and does not imply 51 working screens. See the baseline for measured reachability.

## Target and packaging

Use functional React with TSX, strict TypeScript and Vite. Mount once at the existing #app. Preserve existing element hierarchy, role and workspace attributes, IDs, names, styles and class ordering. Keep hash navigation and existing history semantics with typed route functions. Preserve browser storage and observable singleton state. Move imperative work to event handlers or scoped effects with cleanup. Use refs for third-party DOM integrations. Temporary compatibility globals can bridge mixed modules while conversion is underway. Complete the React conversion of each view before retiring its original. No permanent HTML-string wrapper.

Proposed layout, building on the existing project root

```
index.html                    original document and module entry
package.json, package-lock.json, tsconfig.json, vite.config.mts
src/main.tsx, src/App.tsx
src/config/, src/types/, src/utils/, src/services/, src/mock/
src/routing/{routes,navigation,routeGuards}.ts
src/layouts/{AdminLayout,StudentLayout,MainLayout}.tsx
src/components/, src/views/, src/views/librarian/
css/, assets/                 original selectors and public paths
firebase-messaging-sw.js      preserve root registration URL and scope
tests/                        original suites and isolated regression tooling
migration-docs/               persistent records
```

Use matched stable react and react-dom releases, compatible @types/react, @types/react-dom, TypeScript, Vite, @vitejs/plugin-react and Node declarations as required. Phase 3.1 locks the verified versions in the root npm manifest and lockfile for Node 22.22.1. Provide npm install, npm run dev, build, preview and typecheck. Keep test dependencies isolated. No extra router, UI toolkit, state library or backend service is needed at present.

Retain Firebase 10.8.1 Compat App, Auth, Firestore, Storage, Functions and Messaging scripts. Retain Inter, Lucide, Chart.js, SheetJS 0.18.5, html2pdf.js 0.10.1 and docx 8.2.3, including integrity metadata. Preserve styles.css → erp-overrides.css → admin-portal.css → student-portal.css and all eight assets. Keep the reference document and public service worker reachable in production output. Avoid publishing unrelated project files. No Hosting block exists in firebase.json. Report any required hosting changes for manual decision.

## Phase 3 boundaries

- **3.1 completed** covers toolchain, shared types, standalone utilities and transitional compatibility. The legacy shell retains DOM ownership. The three typed utilities run in dev and preview.
- **3.2 completed** for all 43 active services. Preserve the ordered Vite classic scripts, Firebase Compat, session handling and view globals until their last callers move. See [service verification](PHASE_3_2_REPORT.md). Keep the unloaded student seeder inactive.
- **3.3A** covers the React root, login, session-driven shell, hash routing, navigation and ERP/LMS coordination. Keep the temporary legacy navigation and content hosts until their consumers migrate.
- **3.3B** replaces the temporary navigation hosts and five dashboard scripts with src/ui and src/dashboards. Shared overlays use a portal. Legacy modules and modal bodies retain isolated hosts.
- **3.3C completed** for 29 ERP routes and the shared import dialog. See the [ERP report](PHASE_3_3C_REPORT.md) and [module inventory](ERP_MIGRATION_STATUS.md).
- **3.3D completed** for LMS modules, library, remaining views and UI verification. See the [remaining view ledger](REMAINING_VIEWS_MIGRATION_STATUS.md) and [compatibility inventory](COMPATIBILITY_INVENTORY.md).
- **3.4 completed** for integration checks, removal of obsolete compatibility paths and the technology audit. See [checkpoints](PHASE_3_4_STATUS.md) and [inventory](FINAL_MIGRATION_INVENTORY.md). Phase 4 is separate and requires approval.

## Original implementation sequence

The sequence below groups work by feature. Split each group along the phase boundaries above. The original dataset and services remain untouched in 3.1.

1. Configure strict frontend toolchain and original public paths. Verify unchanged shell assets and a clean build.
2. Convert shared types, configurations, validation, attendance calculator, QR helpers, existing dataset and DataStore. Preserve synchronous and async API differences.
3. Convert Firebase initialization, authentication, authorization, scoped subscriptions, push and notification services. Verify single initialization, reset, login, first-login change, restoration and logout.
4. Migrate hash parsing, role menus, category slugs, student workspace and history restoration, three layouts, modals, confirmations, badges and shared components.
5. Migrate dashboards for admin, faculty, student ERP and LMS, lab assistant and librarian. Preserve conditional loading, request order and chart lifecycles.
6. Convert departments, subjects, classes, assignment mirrors, students, staff, admins, spreadsheet workflows, provisioning and controlled semester promotion.
7. Convert holidays, calendar, timetable, exceptions, attendance history and marking, Campus Intelligence and digital IDs. Compare printed and exported documents.
8. Convert LMS resource variants, review progress, lab resources and quizzes independently. Preserve protected answers, submission IDs, eligibility and deadline behavior.
9. Convert examination periods, forms, approvals, tickets and protected schedules, results, grades and audit history.
10. Convert faculty leave, approvals and administration, assigned laboratory detail and lab reports, library administration and student circulation history.
11. Finish reports, exports, profile, settings and remaining dormant implementations. Preserve disconnected status without activating features.
12. Complete visual, interaction, role, emulator and technical regression checks. Audit mappings and diff. Only retire files whose replacements have passed verification. Preserve unverified sources. Prepare all final deliverables required by the master prompt.

For each unit read the complete original, trace callers and side effects, record its mapping, convert, compare with the baseline, run type checks and applicable tests, then update status. Record regressions separately from baseline defects. Pause before changing any pre-existing behavior.

## Risks and controls

| Risk | Required control |
|---|---|
| Script order, inline events and mutable globals | Inventory module-level initialization, event cancellation, retained selection, filters, sort order and reset behavior before replacing globals. |
| Firebase auth callbacks and optimistic session restoration | Preserve the primary app, secondary provisioning app, nonblocking legacy profile synchronization, logout ordering and role-specific password flags. Count operations during rerenders. |
| Snapshot ownership and asynchronous races | Preserve session, workspace and view scopes plus service-owned callbacks. Track stale generations, timers, cameras, charts and listeners on route change and logout. Never initiate writes from a render. |
| Local and remote data mixed together | Preserve legacy synchronous reads and fallback rules, pagination cursors, cache TTLs, server timestamps, query order, batch boundaries, retries and transactions. |
| UI and dates | Compare all seven sizes, breakpoint edges, role CSS, modal overlays, animation, typography and print output. Keep IST, date-only and local browser calculations distinct. |
| Existing faulty or incomplete paths | Keep original fixtures and error evidence. Never enable dormant routes, add features, repair unrelated bugs or reproduce uncontrolled loops in automated testing. Escalate a required behavior change first. |
| VM suites read original scripts | Preserve original assertions and isolated browser globals. Use the adapter plan in BASELINE_REPORT.md. Ensure tests consume the converted module before counting them as migration evidence. |
| External integrations | Deny production egress for automation. No live Storage, push, Calendar, account provisioning or external Worker requests. Preserve deployed contracts and the Spark constraint. |

Local development should prefer port 5173. Allow only the user's chosen ngrok hostname through explicit Vite host settings for dev and preview. Retain CORS protections. The user handles any required Firebase authorized-domain entries, ngrok, deployment and Git actions. Never enable loopback emulators through a public tunnel.
