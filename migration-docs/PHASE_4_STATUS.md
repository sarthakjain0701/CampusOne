# Phase 4 · independent verification complete

All 22 checkpoints have a recorded disposition. Local checks passed with the documented limits. Stop after Phase 4. The following progress log is historical.

1. Clean main at 2450a9b. Preserved original index.html and js, post-stabilization reference and previous evidence. The earlier handoff described the state before the Phase 3.4 commit. Only read-only Git operations permitted. No deployment or Phase 5.
2. Initial test inventory. Set CAMPUS_PHASE4=1 for every harness and comparison command. New evidence goes under tests/migration/node_modules/.runtime/results/phase4/phase34 (R). See start.json. Firebase CLI demo-campusone with explicit Auth 9099, Firestore 8080, local Worker 8787 and loopback 52749. Project and URL guards, cached assets, no service workers, credentials or live provider tests. Verify observed connections too.

Entries below are chronological. The last entry supersedes earlier pending work. See R/runs.log and the matrix before resuming.

## Initial evidence

- 1–2. All 82 historical source digests match at start. Separate output guard added to run.sh, suites, browser, loading and verifier scripts. Original LMS, library and ERP text fixture sessions exited 0. Reference reports show demo-campusone, local Worker and blocked service workers. Original review, settled and collapsed probes next.
- 20a. Offline npm install dry run, npm ls, npm run build (includes typecheck), build31.mjs, resources34.mjs and loading33a.cjs passed. 63 outputs and JSX substitution checked. See R/{install.log,deps.log,build.log,build.json,resources.json,loading}. Production cross-check and image comparisons pending.
- Added phase4.cjs and extended modules33d.cjs for role denials, lifecycle, recovery, loan refresh, due date, fine and transaction identity. Run PHASE25=independent on original and CAMPUS_VITE=preview, then inherited suites. No application edits. Full results pending.

## 3–5, 17–21 · first differential pass

The initial original and preview independent runs exited 0. Five roles, six navigation cycles each. The standalone suites passed 52/52 against original services and 52/52 against dist. Original review, settled and collapsed completed. Firefox and WebKitGTK preview login smoke succeeded, Firefox original still under investigation.

A01 reproduced on the admin Notification Center. Real reads through the notification service grew from one to three over three visits and the Unread tab reset. The original retained both. See R/original/reopen and R/before-fix/reopen. Session state was lost on component unmount. Updated src/erp/NotificationsView.tsx to retain only tab and initial request state per router session object. Retry and service subscriptions remain intact. Explicit typecheck, build, build31, resources34 and loading passed. Modern scan lists five archived findings only.

Next check R/runs.log for the post-fix serial sessions. Starting with preview reopen, independent, suites, post after, integrations, shell, checks, stabilize, components, updates and both foundations, then ERP, settled and post captures. Validate metadata before comparison. Preserve pre-fix evidence and the red regression test.

## 3–5, 16–18, 21 · corrected build

A01 green. Both original and corrected preview retain Unread and one load over three visits. All five preview sessions switched accounts and opened All. Five roles × 51 route decisions, 40 paired responsive measurements, immediate logout, rapid navigation, offline failure and reconnect passed. Chart count on repeated faculty visits stayed at one, versus growth to six in the original. Six cycles showed stable sampled app subscription, interval, browser listener and DOM node counts. Full heap leak exclusion is outside this sample.

Post-fix emulator suites passed 52/52. Utilities passed 178/178. After-removal audit visited 85 routes, all integration and shell processes exited 0. Negative login generated the expected local 400. engines4.py passed on both original and production scripts under Firefox and WebKitGTK after fixing the test prelude delimiter, switching to DOM readiness and using software rendering. Limited to the offline login form, with Firebase initialization stubbed. No live smoke.

Continue remaining queue in runs.log. Run PHASE25=records against original and preview after the queue, then verify33d.cjs --phase34 --preflight, verify33d.cjs --phase34 and verify34.cjs with the saved comparison, all using CAMPUS_PHASE4=1. Verify pixel diagnostics and publish results. Extra library bounds, search and loan checks in modules33d.cjs. Paired data probes in records4.cjs. No other app changes.

## 5–13 · stabilization and components

All 35 Phase 2.5 and 14 Phase 2.6 cases passed, including the known missing-submission warning. Ten asynchronous update cases passed. Admin shared component run stopped after 10 passes at the simulated offline Retry click. Remaining roles finished. First attempt retained at R/retries/components/ADMIN.json. Rerun only preview components ADMIN with CAMPUS_BASELINE_DATE=1 and CAPTURE_ROLE=ADMIN. The test now waits for the returning dashboard to finish mounting and checks its initial loaded state before fault injection. All error and retry assertions retained. No demonstrated production failure.

## 20b · production audit

verify34.cjs --audit passed. 63 resources, only js/app.js changed since Phase 3.4. Development and preview served the expected files. 18 configuration comparisons passed. The earlier pre-removal set in the verification chain is retained evidence, excluded from new case counts. Audit details in R/audit.json. verify4.cjs --early passed paired account, permission, engine and lifecycle assertions. Phase 4 matrix now lists actual baseline cases and routes. Final workflow rows pending.

## 3, 5, 14 · foundations and artifacts

Both five-role foundations and 10 asynchronous scenarios exited 0. Files probe passed for admin and student. Opened the generated PDF raster, one A4 landscape page with the expected six weekdays, DEMO101, Monday 09:00–10:00, room MASTER33 and date footer within the page. The Word archive and both spreadsheet templates were parsed. CSV rows, headers, totals and the ID print flow were checked locally. No physical print or production download. Retain R/timetable.* and vite-preview/erp/files. Next proceed through ERP fixtures and the targeted component rerun.

## 6, 9, 10, 13 · catalog and leave

ERP files, resources, catalog and leave sessions exited 0. Admin writes persisted and student download opened the intercepted destination. Department, class, subject and assignment probes passed. Faculty missing-balance request returned the expected local conflict, a 0.5-day request against zero available. No policy or quota additions. Next marks, LMS, library, roster, attendance and the remaining ERP cases. Two legacy action names without direct textual equivalents were traced to useRoster.load and the React changeDate callback.

## 8, 10–12 · marks, LMS and library

Marks filters, LMS and library browser groups exited 0. Quiz creation, past deadline, publication, invalid faculty role, immutable pending student submission, history and retained selection passed. Supplemental LMS attempt scroll differed. The first original was at y=71 and preview at y=0. Preserve R/retries/lms before repeating the original student capture. The inherited position equality check remains active.

The extended library run verified no-match and title search, copy-count bounds, a single issued transaction and linked member after reload, one available copy, reissue with later due date, return to two copies and one returned transaction. 15-day due policy and fine results were zero on time and ₹6 three days late. It also checked cleanup and settings. No live member action. Next roster, attendance and remaining ERP scenarios. Run the additional original and preview records cases, component admin retry and original student LMS retry after post. Check runs.log before repeating any work.

## 6–7, 9, 13 · roster, attendance and laboratory

Roster, attendance, lab and admin suites exited 0. Student provisioning, hold, removal, admin filters and account changes passed. Attendance submission, edit cancellation and update passed. Both sides of the lab ticket, listener disposal, settings maintenance cancellation, digital ID tabs and announcement validation passed. Continue calendar, exams, timetable, writes, navigation, review and captures.

## 8–9 · examination states

Calendar, exam and period probes exited 0 with no unexpected events. Holiday CRUD, expiry, declaration and subject gates, review cancellation, draft visibility, fee and approval gating, relocking, period validation, creation and closure passed. No actual payment or live hall ticket was involved. The known new-result failure remains separate. Continue timetable and durable write probes.

## 7–8, 13–14 · schedule, alerts and account writes

Schedule and writes passed. Scheduled slot CRUD, cancellation, master and weekly display, regenerated document tests, single broadcast after double activation, persisted receipt, grade boundaries, no unintended record on creation failure and the two password profile timestamps all passed. Continue navigation, supplemental review and full visual sweeps.

## 5, 15–16 · direct navigation and review

All 29 ERP navigation cases passed. Supplemental review finished. Individual text payloads compared equal on admin 16, faculty 2 and student 4. Inspected both first 390×844 attempt screenshots. The same second answer is selected. The document differs by exactly the recorded window offset under the fixed header, with internal element scrolling zero. The original and preview had matched at y=71 in Phase 3.3D and at y=0 in Phase 3.4. Retest the original to verify variability. Do not discard either sample.

## 15–16 · secondary captures

All 11 targeted ERP states and five settled pairs captured without reported width errors or harness events. Next detail and full post captures, extra records probes, then targeted component and LMS retries. Verify the 893 unique raw digests and strict metadata, preserve the existing ERP substitution rules and compare pixels. Continue from the last completed entry in R/runs.log.

## Resume · 27 December 2026 at 21:18 IST

The earlier approval review stopped before the full post run, following a successful detail capture. Verified that all 63 output hashes still match R/audit.json. Source changes remain confined to the Notification Center plus tests and documents. Original and preview scripts, stabilization inputs and reference evidence are intact. Resumed the targeted ADMIN components and original LMS STUDENT probes, both records runs, then full preview post. Run the comparators after those finish. See R/runs.log for exit codes. No need to repeat passing unchanged test groups.

## 5, 8, 12–14, 18 · resumed runs

Admin retry passed the simulated failure, visible Retry click, exact read count and recovery assertions. Shared checks now total 41. Paired records runs exited 0. All four admin and nine student scenarios matched, including the 85 percent, 9 SGPA seeded result, audited mark edits, borrower isolation, seven expected denied student reads and missing chart recovery. The original student LMS rerun again scrolled 71 pixels. The countdown changed from 13 hours to 8 hours in the intervening time, changing quiz text length by one character. Preserved the first samples at R/retries/lms and R/retries/lms-preview. Full post is running. Follow with an isolated preview student LMS capture for a paired short countdown, then strict preflight.

## 15–16 · final paired capture

All five post runs completed with no missed states. All 893 unique raw pairs matched their capture hashes. The preview student LMS repeat used the shorter countdown and now matched the repeat original's text length, view position and scroll offset at y=71. Neither UI implementation changed between measurements. First captures retained. No masks, metadata exclusions or relaxed thresholds. Next complete verified.json, independent consolidation and visual review. The only modified application source remains src/erp/NotificationsView.tsx.

## 15–19, 22 · consolidated evidence

The paired LMS repeat passed all unchanged metadata and position assertions. Preflight passed. Completed verify33d and verify34 against the 893 pairs. The independent consolidation rejected a blocked connectivity probe during the preview chart failure case. Retained the attempt, required a confirmed server read and active listener after reload, then repeated only preview records STUDENT successfully. verify4 passed 57 independent checks. Overall 405 enumerated checks passed. The visual analysis classified 548 exact pairs, 51 likely variations and 294 unresolved differences. See the issue register for inherited blockers. Next publish final artifacts and validate report totals, linked evidence, protected paths and Git state.

## 22 · final disposition

Completed on main at 2450a9b with all changes unstaged. The build has 63 approved paths. No active legacy renderer was observed. Verified 405 named cases including 57 new cases. Separately covered 53 workflow scenarios, 85 allowed role-route pairs, nine service verification groups, 893 main screenshot pairs and 78 supplemental pairs. The record, component and comparison investigations above have closed. The notification defect is fixed. No known migration regression remains open.

The final matrix and JSON retain results and evidence references. R contains the raw captures, first attempts, comparison, verified and consolidated JSON and diagnostics. Preserve the directory for follow-up. Reported pre-existing defects, the 294 unresolved primary image differences and external approval needs remain visible in KNOWN_ISSUES.md and PRODUCTION_READINESS.md. They were not waived. No further local suite is pending. Stop here. No Phase 5 or deployment.
