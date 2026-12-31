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
