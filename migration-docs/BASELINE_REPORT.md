# CampusOne migration baseline

## Phase 2.6 reference

Use the current vanilla sources on main and [Phase 2.6 evidence](baseline-post-stabilization/). Read the [stabilization report](STABILIZATION_REPORT.md) for the 52 original tests, 35 previous checks, 14 stabilization checks and remaining boundaries. The [comparison](baseline-post-stabilization/comparison.json) pairs the Phase 2.5 captures and adds four states at seven viewport sizes. The two earlier sets and their reports remain historical. Stop until explicit approval.

## Historical Phase 2.5 reference

The earlier reference was [baseline-post-fixes](baseline-post-fixes/). The user explicitly authorized main without another branch. Phase 3 still requires new approval. The [bug fix report](BUG_FIX_REPORT.md) explains all six authorized changes and the remaining exceptions. The Phase 2 captures below are preserved for comparison only. The historical instructions to preserve a disconnected Laboratory, report exception, student roster errors, render loops or clipped controls no longer apply.

The [unchanged suites](baseline-post-fixes/suites.json) passed 52/52. New checks passed 34/35. All nine lifecycle checks and six direct hash reloads passed. One independent student quiz data access assertion failed at the quizSubmissions read rule. The original sparse faculty leave fixture also exposes a missing-balance denial. See [faculty checks](baseline-post-fixes/FACULTY-checks.json) for a successful own-balance case. Do not use either denial as proof of a successful workflow.

**865 JPEGs across 125 states.** The captured destinations increased from 46 to 50 because four existing quiz and leave hashes now settle for six role/route combinations. The 85 expected combinations all have seven sizes. Twelve states were added, including the six formerly unstable combinations, populated attendance, assigned laboratory, leave with a balance and three reports. Other additions extend menus and dialogs to more sizes. Only the mobile sidebar and student settings denial retain two sizes.

| Role | States | Images | Additional checks |
|---|---:|---:|---|
| [Admin and login](baseline-post-fixes/ADMIN.json) including [loading](baseline-post-fixes/ADMIN-details.json) | 56 | 392 | [15 passed](baseline-post-fixes/ADMIN-checks.json) |
| [Faculty](baseline-post-fixes/FACULTY.json) | 16 | 112 | [11 passed](baseline-post-fixes/FACULTY-checks.json) |
| [Student ERP and LMS](baseline-post-fixes/STUDENT.json) | 28 | 186 | [4 passed, 1 failed](baseline-post-fixes/STUDENT-checks.json) |
| [Lab assistant](baseline-post-fixes/LAB_ASSISTANT.json) | 10 | 70 | [2 passed](baseline-post-fixes/LAB_ASSISTANT-checks.json) |
| [Librarian](baseline-post-fixes/LIBRARIAN.json) | 15 | 105 | [2 passed](baseline-post-fixes/LIBRARIAN-checks.json) |

| Viewport | 1920 × 1080 | 1440 × 900 | 1366 × 768 | 1024 × 768 | 768 × 1024 | 390 × 844 | 360 × 800 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Images | 123 | 124 | 123 | 123 | 123 | 125 | 124 |

### Differences and verification limits

The [comparison manifest](baseline-post-fixes/comparison.json) pairs every original JPEG by role, state and size and lists the 174 additions. It records byte identity and, for different files, the number and percentage of pixels whose absolute change in any RGB channel exceeds 16 out of 255. Of 691 pairs, 302 are byte-identical, including all five 1440 × 900 dashboard pages. Of the 389 different files, 126 have fewer than 1% of pixels over that threshold. This is a diagnostic measure. It cannot establish functional equivalence. See [browser and asset digests](baseline-post-fixes/browser.json) and [rerun instructions](SESSION_HANDOFF.md).

- The intended differences are the scoped student row and read-only guidance, stable quiz/leave and academic views, resolved report filters and validation or results, real Laboratory states, and responsive shell, control, table and modal layouts. The 1366 px faculty attendance history action now fits. The navigation destinations, typography, branding and business calculations are unchanged.
- Original probes were cut off before they could show student quiz and faculty balance errors. Their now-visible messages are recorded separately from the render correction. The additional report states use a two-student fixture and center the result table. The main route uses the same sparse data as Phase 2.
- Test timing can affect chart animation, transitions, hover borders, focus, loading indicators, toasts, scroll position and the UAT badge. A Phase 2 drawer interaction switched to desktop width before closing, triggering a collapsed desktop sidebar for part of the original student run. The corrected runner closes on mobile and checks desktop state. The separate Phase 2 LMS section run already used a fresh expanded sidebar. Do not copy harness timing or sidebar artifacts into the application.
- Across the original 113 states, route, workspace, visible text length, table and chart counts, document form count and status flags matched in 108. The differences were student mark-attendance, admin reports before and after Generate, Laboratory and the transient students-loading state. The loading frame has the same text and table but a different document-wide form count. The faculty notification screenshot at 1440 × 900 has a different dashboard chart width after resizing, while the initial desktop dashboard matches exactly. The first department modal capture differs during the transition from the original rapid refreshes. These capture differences are not additional UI requirements.
- Geometry checks examine visible elements against the viewport with a one-pixel tolerance, excluding off-screen closed navigation, decoration and deliberate local scroll regions. All retained post-fix checks returned no flagged overflow. Screenshot review sampled desktop, tablet and phone layouts. No physical-device, print, full-page, live-data or exhaustive manual pixel review was performed. Sparse fixtures can display existing missing values such as an undefined HOD. Retain the original verification gaps unless specifically resolved above.

## Archived Phase 2 report

Captured on 24 December 2026 against main at cda9405. This report concerns the original frontend. No target build or visual comparison exists. See [status](MIGRATION_STATUS.md), [reproduction](SESSION_HANDOFF.md) and the [file manifest](FILES.txt).

## Automated suites

The three existing Node entry scripts ran unchanged in one fresh demo-campusone emulator session. Each suite exited 0. Counts are executable test blocks. A block may cover multiple numbered scenarios or assertions. Helpers for seeding and serving local UAT are excluded from suite counts.

| Original script under tests/ | Total | Pass | Fail | Skip | Blocked |
|---|---:|---:|---:|---:|---:|
| phase_b_emulator_and_unit_tests.mjs | 19 | 19 | 0 | 0 | 0 |
| req5_quiz_emulator_and_unit_tests.mjs | 21 | 21 | 0 | 0 | 0 |
| faculty_leave_emulator_tests.mjs | 12 | 12 | 0 | 0 | 0 |
| **Total** | **52** | **52** | **0** | **0** | **0** |

[Suite evidence](baseline/suites.json) contains exact test names, counts and exit codes. Tests use Firestore REST, Node VM contexts, local fixtures and mocked external interfaces. Their passing results coexist with the browser issues below. Browser probes are separate observations and do not contribute to the 52 passes.

## Safety and reproducibility

- The sandbox denied socket creation. Authorized local execution used the existing Firebase CLI with an explicit demo project, Auth 9099, Firestore 8080 and only those two emulators. The CLI detected demo mode. No deployment, import of production data, schema operation or production service write was made.
- Reviewed the original tests' network paths. The Node guard requires demo-campusone and exact loopback emulator hosts, allows only the demo Firestore documents URL for test fetch calls and rejects redirects. The existing local Worker runs on 127.0.0.1 port 8787 with the same guard. The browser allows its GET time endpoint only. It lacks the quiz submission route. No live Worker secrets or endpoints were used.
- Browser sessions used headless Google Chrome 159.0.8154.112 with the cached Playwright runtime, a loopback static server at port 52749, ?uat=1, Asia/Kolkata, en-US and fresh browser contexts. A public-asset-only download step cached 20 CDN resources without user data. Browser requests were intercepted, allowing project static resources, cached exact GET URLs, primary Auth emulator, local demo Firestore and local time only. External DNS resolution and browser service workers were blocked. See [initial](baseline/browser.json), [supplement](baseline/browser-additional.json) and [detail](baseline/browser-details.json) asset digests.
- Browser fixtures created five synthetic local Auth accounts with ephemeral credentials, corresponding demo profiles, one department, one class and one subject. No real user session was imported. Existing bundled sample data remains part of the original app. No passwords were captured in screenshots. No traces, cookies, raw requests or database exports are included.
- Secondary Firebase Auth is initialized separately in the original provisioning service and has no explicit emulator connection. Browser creation, password reset and activation were excluded. The original provisioning suite uses controlled doubles. The Storage service can call the SDK independently, with no configured Storage emulator. Upload forms were opened without submitting. No binary transfers, push registrations, real Calendar calls, seed buttons, reference migrations, promotions or holiday reconciliation were executed against external services.
- Initial harness attempts encountered a Chrome temporary socket path limit and a loopback permission rejection for a synthetic document origin. A shorter project-local temp path and actual loopback HTTP resolved them. Browser protections stayed enabled. A first librarian pass left a custom Add Book overlay open. The entire role was recaptured with explicit dismissal. These are harness conditions. Firebase CLI also printed a Node punycode deprecation warning. All emulator runs shut down.

## Visual evidence

**691 JPEG viewport captures across 113 role and UI states.** The 93 states with seven sizes include every captured base route. Another 20 states use two viewports. These are viewport screenshots after resizing a desktop Chromium context. They do not guarantee physical-device, below-fold, print, animation or touch equivalence. Images include the existing loopback UAT banner. Compare with the same banner enabled and account for live dates, generated IDs and CDN version drift. Stored SHA-256 values verify file integrity only.

| Width × height | Images |
|---|---:|
| 1920 × 1080 | 93 |
| 1440 × 900 | 112 |
| 1366 × 768 | 93 |
| 1024 × 768 | 93 |
| 768 × 1024 | 93 |
| 390 × 844 | 113 |
| 360 × 800 | 94 |

| Role | States | Images | Evidence |
|---|---:|---:|---|
| Admin, including signed-out login | 51 | 292 | [Main](baseline/ADMIN.json), [additional](baseline/ADMIN-additional.json), [details](baseline/ADMIN-details.json) |
| Faculty | 12 | 79 | [Main](baseline/FACULTY.json), [probes](baseline/FACULTY-additional.json) |
| Student ERP and LMS | 26 | 162 | [Main](baseline/STUDENT.json), [additional](baseline/STUDENT-additional.json) |
| Lab assistant | 9 | 58 | [Main](baseline/LAB_ASSISTANT.json) |
| Librarian | 15 | 100 | [Main](baseline/LIBRARIAN.json) |

[Login](baseline/admin/login-1440x900.jpg) · [Admin](baseline/admin/dashboard-1440x900.jpg) · [Faculty chart](baseline/faculty/dashboard-1440x900.jpg) · [Student ERP](baseline/student/dashboard-1440x900.jpg) · [Student LMS](baseline/student/dashboard-lms-390x844.jpg) · [Lab assistant](baseline/lab_assistant/dashboard-1440x900.jpg) · [Library](baseline/librarian/library-dashboard-1440x900.jpg) · [Loading](baseline/admin/students-loading-1440x900.jpg)

There were 85 distinct role and route pairs in the authorized navigation matrix, including category pages, change-password and the student marking exception. Of these, 79 pairs have viewport evidence across 46 distinct destinations. This includes empty, denied, placeholder and missing-page states. Six pairs across four URLs hit the observation limit. The deprecated attendance-assignments renderer is excluded from the authorized matrix. Login has a separate capture.

### Route matrix

**ADMIN**

[dashboard](baseline/admin/dashboard-1440x900.jpg), [mark-attendance](baseline/admin/mark-attendance-1440x900.jpg), [attendance-history](baseline/admin/attendance-history-1440x900.jpg), [admin-lab-reports](baseline/admin/admin-lab-reports-1440x900.jpg), [digital-learning](baseline/admin/digital-learning-1440x900.jpg), `quizzes` (bounded probe only), `admin-leave-management` (bounded probe only), [timetable](baseline/admin/timetable-1440x900.jpg), [exam-results](baseline/admin/exam-results-1440x900.jpg), [mid-term-marks](baseline/admin/mid-term-marks-1440x900.jpg), [holiday-calendar](baseline/admin/holiday-calendar-1440x900.jpg), [digital-id](baseline/admin/digital-id-1440x900.jpg), [exam-form-management](baseline/admin/exam-form-management-1440x900.jpg), [students](baseline/admin/students-1440x900.jpg), [faculty](baseline/admin/faculty-1440x900.jpg), [admin-management](baseline/admin/admin-management-1440x900.jpg), [departments](baseline/admin/departments-1440x900.jpg), [subjects](baseline/admin/subjects-1440x900.jpg), [classes](baseline/admin/classes-1440x900.jpg), [assignments](baseline/admin/assignments-1440x900.jpg), [reports](baseline/admin/reports-1440x900.jpg), [notifications](baseline/admin/notifications-1440x900.jpg), [profile](baseline/admin/profile-1440x900.jpg), [settings](baseline/admin/settings-1440x900.jpg), [change-password](baseline/admin/change-password-1440x900.jpg), [admin-category/student-management](baseline/admin/admin-category-student-management-1440x900.jpg), [admin-category/faculty-management](baseline/admin/admin-category-faculty-management-1440x900.jpg), [admin-category/academic-management](baseline/admin/admin-category-academic-management-1440x900.jpg), [admin-category/attendance](baseline/admin/admin-category-attendance-1440x900.jpg), [admin-category/examination](baseline/admin/admin-category-examination-1440x900.jpg), [admin-category/digital-learning](baseline/admin/admin-category-digital-learning-1440x900.jpg), [admin-category/reports-analytics](baseline/admin/admin-category-reports-analytics-1440x900.jpg), [admin-category/campus-operations](baseline/admin/admin-category-campus-operations-1440x900.jpg), [admin-category/system-administration](baseline/admin/admin-category-system-administration-1440x900.jpg).

**FACULTY**

[dashboard](baseline/faculty/dashboard-1440x900.jpg), [mark-attendance](baseline/faculty/mark-attendance-1440x900.jpg), [attendance-history](baseline/faculty/attendance-history-1440x900.jpg), [digital-learning](baseline/faculty/digital-learning-1440x900.jpg), `quizzes` (bounded probe only), `leave-management` (bounded probe only), `leave-approvals` (bounded probe only), [timetable](baseline/faculty/timetable-1440x900.jpg), [mid-term-marks](baseline/faculty/mid-term-marks-1440x900.jpg), [holiday-calendar](baseline/faculty/holiday-calendar-1440x900.jpg), [digital-id](baseline/faculty/digital-id-1440x900.jpg), [notifications](baseline/faculty/notifications-1440x900.jpg), [profile](baseline/faculty/profile-1440x900.jpg), [change-password](baseline/faculty/change-password-1440x900.jpg).

**STUDENT**

[dashboard](baseline/student/dashboard-1440x900.jpg), [attendance-history](baseline/student/attendance-history-1440x900.jpg), [digital-learning](baseline/student/digital-learning-1440x900.jpg), `quizzes` (bounded probe only), [timetable](baseline/student/timetable-1440x900.jpg), [exam-results](baseline/student/exam-results-1440x900.jpg), [mid-term-marks](baseline/student/mid-term-marks-1440x900.jpg), [hall-ticket](baseline/student/hall-ticket-1440x900.jpg), [holiday-calendar](baseline/student/holiday-calendar-1440x900.jpg), [library](baseline/student/library-1440x900.jpg), [exam-form](baseline/student/exam-form-1440x900.jpg), [digital-id](baseline/student/digital-id-1440x900.jpg), [notifications](baseline/student/notifications-1440x900.jpg), [profile](baseline/student/profile-1440x900.jpg), [change-password](baseline/student/change-password-1440x900.jpg), [mark-attendance](baseline/student/mark-attendance-1440x900.jpg).

**LAB ASSISTANT**

[dashboard](baseline/lab_assistant/dashboard-1440x900.jpg), [laboratory](baseline/lab_assistant/laboratory-1440x900.jpg), [digital-learning](baseline/lab_assistant/digital-learning-1440x900.jpg), [lab-problem-report](baseline/lab_assistant/lab-problem-report-1440x900.jpg), [my-lab-reports](baseline/lab_assistant/my-lab-reports-1440x900.jpg), [notifications](baseline/lab_assistant/notifications-1440x900.jpg), [profile](baseline/lab_assistant/profile-1440x900.jpg), [change-password](baseline/lab_assistant/change-password-1440x900.jpg).

**LIBRARIAN**

[library-dashboard](baseline/librarian/library-dashboard-1440x900.jpg), [library-books](baseline/librarian/library-books-1440x900.jpg), [library-circulation](baseline/librarian/library-circulation-1440x900.jpg), [library-members](baseline/librarian/library-members-1440x900.jpg), [library-reservations](baseline/librarian/library-reservations-1440x900.jpg), [library-fines](baseline/librarian/library-fines-1440x900.jpg), [library-reports](baseline/librarian/library-reports-1440x900.jpg), [library-settings](baseline/librarian/library-settings-1440x900.jpg), [notifications](baseline/librarian/notifications-1440x900.jpg), [profile](baseline/librarian/profile-1440x900.jpg), [digital-id](baseline/librarian/digital-id-1440x900.jpg), [holiday-calendar](baseline/librarian/holiday-calendar-1440x900.jpg), [change-password](baseline/librarian/change-password-1440x900.jpg).

The role manifests also index additional visual states. These include notification dropdowns, student mobile sidebar, profile menus, upload, scheduled exception and weekly master forms, student, staff and admin creation dialogs, both spreadsheet import dialogs, promotion, academic reference forms, exam period creation, library Add Book, student settings denial and six LMS sections. A failed attempt in an earlier manifest remains evidence of that attempt. Subsequent captures recovered all three missed admin dialogs and the loading state. The Department dialog used the DOM click method due to rapid node replacement. The class and weekly master dialogs were opened by keyboard. The student loading screen used an intentionally delayed local Firestore connection. Chart presence is recorded as canvas count. The admin report result failed before its charts could be verified.

## Browser observations and existing defects

| Finding | Original behavior and evidence |
|---|---|
| B01. Laboratory | Lab assistant navigation accepts laboratory. Its screen says Page Not Found. The renderer mapping and entry script inclusion are absent. See [capture](baseline/lab_assistant/laboratory-1440x900.jpg). Preserve the inactive view and service. |
| B02. Admin reports | Generate Report produced one uncaught exception reading slice of undefined. ReportsView.generateReport reads an asynchronous service result synchronously, then _renderGroupReport calls rows.slice. The [post-click state](baseline/admin/reports-generated-1440x900.jpg) is not evidence of a working report or CSV. |
| B03. Student attendance | The student marking exception and its reload produced 18 error messages in total. Session attendance list and class roster queries hit emulator rule errors at attendance and authorizedUsers. The resulting session load failed. These were six groups of three messages, including five groups on reload. See STUDENT.json. Faculty without assigned teaching data reached the access-denied state. Verify the permitted faculty path later with assignment fixtures. |
| B04. Quiz and leave rendering | Separate direct hash tabs hit 20 observed view-container child-list mutation callbacks within 3.5 seconds on quizzes for admin, faculty and student, admin-leave-management for admin, and leave-management and leave-approvals for faculty. Tabs were closed at the limit. afterRender calls loadData which requests another render. Stable screenshots and browser submissions are **unverified** for all six pairs. This measures DOM churn, not a database read count. See the additional manifests. |
| B05. Reference tables | In one 750 ms sample per route, the admin view container changed 50 times on departments and 33 times each on classes and subjects. These views reload in afterRender and request a fresh render. Automated clicks sometimes timed out as nodes changed. Images are samples during churn. See ADMIN-details.json. |
| B06. Network | Ten local Firestore request failures reported net::ERR_ABORTED, one at refresh and one at logout for each role. No HTTP 4xx/5xx or blocked-request events were recorded in the retained browser runs. Firestore permission errors were surfaced in console independently of transport status. |
| B07. Other original limitations | Members, reservations, fines and library reports currently dispatch placeholder views. Alternate Lib* views and lost-book sources are not equivalent active destinations. Generic search logs queries. Student LMS Quizzes opens a resource subsection distinct from the assessment URL. QR scanner invocation from attendance and live scanning were not established. |
| B08. Fixture and deployment limits | Some fields such as the test department's HOD were absent and may render as undefined. Sparse fixtures do not represent live records. Worker deployment, real indexes, enrollment, Storage, email, VAPID configuration, valid leave balances and populated institutional schedules were not verified. The checked-in rules protect leave reservations and history against client writes while the unconfigured client contains a direct-write fallback. |

No original bug was repaired. Preserve observed interfaces. If reproducing intended behavior requires resolving a pre-existing failure, stop the affected change and request the user's decision.

## Navigation, session and workflow contracts

Observed in Chrome using the original login form, role router and targeted control interactions

- All five roles signed in through the Auth emulator with a single initialized Firebase app and demo project selected. The primary screens, dashboard variants, navigation controls and hash transitions are recorded per role. Most routes were opened through App.navigateTo. This exercise does not prove every menu click.
- Reload restored Firebase login and the selected hash for all roles. Admin restored the final system administration category, student restored mark-attendance and the other three roles restored change-password. Confirmed logout displayed the login form, cleared pas_session_user and cleared the active Auth user in all five contexts.
- Student ERP and LMS share dashboard. The LMS attendance shortcut followed by browser Back returned to dashboard in LMS. Student in-app settings navigation reached the dedicated access-denied screen. Direct hash denial and explicit navigation have separate code paths.
- Sparse fixtures exercise empty states, tables, dialogs and dashboard rendering. A displayed form does not prove submission, exports, actual upload, notifications, payments, hardware access or generated-document fidelity. Dedicated quiz and leave service tests do not establish a working rendered workflow.

Source contracts for future regression checks, partially covered by the existing suites

| Area | Preserve |
|---|---|
| Authentication | Trim and lowercase email, require an email-shaped value and official @poornima.org domain. Require a nonblank password. Password change requires matching values with six-character minimum. Preserve status validation, role normalization and mustChangePassword checks. Legacy login can write users/{uid}. |
| Session | LOCAL Auth persistence, pas_session_user and pams_current_user, per-user workspace state in campusone_student_ws_pref, campusone_local_uat_mode, history campusOneWorkspace and campusOneView, reviewed-resource keys and token hash. Retain cache cleanup and push deactivation before logout. |
| Academic records | Preserve assignment checks, role privacy, facultySubjectAssignments updates, class and subject scope, dated timetable exceptions, holiday handling and current hardcoded year formats. Keep existing Firestore and legacy data choices. |
| Attendance | Round present / total × 100. AttendanceCalculator reports 100 and GOOD for nonpositive total. Campus Intelligence returns zero in the same case. Preserve per-service thresholds, 75% shortage boundary, deduplication, rounding and projection formulas. What-If uses ceiling for classes required, based on the current counts. |
| Results and tickets | Published record filtering. Percentage is rounded. Credit-weighted SGPA retains two-decimal rounding. Grade lower bounds are 90, 85, 75, 65, 55, 45 and 40 for O through P. Failure includes grade F or marks below 40%. Preserve exam-form cutoff at the end of the IST day. Check publication, ownership and feePaid or adminApproved before protected schedules. |
| Imports and provisioning | 10 MiB import limit, XLSX, XLS and CSV, serial dates, leading zeros, protected-field rejection and duplicate checks. Preserve template and failure downloads, active admin checks, randomized temporary credentials, secondary app, profile batch, rollback and reconciliation. |
| LMS and quizzes | 25 MiB learning file guard, per-subject cache and five-minute TTL, review storage, filtered resource tabs, separate answer keys, deterministic submission ID, IST deadline, no client-authoritative score. Preserve correct, incorrect and unanswered handling, negative marking and pending-grade fallback. |
| Leave | Preserve configured weekly exclusions, deduplicated official holidays, same-date half days, overlapping reservation checks, applicant → HOD or alternate → Principal or Dean → final processing, and immutable history and balance ledger. |
| Library | Configurable settings default to 15-day borrowing, ₹2 per overdue day and reminders on days 13, 14 and 15. Preserve issue, return, reissue, reminders, due-date normalization and transactions. |
| Notifications and printing | Preserve session-scoped broadcast and receipt subscriptions, badges, deep links, safe push content, report CSV, timetable PDF/DOCX and separate digital-ID print document. |

## VM test continuity

Keep the existing suites and assertions. Their loaders currently evaluate classic scripts in a Node VM with injected globals. During conversion, retain a test-only mapping from the old paths to converted TS or TSX entries. Compile the real converted code with the approved frontend toolchain into an in-memory test adapter, expose the same expected names inside a fresh context and keep dependencies injectable. Retain original fixtures and Worker imports. Compare both paths before retiring originals. Where UI assertions depend on the legacy rendering contract, preserve that evidence and add browser tests against the actual TSX. Never count tests still reading legacy JS as proof of a converted module. Track adapters, skipped cases and remaining gaps explicitly.

## Review scope

The verifier checked every saved JPEG against its state manifest, file name, dimensions and SHA-256. Visual spot checks included the student LMS dashboard, mobile sidebar, department management, student loading and librarian circulation. At [360 × 800](baseline/librarian/library-circulation-360x800.jpg), the original circulation header and table extend beyond the visible right edge. On small screens some loading content is below the fold. See [1024 × 768](baseline/admin/students-loading-1024x768.jpg) for a visible student loading indicator. No manual examination of every image or claim of migrated visual parity is implied.
