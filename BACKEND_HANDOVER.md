# CampusOne — Backend Developer Handover (`BACKEND_HANDOVER.md`)

> **Status:** Local verification complete through **Phase 6.4E** (including Phase 6.4C.1 + 6.4D).  
> **Production deployment status:** **`NO-GO`** pending backend-owner review, authoritative data reconciliation, index/rules/Worker deployment, live UAT, and explicit release approval.

---

## 1. Project Overview & Responsibility Boundaries

- **Application:** CampusOne (formerly PAMS / PAS) — Institutional ERP + LMS for Poornima Institute of Engineering & Technology / Poornima Group of College, Jaipur.
- **Stack:** React `19.3.1`, strict TypeScript `7.1.2`, custom Vite `8.4.6` classic-frontend build (`vite.config.mts`), custom CSS, Firebase JS SDK `10.8.1` (Auth + Cloud Firestore, Spark-compatible architecture), Cloudflare Worker source (`cloudflare-worker/campusone-scheduler/worker.js`), Vercel static hosting (`vercel.json`).
- **Active Portal Roles (5) & Route Counts (85 total):**
  - `ADMIN` (`34`), `FACULTY` (`14`), `STUDENT` (`16`, ERP blue + LMS green/teal workspaces), `LIBRARIAN` (`13`), `LAB_ASSISTANT` (`8` — 7 visible sidebar items + global `change-password` route).
- **Protected Production Identifiers (NOT accessed during local verification):**
  - Firebase project: `poornima-attendance-syst-aa3f1`
  - Production frontend: `https://campusone-pgc.vercel.app`
- **Discontinued Staging (do NOT recreate or reconnect):**
  - Vercel `campusone-staging` & `staging_dist` (deleted previously).
  - Firebase `campusone-staging-261231` (`776719396077`, manual deletion confirmed by user).
- **Ownership Split:**
  - **Frontend developer (this handover):** React/TSX UI, client services, local `firestore.rules`, local `firestore.indexes.json`, local Worker source, isolated `demo-campusone` emulator verification.
  - **Backend developer (you):** Production Firebase/Google Cloud project, Firestore rules & index deployments, Worker secrets/deployment/crons, Vercel env/deployment, authoritative data reconciliation/backups, live UAT, and monitoring.

---

## 2. Repository Branch, Committed Baseline & Uncommitted Local Changes

- **Repository root:** `C:\Users\jnsid\Downloads\CampusOne` (branch `main`).
- **Committed baseline HEAD:** `9f0c4b984f7ab213e9ed7b9302da1302cb9b8e9e` (`LOCAL IMPLEMENTATION, TESTING AND VERIFICATION ONLY`), which includes all 12 Phase 6.4B+C fixes (`P64A-001` through `P64A-012`) and `tests/phase64bc.mjs` + `tests/phase64bc_emulator.mjs`.
- **Uncommitted Phase 6.4C.1 + 6.4D changes (preserved, NOT yet committed or pushed to remote):**
  - `firestore.rules` — hardened `isAuthenticated()` with `('email' in request.auth.token) && request.auth.token.email is string && request.auth.token.email.size() > 0` so email-less JWTs return clean `false` (`403`) instead of throwing `Property email is undefined on object`.
  - `src/dashboards/StudentData.ts` — guarded `fetchUpcomingExams()` when `this.profileMissing === true` to avoid firing an unnecessary `403` `examPeriods` list query for accounts missing an `authorizedUsers/{email}` profile.
  - `CAMPUSONE_PROJECT_TRACKER.md` — appended Phase 6.4C.1 + 6.4D (`CP01`–`CP30`) and Phase 6.4E (`CP01`–`CP28`) sections.
  - `BACKEND_HANDOVER.md` — this document (updated in place for Phase 6.4E).
- **Uncommitted Phase 6.4E frontend improvements & permanent tests (NOT yet committed or pushed to remote):**
  - `E01` Complete Faculty directory search: `src/erp/useRoster.ts` (exposes `cursor` ref) and `src/erp/FacultyView.tsx` (debounced `280ms`, sequence-token-guarded, `Map`-deduplicated bounded progressive cursor scan via existing `facultyService.loadFaculty(cur, 100)`, whitespace normalization, exact substring matching on `name`/`employeeId`/`email`, safe loading empty state, offline error + Retry, drawer pool lookup, Load More hide/restore, mutation/`uid` invalidation; **zero** new composite indexes and **zero** changes to `facultyService.ts` contract).
  - `E02` Voluntary Change Password discoverability: `src/erp/ProfileView.tsx` (adds compact `44px` `Update Password` button inside the security row strictly for `FACULTY`, `LIBRARIAN`, and `LAB_ASSISTANT` — zero duplication with existing `ADMIN`/`STUDENT` header dropdowns) and `src/erp/ChangePasswordView.tsx` (distinguishes voluntary mode with `Cancel` → `profile` from forced `mustChangePassword` gate with no Cancel, explicit `>=6` char check, friendly `auth/requires-recent-login` message).
  - `E03` Remaining `44×44px` touch-target refinements: `css/styles.css`, `css/erp-overrides.css`, `css/admin-portal.css`, `css/student-portal.css` (`0` visible controls below `44px` or `24px` across all 11 audited screens; `1×1` visually hidden `sr-only` skip links exempted).
  - `E04` Permanent missing-profile & email-claim regression coverage: `tests/phase64e.mjs` (`4` Node tests) and `tests/phase64e_emulator.mjs` (`692` emulator checks covering email-claim variants, `examPeriods` isolation, and 650-doc E01 cursor pagination).

> **Important:** Do **not** assume HEAD or uncommitted changes exist in any deployed environment or remote branch until explicitly reviewed, merged, and released.

### Files Requiring Backend Review
- `firestore.rules` (all role guards, `P64A-001/002/005/007`, hardened `isAuthenticated()`)
- `firestore.indexes.json` (`26` composite indexes, `0` fieldOverrides)
- `cloudflare-worker/campusone-scheduler/worker.js` (Quiz grading/auto-finalization, Leave API, Library reminders, and `P64A-011` `reconcileExpiredReservations`)
- `cloudflare-worker/campusone-scheduler/wrangler.toml.example` (reference template only — no live `wrangler.toml` exists)
- `vercel.json` (security headers, `Cache-Control: no-cache` on `index.html` and `firebase-messaging-sw.js`)
- `src/config/public.ts` & `env.js.example` (public client config keys)
- `src/services/cloudFunctionsService.ts` (client-side secondary-app provisioning, Spark-compatible)
- `src/services/assignmentService.ts` (`syncExistingAssignmentsToAuth`)
- `tests/backfill_enrolled_subjects.mjs` (emulator-only!)
- `tests/backfill_search_fields.mjs` (dry-run by default; requires explicit `ALLOW_PROD_BACKFILL=YES`)

---

## 3. Firestore Rules, Schema & Composite Index Handover

### Key Security Corrections Active in Local `firestore.rules`
1. **Student enrollment protection (`P64A-001`):** `authorizedUsers/{email}` self-update requires `isStudent()` (active `STUDENT`) and blocks `'enrolledSubjects'` alongside identity/academic/hold/fee fields.
2. **Faculty assignment protection (`P64A-002`):** `faculties/{email}` self-update requires `resource.data.status == 'ACTIVE'` and blocks `'role'`, `'status'`, `'uid'`, `'employeeId'`, `'email'`, `'assignedSubjects'`, `'assignedClasses'`, `'subjectIds'`.
3. **Scoped faculty writes (`P64A-005`):** `attendance`, `midTermMarks`, `examResults`, and `notifications` require `isFacultyAssignedToSubject(subjectId)` (checking active `facultySubjectAssignments/{uid}_{subjectId}` **or** Admin-owned `faculties/{email}.assignedSubjects`), enforce immutable `studentId`/`subjectId`/`date`/`classId`/`sectionId`/`facultyId`, validate optional numeric marks bounds, and restrict shortage/result notifications to non-broadcast `STUDENT` recipients with matching `subjectId`.
4. **Fines, versions & leave (`P64A-007`):**
   - `libraryFines/{docId}`: Librarian updates limited to `['PENDING','PARTIAL'] → ['PARTIAL','PAID']`, `affectedKeys().hasOnly([...])`, monotonic paid/remaining/paise values, `PAID` requires 0 remaining; waivers remain Admin-only.
   - `assignmentSubmissions/{id}/versions/{v}`: create validated with `existsAfter`/`getAfter` (`status in ['SUBMITTED','REOPENED']`, `versionNumber == currentVersion`, `versionId == 'v' + versionNumber`). Updates/deletes remain denied (`false`).
   - `leaveApplications`: create `finalApproverRole` must match trusted `leaveWorkflowConfig/default` (defaults to `'ADMIN'` when absent).
5. **Email-less token guard (Phase 6.4C.1 `V02`):** `isAuthenticated()` checks `'email' in request.auth.token && request.auth.token.email is string && request.auth.token.email.size() > 0`.

### Pre-Deployment Data Risk Warning
**Do NOT deploy tightened `firestore.rules` before auditing and reconciling authoritative data in production:**
- If existing faculty accounts lack `facultySubjectAssignments/{uid}_{subjectId}` **and** lack `faculties/{email}.assignedSubjects`, legitimate assigned faculty will receive `403 permission-denied` on attendance, mid-term marks, exam results, quizzes, and academic notifications.
- If existing students lack `authorizedUsers/{email}.enrolledSubjects`, strict quizzes (`allowCohortFallback != true`) will deny access (`403`).
- If `authorizedUsers` / `faculties` / `subjects` / `libraryBooks` / `learningResources` / `laboratories` lack normalized `*Lower` fields, Global Search prefix queries will return incomplete matches.

### Key Collection & Subcollection Checklist
| Collection | Role / Responsibility | Critical Fields / Protected Constraints |
|---|---|---|
| `admins/{email}` | Active Admin role docs (lowercase email ID) | `uid`, `email`, `role: 'ADMIN'`, `status: 'ACTIVE'` |
| `faculties/{email}` | `FACULTY`, `LIBRARIAN`, `LAB_ASSISTANT` | `uid`, `email`, `role`, `status`, `employeeId`, Admin-only `assignedSubjects` |
| `authorizedUsers/{email}` | Roster-safe Student profiles | `uid`, `email`, `role: 'STUDENT'`, `status`, `department`, `semester`, `section`, `classId`, Admin-only `enrolledSubjects` |
| `studentPrivateProfiles/{email}` | Restricted student PII (Admin / self only) | `phone`, `residentialAddress`, `city`, `state`, `pinCode` |
| `users/{uid}` | Centralized session mirror | `uid`, `email`, lowercase `role`, `status` |
| `facultySubjectAssignments/{uid}_{subjectId}` | Authoritative subject-assignment mapping | `facultyUid`, `subjectId`, `status` (`'ACTIVE'`), `academicYear` |
| `attendance` | Attendance records | `studentId`, `studentEmail`, `subjectId`, `classId`, `facultyId`, `date`, `status` (`PRESENT`/`ABSENT`) |
| `midTermMarks` | Mid-term scores (students read `PUBLISHED` own only) | `studentId`, `subjectId`, `obtainedMarks`, `maxMarks`, `status`, `semester` |
| `examResults` | Semester exam results (`PUBLISHED` own only) | `studentId`, `subjectId`, `marks`, `maxMarks`, `status`, `semester` |
| `notifications` | Direct + role broadcasts (plus `notificationReads`) | `category`, `recipientId`, `recipientRole`, `recipientEmail`, `subjectId` (for academic alerts) |
| `assignmentSubmissions` + `/versions/{v}` | Student coursework + immutable history | `submissionId = {assignmentId}_{uid}`, `currentVersion`, `status` |
| `assignmentEvaluations` + `/history/{h}` | Private draft / published feedback | `feedbackPublished` (unpublished never readable by students) |
| `libraryBooks`, `libraryBookCopies` | Catalog + physical copies | `totalCopies`, `availableCopies`, `issuedCopies`, `reservedCopies` (`>= 0`) |
| `libraryTransactions` | Issue/return ledger | `status` (`ISSUED`/`OVERDUE`/`RETURNED`), `dueDate`, `memberEmail`, `userId` |
| `libraryFines` + `libraryFineLedger` | Fines + immutable payment/waiver ledger | `amount`, `amountPaise`, `amountPaid`, `paidPaise`, `remainingBalance`, `remainingPaise`, `status` (`PENDING`/`PARTIAL`/`PAID`/`WAIVED`) |
| `libraryReservations` | 48-hour `READY` holds & queues | `bookId`, `memberEmail`, `userId`, `status`, `readyExpiresAt` |
| `quizzes`, `/questions`, `quizAnswerKeys`, `quizSubmissions`, `quizAttempts` | LMS quizzes (answer keys never readable by students; `quizAttempts` Worker-only writes) | `status`, `deadlineEpochMs`, `version`, `effectiveDeadlineEpochMs`, `answers` |
| `leaveWorkflowConfig/default`, `leavePolicies`, `leaveApproverAssignments`, `leaveApplications`, `leaveBalances`, `leaveBalanceLedger`, `leaveDateReservations` | Faculty leave workflow (`balances`/`ledger`/`reservations` Worker-only writes) | `finalApproverRole` (`'ADMIN'` / `'FINANCE_OFFICER'`), `status`, `workingDates`, `balanceDeducted` |

### Composite Index Inventory (`firestore.indexes.json` — `26` total, `0` fieldOverrides)
Added in Phase 6.4B (`P64A-006` & `P64A-011`):
1. `authorizedUsers` (`COLLECTION`): `department ASC`, `semester ASC`, `status ASC`, `email ASC` — required by Worker `queryEligibleStudents`. Existing 3-field index is preserved.
2. `libraryReservations` (`COLLECTION`): `status ASC`, `readyExpiresAt ASC` — supports ordered `READY` hold expiry queries.

All other `24` indexes (`quizzes`, `quizSubmissions`, `quizAttempts`, `notifications`, `pushSubscriptions`, `leaveApplications`, `leaveApproverAssignments`, `leaveBalanceLedger`, `assignmentSubmissions`, `libraryReservations`, `libraryFineLedger`, `attendance`, `labProblemReports`, `libraryTransactions`) remain unchanged.

> **Verification split:** Static JSON integrity and emulator query execution are **VERIFIED**. Deployed production composite index builds (`READY` state) are **UNVERIFIED** — the emulator does not certify production index builds.

---

## 4. Cloudflare Worker, Endpoints & Environment Configuration

### Source & Templates
- Worker source: `cloudflare-worker/campusone-scheduler/worker.js`
- Reference template: `cloudflare-worker/campusone-scheduler/wrangler.toml.example` (do NOT commit a live `wrangler.toml` with secrets)
- Cron schedules (defined in template; NOT active remotely):
  - `30 18 * * *` (00:00 IST daily): `processLibraryReturnReminders` + `reconcileExpiredReservations` (semester promotion remains ON HOLD pending ATKT policy).
  - `*/10 * * * *` (every 10 minutes): `processQuizDeadlineReminders`, `processQueuedQuizPushes`, `processPendingSubmissions`, `finalizeExpiredQuizAttempts`, `reconcileExpiredReservations`.

### Worker HTTP API Endpoints
| Path | Method | Auth | Purpose |
|---|---|---|---|
| `/api/time` | `GET` | Public | Server epoch ms + IST display (`Asia/Kolkata`) |
| `/api/quiz/start` | `POST` | Bearer Firebase ID Token (RS256 verified in Worker) | Start or restore `quizAttempts` (`effectiveDeadlineEpochMs`) |
| `/api/quiz/draft` | `POST` | Bearer Firebase ID Token | Persist validated draft answers pre-deadline |
| `/api/quiz/submit` | `POST` | Bearer Firebase ID Token | Server-side grading, duplicate `409`, reminder cancel |
| `/api/leave/submit` | `POST` | Bearer Firebase ID Token | Authoritative leave date calc, holiday exclusion, overlap reservation |
| `/api/leave/decision` | `POST` | Bearer Firebase ID Token | Role-verified HOD / Principal / Dean / Final approver decision |

### Configuration Names (NO secret values included)
| Classification | Key Name | Where Used | Notes |
|---|---|---|---|
| **Private Worker Secret** | `FIREBASE_PROJECT_ID` | `worker.js` (`env.`) | Set to `poornima-attendance-syst-aa3f1` on approved deploy |
| **Private Worker Secret** | `FIREBASE_CLIENT_EMAIL` | `worker.js` (`env.`) | Service account email (Firestore REST + FCM HTTP v1) |
| **Private Worker Secret** | `FIREBASE_PRIVATE_KEY` | `worker.js` (`env.`) | Service account PEM private key; **never** expose in frontend |
| **Worker Public Var** | `ALLOWED_ORIGIN` | `worker.js` (`env.`) | Set to `https://campusone-pgc.vercel.app` (restrict CORS from `*`) |
| **Public Frontend Config** | `ACADEMIC_YEAR` | `src/config/public.ts` (`window.PAMS_CONFIG`) | Currently `"2025–26"`; read dynamically via `AcademicYear.resolve()` |
| **Public Frontend Config** | `QUIZ_WORKER_URL` | `src/config/public.ts` (`window.PAMS_CONFIG`) | Currently `null` (Spark-only fallback); set to deployed Worker HTTPS URL |
| **Public Frontend Config** | `LEAVE_WORKER_URL` | `src/config/public.ts` (`window.PAMS_CONFIG`) | Currently unset; set to deployed Worker HTTPS URL when Leave API live |
| **Public Frontend Config** | `FCM_VAPID_PUBLIC_KEY` | `src/config/public.ts` (`window.PAMS_CONFIG`) | Currently `null`; public Web Push VAPID key only |
| **Optional Frontend** | `GOOGLE_CALENDAR_API_KEY`, `GOOGLE_CALENDAR_ID` | `env.js.example` / `googleCalendarService.ts` | Optional read-only calendar sync; degrades gracefully if unset |
| **Local Emulator Only** | `LOCAL_UAT_MODE`, `AUTH_EMULATOR_URL`, `FIRESTORE_EMULATOR_HOST`, `FIRESTORE_EMULATOR_PORT` | `src/config/localUatBootstrap.ts` | Activated strictly on loopback `127.0.0.1`/`localhost` with `?uat=1` |

### Local Verification Snapshot (Phase 6.4E)
- **Build (isolated `--outDir`, user `dist/` preserved):** `npm run typecheck` (`0`), isolated `vite build` (`0`, `63` files, `diff` vs pre-existing `dist/` limited strictly to the 4 CSS files + `js/app.js`), `worker.js` syntax (`0`), `11/11` external scripts with SHA-384 SRI, `stagingLeak=false`, `secretHits=0`.
- **Node & migration:** `53/53` Node tests (`49` existing + `4` `tests/phase64e.mjs`, exit `0`), `phase1-staff` (`0`), `services32` (`43/45/529`, `0`), `operations32` (`21` strict / `22` verified corrected, `0`), `utilities` (`178/178`, `0`), `catalog5` (`106`, `0`), `cleanup5` (`0`). (`resources34.mjs` exited `1` solely on `css/admin-portal.css` vs intentionally preserved pre-existing `dist/`; rerun after authorized `dist/` rebuild.)
- **Firebase emulators (`demo-campusone`):** `893/893` checks across all 8 suites (`19+21+12+57+20+7+65+692`, all exit `0`).
- **E01–E03 browser verification:** E01 Faculty search (`650` extra + `3` role records): first deep search `7` calls / `600` reads (`1061ms`), repeat searches **`0` calls / `0` reads**, p1/p2/301/650/case/whitespace/email/dup (`2` unique)/clear/Load More (`50→100`)/drawer/edit/offline+Retry/student-denied all passed. E02 voluntary access on all 5 roles + forced Auth password change (`oldRejected=true`, `newAccepted=true`, `storageClean=true`). E03 **`0` visible `<44px` and `0` `<24px`** across all 11 audited screens.
- **Real browser CSV downloads (`CP22`):** All 4 verified via UI buttons & RFC-4180 parser — Attendance (`523 B`, BOM, `11` rows, Hindi, `'=SUM`, `100%`/`0%`/`NO_DATA`), Inventory (`94 B`, BOM, `2` rows), Circulation (`234 B`, BOM, `2` rows, `'=CMD`, Hindi), Fines (`519 B`, BOM, `5` rows, `PARTIAL 100/40/60`, `WAIVED`); Student denied Reports.
- **Local Worker HTTP (`CP23`, Mode B):** Quiz (`400`/`201`/`200`/`finalized=1`/`409`), Leave (`201`/`409`/`403`/`200`/`200`/`200 APPROVED`), Library concurrent `reconcileExpiredReservations` (`expired=2`, `malformed=1`, `unexpired=1`, rerun `expired=0`).
- **Browser & perf matrix:** Chromium `85/85` role-routes (`0px` overflow desktop/mobile, `16/16` negative probes, invalid hash redirect, `0` pageErrors). Chrome `159`, Edge `159`, Firefox `144`, WebKit `26` (`listenCancelsCount: 2` platform abort, `otherErrors: []`) across `9` viewports & `3` zooms (`125%`/`150%`/`200%`). Minified `dist_after` 3-run median: DCL `822ms`, load `861ms`, FCP `856ms`, CLS `0`, JS `1,796,653 B`, CSS `185,865 B`. Stability: `50` nav (`listeners 4→4`), `20` modals (`activeModals: 0`), `10` ERP/LMS, `10/10` account switches, `firebaseApps: 1`.

### Local Worker Verification Mode & Known Limitation
- `wrangler` is **not** installed locally (`cloudflared.exe` is Tunnel-only).
- Verified via **Mode B** (loopback HTTP harness `tests/uat_local_worker.mjs` invoking actual Worker handlers against real `demo-campusone` Firestore REST) plus direct exported handler calls (`reconcileExpiredReservations`, `processLibraryReturnReminders`, `finalizeExpiredQuizAttempts`).
- **Limitation:** Real Cloudflare Workers V8 isolate limits (CPU time, 50-subrequest budget per run, cron overlap timing, production RS256 JWKS fetch, real FCM HTTP v1 delivery) are **NOT** certified by local Node simulation and must be smoke-tested after deployment.
- **Note on Faculty directory & `listenToFaculty()`:** `src/services/facultyService.ts` retains `listenToFaculty()` bounded at `limit(300)` with **zero active callers in `src/`**. `FacultyView.tsx` uses paginated `loadFaculty(cursor, 50)` plus Phase 6.4E `E01` progressive cursor scanning (`loadFaculty(cur, 100)`, `0` extra reads on subsequent searches after scan completes, invalidated on mutation/refresh/account switch/unmount). Note: because `loadFaculty` uses `orderBy('name', 'asc')`, any legacy faculty document lacking a `name` field entirely would not appear in the directory list or search (normal provisioning enforces `name` required).
- **Note on voluntary Change Password:** `ChangePasswordView.tsx` reuses Firebase Auth `updatePassword()` without introducing a separate client-side password database or current-password field; older sessions rely on Firebase Auth's `auth/requires-recent-login` safeguard (now surfaced with a clear sign-out/sign-in message).

---

## 5. Backend Deployment & Rollback Checklist (DO NOT EXECUTE WITHOUT APPROVAL)

1. **Obtain explicit written deployment approval** from project owner / institution.
2. **Review & freeze approved commit** (commit Phase 6.4C.1 + 6.4D + 6.4E diff only after review; tag release). **Verify whether connected Vercel/hosting auto-deploys on Git push before pushing any commit.**
3. **Verify target project & account ownership:** confirm `poornima-attendance-syst-aa3f1` and `campusone-pgc.vercel.app` (never rely on default CLI alias).
4. **Diff deployed config vs local:** compare currently deployed Firestore rules, composite indexes, Worker code/vars, and Vercel env against local repository.
5. **Create & verify Firestore backup** (PITR / scheduled export to approved location) before any rules/data change.
6. **Audit authoritative mappings (read-only first):**
   - `facultySubjectAssignments` vs active `assignments` and `faculties.assignedSubjects`.
   - `authorizedUsers.enrolledSubjects` completeness & accuracy.
   - Normalized `*Lower` search fields.
7. **Special handling for backfill utilities:**
   - `assignmentService.syncExistingAssignmentsToAuth({ dryRun: true })` — Admin UI/utility; review dry-run report before any explicit apply.
   - `tests/backfill_enrolled_subjects.mjs` — **INTENTIONALLY EMULATOR-ONLY** (hard-refuses non-`demo-*` projects and non-loopback hosts). **Do NOT bypass its safety guard.** Design and review a separate production-safe manifest procedure if production enrollment backfill is required.
   - `tests/backfill_search_fields.mjs` — dry-run by default; requires explicit `ALLOW_PROD_BACKFILL=YES` plus approved backup and review before any live apply.
   - **Never guess `enrolledSubjects` or faculty assignments from attendance or catalog records.**
8. **Deploy `firestore.indexes.json`** (`26` indexes) and **wait until all indexes show `READY`** in Firebase Console.
9. **Reconcile approved authoritative mappings** before enforcing stricter rules.
10. **Coordinate compatible `firestore.rules` + frontend release** (`window` config URLs aligned).
11. **Configure Worker secrets** (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `ALLOWED_ORIGIN`) securely via Cloudflare secret store (never commit values).
12. **Deploy `cloudflare-worker/campusone-scheduler/worker.js`** and verify `/api/time` returns `200`.
13. **Verify scheduled runs safely** (`30 18 * * *` and `*/10 * * * *`) — confirm zero duplicate reminders, clean `reconcileExpiredReservations` logs without PII, and no `403`/`5xx` spikes.
14. **Set public frontend config** (`QUIZ_WORKER_URL`, `LEAVE_WORKER_URL`, optional `FCM_VAPID_PUBLIC_KEY` / Google Calendar) and deploy frontend (`dist/` via Vercel `npm run build`).
15. **Execute authorized production smoke tests** (Section 6 below) using dedicated approved UAT accounts.
16. **Monitor** Firestore permission-denied counts, Worker errors, quota usage, and latency; obtain final release acceptance.

### Rollback Guidance
- **Frontend:** Instant rollback to previous immutable Vercel deployment.
- **Worker / Crons:** Pause cron triggers and/or roll back to previous Cloudflare Worker version (`wrangler rollback`).
- **Firestore rules:** Redeploy prior backed-up ruleset immediately if unexpected `403` denials block legitimate staff/student workflows (never weaken to `allow read, write: if true`).
- **Indexes:** Keep additive indexes in place during rollback (harmless and avoids rebuild lag).
- **Data migrations:** Never perform destructive batch deletes/restores without separate explicit approval and verified backup.

---

## 6. Manual UAT & Backend Acceptance Checklist

| Area / Role | Task | Expected Result | Owner | Status | Dependency | Approval Required |
|---|---|---|---|---|---|---|
| **ADMIN** | Staff provisioning (secondary Auth) | New account created without logging out Admin; rollback on write failure | Backend + QA | NOT VERIFIED (live) | Prod Auth | Release approval |
| **ADMIN** | Timetable assignments & `facultySubjectAssignments` | Active assignment mirrors cleanly into `facultySubjectAssignments` | Backend + QA | NOT VERIFIED (live) | Rules + backfill | Release approval |
| **ADMIN** | Attendance report + Export CSV | Real Excel/Sheets open shows UTF-8 Hindi, `0%` vs `—` (`NO_DATA`), no formula exec | QA | NOT VERIFIED (live) | Deployed frontend | None |
| **ADMIN** | Marks/result publication + Lab Reports confirm dialog | Published visible to student only; confirm modal renders on top | QA | NOT VERIFIED (live) | Deployed frontend | None |
| **FACULTY** | Assigned timetable, Attendance mark/edit, Dashboard chart | Only assigned subjects allowed; unassigned denied `403`; chart shows real `%` (`0..100`) | QA | NOT VERIFIED (live) | Backfill + rules | Release approval |
| **FACULTY** | Leave submission → HOD → Principal → Admin | Exact config `finalApproverRole`; self-approval `403`; overlap `409` | Backend + QA | NOT VERIFIED (live) | Worker live | Release approval |
| **STUDENT ERP** | Profile, Attendance, Exam Form, Results, Hall Ticket | Own published records only; locked hall ticket blocked in Firestore | QA | NOT VERIFIED (live) | Rules deployed | Release approval |
| **STUDENT LMS** | Courses, Assignments, Resubmission, Private Draft Feedback | Atomic `v1`/`v2` preserved; graded locked; unpublished feedback `403` | QA | NOT VERIFIED (live) | Rules deployed | Release approval |
| **STUDENT LMS** | Quiz timer, draft restore, closed-browser finalization | Persisted draft auto-graded post-expiry; answer keys `403`; duplicate `409` | Backend + QA | NOT VERIFIED (live) | Worker + cron | Release approval |
| **LIBRARIAN** | Inventory, Circulation, `PARTIAL` fines, Waiver block, Expiry, 3 CSVs | `₹100→₹40→₹60→₹0` consistent; waiver `403`; hold expiry idempotent; CSV BOM/values exact | Backend + QA | NOT VERIFIED (live) | Worker + cron | Release approval |
| **LAB_ASSISTANT** | 7 sidebar items, Laboratory, Problem reports, `#/change-password` | Authorized routes work; student PII/marks denied `403` | QA | NOT VERIFIED (live) | Rules deployed | Release approval |
| **Device / A11y** | Android Chrome, iPhone Safari, Desktop Safari, VoiceOver/NVDA | Layout, keyboard Tab/Escape/focus restore, Camera/QR, print/PDF, offline recovery | QA | NOT VERIFIED | Physical devices | None |
| **Security** | Logout, session switch, cross-account isolation | Zero stale records or cross-account cache leakage | QA | NOT VERIFIED (live) | Deployed frontend | None |

---

## 7. Open Institutional Decisions (Out of Scope for Backend Deployment Until Approved)
- **Fees & Payments module** (currently marked Unavailable in Student ERP).
- **Payroll / Accounts `FINANCE_OFFICER` leave workflow activation** (Phase C).
- **ATKT / Backlog policy** (automatic semester promotion cron remains ON HOLD).
- **Leave quotas & annual rollover month** (zero hardcoded quotas invented).
- **Binary file storage** (assignments/medical docs currently metadata/HTTPS-link only; Spark-compatible without Blaze/R2).
- **LAB_ASSISTANT access to `holiday-calendar` and `digital-id`** (currently intentionally omitted from early return in `src/routing/router.ts`).
