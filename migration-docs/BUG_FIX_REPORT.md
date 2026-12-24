# CampusOne Phase 2.5 bug fix report

Historical report. The [stabilization report](STABILIZATION_REPORT.md) records the subsequent fixes and rerun. Keep the 34/35 result below as evidence of the original failure.

**24 December 2026 · main · working tree over cda9405 · migration has not started**

All six approved symptoms were reproduced and corrected in the existing vanilla frontend. All six have local verification. Zero approved fixes are awaiting verification and zero approved symptoms remain open in the exercised cases. The new checks also exposed a separate student quiz read failure. The application is ready for a conditional migration handoff, with the exceptions below. **Wait for explicit Phase 3 approval.** The user authorized work on main. No additional branch is required.

## Results and boundaries

| Evidence | Result |
|---|---|
| [Original suites](baseline-post-fixes/suites.json) | 52 of 52 passed, comprising 19 core, 21 quiz and 12 leave blocks. No skipped or blocked blocks. All three scripts are unchanged. |
| Additional checks | 34 of 35 passed. All 6 hash reloads, 9 route lifecycle checks, 5 of 6 data checks, subject creation, 4 report checks, attendance privacy, 5 Laboratory checks and 3 mobile drawer checks. The failed assertion remains active. |
| [Original capture](baseline/) | 691 images, 113 states, 79 role/route pairs and 46 captured destinations. Six additional pairs reached the render limit. |
| [Corrected reference](baseline-post-fixes/) | 865 images, 125 states, 85 role/route pairs, 50 destinations, five roles and seven viewport sizes. All retained JPEG names, sizes and hashes are checked against manifests. |

The browser used Chrome 159.0.8154.112 in fresh local UAT contexts, the same cached public assets, en-US, Asia/Kolkata, JPEG quality 87 and the original viewport sizes. The Node runner uses demo-campusone Auth and Firestore emulators. Account and fixture changes were ephemeral and local. The browser blocks service workers, WebSockets and unexpected network requests. No production access, rule edit, backend change, configuration change, installation, deployment, tunnel or Git mutation was needed. Source changes are limited to the 17 frontend files listed across the six sections. The initial Phase 2 docs, tests and evidence were already untracked.

Per-role test records are available for [admin](baseline-post-fixes/ADMIN-checks.json), [faculty](baseline-post-fixes/FACULTY-checks.json), [student](baseline-post-fixes/STUDENT-checks.json), [lab assistant](baseline-post-fixes/LAB_ASSISTANT-checks.json) and [librarian](baseline-post-fixes/LIBRARIAN-checks.json). The main manifests also record session restoration and logout, and the student manifest checks return from attendance to LMS.

## 1. Student attendance permission errors

**Cause.** The router permits student access to mark-attendance. Even with a valid active user, the original view issued a session-wide list followed by a class roster read before enforcing VIEW mode. The rules at firestore.rules lines 489–495 and 273 require proof of student ownership. Firestore cannot use the eventual UI filter to authorize those lists. The [original student log](baseline/STUDENT.json) shows the errors on navigation and reload.

**Correction.** In js/services/attendanceService.js, getSessionAttendance retains the session filters and bounds each student query by one of the permitted identifiers. It deduplicates matching document IDs. In js/views/markAttendanceView.js, render enforces student read-only mode before loading, fetchData gets only the signed-in student's profile, and stale requests cannot repopulate a different actor's view. Initial route parameters no longer override student date changes. The empty state now distinguishes an unmarked session. Staff retain their roster and timetable checks.

**Verification.** The emulator test placed a different student's absence in the same session and checked exactly one own row, one record even with overlapping email fields, no edit controls despite EDIT parameters, UID-only and legacy email ownership, and a date with no record. The normal student browser session and reload have no attendance permission errors. Compare [before](baseline/student/mark-attendance-390x844.jpg), [after](baseline-post-fixes/student/mark-attendance-390x844.jpg) and [own record](baseline-post-fixes/student/attendance-own-1440x900.jpg). The live data distribution, deployed indexes and assigned faculty write path were not tested. Existing class and subject selectors still use the existing catalog.

## 2. Quiz and leave rendering

**Cause.** Each load redrew the loading or result view. The router then called afterRender again, which started another load. The original bounded probes reached 20 DOM change callbacks for all six combinations. This was recursive entry into loading logic. The callbacks alone did not establish a specific number of Firestore reads. A second staff quiz problem was calling .catch on the synchronous subject catalog.

**Correction.** In js/app.js, postRenderView still cleans up inactive listeners on every render. Only the affected loading hooks run once per route visit. Login resets the visit marker. In js/views/quizView.js, facultyLeaveView.js, leaveApprovalView.js and adminLeaveView.js, loadData ignores concurrent refreshes and _rerender checks the active route. Quiz loading accepts the catalog's synchronous return value. Explicit refresh, tab, submit and action handlers remain in place.

**Verification.** [Admin quizzes](baseline-post-fixes/admin/quizzes-1440x900.jpg), [admin leave](baseline-post-fixes/admin/admin-leave-management-1440x900.jpg), [faculty quizzes](baseline-post-fixes/faculty/quizzes-1440x900.jpg), [faculty leave](baseline-post-fixes/faculty/leave-with-balance-390x844.jpg), [approvals](baseline-post-fixes/faculty/leave-approvals-768x1024.jpg) and [student quizzes](baseline-post-fixes/student/quizzes-390x844.jpg) all settled. Separate direct URL reloads and redraws showed zero further replacements during 800 ms samples. Each lifecycle test counted one representative service call on entry, one on two simultaneous refresh requests and one on return. A registered view listener detached once and active listener counts stayed stable after returning. Counts cover the monitored entry points, not every nested SDK operation. No live submissions were made. Student quiz data and the missing-balance case remain separate issues below.

## 3. Academic management refresh

**Cause.** Departments, classes and subjects set _isLoading back to false immediately before requesting a redraw. That redraw entered afterRender and read the tables again. Conversely, mutation handlers set the flag before a redraw, preventing a legitimate reload. [Original measurements](baseline/ADMIN-details.json) were 50, 33 and 33 replacements respectively in 750 ms.

**Correction.** The same js/app.js entry check applies to these controllers. In js/views/departmentsView.js, classesView.js and subjectsView.js, save and delete handlers explicitly await a refresh. A completed fetch only redraws its own active route. No listener, order, filter or pagination logic was removed or changed.

**Verification.** [New measurements](baseline-post-fixes/ADMIN-details.json) show 0, 0 and 0 replacements. One primary service read occurred per visit and no extra one after a forced redraw. All three add dialogs could open. A synthetic new subject appeared once in the rendered emulator-backed table and loading finished. The three list views do not expose independent sorting or pagination controls in this version. Mixed persistence is recorded separately below.

## 4. Admin report generation

**Cause.** The original click failed with an undefined rows.slice in _renderGroupReport. The view read a Promise synchronously. Low-attendance filtering also read rows before its base report resolved. Filter helpers expected synchronous collections and the initial selects were empty.

**Correction.** In js/views/reportsView.js, initFilters now awaits available years and departments and populates the existing selects. generateReport awaits either service, preserves validation and reports errors. In js/services/reportService.js, generateLowAttendanceReport awaits the base report before filtering. Chart grid columns can shrink with their container. Calculations, existing report content, CSV format and thresholds were retained.

**Verification.** The [original exception](baseline/ADMIN.json) now yields the [section validation message](baseline-post-fixes/admin/reports-generated-1440x900.jpg). The test selected year, department, semester, section, subject and date range, checked [group](baseline-post-fixes/admin/reports-group-1440x900.jpg) and [low](baseline-post-fixes/admin/reports-low-768x1024.jpg) tables and the chart datasets and canvases, then read both actual browser CSV downloads. The subject and period, student names and registration numbers, counts and percentages matched. One student had one presence in two classes (50%), the other two in two (100%). Only the first appeared below 75%. Both files kept the existing cohort average of 75% and low count of one. The [individual lookup](baseline-post-fixes/admin/reports-individual-1440x900.jpg) returned the first student's 50% subject row. This view offers CSV for group and low reports. No other export was added. Report data still comes from the existing DataStore and mock fallback. Download contents were asserted in memory. The evidence retains test results and byte counts.

## 5. Laboratory page missing

**Cause.** Menu, title, role guard and post-render hook existed, but index.html loaded neither implementation and App.getViewHtml had no entry. The classic script also defined a same-named constructor, while instance methods lived on window.LaboratoryService. An unscoped maintenance lookup could not satisfy the existing reporter rule.

**Correction.** index.html loads the existing service and controller. js/app.js dispatches the Laboratory view under its unchanged lab assistant permission and guards against recursive reloads. js/views/laboratoryView.js uses the window instance, avoids redraws after departure, restores the maintenance icon with a supported Lucide name and marks existing grids for narrow layouts. js/services/laboratoryService.js scopes getMaintenanceReports to the current reporter UID and lab name. The original collections and assignments remain unchanged.

**Verification.** Compare [original missing page](baseline/lab_assistant/laboratory-1440x900.jpg), [unassigned case](baseline-post-fixes/lab_assistant/laboratory-1440x900.jpg) and [assigned case](baseline-post-fixes/lab_assistant/laboratory-assigned-1440x900.jpg). Tests exercised two assigned labs, selection, equipment, instructions and maintenance, excluded a different assignment and reporter and verified the direct hash was denied to each other role. This verifies the original read and selection workflows only.

## 6. Narrow layout clipping

**Cause.** The shared staff flex column expanded to its minimum content width. Several grids, action rows, notification and profile menus, ID card details, dialog fields and footers also exceeded their containers. The staff drawer was translated off screen with no header control to reopen it. The [old circulation screen](baseline/librarian/library-circulation-360x800.jpg) cut off Return Book.

**Correction.** css/erp-overrides.css allows the affected columns to shrink, wraps controls, positions menus within the viewport and preserves local table scrolling. It also constrains the faculty history column where a button exceeded 1366 px. js/app.js wires a narrow-screen button to the existing staff drawer. js/views/librarian/librarySettingsView.js bounds the 360 px minimum by available width. The lab and report grids use the hooks described above. No global clipping, new theme, hidden controls or desktop redesign was introduced.

**Verification.** Compare [circulation](baseline-post-fixes/librarian/library-circulation-360x800.jpg), [staff dashboard](baseline-post-fixes/faculty/dashboard-390x844.jpg), [student menu](baseline-post-fixes/student/profile-menu-360x800.jpg), [ID card](baseline-post-fixes/admin/digital-id-390x844.jpg) and [promotion footer](baseline-post-fixes/admin/students-openPromotionModal-360x800.jpg). Each staff role opened the mobile drawer and navigated. See the [comparison summary](BASELINE_REPORT.md) for the seven sizes, exceptions and limits. Visual review also caught out-of-bounds menus and dialog actions that were absent from the original two-size samples. The project legacy scan found five matches, all in the untouched js_backup_syntax_fix directory.

## Separate findings outside the six fixes

- **Student quiz access remains red.** QuizService.getMySubmissions filters by UID and email. The rule at firestore.rules line 899 also requires a document ID derived from quizId and UID. The list cannot prove that constraint. The quiz eligibility query also has more restrictive rule conditions than its filters. The retained [student check](baseline-post-fixes/STUDENT-checks.json) fails on the read. A future separately authorized investigation should check both read paths with eligible, ineligible and absent submissions. No permission was relaxed. A stable error screen does not verify quiz availability.
- **Missing faculty balances.** With the original sparse profile, LeaveService.getLeaveBalance gets a missing document. Line 982 tests resource.data.facultyUid and the read is denied. The [sparse screen](baseline-post-fixes/faculty/leave-management-1440x900.jpg) retains that message. A separate synthetic own-balance fixture verifies successful loading. Official policies, approvals and external submissions still need independent coverage.
- **Academic persistence.** The department and class add/delete methods and subject deletion use MOCK_DATA while lists read Firestore. Fixing the reload loop cannot make a mock-only edit persistent. No storage migration or service rewrite was authorized.
- Existing librarian placeholders, generic search, external provider actions, physical devices, live data and production integrations remain outside these checks. Reloads and logout can abort loopback requests, as in Phase 2. Direct-hash reloads also interrupted in-flight local logo requests. Check manifests record those navigation events under the browser harness's login step. No external requests were allowed through.

## Evidence and next session

Read [SESSION_HANDOFF.md](SESSION_HANDOFF.md) for commands and [MIGRATION_RULES.md](MIGRATION_RULES.md) for the verbatim instructions. tests/migration/browser.cjs adds isolated modes. phase25.cjs supplies browser assertions and geometry checks. collect-post.py copies the post run, adds checks under ROLE-checks.json and browser-checks.json, includes suites.json and invokes the original verifier. compare.cjs reads JPEGs and records the comparison. verify-post.py checks the expanded matrix and reports failed checks with a nonzero exit. Original test assertions, verification script and baseline files remain intact.

No backend or rule change requires approval for these six corrections. Any separate access work requires its own scope. Preserve the verified corrections when migration is approved. Do not treat remaining errors as successful workflows.
