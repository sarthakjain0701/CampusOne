# CAMPUSONE — FACULTY LEAVE MANAGEMENT IMPLEMENTATION REPORT

**Project:** CampusOne (`poornima-attendance-syst-aa3f1`)  
**Base Commit:** `e8a016a`  
**Scope:** Phase A (Faculty, HOD, Principal/Dean & Admin UI) + Phase B (Firestore Schemas, Security Rules, Atomic Workflow, Balance Ledger, Document Metadata & Notifications). Phase C (Accounts Management / Payroll) deferred.  
**Production Deployment:** NOT executed (local implementation and emulator testing only).

---

## 1. Executive Summary
Implemented the complete Faculty Leave Management System locally on the Firebase Spark (free) plan without modifying unrelated modules, Google Calendar integration, or production records. All 11 approved leave categories, configurable working days (`Asia/Kolkata`), deduplicated holiday exclusion, sequential approval (`Faculty → Dept HOD / Alternate HOD → Principal OR Dean → Admin`), atomic date reservations, idempotent leave balance ledger, restricted medical certificate metadata, and all 6 approved notification categories are implemented and verified against the local Firestore Emulator.

---

## 2. Exact Files Created and Modified

**Created:**
- `js/services/leaveService.js` — Business logic, `Asia/Kolkata` duration calculator, policy/document/balance validation, atomic transactions (`leaveDateReservations` + `leaveBalanceLedger`), all 6 notification triggers, future Accounts Management handoff contract, and Admin dry-run setup utility.
- `js/views/facultyLeaveView.js` — Faculty sidebar view (`#/leave-management`): Apply for Leave, My Applications, Leave Balance, Application Tracking timeline, Leave History, Leave Policy.
- `js/views/leaveApprovalView.js` — Scoped HOD / Alternate HOD & Principal/Dean approval view (`#/leave-approvals`).
- `js/views/adminLeaveView.js` — Admin Action Card view (`#/admin-leave-management`): Overview, Final Processing, All Applications, Leave Policy Settings, Working Days & Workflow, HOD / Principal-Dean Assignments, Department Reports.
- `tests/faculty_leave_emulator_tests.mjs` — Live Firestore Emulator & Node VM verification suite (9 comprehensive blocks).
- `CAMPUSONE_FACULTY_LEAVE_IMPLEMENTATION_REPORT.md` — This report.

**Modified:**
- `js/config/roleConfig.js` — Added `principal` designation metadata (no RBAC escalation).
- `firestore.rules` — Added scoped helpers and default-deny rules for `leaveWorkflowConfig`, `leavePolicies`, `leaveApproverAssignments`, `leaveBalances`, `leaveBalanceLedger`, `leaveDateReservations`, `leaveApplications`, `approvalHistory`, `leaveDocuments`, and 6 leave notification categories.
- `firestore.indexes.json` — Added 5 composite indexes for leave queries.
- `index.html` — Loaded `leaveService.js` and the 3 new leave views.
- `js/app.js` — Registered `#/leave-management` (`FACULTY`), `#/leave-approvals` (`FACULTY`), and `#/admin-leave-management` (`ADMIN`).
- `js/views/dashboardAdmin.js` — Added **Leave Management** Action Card under `Faculty Management`.

---

## 3. Firestore Collections & Schemas
- `leaveWorkflowConfig/default`: `finalApproverRole` (`'ADMIN'` now; `'FINANCE_OFFICER'` later), `weeklyHolidayDays[]`, `timezone: 'Asia/Kolkata'`, `allowNegativeBalanceByDefault`.
- `leavePolicies/{code}`: All 11 categories (`CL`, `SL`, `EL`, `ML`, `MAT`, `PL`, `OD`, `CO`, `LWP`, `HD`, `OL`) with Admin-configured `annualEntitlement`, `isPaid`, `allowHalfDay`, `allowNegativeBalance`, `carryForwardEnabled`, `resetPeriod`, `requireDocument`, `requireDocumentAfterDays`, `maxConsecutiveDays`, `version`, `effectiveFrom`, `status`.
- `leaveApproverAssignments/{uid}_{type}`: `HOD`, `ALT_HOD`, `PRINCIPAL`, `DEAN`, `FINAL_PROCESSOR` (scoped without full Admin privileges).
- `leaveBalances/{facultyUid}_{periodKey}`: Per-category `{ entitlement, used, pending, remaining }`.
- `leaveBalanceLedger/{applicationId}_FINAL_DEDUCTION`: Immutable idempotent deduction trail.
- `leaveDateReservations/{facultyUid}_{YYYY-MM-DD}_{SLOT}`: Concurrency-safe overlap prevention (`FULL` / `FIRST_HALF` / `SECOND_HALF`).
- `leaveApplications/{appId}` + immutable subcollection `approvalHistory/{entryId}`.
- `leaveDocuments/{appId}`: Restricted medical certificate metadata (`<= 25 MB`, `application/pdf`, `image/jpeg`, `image/png`, `confidential: true`).

---

## 4. Security Rules & Approval State Machine
- **Sequential transitions enforced in `firestore.rules`:**
  - `PENDING_HOD_APPROVAL → PENDING_PRINCIPAL_DEAN_APPROVAL | REJECTED` (assigned dept `HOD`/`ALT_HOD`, no self-approval) | `CANCELLED` (applicant only).
  - `PENDING_PRINCIPAL_DEAN_APPROVAL → PENDING_FINAL_PROCESSING | REJECTED` (first valid `PRINCIPAL` **OR** `DEAN` wins atomically, no self-approval).
  - `PENDING_FINAL_PROCESSING → APPROVED | REJECTED` (configured `finalApproverRole`, currently `ADMIN`, no self-approval).
  - Terminal states (`APPROVED`, `REJECTED`, `CANCELLED`) are immutable (`delete: if false`).
- **Rejection requires non-empty `rejectionReason` (`size >= 3`).**
- **`approvalHistory` and `leaveBalanceLedger` are append-only (`update, delete: if false`).**
- **Notifications:** 6 deterministic categories (`LEAVE_SUBMITTED`, `LEAVE_FORWARDED_PRINCIPAL_DEAN`, `LEAVE_FORWARDED_FINAL`, `LEAVE_APPROVED`, `LEAVE_REJECTED`, `LEAVE_CANCELLED`) with `recipientId != 'ALL'` and generic non-PII push text (`"CampusOne Leave Update — Sign in to view details."`).

---

## 5. Leave Calculation & Future Accounts Management Integration
- `LeaveService.calculateLeaveDuration()` uses Admin-configured `weeklyHolidayDays` and active Firestore `holidays` via `HolidayService`, deduplicating overlapping holidays via a `Set` so overlaps are excluded **only once** in `Asia/Kolkata`.
- **Zero hardcoded quotas, working days, or medical thresholds.** Missing configuration blocks submission with a clear configuration-required error.
- `LeaveService.buildAccountsHandoffPayload()` exposes the Phase C integration contract (`facultyUid`, `employeeId`, `department`, `applicationId`, `leaveType`, `fromDate`, `toDate`, `chargeableDays`, `paidDays`, `unpaidDays`, `policyVersion`, `balanceLedgerId`, `finalApproverRole`, `approvalHistory`) with **zero salary deductions or payroll records**.

---

## 6. Verification & Test Results
- **Syntax & JSON checks:** `node --check` passed on `worker.js`, `leaveService.js`, `facultyLeaveView.js`, `leaveApprovalView.js`, `adminLeaveView.js`, `roleConfig.js`, `app.js`, `dashboardAdmin.js`, and `tests/faculty_leave_emulator_tests.mjs` (`SYNTAX_OK`); `JSON.parse` passed on `firestore.indexes.json` (`INDEXES_JSON_OK`).
- **Existing Phase B/1 Suite (`tests/phase_b_emulator_and_unit_tests.mjs`):** **ALL 19 blocks PASSED** (Scenarios 1–21).
- **Existing Requirement 5 + Library Suite (`tests/req5_quiz_emulator_and_unit_tests.mjs`):** **ALL 21 scenarios PASSED** (Scenarios 22–42).
- **Hardened Faculty Leave Suite (`tests/faculty_leave_emulator_tests.mjs`):** **ALL 11 scenarios PASSED** (exit code `0`):
  - **Unit (1–4):** 11 categories & 6 notification categories, configurable working days + holiday overlap deduplication + half-day calc, medical doc threshold validation + dry-run setup utility, Phase C handoff contract (no salary calc).
  - **Live Firestore Emulator (5–10):** Happy path (`Faculty → HOD → Principal → Admin → APPROVED`), cross-dept HOD `403`, self-approval `403`, stage bypass `403`, mandatory rejection reason, cancellation before HOD approval, restricted medical doc metadata (`403` to unrelated faculty/students, replacement/delete blocked `403`), duplicate date reservation `403`, direct client writes to `leaveBalances` & `leaveBalanceLedger` blocked `403` (even for ordinary Admin client sessions), alternate HOD restricted strictly to assigned apps (`403` on unassigned), immutable historical policy version snapshots (`versions/v1` update/delete `403`), all 6 deterministic notification categories & broadcast `403`.
  - **Mocked Trusted Worker (11):** `handleLeaveSubmission` & `handleLeaveDecision` ignore client-spoofed `chargeableDays`, `department`, `isPaidLeave`; block concurrent overlap (`[201, 409]`); block self-approval (`403`); block duplicate final approval (`409`); and finalize approval + ledger atomically (`finalized === 1`).

---

## 7. Trusted Backend Hardening & Known Blockers
- **Trusted Backend Handlers ([worker.js](file:///c:/Users/jnsid/Downloads/CampusOne/cloudflare-worker/campusone-scheduler/worker.js)):** `POST /api/leave/submit` and `POST /api/leave/decision` verify Firebase ID tokens via Google RS256 JWKS. Live REST store wiring for those two routes returns HTTP `503` until deployment approval and Service Account secrets are configured.
- **Direct Balance/Ledger Writes Locked:** `leaveBalances` and `leaveBalanceLedger` deny **all** direct client writes (including ordinary Admin clients); updates execute exclusively via trusted backend service account.
- **Alternate HOD Scoped Strictly:** `ALT_HOD` may read/approve only when `assignedHodUid == request.auth.uid` (no unrestricted department access).
- **Policy Version Snapshots:** Updating a policy archives an immutable `leavePolicies/{code}/versions/v{version}` document.
- **Controlled Reassignment:** `LeaveService.reassignFinalApprover()` audits reassignment of pending applications instead of silently rerouting when global `finalApproverRole` changes.
- **Supporting Document Storage:** Binary medical document uploads require Firebase Storage rules separately (metadata replacement/deletion is locked `403`).

---

## 9. Final Integration Verification Matrix

| Area | Status | Notes |
| :--- | :--- | :--- |
| **Faculty / HOD / Principal-Dean / Admin UI** | Implemented (Manual browser testing pending) | `#/leave-management`, `#/leave-approvals`, `#/admin-leave-management` |
| **Firestore Rules (authoritative protection)** | **Emulator-tested (PASS)** | `leaveBalances`, `leaveBalanceLedger`, `leaveDateReservations`, and `approvalHistory` deny **all** direct client writes (`403`, including ordinary Admin clients). |
| **Real Worker REST Store (`createFirestoreRestStore`)** | **Live Emulator Integration-tested (PASS)** | Scenario 12 connects the actual REST store to `http://127.0.0.1:8080/v1`: concurrent `[201, 409]`, half-day vs full-day overlap `409`, full `HOD → Principal → Admin` chain, atomic balance `10 → 8` + ledger creation, duplicate final approval `409`. |
| **RS256 Firebase ID Token Verification** | **WebCrypto Unit-tested (PASS)** | Scenario 30 verifies signatures, `iss`, `aud`, `exp`, rejects `alg: none`. |
| **Mocked Worker Logic** | **Mock-tested (PASS)** | Leave API spoof protection (Scenario 11), Quiz grading/cron/push queue, Library Day 13/14/15 reminders. |
| **Confidential Document Binary Storage** | **Pending Infrastructure** | Metadata rules locked (`403` replace/delete); actual binary upload/download requires Firebase Storage rules + Spark Storage quota check. |
| **Live FCM Push Delivery** | **Pending Production Credentials** | Requires `FCM_VAPID_PUBLIC_KEY` + deployed Worker Service Account secrets. |
| **Phase C Accounts Management / Payroll** | **Intentionally Deferred** | Zero salary math or payroll records created. |

---

## 10. Manual UI Testing Checklist (All 6 Accounts)

- [ ] **Faculty (`#/leave-management`):** Verify auto-populated name/ID/department, live holiday-deduplicated duration preview, Apply, Cancel before HOD approval, Tracking timeline, Balance, History, Policy. Verify `#/admin-leave-management` is blocked.
- [ ] **Department HOD (`#/leave-approvals`):** Verify assigned-department pending applications appear, Approve & Forward to Principal/Dean works, Reject requires remarks, cross-department applications are hidden, self-approval is blocked.
- [ ] **Alternate HOD (`#/leave-approvals`):** Verify regular unassigned faculty leave is hidden (`403`); HOD's own leave routed to `ALT_HOD` is visible and approvable.
- [ ] **Principal (`#/leave-approvals`):** Verify only `PENDING_PRINCIPAL_DEAN_APPROVAL` applications appear; approve advances to `PENDING_FINAL_PROCESSING`.
- [ ] **Dean (`#/leave-approvals`):** Verify conflicting second decision on an already-approved application is rejected (`Already processed`).
- [ ] **Admin (`#/admin-leave-management`):** Verify Leave Management Action Card under `Faculty Management`; test Overview, Final Processing, All Applications, Policy Settings, Working Days, Approver Assignments, and Dept Reports. Verify desktop & mobile responsiveness and unchanged ERP/LMS/Quiz/Exam/Library views.

---

## 11. Exact Deployment Order (When Separately Approved)
1. Read-only JSON backup of existing affected collections.
2. `firebase deploy --only firestore:rules,firestore:indexes --project poornima-attendance-syst-aa3f1`
3. Wait for all composite indexes to reach **Enabled** status.
4. Deploy `cloudflare-worker/campusone-scheduler` with `wrangler secret put` (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, optional `ALLOWED_ORIGIN`).
5. Configure `leaveWorkflowConfig/default`, all 11 `leavePolicies`, `leaveApproverAssignments`, and initial `leaveBalances` in `#/admin-leave-management`.
6. Configure `PAMS_CONFIG.FCM_VAPID_PUBLIC_KEY` and worker URL in `js/config.js`.
7. **Rollback:** Restore prior `firestore.rules`, disable Worker leave/cron routes, hide leave nav items — preserving all `leaveApplications`, `leaveBalanceLedger`, and `approvalHistory` records.
