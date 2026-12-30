# Phase 4 issue register

## Development Phase 1 follow-up

The migration findings below describe the historical baseline. These later corrections were verified locally with synthetic data.

| Issue | Migration ID | Current behavior |
|---|---|---|
| BUG-01 | B01 | Result entry uses the loaded roster and subjects. Creation awaits the duplicate lookup and stops on a failed read. |
| BUG-02 | B02 | Add Staff loads active departments, supports retry and provisions the selected staff role. |
| BUG-03 | B04 | Result mutations await record and permission checks and use Firestore document IDs. Delete requires an administrator. |
| BUG-04 | B05 | The quiz list retains readable history and identifies unavailable submissions. Existing rules can deny a missing document, so the client cannot prove absence from a denial. |
| BUG-05 | B06 | Startup fills missing storage keys and preserves existing records, including intentionally empty lists. |

Run `node --test tests/phase1.mjs` and `node tests/phase1-staff.mjs` for the current expectations. The browser test uses offline Chrome and Playwright Core. Historical migration comparisons in `services32.cjs` and `erp33c.cjs` intentionally assert old defects.

## Development Phase 2 checkpoint (L01–L05)

| ID | Status | Summary |
|---|---|---|
| Playwright portability | FIXED AND VERIFIED | Added shared `tests/migration/playwrightPath.cjs` (Windows `LOCALAPPDATA` + Unix `HOME/.cache` + system Chrome/Edge fallback); updated `browser.cjs`, `compare.cjs`, `loading33a.cjs`, `verify31.cjs`, `verify33a.cjs`, `verify5.cjs`. |
| L01 Data consistency | FIXED AND VERIFIED | Verified `DataStore` empty/existing record preservation; added `HolidayService.clearCache()` called in `authService.logout()` to prevent cross-account cache leakage. |
| L02 Dynamic academic year | FIXED AND VERIFIED | Added `src/utils/academicYear.ts` (`window.AcademicYear`) and wired into `classService.ts`, `learningService.ts`, `examResultService.ts`, `assignmentService.ts`, `leaveService.ts`, `midTermMarksService.ts`, `masterTimetableService.ts`, `TimetableView.tsx`, and `ClassesView.tsx` with dash-insensitive duplicate checking and preserved historical values (no guessed rollover month). |
| L03 Provisioning package | DEFERRED (obsolete inactive stub) | `cloudflare-worker/campusone-provision-user/package.json` declares `main: "index.js"`, which never existed in Git history (`e44ef39`); `src/` is empty. Preserved unchanged as intentionally deferred pending future cleanup. Verified active provisioning (`cloudFunctionsService.ts`) has `0` references to it. |
| L04 Lifecycle & timers | FIXED AND VERIFIED | Cleared un-disposed 10s `Promise.race` timeout handles in `.finally()` across `ExamFormView.tsx`, `ExamResultsView.tsx`, `HallTicketView.tsx`, and `TimetableView.tsx`; verified 50-cycle `RealtimeSyncService` navigation/logout cleanup with 0 leaked listeners. |
| L05 Action-level coverage | PARTIALLY RESOLVED | Added `tests/phase2.mjs` (5/5 action-level & lifecycle suites) covering DataStore, logout cache clear, AcademicYear, L03 audit, 50-cycle listener cleanup, timer cleanup, class creation, duplicate result check, LMS metadata-only guard, quiz answer stripping, leave holiday dedupe, and library fine calculation. Full live UI matrix for remaining F01–F10 workflows reserved for Phase 3. |

## Development Phase 3 Final Continuation checkpoint (F01–F10)

- **F01, F02, F03, F05, F07, F08:** `IMPLEMENTED AND VERIFIED` locally & against `demo-campusone` Firestore Emulator (`37/37` checks in `tests/phase3_emulator.mjs`, `10/10` in `tests/phase3.mjs`).
- **F04 (Book Reservations):** `IMPLEMENTED AND VERIFIED` locally for `STUDENT`, `FACULTY`, `LAB_ASSISTANT`, `LIBRARIAN`, `ADMIN` (FIFO, max 3 active/member, 48h `READY` hold expiry reconciled on queue reads). Background auto-expiry awaits Worker cron deployment.
- **F06 (Assignment Submission):** `IMPLEMENTED WITH DOCUMENTED LIMITATIONS` (text submissions + validated HTTPS attachment links ≤ 10 MB, zero Base64). Direct binary upload requires Cloud Storage (Blaze for post-Oct 2024 default buckets) or Cloudflare R2.
- **F09 (Quiz Auto-Submit):** `IMPLEMENTED WITH DOCUMENTED LIMITATIONS` (client timer + Worker `/api/quiz/start`, `/api/quiz/draft`, `/api/quiz/submit`, `finalizeExpiredQuizAttempts` verified in `tests/phase3_worker_quiz.mjs` `2/2` + `quizAttempts` rules). Live closed-browser finalization awaits Worker deployment; unsaved offline answers cannot be recovered.
- **F10 (Global Search):** `IMPLEMENTED WITH DOCUMENTED LIMITATIONS` (normalized lowercase prefix matching + legacy fallback, enrollment/roll/assignment/course/book/faculty/student search, dry-run backfill `tests/backfill_search_fields.mjs`). Prefix matching only (no full-text index).
- **Windows Browser Port Blocker:** **FIXED AND VERIFIED** — `tests/migration/browser.cjs` now uses OS-assigned free loopback ports (`CAMPUS_BROWSER_PORT` override supported); full 5-role Chromium suite exited `0`.

Evidence paths below start at tests/migration/node_modules/.runtime/results/phase4/phase34. A refers to a migration regression, B to an inherited defect, C to normal variation, D to a test problem, E to a live integration and F to an open discrepancy. Severity describes impact independently of origin and resolution.

## A01 · Medium · corrected and retested

All roles can reopen Notifications. Selecting Unread, visiting Profile and returning twice on the admin account produced three reads through the service and two resets to All in the migrated view. The original retained Unread with one fetch. React had stored the tab and fetch lifecycle only in the route component. The correction in src/erp/NotificationsView.tsx keeps the selection and request status in a weak map keyed by the router's authenticated session object. It shares a pending load, permits retries on failure and leaves live refresh to the existing subscription. No persistent data, rule or service changes. See original/reopen, before-fix/reopen and vite-preview/reopen. The corrected run restored one load and the selection. All five account changes returned to All.

## B01 · High · open, inherited

Valid admin result creation failed in both independent/ADMIN.json runs. The duplicate check treats the asynchronous getAllResults return as an array. The original throws on find, and the typed service explicitly preserves that failure. Zero records before and after. The expected outcome would be one saved result. This blocks new marks on this path. A separate service correction would need to await the lookup and cover duplicate protection, authorization and publication together.

## B02 · High · open, inherited

Both admin staff dialogs had zero selectable departments with one active server department. The original reads an unpopulated _depts list and FacultyView.tsx retains an empty options array. The required field blocks normal single-staff creation. A separately approved small form change should load authorized departments, handle failures and verify secondary account provisioning and rollback.

## B03 · Medium · original only

The faculty dashboard retained chart instances across visits in the original. Chart count rose from one to six and DOM nodes from 791 to 3,116. React's existing effect destroys the old chart. The final dashboard held one instance and 481 nodes in six samples. No Phase 4 change required. See both independent/FACULTY.json cycle logs.

## B04 · High · inherited asynchronous handling, impact partly verified

Original and typed exam result services expose asynchronous record lookup and authorization. Update, withdrawal and deletion paths consume unresolved values in both versions. Creation fails separately under B01. Admin filtered search returned a list in both independent probes. Successful admin actions alone cannot establish the behavior of every permission branch. No unauthorized change was demonstrated. A separate service and authorization review should await both operations consistently and verify allowed and denied actions with scoped users. Keep backend and rules unchanged pending review.

## B05 · Low · inherited missing quiz submission warning

Student access to a missing submission can emit a permission evaluation warning when the rule needs fields on the absent document. The student stabilization run recorded this warning while eligibility, own history, immutable submission, peer exclusion and answer-key tests passed. The preserved reference also exercises this condition. Do not widen read access. A scoped follow-up could distinguish unavailable history from an empty result without revealing another student's data.

## B06 · Medium · inherited catalog dependency

The existing DataStore initialization still calls syncMockData. It can seed local lists and replace a stored student list from the bundled catalog. Both entries deliberately retain that file, with matching hashes. Consumers can therefore display local examples alongside server-backed flows. No new mock fallback was introduced. Confirm ownership and provenance per catalog before a separately scoped data change. Persisted department, class and subject tests remain independent.

## E01 · High release uncertainty · unverified external integrations

All roles. Email delivery, third-party SDK availability, deployed authentication and rules, cloud files, messaging, background sync, Calendar and live worker processing need authorized external environments. The run intentionally blocked live effects. See PRODUCTION_READINESS.md for scope. These are verification limits, with no live failure asserted.

## D01 · Low · resolved browser harness issues

The first isolated Firefox and WebKitGTK probes failed to provide complete login evidence. A missing delimiter at the boundary of a test stub and the production IIFE, waiting for full asset load, and unavailable GTK GL acceleration affected the harness. An explicit delimiter, DOM readiness and software rendering let both engines complete the same seven observations against both entries. See engines.json. No browser-specific production code was changed.

## D02 · Low · admin fault-injection timing, recovered

The first admin component run observed the intentional offline message but timed out clicking Retry. The new probe allows mount effects to run and asserts a loaded, idle dashboard before injecting the error. The admin retry then passed the unchanged recovery, exact request count and single console error checks. The first run is in retries/components/ADMIN.json. A transient test timing issue is likely. No persistent user-facing failure was established. No dashboard source was changed.

## C01 · Low · reproduced variation in quiz comparisons

The first LMS student attempt had 71 pixels of window scroll in the original and zero in React. The fixed header stayed put and both selected the same second answer. The same preview code produced 71 on the paired repeat. Browser data indicates scroll variation, with no persistent displacement demonstrated. The separate quiz-list length difference came from the local worker countdown changing from 13 hours to 8 hours between runs. The paired repeat matched at 243 characters. See retries/lms, retries/lms-preview and both erp/lms/STUDENT.json logs. No application change.

## C02–C05 · Low · likely visual variations

Seven persisted class pairs show changed record order. Twenty pairs have dynamic date or deadline changes. Two prominent transitions were checked against settled captures. Twenty-two cases match hover or transition behavior. See the [visual review](VISUAL_REGRESSION_REPORT.md) for the supporting measurements. No confirmed data or behavior change. No UI adjustment made.

## D03 · Low · isolated transport interruption, recovered

During the student missing-chart test, an immediate second reload coincided with a Firestore Listen transport error. The browser guard blocked a connectivity probe to an external image. The first consolidation correctly failed on that event. The retained attempt is retries/records/STUDENT.json. Added a server-only own-profile read and listener readiness after each reload. The isolated preview student retry passed with only the intended chart failure and expected navigation aborts. No allowlist or verifier exception was added.

## F01 · Low · 42 primary pairs with small channel deviations

Every differing JPEG decoded to different pixels. For these pairs no channel changed by more than 16. A specific rendering or encoding cause is unproven. Preserve the individual diagnostics for a controlled raster comparison.

## F02 · Low · 80 primary pairs localized to the top 126 pixels

Small header, icon and text regions differ across roles. Three previous exact 1024-wide librarian pairs now have localized changes here. Navigation and matching role decisions passed. No content loss demonstrated. Compare font and icon rasterization on the same host before clearing these cases.

## F03 · Medium review priority · 172 primary body or mixed differences

Includes controls, panels and tables in several roles. Their measured differences have no confirmed single cause. These measurements are not 172 identified defects. Narrow controls and internal clipping flags also require manual accessibility review. Review the file-indexed rectangles and affected controls in context before accepting pixel parity. No speculative style change was made.
