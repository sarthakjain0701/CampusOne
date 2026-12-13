# CAMPUSONE — PHASE B MASTER IMPLEMENTATION REPORT

**Project:** CampusOne (`poornima-attendance-syst-aa3f1`)  
**Institution:** Poornima Group of College (`One Campus, One Platform`)  
**Date:** 2026-12-13 (IST)  
**Scope:** Backend Security Hardening, Firestore Data Synchronization, Hall Ticket Eligibility, Automatic Semester Promotion & Historical Records, Event-Driven Notifications & Web Push, and Complete 7-Category Excel/CSV Student Import & Provisioning.

---

## 1. Executive Summary

Phase B transitions CampusOne from a prototype hybrid (`localStorage` + `MOCK_DATA` + permissive/incomplete `firestore.rules`) architecture into a synchronized, Spark-plan compatible, security-hardened Firestore architecture while **preserving all Phase A UI/UX work** (Admin Action Card dashboard, Student ERP/LMS workspace switcher, CampusOne branding) and keeping **Requirement 12 (Google Calendar Integration) ON HOLD**.

All client-side business logic, Firestore security rules (`firestore.rules`), scoped real-time listener management (`RealtimeSyncService`), and unit/security regressions were verified against the local **Firebase Firestore Emulator (`demo-campusone`)** across all **5 roles** (`ADMIN`, `STUDENT`, `FACULTY`, `LIBRARIAN`, `LAB_ASSISTANT`). Outbound production deployments (Firestore rules push, Cloudflare Cron Worker secrets, and VAPID Web Push keys) were intentionally held for explicit user approval.

---

## 2. Requirements Implementation Status

| Req # | Requirement Name | Status | Summary of Outcome |
| :--- | :--- | :--- | :--- |
| **Req 3** | **Hall Ticket Eligibility** | **IMPLEMENTED & VERIFIED** | Authoritative `feePaid === true || adminApproved === true` rule + `status in ['PUBLISHED', 'AVAILABLE']` check enforced both in Firestore Rules (`hallTickets` vs `hallTicketSchedules`) and UI (`ExamFormManagementView` + `HallTicketView`). Zero `STU001`/`MOCK_DATA` fallbacks remain. |
| **Req 4** | **Automatic Semester Promotion & Historical Records** | **IMPLEMENTED (UI/Service/Worker Ready); UNATTENDED CRON BLOCKED ON DEPLOYMENT** | Admin promotion configuration, IST (`Asia/Kolkata`) scheduling metadata, programme semester caps, academic holds, conservative `HOLD_PENDING_POLICY` backlog guard, deterministic idempotent `promotionJobs`, partial-job recovery, non-guessing legacy audit flags, and read-only historical semester selectors in Student ERP/LMS views are complete. Unattended midnight cron execution requires deploying `cloudflare-worker/campusone-scheduler` with Service Account secrets (or Blaze Cloud Scheduler) after user approval. |
| **Req 5** | **Scoped Real-Time Synchronization & Firestore Rules** | **IMPLEMENTED & VERIFIED** | Default-deny `firestore.rules` expanded across all active collections; centralized `RealtimeSyncService` with `VIEW`/`WORKSPACE`/`SESSION` listener scopes, generation staleness guards, bounded query limits, and teardown on view exit, ERP↔LMS switch, and logout. Holiday CRUD migrated to Firestore; PII split into `studentPrivateProfiles`. |
| **Req 12** | **Google Calendar Integration** | **ON HOLD (UNTOUCHED)** | Explicitly skipped per Phase B instructions. `js/services/googleCalendarService.js` has `0` diff; zero Google Calendar API keys or dependencies introduced. |
| **Req 13** | **Notification System & Push Infrastructure** | **IN-APP IMPLEMENTED; SERVER FCM DISPATCH BLOCKED ON SECRETS/CRON** | Fixed `markAllAsRead` bug; replaced global/shared read state with per-user `notificationReads/{uid}_{notifId}`; wired all **9 approved notification events** (zero triggers for unselected LMS/Lab/Problems/Promotion events); implemented Web Push opt-in (`PushNotificationService`, `pushSubscriptions/{tokenHash}`, `firebase-messaging-sw.js`) with strict lock-screen PII sanitization. Server-side HTTP v1 FCM dispatch and unattended Day 13/14/15 library cron reminders require VAPID key + trusted backend secrets. |
| **Req 14** | **Complete 7-Category Excel/CSV Student Import & Provisioning** | **IMPLEMENTED & VERIFIED** | Supports `.xlsx`, `.xls`, and `.csv`; fixed 7-category template + flexible column mapper; validates all 7 categories (Personal, Contact, Parent, Address, Academic, Admission, sanitized `additionalInfo`); preserves leading zeros; parses Excel serial dates; neutralizes CSV/XLSX formula injection; skips & reports live Firestore duplicates; provisions Firebase Auth users via Secondary App with CSPRNG 24-char passwords, password-reset activation email, and atomic Auth rollback on Firestore batch failure. |

---

## 3. Actual Architecture Findings

Inspecting the active codebase established the following architectural facts:
1. **Frontend Stack:** Vanilla ES6 browser scripts loaded sequentially via `<script>` tags in `index.html` using `window.*` globals and Firebase JS SDK **v10.8.1 compat** (`firebase-app-compat.js`, `firebase-auth-compat.js`, `firebase-firestore-compat.js`, and newly added `firebase-messaging-compat.js`). Zero build step or bundler is used.
2. **Primary Student Identifier Convention:** Authenticated role resolution across `admins`, `faculties`, and `authorizedUsers` uses **lowercase email as document ID**. However, historical records in `attendance`, `midTermMarks`, `examResults`, `hallTickets`, and `libraryTransactions` sometimes stored `studentId` as either email or UID (`ST001`/`STU001` in legacy mock paths), requiring backward-compatible read predicates during transition.
3. **Uncommitted Phase A Work Present:** Admin Action Cards (`js/app.js`, `css/`), Student ERP/LMS dual workspace (`js/app.js`, `css/student-portal.css`, `js/views/dashboardStudent.js`, `js/views/libraryView.js`), and updated `profileView.js` branding were active in the uncommitted working tree and preserved.

---

## 4. Existing Vulnerabilities Identified

Six concrete security and data-integrity vulnerabilities were uncovered during pre-implementation audit and resolved in Phase B:

1. **Unprotected Core Collections (Default-Deny Gap):** `firestore.rules` previously only defined rules for `admins`, `faculties`, `authorizedUsers`, `users`, `library*`, `subjects`, `classes`, and `departments`. Core collections (`attendance`, `hallTickets`, `examForms`, `midTermMarks`, `examResults`, `notifications`, `timetables`, `holidays`, `learningResources`, `laboratories`, `labProblemReports`) fell through to default deny, breaking real Firestore reads/writes when mock/localStorage fallbacks were removed.
2. **`users/{uid}` Create Role Spoofing Risk:** `firestore.rules` allowed creating `users/{uid}` without cross-checking `request.resource.data.role` against the user's authoritative `admins`/`faculties`/`authorizedUsers` record. Fixed via `hasVerifiedRoleRecord(email, role)` verification on `create`.
3. **Mutable Protected Student Fields on Self-Update:** `authorizedUsers/{email}` student self-update previously blocked `registrationNo` (unused alias) while leaving `registrationNumber`, `semester`, `department`, `section`, `academicHold`, and `academicYear` editable by a student. Hardened `authorizedUsers` `update` rules with a comprehensive protected-key blocklist.
4. **Over-Exposed Student PII to Faculty Rosters:** `authorizedUsers/{email}` granted full document read to `isFaculty()`, which would expose 7-category sensitive student PII (parent contact numbers, residential addresses, DOB, PIN code, additional info) once imported. Resolved by isolating sensitive PII into **`studentPrivateProfiles/{email}`** (readable/writable **ONLY** by `isAdmin()` and the owning student) while restricting `authorizedUsers/{email}` to roster-safe academic attributes.
5. **Predictable Account Provisioning Passwords:** `CloudFunctionsService._generateTempPassword` generated predictable email-prefix passwords (`email.split('@')[0]`, padded) or weak fallback strings. Replaced with WebCrypto CSPRNG (`crypto.getRandomValues`) 24-character temporary passwords paired immediately with a Firebase password-reset activation link.
6. **`markAllAsRead` Mutation Bug & Shared Broadcast State:** `notificationService.markAllAsRead` previously flipped `n.isRead = true` in the local cache *before* checking `if (!n.isRead)` to queue Firestore batch updates, causing server writes to be skipped (`0` writes). Additionally, broadcast notifications (`recipientId == 'ALL'`) shared a single document `isRead` boolean. Both bugs were fixed via pre-mutation unread computation and per-user `notificationReads/{uid}_{notificationId}` receipts.

---

## 5. Exact Files Modified and Added

### New Checkpoints & Ignored Logs (Local Safety Only)
- `backups/phase_b_checkpoint/firestore.rules.pre_phase_b.bak` (original 9,080-byte rules backup)
- `backups/phase_b_checkpoint/phase_a_working_tree.patch` (81,433-byte uncommitted Phase A diff checkpoint)
- `.gitignore` (added `ui-debug.log*`, `firebase-debug.log*`, `firestore-debug.log*`, `backups/`)

### New Production & Reference Files Added
- `js/services/realtimeSyncService.js` — Scoped (`VIEW`/`WORKSPACE`/`SESSION`) `onSnapshot` registry with generation staleness guard & error handling
- `js/services/phaseBMigrationService.js` — Admin read-only dry-run audit + conflict-safe multi-device holiday reconciler
- `js/services/semesterPromotionService.js` — IST semester promotion config, eligibility/hold/backlog evaluator, idempotent batch runner & recovery
- `js/services/pushNotificationService.js` — User-consented FCM Web Push registration, `pushSubscriptions/{tokenHash}`, lock-screen payload sanitizer, logout deactivation
- `firebase-messaging-sw.js` — Root Service Worker enforcing non-PII lock-screen notifications & `#/<route>` deep links
- `cloudflare-worker/campusone-scheduler/worker.js` — Reference Cloudflare Cron Worker (`30 18 * * *` UTC = `00:00 Asia/Kolkata`) (not deployed)
- `cloudflare-worker/campusone-scheduler/wrangler.toml.example` — Sample Cloudflare Worker Cron config (not deployed)
- `tests/phase_b_emulator_and_unit_tests.mjs` — Automated Firestore Emulator + Node VM verification harness across all 5 roles
- `CAMPUSONE_PHASE_B_REPORT.md` — This report

### Existing Files Updated for Phase B
- `firestore.rules` — Complete default-deny RBAC ruleset covering all active + Phase B collections across 5 roles
- `index.html` — Loaded `firebase-messaging-compat.js` (`10.8.1`) and Phase B services before app bootstrap
- `js/config.js` — Added `FCM_VAPID_PUBLIC_KEY: null` placeholder
- `js/app.js` — Added `RealtimeSyncService` view/workspace cleanup on navigation, Student ERP↔LMS transitions (`syncStudentWorkspaceForRoute`, `switchStudentWorkspace`, `openStudentLmsSection`), and logout
- `js/services/authService.js` — Deactivates push device token (`PushNotificationService.deactivateCurrentDeviceToken()`), detaches all scoped listeners (`RealtimeSyncService.unsubscribeAll()`), and clears notification caches before `FirebaseService.signOut()`
- `js/services/holidayService.js` & `js/views/holidayCalendarView.js` — Migrated holidays CRUD to Firestore `holidays` with scoped `VIEW` listener and color-coding preserved
- `js/services/qrService.js` — Added Firestore `authorizedUsers`/`faculties` async QR identity resolution and repaired notification invocation
- `js/services/midTermMarksService.js`, `js/services/examResultRepository.js`, `js/services/examResultService.js` — Enforced `status == 'PUBLISHED'` student queries, removed `STU001`/`DataStore` fallbacks, fixed missing `await` in `publishResult`, wired Event #4 (`EXAM_RESULTS_PUBLISHED`)
- `js/services/masterTimetableService.js` & `js/services/timetableService.js` — Wired Event #5 (`TIMETABLE_CHANGE`)
- `js/services/libraryService.js` — Persisted `memberEmail`, wired Event #6 (`LIBRARY_TRANSACTION`: issue/return/reissue) and Event #7 (`LIBRARY_REMINDER_FINE`: overdue ₹2/day fine + Day 13/14/15 reminder logic via `LibraryPolicy`)
- `js/services/examFormService.js`, `js/services/hallTicketService.js`, `js/views/examFormManagementView.js`, `js/views/hallTicketView.js`, `js/views/examFormView.js` — Split `hallTickets` / `hallTicketSchedules`, removed `isMockData`/`STU001`, added Admin `Fees Paid/Unpaid` + `Approve/Revoke` + `Publish` + IST audit controls, wired Event #2 (`EXAM_FORM_RELEASED`), Event #3 (`HALL_TICKET_UNLOCKED`), Event #9 (`FEE_UPDATE`), added Student Hall Ticket lock/unlock rendering & historical semester selector
- `js/services/excelImportService.js`, `js/services/bulkImportValidationService.js`, `js/services/cloudFunctionsService.js`, `js/services/studentService.js`, `js/views/bulkImportModal.js`, `js/views/studentsView.js`, `js/views/profileView.js` — Implemented 7-category `.xlsx`/`.xls`/`.csv` import, flexible mapper, formula-safe `.csv`/`.xlsx` error export, CSPRNG Auth provisioning + atomic rollback + `provisioningFailures`, `studentPrivateProfiles` PII isolation, accessible native `<progress>`, Academic Hold & Promotion management in `StudentsView`, and 7-category profile tabs
- `js/services/attendanceService.js`, `js/views/attendanceHistoryView.js`, `js/views/midTermMarksView.js`, `js/views/examResultsView.js`, `js/views/digitalLearningView.js`, `js/views/settingsView.js` — Added `semester`/`academicYear` tagging, `< 75%` attendance shortage deduplicated notification (Event #1), read-only historical semester selectors (`Legacy / Unspecified` included), fixed `collection('faculties')` typo in `digitalLearningView.js`, and added Admin Phase B Dry-Run & Holiday Reconciliation card in `settingsView.js`
- `js/services/notificationService.js` & `js/views/notificationsView.js` — Fixed `markAllAsRead`, added `notificationReads` receipts, Admin `"Publish Announcement"` modal (Event #8), and accessible Web Push permission banner

*(Also retained in working tree without altering their Phase A purpose: `css/student-portal.css`, `js/views/dashboardStudent.js`, `js/views/libraryView.js`.)*

---

## 6. Schema Changes

| Collection | Doc ID | Role / Purpose | Key Fields Added / Separated |
| :--- | :--- | :--- | :--- |
| **`authorizedUsers`** | Lowercase email | Roster-safe Student Identity & Academic Status | `uid`, `email`, `name`, `role: 'STUDENT'`, `status`, `registrationNumber`, `registrationNo` (mirrored), `enrollmentNumber`, `rollNumber`, `programme`, `department`, `branch`, `semester`, `currentSemester`, `section`, `academicYear`, `academicHold`, `academicHoldReason`, `promotionHistory`, `lastPromotedAt` |
| **`studentPrivateProfiles`** | Lowercase email | Isolated Sensitive 7-Category PII (Admin & Owner ONLY) | `email`, `uid`, `dob`, `gender`, `phone`, `alternateEmail`, `fatherName`, `motherName`, `fatherPhone`, `motherPhone`, `permanentAddress`, `residentialAddress`, `city`, `state`, `pinCode`, `admissionNumber`, `admissionDate`, `additionalInfo` (sanitized) |
| **`hallTickets`** | Ticket ID | Preview-Safe Identity + Authoritative Eligibility Flags | `ticketId`, `studentEmail`, `studentId`, `studentName`, `rollNumber`, `enrollmentNumber`, `programme`, `department`, `semester`, `academicYear`, `status` (`DRAFT`/`PUBLISHED`/`AVAILABLE`), `feePaid`, `adminApproved`, `approvedBy`, `approvedAtIst`, `revokedBy`, `revokedAtIst`, `eligibilityHistory` |
| **`hallTicketSchedules`** | Same Ticket ID | Physically Restricted Examination Schedule | `ticketId`, `hallTicketNo`, `subjects[]` (name, code, date, timing, room), `centerCode`, `instructions` |
| **`notificationReads`** | `${uid}_${notificationId}` | Independent Per-User Broadcast Read Receipts | `notificationId`, `uid`, `userEmail`, `readAt` |
| **`pushSubscriptions`** | SHA-256 hash of FCM token | Multi-Device Web/Mobile Push Token Registry | `tokenHash`, `token`, `uid`, `userEmail`, `role`, `platform`, `active`, `updatedAt`, `deactivatedAt` |
| **`promotionConfigs`** | Deterministic config ID | Admin-Configured Semester Promotion Rules | `programme`, `department`, `currentSemester`, `targetSemester`, `maxSemesters`, `academicYear`, `targetAcademicYear`, `scheduledPromotionDate` (YYYY-MM-DD IST), `timezone: 'Asia/Kolkata'`, `backlogPolicy`, `minAttendanceRequired` |
| **`promotionJobs`** | `promo_<prog>_<dept>_s<cur>_to_s<tgt>_<yr>` | Idempotent Job Execution & Partial Failure Recovery | `jobId`, `status` (`RUNNING` / `PARTIAL_FAILURE_RECOVERABLE` / `COMPLETED`), `processedEmails[]`, `failedEmails[]`, `promotedCount`, `startedBy`, `completedAt` |
| **`provisioningFailures`** | Auto ID | Admin Audit Trail for Failed Provisioning Rollbacks | `email`, `uidAttempted`, `phase`, `error`, `rolledBackAuth`, `createdBy`, `createdAt` |
| **`migrationAudit`** | Auto ID | Non-Destructive Audit Flags for Legacy Records | `collection`, `docId`, `reason` (`UNCERTAIN_SEMESTER`), `recordedAt` |
| **`holidays`** | Holiday ID / Slug | Official College Holidays Migrated from LocalStorage | `name`, `date`, `type`, `description`, `status`, `updatedAt`, `updatedBy` |
| **`attendance` / `midTermMarks` / `examResults` / `examForms` / `learningResources`** | Existing IDs | Semester-Aware Historical Versioning | Added optional `semester` (number) & `academicYear` (string) metadata without modifying or overwriting legacy records |

---

## 7. Firestore Security Rule Changes

`firestore.rules` was expanded from 9 partial collections to full **default-deny RBAC rules** covering all active ERP/LMS and Phase B collections across all 5 roles:
- **`isAdmin()`, `isFaculty()`, `isLibrarian()`, `isLabAssistant()`, `isStudent()`** check active role documents in `admins`, `faculties`, and `authorizedUsers` by lowercase `request.auth.token.email`.
- **`hallTicketSchedules/{ticketId}`** uses `get(/databases/$(database)/documents/hallTickets/$(ticketId))` to physically deny Student reads unless:
  1. Owner matches (`studentEmail == email || studentId == email || studentId == uid`), AND
  2. `status in ['PUBLISHED', 'AVAILABLE']`, AND
  3. `(feePaid == true || adminApproved == true)`.
- **`studentPrivateProfiles/{email}`** allows `read, write` ONLY to `isAdmin()` or owning student (`isOwnerEmail(email)`); `FACULTY`, `LIBRARIAN`, and `LAB_ASSISTANT` are explicitly denied (`403`).
- **`authorizedUsers/{email}`** allows roster reads to `isAdmin() || isFaculty() || isLibrarian()` and own read to owning student; student `update` forbids modifying `role`, `status`, `uid`, `email`, `registrationNo`, `registrationNumber`, `enrollmentNumber`, `rollNumber`, `semester`, `currentSemester`, `department`, `programme`, `section`, `academicYear`, `academicHold`, `promotionHistory`.
- **`midTermMarks` & `examResults`** restrict Student reads strictly to `resource.data.status == 'PUBLISHED'` and ownership match.
- **`notifications` & `notificationReads`** prevent non-Admins from updating global broadcast documents (`recipientId == 'ALL'`), restrict staff notification creation to role-approved `category` values, and lock `notificationReads/{uid}_{notifId}` creation/updates to `request.auth.uid`.

---

## 8. Data Migration Strategy

Implemented in `js/services/phaseBMigrationService.js` (surfaced in Admin `SettingsView`):
1. **Strict Non-Guessing Policy:** `runDryRunAudit()` inspects up to 200 records across `authorizedUsers`, `hallTickets`, `attendance`, `midTermMarks`, `examResults`, and `localStorage` (`pams_holidays`). Any historical record missing `semester` where derivation from enrollment cohort/date is ambiguous is counted under `uncertainFlaggedForReview` rather than guessed.
2. **Conflict-Safe Multi-Device Holiday Reconciliation:** `reconcileLocalHolidaysToFirestore({ dryRun })` diffs browser-local `pams_holidays` against Firestore `holidays`:
   - New local holidays (no matching ID or `date+name`) are staged for safe creation in Firestore.
   - Differing statuses/descriptions are surfaced as explicit `conflicts[]` instead of silently overwriting newer cloud edits.
   - `localStorage` entries are preserved until verified in Firestore.
3. **Production Backup First:** Any future production execution of PII extraction or hall-ticket schedule splitting must run only after a timestamped `gcloud firestore export`.

---

## 9. Backup and Rollback Procedure

- **Local Source Checkpoints Created:**
  - Original rules saved to `backups/phase_b_checkpoint/firestore.rules.pre_phase_b.bak` (`9,080` bytes).
  - Pre-Phase-B (Phase A uncommitted) diff saved to `backups/phase_b_checkpoint/phase_a_working_tree.patch` (`81,433` bytes).
- **Production Rollback Strategy (When Approved for Deployment):**
  1. Run pre-deploy Firestore managed export to a GCS bucket before publishing any rules/migrations:
     `gcloud firestore export gs://<BACKUP_BUCKET>/pre-phase-b-$(date +%F-%H%M) --project=poornima-attendance-syst-aa3f1`
  2. Roll back security rules immediately if needed:
     `cp backups/phase_b_checkpoint/firestore.rules.pre_phase_b.bak firestore.rules && firebase deploy --only firestore:rules`
  3. Roll back Phase B promotion jobs using immutable `promotionHistory[]` / `previousSemester` audit metadata rather than destructive deletes.

---

## 10. Listener Lifecycle Implementation

Implemented in `js/services/realtimeSyncService.js` and integrated across `js/app.js`, `js/services/authService.js`, and domain views/services:
- **Three Strict Scopes:**
  1. **`VIEW`** (e.g., `holidayCalendarView`, `examFormManagementView`, `studentsView`): Automatically unsubscribed by `RealtimeSyncService.cleanupViewListeners(currentView)` on navigation away.
  2. **`WORKSPACE`** (`erp` vs `lms` for Student portal): Automatically unsubscribed by `RealtimeSyncService.cleanupWorkspaceListeners(previousWs)` in `syncStudentWorkspaceForRoute`, `switchStudentWorkspace`, and `openStudentLmsSection`.
  3. **`SESSION`** (e.g., active user's bounded notifications feed): Automatically unsubscribed by `RealtimeSyncService.unsubscribeAll()` inside `authService.logout()`.
- **Duplicate & Stale Callback Guards:** Registering an existing listener key replaces the prior `unsubscribe()` first; incoming snapshots verify the registration's monotonic `generation` token and active view/workspace match before invoking `onData()`.
- **Bounded Queries:** Collection listeners apply explicit `.where(...)` scoping and `.limit(...)` caps; `permission-denied` and offline errors degrade gracefully instead of leaving hanging spinners.

---

## 11. Hall Ticket Security Assessment

1. **Four-State Matrix (Confirmed Policy: `feePaid === true || adminApproved === true`):**
   - `feePaid=false, adminApproved=false` → **LOCKED** (`hallTickets` readable; `hallTicketSchedules` returns HTTP `403`).
   - `feePaid=true, adminApproved=false` → **UNLOCKED** (published ticket readable in both collections).
   - `feePaid=false, adminApproved=true` → **UNLOCKED** (published ticket readable in both collections).
   - `feePaid=true, adminApproved=true` → **UNLOCKED** (published ticket readable in both collections).
   - `status !== 'PUBLISHED' && status !== 'AVAILABLE'` (e.g., `DRAFT`) → **BLOCKED EVEN IF FEE PAID & APPROVED** (`hallTicketSchedules` returns HTTP `403`).
2. **Anti-Tampering Guarantees:**
   - Students cannot write to `hallTickets` or `hallTicketSchedules` (`allow write: if isAdmin()`).
   - Print/PDF action buttons are only rendered in `hallTicketView.js` when unlocked (`isEligible && isPublished`).
   - Direct Firestore REST/SDK reads against `hallTicketSchedules/{ticketId}` by the owning student when locked—or by another student when unlocked—are blocked with `403 Permission Denied`.

---

## 12. Semester Promotion Architecture

- **Timezone & Configuration:** Dates evaluated in `Asia/Kolkata`; Admin configures `programme`, `department`, `currentSemester`, `targetSemester`, `academicYear`, `targetAcademicYear`, `scheduledPromotionDate`, `backlogPolicy`, and `minAttendanceRequired` in `promotionConfigs`.
- **Safety Enforcements (`SemesterPromotionService`):**
  1. Validates `currentSemester < maxSemesters` and `targetSemester === currentSemester + 1 <= maxSemesters` (`B.Tech: 8`, `BCA/BBA/B.Sc: 6`, `MCA/MBA/M.Tech: 4`).
  2. Deterministic job key `promo_<prog>_<dept>_s<cur>_to_s<tgt>_<yr>` prevents duplicate execution of the same cohort promotion.
  3. Respects `academicHold === true` (held students skipped and itemized).
  4. Defaults backlog handling to `HOLD_PENDING_POLICY` (any student with `'F'`/`'BACKLOG'`/`'FAIL'`/`'ABSENT'` grades in `examResults` is held and flagged until explicit institutional carry-over rules are supplied).
  5. Preserves Auth UID, email/credentials, and all historical semester documents (`attendance`, `midTermMarks`, `examResults`, `examForms`, `hallTickets`, `subjects`, `learningResources`). Student ERP/LMS views (`AttendanceHistoryView`, `MidTermMarksView`, `ExamResultsView`, `HallTicketView`, `DigitalLearningView`) provide read-only semester filters including `Legacy / Unspecified`.
  6. Supports partial-batch resume via `promotionJobs/{jobId}` (`processedEmails[]`, `PARTIAL_FAILURE_RECOVERABLE`).
- **Unattended Cron Artifact:** `cloudflare-worker/campusone-scheduler/worker.js` implements the `30 18 * * *` UTC (`00:00 Asia/Kolkata`) scheduled trigger structure as a **non-deployed reference** requiring Service Account OAuth2 JWT secrets (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`) via separate user approval.

---

## 13. Notification Infrastructure Assessment

1. **`readBy` Array Rejection Rationale:** Storing per-user read state in an array on `notifications/{docId}` fails three architectural constraints: (a) a student marking a broadcast notification read would require client `update` permission on the shared notification document, enabling race conditions/write contention at 500–5,000 concurrent students; (b) Firestore limits document size (1 MiB) and array growth; (c) security rules cannot easily prevent one user from removing another user's UID from an array without brittle `Set` diffs on large arrays. Using dedicated **`notificationReads/{uid}_{notificationId}`** guarantees O(1) independent reads/writes with strict `request.auth.uid` ownership.
2. **9 Approved Event Triggers Implemented:**
   - **#1 Attendance Shortage (`ATTENDANCE_SHORTAGE`):** Triggers strictly when `< 75%` (`75%` exact does NOT trigger), deduplicated per `{student}_{subject}_{semester}` unchanged shortage key (`attendanceService.js`).
   - **#2 Exam Form Released (`EXAM_FORM_RELEASED`):** Triggered when Admin creates/releases an exam period (`examFormService.js`).
   - **#3 Hall Ticket Unlocked (`HALL_TICKET_UNLOCKED`):** Triggered on state transition from locked to unlocked when published (`hallTicketService.js`).
   - **#4 Examination Results Published (`EXAM_RESULTS_PUBLISHED`):** Triggered on `examResults` publish (`examResultService.js`).
   - **#5 Timetable Changes (`TIMETABLE_CHANGE`):** Triggered on `masterTimetableService` / `timetableService` schedule modifications.
   - **#6 Library Transactions (`LIBRARY_TRANSACTION`):** Triggered on book issue, return, and reissue (`libraryService.js`).
   - **#7 Library Reminders & Fines (`LIBRARY_REMINDER_FINE`):** Preserves 15-day borrowing period, Day 13/14/15 return reminders, and ₹2/overdue-day fine calculation (`LibraryPolicy` + `libraryService.js`). Unattended daily execution of reminders requires the approved backend cron scheduler.
   - **#8 College Announcements (`COLLEGE_ANNOUNCEMENT`):** Triggered via Admin `"Publish Announcement"` flow in `notificationsView.js`.
   - **#9 Fee Payment & Pending Dues (`FEE_UPDATE`):** Triggered when Admin records exam/fee payment or pending-due status changes (`examFormService.js` / `hallTicketService.js`).
3. **Excluded Triggers Confirmed Absent:** Zero automatic triggers were added for new LMS study materials, new lab resources, campus problem reports, or automatic semester promotion.
4. **Web Push & Lock-Screen Privacy (`PushNotificationService` + `firebase-messaging-sw.js`):** Permission prompt is never auto-triggered on page load—only via explicit user button action with inline explanation. `sanitizeLockScreenPayload()` strips marks, fee amounts, roll numbers, and PII, emitting generic alerts (`"CampusOne Update — You have a new update in CampusOne. Sign in to view details."`) with `#/<relatedModule>` deep links. Token deactivated on logout before `signOut()`.

---

## 14. Excel Import and Provisioning Assessment

1. **Formats & Parsing (`ExcelImportService`):** Parses `.xlsx`, `.xls` (via SheetJS with formula evaluation disabled—values extracted as plain strings so spreadsheet formulas/macros never execute, and leading zeros in PIN codes, mobile numbers, enrollment numbers, and registration numbers are preserved) and RFC-compliant `.csv` (`parseCsvText`). Converts Excel numeric serial dates (`38000`–`60000`) via `formatExcelSerialDate()` into `YYYY-MM-DD`.
2. **7-Category Schema & Duplicate Detection (`BulkImportValidationService`):**
   - Validates all 7 categories: **Personal** (`name`, `dob`, `gender`), **Contact** (`phone`, `email`), **Parent** (`fatherName`, `motherName`, `fatherPhone`/`parentPhone`), **Address** (`permanentAddress`, `residentialAddress`, `city`, `state`, `pinCode`), **Academic** (`enrollmentNumber`, `registrationNumber`/`registrationNo`, `rollNumber`, `department`, `branch`, `semester`, `section`), **Admission** (`admissionNumber`, `admissionDate`, `academicYear`), **Additional** (`additionalInfo` sanitized via privileged-key blocklist blocking `role`, `uid`, `status`, `permissions`, `feePaid`, `adminApproved`, `academicHold`, passwords, tokens).
   - Checks duplicates against both in-file rows and live Firestore `authorizedUsers` (`emails`, `registrationNumber`, `enrollmentNumber`, `admissionNumber`, scoped roll numbers)—zero `MOCK_DATA.students` validation. Duplicates are flagged `DUPLICATE`, skipped, and never overwritten.
   - Formula injection defense (`sanitizeForSpreadsheetExport`) prefixes leading `=`, `+`, `-`, `@`, `\t`, `\r` characters with `'` on all downloadable CSV/XLSX error reports.
3. **Secure Provisioning & Rollback (`CloudFunctionsService`):**
   - Requires verified active Admin session (`admins/{email}`).
   - Uses Secondary Firebase Auth App so Admin remains signed in, generates a 24-char CSPRNG password via `crypto.getRandomValues`, triggers Firebase `sendPasswordResetEmail` activation link, splits writes atomically (`authorizedUsers/{email}`, `studentPrivateProfiles/{email}`, `users/{uid}`), and **deletes the Secondary Auth user on Firestore batch failure**, logging recovery metadata to `provisioningFailures`.

---

## 15. Firebase Spark-Plan Compatibility

All interactive workflows run cleanly on the **Firebase Spark (free) plan**:
- Client-side Firestore batch/indexed reads & writes, Secondary Firebase Auth app provisioning, client-side SheetJS parsing, scoped `onSnapshot` listeners, and static hosting require zero Blaze billing.
- No Cloud Functions (`functions/index.js` remains unused) or paid Google Cloud APIs are invoked.
- The two capabilities that inherently require an external always-on server (unattended 00:00 IST cron jobs + FCM HTTP v1 OAuth2 service-account dispatch) are isolated into the optional non-deployed Cloudflare Worker (`30 18 * * *` cron, Cloudflare Workers Free tier supports Cron Triggers).

---

## 16. Estimated Firestore Usage

Assuming a cohort of **1,500 active students**, **120 faculty/staff**, and **500 daily active users (DAU)**:

| Operation Category | Formula (Bounded Queries + Scoped Listeners) | Daily Reads | Daily Writes |
| :--- | :--- | :---: | :---: |
| **Session Auth + Workspace Boot** | 500 logins × (`authorizedUsers/users` + 1 bounded notification feed limit 25 + 1 unread receipts query) | ~14,000 | ~200 |
| **Active View Reads** | 500 DAU × 4 module switches (Attendance, Timetable, Marks, Library; bounded `VIEW` listeners detached on navigate) | ~8,000 | ~150 |
| **Faculty Attendance Marking** | 120 classes/day × (60 roster reads cached in view + 60 attendance writes + ~5 `<75%` shortage notifications) | ~7,200 | ~7,800 |
| **Admin / Exam / Library / Import Ops** | Library circulation + Holiday sync + Exam Form / Hall Ticket toggles + occasional bulk import | ~2,500 | ~1,200 |
| **Estimated Total Daily Consumption** | | **~31,700 / day** | **~9,350 / day** |
| **Firebase Spark Free Quota** | | **50,000 / day** | **20,000 / day** |

*Margin:* Safely inside Spark daily quotas (~63% reads, ~47% writes) **specifically because** unbounded collection listeners were replaced with scoped `VIEW`/`WORKSPACE`/`SESSION` listeners and explicit `.limit()` bounds. During bulk imports (>1,000 students/day), running in staged batches of 200 rows keeps write bursts well below daily limits.

---

## 17. Infrastructure Requirements

| Component | Purpose | Requirement / Status |
| :--- | :--- | :--- |
| **Firebase Firestore Rules** | Enforce Phase B 5-role security & Hall Ticket schedule lock | `firestore.rules` updated locally; **pending user approval to deploy** |
| **Firebase Firestore Composite Indexes** | Support filtered semester + student queries cleanly | May be auto-prompted by Firebase console on first complex query in prod |
| **Web Push VAPID Key Pair** | Browser PushManager subscription for FCM | Configure public key in `PAMS_CONFIG.FCM_VAPID_PUBLIC_KEY` (Firebase Console → Cloud Messaging) |
| **Trusted Backend Cron + FCM Sender** | Unattended 00:00 IST promotion, Day 13/14/15 library reminders, FCM HTTP v1 push delivery | Deploy `cloudflare-worker/campusone-scheduler` (or Blaze Scheduler) + set Service Account secrets (`wrangler secret put`) after user approval |

---

## 18. Static Validation Results

1. **JavaScript / MJS Syntax Verification (`node --check`):**
   - Verified all **39** modified/added `.js` and `.mjs` files (`firebase-messaging-sw.js`, `cloudflare-worker/campusone-scheduler/worker.js`, `js/config.js`, `js/app.js`, 21 `js/services/*.js`, 13 `js/views/*.js`, `tests/phase_b_emulator_and_unit_tests.mjs`).
   - Result: **Exit code `0` (`ALL_39_FILES_SYNTAX_OK`)**.
2. **Modern Web Guidance Baseline Scan (`npx -y modern-web-guidance@latest legacy-scan`):**
   - `index.html`: `totalFindings: 0` (1 file scanned across 38 guides / 52 rules).
   - `css`: `totalFindings: 0` (4 files scanned).
   - `js`: `totalFindings: 0` (99 files scanned; fixed 1 `js/error-cause` finding on `js/services/semesterPromotionService.js:354`).
   - `firebase-messaging-sw.js`: `totalFindings: 0` (1 file scanned).
3. **Requirement 12 Guard Check:**
   - `git diff --stat js/services/googleCalendarService.js`: **empty output (0 lines changed)**.

---

## 19. Emulator Test Results

Executed locally against **Firebase Firestore Emulator (`demo-campusone`, `cloud-firestore-emulator-v1.22.0.jar`) + Node v22.22.1**:
`firebase emulators:exec --only firestore --project demo-campusone "node tests/phase_b_emulator_and_unit_tests.mjs"`

All **15 test blocks** (covering all 17 mandatory logical scenarios plus explicit 5-role coverage across `ADMIN`, `STUDENT`, `FACULTY`, `LIBRARIAN`, and `LAB_ASSISTANT`) **PASSED (`exit code 0`)**:

1. **Unauthenticated Access Denied:** HTTP `403` across `authorizedUsers`, `studentPrivateProfiles`, `hallTickets`, `hallTicketSchedules`, `attendance`, `midTermMarks`, `notifications`.
2. **Cross-Student Isolation:** Student #1 denied HTTP `403` reading Student #2 `authorizedUsers` and `studentPrivateProfiles`.
3. **Faculty PII Isolation:** Faculty CAN read roster `authorizedUsers` (`200`), DENIED `studentPrivateProfiles` (`403`).
   - **3b. Librarian & Lab Assistant Least Privilege:** Librarian CAN write `libraryBooks` (`200`), read `libraryTransactions` (`200`), read roster `authorizedUsers` (`200`), create `LIBRARY` notifications (`200`), DENIED `studentPrivateProfiles` (`403`), `hallTickets` (`403`), `midTermMarks` (`403`), and `EXAM_RESULTS_PUBLISHED` notifications (`403`). Lab Assistant CAN write `laboratories` (`200`), create own `labProblemReports` (`200`), create `learningResources` (`200`), DENIED `studentPrivateProfiles` (`403`), `authorizedUsers` (`403`), another user's `labProblemReports` (`403`), and `attendance` (`403`).
4. **Marks & Attendance Integrity:** Student denied UNPUBLISHED marks (`403`), allowed own PUBLISHED marks (`200`), denied mutating `midTermMarks` (`403`) or `attendance` (`403`).
5. **Privilege & Eligibility Tampering Prevention:** Student denied modifying `hallTickets` (`403`), `role` (`403`), `registrationNumber` (`403`), or `semester` (`403`).
6. **Hall Ticket 4-State Matrix + Unpublished Lock (Scenarios 6, 7, 8):** Owning student CAN read preview-safe `hallTickets` (`200`); `hallTicketSchedules` returns `403` when locked (`false/false`) or `DRAFT` (`true/true`), returns `200` when published + (`true/false`, `false/true`, or `true/true`), and returns `403` for a non-owning student.
7. **Broadcast Read Receipts & `markAllAsRead` Fix (Scenario 9):** Student denied mutating shared broadcast `notifications` (`403`); Student #1 creates `notificationReads/uid-stu-1_NOTIF_BROADCAST_1` (`200`), Student #2 denied spoofing/reading it (`403`) and still sees `getUnreadCount() === 1`; `markAllAsRead` commits batch write before mutating cache.
8. **Attendance Shortage Threshold (Scenario 10):** Exact `75%` triggers `0` notifications; `< 75%` (`74%`) triggers `1` notification and deduplicates identical repeats.
9. **7-Category Excel/CSV Import & Sanitization (Scenario 11):** Preserves leading zeros (`0025PIET099`, `030201`), converts Excel serial dates, neutralizes CSV formula payloads (`'=CMD...`, `'+1234`), rejects `ADMIN`/`role` injection in `additionalInfo`, mirrors `registrationNo`/`registrationNumber`, skips live duplicate rows.
10. **Authorized Provisioning, CSPRNG Passwords & Auth Rollback (Scenario 12):** Non-admin provisioning rejected (`/Unauthorized/`), CSPRNG 24-char passwords avoid email prefix, Secondary Auth user deleted when Firestore batch fails.
11. **Semester Promotion Safeguards (Scenarios 13 & 14):** Non-admin denied `promotionConfigs` (`403`), admin allowed (`200`); MCA semester duration enforced; Cohort preview cleanly segregates Eligible (`1`), Academic Hold (`1`), Backlog `HOLD_PENDING_POLICY` (`1`), and Already Promoted (`1`).
12. **Scoped Listener Lifecycle (Scenario 15):** `VIEW`, `WORKSPACE`, and `SESSION` listeners detach on navigation, ERP↔LMS switch, and logout; stale callbacks dropped.
13. **Push Subscription Security & Payload Sanitization (Scenario 16):** Token docs owner-locked (`200` owner vs `403` other); `sanitizeLockScreenPayload` strips marks, roll numbers, fee balances, and PII.
14. **Preservation & Workspace Routing Regression (Scenario 17):** All 5 role navigation menus (`>= 7` routes each) intact; `App.syncStudentWorkspaceForRoute`, `App.switchStudentWorkspace`, and `App.openStudentLmsSection` switch workspaces and trigger `RealtimeSyncService.cleanupWorkspaceListeners()` with zero `ReferenceError`s.

*Note: All checks above were executed in the local Node VM + Firebase Firestore Emulator; live browser click-through and production Firebase testing were NOT executed and remain pending manual testing.*

---

## 20. Existing Functionality Preservation

- **Preserved Phase A UI/UX:** Admin Action Card Grid Dashboard, Student ERP & LMS segmented workspace switcher (`css/student-portal.css`, `js/views/dashboardStudent.js`), CampusOne branding, and `profileView.js` card proportions remain intact.
- **Preserved Non-Modified Modules:** `js/services/googleCalendarService.js` (Requirement 12 ON HOLD), `functions/index.js`, and existing Firebase project ID (`poornima-attendance-syst-aa3f1`) were untouched.
- **Backward Compatibility:** Student and staff authentication flow (`@poornima.org` lowercase email doc IDs, `mustChangePassword` redirect, secondary-app admin preservation) continues operating seamlessly while supporting legacy UID/email foreign keys during phased transition.

---

## 21. Known Blockers

1. **Unattended Scheduled Execution (Req 4 & Req 13 Library Reminders):** Browser clients cannot guarantee midnight `00:00 Asia/Kolkata` execution without someone logged in. Deploying `cloudflare-worker/campusone-scheduler` with Firebase Service Account secrets (or upgrading Firebase to Blaze for Cloud Scheduler) is blocked awaiting explicit user deployment approval.
2. **Outbound Push Dispatch & Web Push Public Key (Req 13):** Sending live FCM push notifications requires: (a) generating the public VAPID key in Firebase Console and populating `PAMS_CONFIG.FCM_VAPID_PUBLIC_KEY` in `js/config.js`, and (b) deploying the trusted FCM HTTP v1 sender (Cloudflare Worker + Service Account secret).
3. **Institutional Backlog Carry-Over Policy (Req 4):** Automated promotion of students with `'F'`/`'BACKLOG'` grades is intentionally held under `HOLD_PENDING_POLICY` until Poornima Institute's official carry-over/ATKT promotion criteria are supplied.
4. **Requirement 12 (Google Calendar API):** Explicitly **ON HOLD** per user directive.

---

## 22. Manual Testing Checklist

Perform these checks in a local HTTP server + staging Firebase project (or Firebase Emulator Suite UI) before production rollout:

- [ ] **Admin Login & Action Cards:** Verify all 12 Action Cards, existing routes, Exam Form Management fees/approval/publish buttons, Students Academic Hold & Promotion panel, Settings Phase B Dry-Run button, and Notifications Publish Announcement modal.
- [ ] **Hall Ticket 4-State Flow:** Toggle Fee Paid & Admin Approval on a Published vs Unpublished student ticket as Admin; verify Student Hall Ticket view hides subjects/timings/Print/Download when locked/unpublished and unlocks smoothly when published + (`feePaid || adminApproved`).
- [ ] **Student ERP ↔ LMS Switching & Listeners:** Click `[ERP]` / `[LMS]`, Academic History semester dropdowns (`Current` + `Legacy / Unspecified`), Notifications `Mark All as Read` across two separate student logins, and verify clean logout without console errors.
- [ ] **Bulk Import Modal:** Download standard 7-category template; upload `.csv` / `.xlsx` with leading-zero IDs (`0025PIET001`), formula test string (`=1+1`), valid rows, and an existing email duplicate; verify preview counts, accessible `<progress>` bar, error report download, and Admin account creation + activation email.
- [ ] **5-Role Sanity Check:** Sign in briefly as `FACULTY`, `LIBRARIAN`, `LAB_ASSISTANT`, `STUDENT`, and `ADMIN` to verify unchanged non-Admin/Student sidebar layouts and expected permissions.

---

## 23. Production Deployment Instructions (Requires Separate User Approval)

**Do NOT execute until explicitly approved by the user after manual verification:**

1. **Take Mandatory Production Firestore Backup:**
   ```bash
   gcloud firestore export gs://<YOUR_BACKUP_BUCKET>/campusone-pre-phase-b-$(date +%F-%H%M) \
     --project=poornima-attendance-syst-aa3f1
   ```
2. **Deploy Updated Firestore Security Rules:**
   ```bash
   firebase deploy --only firestore:rules --project poornima-attendance-syst-aa3f1
   ```
3. **Run Read-Only Dry-Run Audit First (In Admin Portal → Settings):**
   - Click **Run Phase B Dry-Run Audit**; inspect uncertain legacy semesters and `pams_holidays` conflicts.
   - Approve & execute Holiday Reconciliation (`reconcileLocalHolidaysToFirestore({ dryRun: false })`) before switching completely to cloud holidays.
4. **Configure Web Push VAPID Key (Optional Push Opt-In):**
   - Generate Web Push certificate key pair in Firebase Console → Cloud Messaging → Web configuration and update `PAMS_CONFIG.FCM_VAPID_PUBLIC_KEY` in `js/config.js`.
5. **Deploy Trusted Cron Worker (Optional Automatic Promotion & Daily Library Reminders):**
   ```bash
   cd cloudflare-worker/campusone-scheduler
   cp wrangler.toml.example wrangler.toml
   wrangler secret put FIREBASE_PROJECT_ID
   wrangler secret put FIREBASE_CLIENT_EMAIL
   wrangler secret put FIREBASE_PRIVATE_KEY
   wrangler deploy
   ```
