# CAMPUSONE — CONSOLIDATED PROJECT & INTEGRATION TRACKER

**Platform:** CampusOne — *One Campus, One Platform* (Poornima Group of College)  
**Firebase Project (Production):** `poornima-attendance-syst-aa3f1` (Spark Free Plan — no Blaze upgrade)  
**Latest Git Checkpoint:** `f59e627` (`feat: implement secure faculty leave management with multi-level approvals`)  
**Current Strategy:** Unified end-to-end development first; consolidated manual browser UAT performed once all required modules are built and interconnected.

---

## 1. Module Status Matrix

| Module | Status | Authoritative Data Source(s) | Key Notes / Checkpoints |
| :--- | :--- | :--- | :--- |
| **Authentication & RBAC** | Completed (Local Verified) | `admins`, `faculties`, `authorizedUsers`, `users` | `@poornima.org` email/password, secondary-app provisioning, CSPRNG passwords, 5 active roles. |
| **Administration & Action Card Dashboard** | Completed (Local Verified) | All core ERP collections | Preserved Action Card grid (`js/views/dashboardAdmin.js`). |
| **Student ERP & LMS Switcher** | Completed (Local Verified) | `authorizedUsers`, `studentPrivateProfiles` | Dual ERP/LMS portal, PII isolation, 7-category Excel/CSV bulk import & rollback. |
| **Attendance & QR Attendance** | Completed (Local Verified) | `attendance`, `attendanceAssignments` | `< 75%` deduplicated shortage notifications; historical semester tagging. |
| **Timetable & Holiday Calendar** | Completed (Local Verified) | `timetables`, `masterTimetables`, `timetableExceptions`, `holidays` | Migrated holidays to Firestore; Timetable moved to Student LMS. |
| **Examination Forms, Results & Hall Tickets** | Completed (Local Verified) | `examPeriods`, `examForms`, `examResults`, `midTermMarks`, `hallTickets`, `hallTicketSchedules` | 4-state Hall Ticket eligibility lock; IST auto-expiry for Exam Forms. |
| **Digital Learning & Laboratory** | Completed (Local Verified) | `learningResources`, `laboratories`, `labProblemReports` | Lazy loading, 12-item pagination, metadata-only guard; Lab Assistant least privilege. |
| **Library Management & Scheduler** | Completed (Local Verified) | `libraryBooks`, `libraryBookCopies`, `libraryTransactions`, `libraryFines`, `libraryReservations`, `librarySettings` | 15-day borrowing, Day 13/14/15 reminders, ₹2/day fine, reissue-safe Worker scheduler (`41/42`). |
| **Quiz Management & Automated Reminders (Req 5)** | Completed (Local Checkpoint `e8a016a`) | `quizzes`, `quizzes/{id}/questions`, `quizAnswerKeys`, `quizSubmissions`, `quizReminderCursors`, `quizCronLocks`, `facultySubjectAssignments` | Separate protected answer keys, IST deadline enforcement, 7 reminder windows, batched `:batchGet`/`:commit` Worker, resumable push queue, RS256 ID token verification. |
| **Faculty Leave Management (Phase A + B)** | Completed (Local Checkpoint `f59e627`) | `leaveWorkflowConfig`, `leavePolicies`, `leavePolicies/{code}/versions`, `leaveApproverAssignments`, `leaveBalances`, `leaveBalanceLedger`, `leaveDateReservations`, `leaveApplications`, `approvalHistory`, `leaveDocuments` | 11 categories, configurable working days, deduplicated holidays, sequential `Faculty → HOD/ALT_HOD → Principal OR Dean → Admin`, backend-only writes for history/reservations/balances/ledger, real REST store verified against Emulator. |
| **Notification System (In-App + Push)** | In-App Complete; Live Push Pending | `notifications`, `notificationReads`, `pushSubscriptions` | Per-user broadcast receipts, non-PII lock-screen payloads, 9 Phase B + 2 Quiz + 6 Leave categories. |
| **Local Isolated UAT Environment** | Ready (Uncommitted, Loopback-Only) | `demo-campusone` Emulators (`9099`/`8080`/`4000`) + Local Worker (`8787`) | `js/config/localUatBootstrap.js`, `tests/uat_seed_emulators.mjs`, `tests/uat_local_worker.mjs`. |
| **Fee Management** | Partial (Exam Fee flag only) | `examForms`, `hallTickets` (`feePaid`) | Dedicated full Fee Management module not yet approved/built. |
| **Accounts Management & Payroll (Phase C)** | **Deferred** | Integration contract ready (`LeaveService.buildAccountsHandoffPayload`) | Switch `leaveWorkflowConfig/default.finalApproverRole` from `ADMIN` → `FINANCE_OFFICER` when approved. No second leave module will be created. |
| **Automatic Semester Promotion (Req 4)** | Partial / **On Hold** | `promotionConfigs`, `promotionJobs` | UI/service ready; unattended `30 18 * * *` cron & ATKT/backlog carry-over rules awaiting institutional policy. |
| **Google Calendar Integration (Req 12)** | **On Hold (Untouched)** | — | `js/services/googleCalendarService.js` has `0` diff. |

---

## 2. Single Source of Truth & Cross-Module Dependencies

- **Users & Roles:** `admins/{email}`, `faculties/{email}`, `authorizedUsers/{email}` (sensitive student PII isolated in `studentPrivateProfiles/{email}`).
- **Academic Structure:** `departments`, `subjects`, `classes`, `assignments` (synced automatically to `facultySubjectAssignments/{uid}_{subjectId}`).
- **Holidays & Working Days:** `holidays` (shared by Holiday Calendar, Faculty Leave duration calculation, and academic views).
- **Notifications:** `notifications` + `notificationReads` + `pushSubscriptions` (shared across Attendance, Exams, Hall Tickets, Library, Quizzes, and Faculty Leave).
- **Leave → Accounts Handoff:** Single `leaveApplications` workflow feeds future Accounts Management via `finalApproverRole: 'FINANCE_OFFICER'` (zero duplication).

---

## 3. Unresolved Infrastructure Dependencies & Known Blockers

1. **Production Deployment (All Modules):** Awaiting explicit separate approval to deploy `firestore.rules`, `firestore.indexes.json`, and `cloudflare-worker/campusone-scheduler` with Service Account secrets (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, optional `ALLOWED_ORIGIN`).
2. **Secure Binary Medical Document Storage:** `leaveDocuments` metadata is locked; actual binary upload/download requires Firebase Storage rules + Spark Storage quota check.
3. **Live FCM Push Delivery:** Requires `PAMS_CONFIG.FCM_VAPID_PUBLIC_KEY` and deployed Worker OAuth2 credentials. Note Cloudflare Free-plan limit (`50` subrequests/invocation, `10 ms` CPU).
4. **Student Enrollment Backfill:** Existing students need `authorizedUsers/{email}.enrolledSubjects` populated before default-deny quiz enrollment is enforced globally.
5. **Faculty Assignment Backfill:** Run `assignmentService.syncExistingAssignmentsToAuth({ dryRun: true })` then `{ dryRun: false }` as Admin after deployment.
6. **Institutional Policies Pending:** Official ATKT/backlog carry-over rules (Req 4), actual leave quotas/working days/medical thresholds (Faculty Leave), and Accounts/Payroll policy (Phase C).
7. **Interactive Browser UAT:** Deferred until all required modules are interconnected (also requires Chrome remote debugging if automated).

---

## 4. Automated Test Baseline (All Passing Against `demo-campusone` Emulator)

- `tests/phase_b_emulator_and_unit_tests.mjs` — **19/19 blocks PASSED** (Scenarios 1–21).
- `tests/req5_quiz_emulator_and_unit_tests.mjs` — **21/21 scenarios PASSED** (Scenarios 22–42).
- `tests/faculty_leave_emulator_tests.mjs` — **12/12 scenarios PASSED** (incl. Scenario 12 real `createFirestoreRestStore` Emulator integration).
- `tests/phase1.mjs` (**6/6 PASS**), `tests/phase2.mjs` (**6/6 PASS**), `tests/phase3.mjs` (**7/7 PASS**), `tests/phase1-staff.mjs` (**PASS**).
- `tests/phase3_emulator.mjs` — **18/18 checks PASSED** against live `demo-campusone` Firestore Emulator (`F01–F05` + `F06–F08` default-deny).
- `tests/migration/services32.cjs` (**PASS**, 43 files / 45 globals / 519 methods), `tests/migration/operations32.mjs` (**PASS**, 29 strict AST parity + 14 verified corrected).
- Static syntax checks (`node --check`) & JSON config validation — **PASS**.

## 6. Development Phase 3 Final Continuation Checkpoint (F01–F10)

| Feature | Status | Key Notes |
|---|---|---|
| F01 Library Members | IMPLEMENTED AND VERIFIED | Reuses `authorizedUsers` & `faculties`; search/filter, loans, fines, eligibility, history modal. |
| F02 Fines & Payments | IMPLEMENTED AND VERIFIED | Preserves ₹2/day; partial & full payments (integer paise math), overpayment/duplicate blocks, Admin-only waivers with mandatory reason, immutable `libraryFineLedger`, receipts. |
| F03 Library Reports | IMPLEMENTED AND VERIFIED | Live Firestore totals, date filters, category breakdown, CSV exports & print. Bounded reads for Spark. |
| F04 Book Reservations | IMPLEMENTED AND VERIFIED (Local) | Eligible `STUDENT`, `FACULTY`, `LAB_ASSISTANT` self-create/cancel rules; FIFO queue, max 3 active/member, 48h `READY` hold expiry (`reconcileExpiredReservations`); scheduled background auto-expiry requires Worker cron deployment. |
| F05 Book Edit & Delete | IMPLEMENTED AND VERIFIED | Metadata validation, edit modal, archive/restore, dependency-blocked hard delete, clean batch delete. |
| F06 Assignment Submission | IMPLEMENTED WITH DOCUMENTED LIMITATIONS | `assignmentSubmissions/{assignmentId}_{uid}` rules + UI + text & validated HTTPS attachment links (PDF/DOCX/image ≤ 10 MB, zero Base64). Direct binary upload requires Blaze Cloud Storage or R2. |
| F07 Assignment Resubmission | IMPLEMENTED AND VERIFIED | Transactional version increments + immutable `versions/v{n}` snapshots; graded submissions locked unless faculty explicitly reopens. |
| F08 Assignment Feedback | IMPLEMENTED AND VERIFIED | Separate protected `assignmentEvaluations/{assignmentId}_{uid}` docs (unpublished feedback physically denied `403` to students), bounded marks, immutable `history` audit trail, reopen preserves prior grades. |
| F09 Quiz Auto-Submission | IMPLEMENTED WITH DOCUMENTED LIMITATIONS | Client persisted timer + single-flight lock + **trusted Worker** `/api/quiz/start`, `/api/quiz/draft`, `/api/quiz/submit`, and `finalizeExpiredQuizAttempts` (wired to `*/10 * * * *` cron) + `quizAttempts` rules. Requires Worker deployment & secrets for live closed-browser finalization; unsaved offline answers cannot be recovered. |
| F10 Global Search | IMPLEMENTED WITH DOCUMENTED LIMITATIONS | Case-insensitive normalized prefix search across all 5 roles & 3 headers (students, enrollment/roll no., faculty, books/ISBN, courses/subjects, assignments, labs, nav); legacy fallback + idempotent dry-run backfill `tests/backfill_search_fields.mjs`. Prefix-only (no full-text search engine). |
| Browser Harness Port | FIXED AND VERIFIED | `tests/migration/browser.cjs` allocates OS-assigned free loopback ports dynamically (override via `CAMPUS_BROWSER_PORT`). |

---

## 5. Consolidated Final Testing Plan (Run After All Modules Are Complete)

1. Functional & cross-module integration testing (Auth → ERP/LMS → Attendance → Timetable → Exams → Library → Quizzes → Faculty Leave → Fee/Accounts → Notifications).
2. End-to-end multi-role workflow testing (`ADMIN`, `FACULTY`, `HOD`, `ALT_HOD`, `PRINCIPAL`, `DEAN`, `LAB_ASSISTANT`, `LIBRARIAN`, `STUDENT`, future `FINANCE_OFFICER`).
3. Database security rules, ID token verification, privilege escalation, and data consistency audits.
4. Notification delivery (in-app + FCM push) & Spark/Cloudflare quota measurements.
5. Desktop & mobile responsiveness + final consolidated manual browser UAT.

---

## 7. Development Phase 4 Checkpoints (UI/UX Stabilization & Refinement)

| Checkpoint | Status | Files Modified | Verification | Notes / Next |
|---|---|---|---|---|
| **CP01** | DONE | None (baseline) | Git status clean on `main` (`0b777cc`); 73 protected-file SHA-256 hashes recorded in `%TEMP%\campusone_phase4_cp01_hashes.txt` | Next: CP02 audit |
| **CP02** | DONE | None (audit) | Audited `css/*.css`, `src/ui/*.tsx`, `src/dashboards/*.tsx`, `src/LoginView.tsx`, and `src/erp|modules/*.tsx` | Found: 1092 null bytes & literal `\n` in `css/styles.css`, duplicate override block in `css/erp-overrides.css`, low-contrast `--text-muted` / light-surface focus outlines, missing global `prefers-reduced-motion`, modal/drawer/icon-button ARIA gaps, keyboard handler gaps on `LibrarianDashboard` / `ReportCard` / `StaffSidebar` logout, login overflow clipping, mobile notification dropdown offset. Next: CP03 |
| **CP03–CP13** | DONE | `css/styles.css`, `css/erp-overrides.css`, `css/admin-portal.css`, `css/student-portal.css`, `src/ui/Overlays.tsx`, `src/ui/Sidebars.tsx`, `src/ui/Headers.tsx`, `src/ui/DashboardWidgets.tsx`, `src/dashboards/LibrarianDashboard.tsx`, `src/erp/{Students,Faculty,AdminManagement,Assignments,Classes,Departments,Subjects,HolidayCalendar,ExamResults}View.tsx`, `src/modules/DigitalLearningView.tsx` | Presentation-only edits applied; zero business logic/service/backend edits | Fixed null bytes & `\n` in `styles.css`, deduplicated `erp-overrides.css`, AA `--text-muted` & `:focus-visible`, subtle glassmorphism + fallbacks, restrained hover lifts under `@media (hover: hover)`, global `prefers-reduced-motion`, login scroll safety, fixed mobile notification/search dropdowns, modal/drawer/icon-button ARIA & keyboard access. |
| **CP14** | DONE | `css/erp-overrides.css`, `css/student-portal.css` | Visual screenshot review & targeted layout polish | Fixed Faculty header clipping & `2fr 1fr` column squeeze, stacked staff `.page-header:has(> p)`, single-line `Today's Schedule` badge & mobile wrap, Lab Assistant 4-card balanced row, Student mobile header search wrap & banner gradient contrast. |
| **CP15** | DONE | None (verification) | `npm run build` (`tsc -b` + Vite), `tests/phase1.mjs`, `phase2.mjs`, `phase3.mjs`, `phase3_worker_quiz.mjs` (**24/24 PASS**), `phase1-staff.mjs` (**PASS**), `services32.cjs` (**PASS**), `operations32.mjs` (**PASS**), `phase3_emulator.mjs` (**37/37 PASS** on `demo-campusone`) | Zero regressions; all Phase 1–3 tests passing. |
| **CP16** | DONE | None (verification) | Isolated Chromium verification against `demo-campusone`: **85/85** role-route combinations, 7 viewports (`360×800`–`1920×1080`), 200% zoom, mobile notif bounds, modal ARIA, focus-visible, reduced motion, 17 screenshots inspected | 0 overflow issues, 0 page errors, 0 console errors. Firefox/WebKit binaries not installed locally (`NOT RUN`). |
| **CP17** | DONE | `CAMPUSONE_PROJECT_TRACKER.md` | Protected-file SHA-256 hashes: **73/73 identical** vs CP01; `git diff --check` exit `0`; clean presentation-only diff | Ready for review; Development Phase 5 NOT started. |

---

## 8. Development Phase 5 Checkpoints (Integration, Regression & UAT — Testing Only)

> **Mode:** Strictly read-only testing & verification. Zero application/backend/test edits; only this tracker section is updated. Scratch artifacts stored outside repo in artifact `scratch/phase5/`.

| Checkpoint | Status | Tests / Scope | Result (Pass/Fail/Blocked) | Findings | Evidence / Notes |
|---|---|---|---|---|---|
| **CP01** | DONE | Git & protected-file baseline | PASS | — | Branch `main`, HEAD `e67c0210d3574b5bc2e38cb55004029b8694404b`, clean working tree. Hashes recorded: `73` protected files + `194` `src/`/`css/`/`tests/` files in `scratch/phase5/cp01_*.txt`. Ignored dirs: `dist/`, `node_modules/`, `tests/migration/node_modules/`, `cloudflare-worker/campusone-provision-user/node_modules/`, `firebase-debug.log`, `firestore-debug.log`. |
| **CP02** | DONE | Route, workflow & doc inventory | PASS | — | 5 roles, 9 Admin categories, 3 emulator suites (`phase_b`, `req5_quiz`, `faculty_leave` = 52 scenarios), 4 Phase 1–3 test files, `phase1-staff.mjs`, `phase3_emulator.mjs`, migration verifiers. Browsers installed: Chrome (Chromium), Edge (Chromium); Firefox/WebKit absent. |
| **CP03** | DONE | Existing automated regression suites | PASS (Windows notes) | P5-005, P5-006 | `typecheck` PASS, `build` PASS (256ms), `phase1/2/3/3_worker_quiz` **24/24 PASS**, `phase1-staff` **PASS**, `services32` **PASS** (43/45/522), `operations32` **PASS** (29 strict / 14 corrected), `utilities` **178/178 PASS**, `catalog5` **PASS** (106 records). `faculty_leave` **12/12 PASS**, `phase3_emu` **37/37 PASS**, `phase_b` **19/19 PASS** & `req5_quiz` **21/21 PASS** (via temp Windows `vm5.mjs` adapter). `cleanup5` & `resources34` failed due to Windows path/`npm.cmd` script issues only. |
| **CP04** | DONE | Auth & session testing (`demo-campusone`) | 11/11 PASS | — | UAT isolation, empty/non-`@poornima.org`/wrong-pw/inactive rejection, `mustChangePassword` gate, logout clears `pas_session_user`, back-button blocked, signed-out deep link blocked, reload restore, 5 login/logout role-switch cycles (`firebase.apps===1`). |
| **CP05** | DONE | 5 roles & 85 routes + negative authz | PASS (84 direct + 1 guard) | — | ADMIN 34, FACULTY 14 (incl. `mark-attendance` authz guard without matching timetable slot), STUDENT 16, LAB_ASSISTANT 8, LIBRARIAN 13 = **85**. 14/14 unauthorized route probes denied; 5/5 invalid hash redirects; 0 page/console errors. |
| **CP06–CP11** | DONE | Role E2E workflows (Admin, Faculty, Student ERP/LMS, Library, Lab) | PASS | P5-004 | A01 Notifications `UNREAD` tab retained **PASS** (fixed selector); BUG-01 result options & BUG-02 active dept loading **PASS**; B03 Faculty chart instances = 1 after 6 visits **PASS**; Student `sessionStorage` `campusone_student_ws_pref` + reload **PASS**; Honest `Unavailable` fees **PASS**; F01 members, F03 reports, F04 reservations, F05 book catalog **PASS**. |
| **CP12–CP14** | DONE | Cross-role scenarios & Phase 3 F01–F10 live emulator/Worker | PARTIAL | P5-001, P5-002, P5-007 | Scenario C (results draft=403/pub=200/peer=403) **PASS**; Scenario D (eval draft=403/pub=200/peer=403 w/ exact schema) **PASS**; Scenario F/H readbacks **PASS**; RBAC dept write (admin=200/stu=403) **PASS**; Quiz key=403, valid Worker start=201/draft=200/submit=201/dup=409 **PASS**. **FAIL:** `finalizeExpiredQuizAttempts` (`errors:1, finalized:0` — **P5-001** `...d.data` bug) & missing `deadlineEpochMs` returns HTTP 503 (**P5-002**). |
| **CP15** | DONE | External / unverified integrations reconciliation | BLOCKED (live) | P5-008 | Documented external groups `X-001`–`X-004` (`PHASE_4_TEST_MATRIX.md`) + `CAMPUSONE_PROJECT_TRACKER.md` Section 3 dependencies reconciled honestly; no fictional items added to reach 18. Live FCM, Storage binary uploads, deployed Worker/cron, Calendar, production indexes, and backfill remain unverified. |
| **CP16** | DONE | Cross-browser testing | PARTIAL | — | Chrome (Chromium) full suite **PASS**; Microsoft Edge `159.0.4402.78` (Chromium engine — not independent) smoke **PASS** (`0px` overflow); Firefox & WebKit **BLOCKED** (not installed locally). |
| **CP17** | DONE | Responsive 7-viewport sweep + 200% zoom sim | PASS | — | All 5 role dashboards `0px` overflow across `360×800`–`1920×1080`; all 85 routes `0px` overflow at `1366×768` & `390×844`; 200% zoom sim (`683×384`) Admin `0px` overflow. |
| **CP18** | DONE | Phase 4 interaction regression | 12/12 PASS | — | `styles.css` 0 null bytes & 0 literal `\n`; table action menu open & unclipped; Faculty header/grid fits; Lab Assistant 4-card single row; Student mobile search wrap; `LibrarianDashboard` Enter/Space & `ReportCard` Enter; staff logout semantic `<button>`; mobile notif fits `360px` (all 5 roles); reduced motion `1e-05s`. |
| **CP19** | DONE | Targeted WCAG 2.2 AA accessibility | PARTIAL | P5-003, P5-004 | 0 unlabelled buttons, 0 unlabelled inputs, 0 missing `alt`, Admin contrast ratios `7.58:1`–`14.02:1`. **FAIL:** 3 Student `.stu-stat-btn` links measure `230×15px` (< 24px min, **P5-003**); `.role-tab` lacks `type="button"`/`aria-pressed` (**P5-004**). Full screen-reader audit not run. |
| **CP20** | DONE | Performance & stability measurements | PASS | — | Initial DCL `508ms`, load `537ms`, wall `662ms`. Admin 50 nav cycles: `2832ms`, DOM delta **`0`** (458→458), heap `24.98→27.97 MB`, 20 modal cycles: active=0, nodes=418. Student 10 ERP/LMS switches: `429→341` nodes, `firebase.apps===1`. |
| **CP21** | DONE | Error & offline recovery | PASS | — | Offline login abort keeps form usable, button re-enabled, zero crash/false success; wrong password/non-domain/inactive recovery **PASS**. |
| **CP22** | DONE | Confirmed findings reconciliation | DONE | P5-001..P5-008 | **1 P1** (`P5-001`), **1 P2** (`P5-002`), **2 P3 app** (`P5-003`, `P5-004`), **2 P3 test-env** (`P5-005`, `P5-006`), **1 P4** (`P5-007`), **1 Info** (`P5-008`). Zero code fixes applied. |
| **CP23** | DONE | Final integrity validation | PASS | — | **73/73** protected SHA-256 hashes identical; **194/194** `src/`/`css/`/`tests/` hashes identical; `git diff --check` exit `0`; only `CAMPUSONE_PROJECT_TRACKER.md` modified; no Phase 6 work started. |

### Phase 5 Confirmed Findings Register (Do Not Fix in Phase 5)

- **P5-001 (P1 High — Confirmed Defect, Backend/Worker):** `cloudflare-worker/campusone-scheduler/worker.js:877` — `listExpiredQuizAttempts()` maps `rows.map(d => ({ id: d.id, ...d.data }))`, but `runStructuredQuery()` (lines 427–430) already returns flattened `{ id, ...fromFsFields(...) }`. Every real Firestore REST expired quiz attempt drops `quizId`/`studentUid`/`draftAnswers`, causing `finalizeExpiredQuizAttempts()` to report `errors: 1, finalized: 0` (breaks F09 closed-browser auto-submit 100%). Fix requires Worker authorization (`return rows;`).
- **P5-002 (P2 Medium — Confirmed Defect, Backend/Worker):** `cloudflare-worker/campusone-scheduler/worker.js:1653` — `handleQuizAttemptStart()` uses `Number(quiz.deadlineEpochMs)` without checking `Number.isFinite()`. Missing/invalid `deadlineEpochMs` yields `NaN`, bypasses `nowMs >= quizDeadlineMs`, and fails Firestore `createIfAbsent` with HTTP 400 (returned as 503). Fix requires Worker authorization.
- **P5-003 (P3 Low — Confirmed Defect, Accessibility / WCAG 2.2 SC 2.5.8):** `css/student-portal.css:1103-1116` — `.stu-stat-btn` links (`Subject-Wise Attendance`, `Hall Ticket`, `Open Library`) measure `230×15px`, below the 24×24px minimum target size. Presentation-only CSS fix.
- **P5-004 (P3 Low — Confirmed Defect, Accessibility):** `src/erp/NotificationsView.tsx:268-277` — `.role-tab` buttons lack `type="button"` and `aria-pressed`. Presentation-only TSX fix.
- **P5-005 (P3 Low — Test Env Limitation):** `tests/migration/vm5.mjs:12,66,70` mixes Windows backslashes and `/` (blocks `phase_b` & `req5_quiz` on Windows without a path-normalizing adapter).
- **P5-006 (P3 Low — Test Env Limitation):** `tests/migration/cleanup5.cjs:22` (backslash vs `/` path check) and `tests/migration/resources34.mjs` (`spawn npm` instead of `npm.cmd` on Windows).
- **P5-007 (P4 Improvement — Observability/Test Gap):** `worker.js:1824` swallows errors silently (`catch (_) { stats.errors++; }`), and `tests/phase3_worker_quiz.mjs` uses an in-memory mock store rather than `createFirestoreRestStore()`, missing `P5-001`.
- **P5-008 (Info — Pre-Existing/Deferred):** Obsolete `campusone-provision-user` stub (`L03`), guarded missing `getActivePushTokens`, unconfigured VAPID key, honest `Unavailable` Pending Fees.

---

## 9. Development Phase 5.1 Checkpoints (Defect Remediation, Stabilization & Verification)

> **Authorization:** Full local implementation granted for `P5-001`–`P5-008`. Zero production access; zero commits/pushes/deploys.

| Checkpoint | Status | Files Modified | Verification / Notes |
|---|---|---|---|
| **CP01–CP02** | DONE | None (baseline) | Branch `main`, HEAD `e67c0210d3574b5bc2e38cb55004029b8694404b`, pre-existing `M CAMPUSONE_PROJECT_TRACKER.md`; 73 protected hashes saved in `scratch/phase51/cp01_protected_hashes.txt`. |
| **CP03–CP05** | DONE | `cloudflare-worker/campusone-scheduler/worker.js` | **P5-001:** `listExpiredQuizAttempts()` returns flattened `rows` directly. **P5-002:** `parseAuthoritativeEpochMs()` guards `handleQuizAttemptStart`, `handleQuizSubmission`, `handleQuizDraftSave`, `finalizeExpiredQuizAttempts`. **P5-007:** Safe PII-free `onError`/console diagnostics + malformed attempt isolation. |
| **CP06** | DONE | `tests/phase3_worker_quiz.mjs`, `tests/phase3_emulator.mjs` | Added unit + real `createFirestoreRestStore()` emulator regression checks for P5-001, P5-002, P5-007 & closed-browser flow. |
| **CP08–CP09** | DONE | `css/student-portal.css`, `src/erp/NotificationsView.tsx` | **P5-003:** `.stu-stat-btn` `min-height: 30px; padding: 4px 0;`. **P5-004:** `.role-tab` group labelled + `type="button"` + `aria-pressed`. |
| **CP10–CP11** | DONE | `tests/migration/vm5.mjs`, `tests/migration/cleanup5.cjs`, `tests/migration/resources34.mjs` | **P5-005:** Normalized Windows `\` to `/` in `vm5.mjs`. **P5-006:** Normalized relative paths in `cleanup5.cjs` & `resources34.mjs`; direct `process.execPath` Vite launch + cross-platform stop. |
| **CP12** | DONE | None (reconciliation) | **P5-008:** Verified `campusone-provision-user/package.json` inactive stub; `getActivePushTokens` guarded; VAPID unconfigured; fees `Unavailable`; external dependencies remain deferred. |
| **CP13–CP14** | DONE | None (verification) | `npm run typecheck` PASS; `npm run build` PASS; `phase1/2/3/3_worker_quiz` **26/26 PASS**; `phase1-staff` PASS; `services32` PASS (43/45/522); `operations32` PASS (29/14); `utilities` **178/178 PASS**; `catalog5` **106 PASS**; `cleanup5.cjs` **PASS (direct)**; `resources34.mjs` **PASS (direct, 64 dev / 64 preview / 12 excluded 404)**. |
| **CP15** | DONE | None (verification) | All 4 emulator suites **PASS directly on Windows (zero adapter)**: `phase_b` **19/19**, `req5_quiz` **21/21**, `faculty_leave` **12/12**, `phase3_emulator` **57/57** (incl. real `createFirestoreRestStore()` P5-001/P5-002/P5-007 checks). |
| **CP07 & CP16–CP21** | DONE | None (verification) | Closed-browser quiz E2E: Chromium start `201` → draft `200` (`{q1:1}`) → close context → expire → Worker `finalize-expired` (`finalized: 1`) → fresh browser readback (`score: 2/5`, `AUTO_EXPIRED_DRAFT`, `FINALIZED`, key `403`) → repeat `finalized: 0` (Note: `errors: 1` from leftover `qz_p51_malformed` fixture). **P5-003:** `.stu-stat-btn` `30px` tall across `1366/768/390`. **P5-004 + A01:** `role="group"`, `type="button"`, `aria-pressed`, Enter/Space/retained `UNREAD`, `deltaFetch: 0`. **85/85 routes**, **5×7 viewports** (`0px` overflow), **Edge `159.0.4402.78`** (`0px` overflow), `pageErrors: 0`, `consoleErrors: 0`. Note: Firefox/WebKit not installed; Scenario B day casing (`THURSDAY` vs `getDayOfWeekString`) prevented roster bypass (guard held). |
| **CP22–CP23** | DONE | `CAMPUSONE_PROJECT_TRACKER.md` | **72/73** protected hashes identical; only authorized `cloudflare-worker/campusone-scheduler/worker.js` changed (`P5-001`/`P5-002`/`P5-007`). `git diff --check` exit `0`. Ready for Phase 6; NOT production-ready. |
