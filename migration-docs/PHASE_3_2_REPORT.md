# CampusOne Phase 3.2 service migration

Completed on main from `28495fbc7fbaeb2ca733c06108b6a257b6325e7f` on 24–25 December 2026 IST. The working tree was clean at entry. Changes remain local and unstaged. No package changes, Git mutations, deployment, public tunnel or production operations.

## Scope and runtime

| Service disposition | Files |
|---|---:|
| Original inventory | 44 |
| Migrated, active and verified in Vite dev and preview | 43 |
| Active services still supplied by legacy JS in Vite | 0 |
| Inactive and preserved in JS | 1 |

[Every original, destination, method list, caller, startup action, dependency and status](SERVICE_MIGRATION_STATUS.md) · [Machine-readable results including served file hashes](PHASE_3_2_VERIFICATION.json) · [Reference](baseline-post-stabilization/)

All 43 service implementations live under `src/services/`. Original JS remains intact for historical comparison and plain static serving. The student data seeder has no entry tag. Its administrative writes are outside the running application, so conversion is deferred and its proposed destination does not exist. No seed or maintenance jobs were launched against a database.

The typed services form a single runtime because of cross-references. They were integrated together, then checked and recorded in nine dependency groups. Each group passed strict checking, isolated script loading, contract comparison and the targeted cases below. Whole-build and browser verification covered all groups together. Verification establishes integration and sampled behavior. It does not certify every method or data variant.

| Batch | Representative differential checks |
|---|---|
| 1 | DataStore, UI loader, role decisions, auth initialization, subscription lifecycle, reset address, invalid credentials, inactive and unknown roles, forced password flag and legacy profile fallback |
| 2 | Secondary app provisioning, successful rollback, failed rollback reconciliation, primary user identity, push sanitization, notification filtering, resource cache |
| 3 | Department create, class transaction, subject validation, assignment batch and scoped attendance reads |
| 4 | Student and faculty email generation, CSV quoting, programme validation, administrator lookup |
| 5 | Leap day, calendar cache, holidays, timetable conflicts and reads, attendance projection |
| 6 | Exam repository filtering, grade, deadline, ticket identifier, marks audit and original result Promise failures |
| 7 | Quiz deadline, leave duration, QR parsing and report data |
| 8 | Library settings, overdue fine, copy lookup, laboratory equipment and issue category |
| 9 | Promotion ID, migration authorization and missing database guards only |

## Compatibility and data

- `vite.config.mts` uses the existing entry allowlist. For each original service URL Vite transforms the matching TS source with Oxc as a classic script. The utility IIFE remains in its Phase 3.1 position. No service fallback, deferred module race, new DOM mount or parallel legacy implementation. The dev server recompiles on reload. Serving the project root directly still runs the original JavaScript.
- `src/compatibility/services.d.ts` binds browser names to implementation types. Keep class instances, the CloudFunctionsService and BackendSimulationService alias, LibraryPolicy and LibraryService, method receivers, the repository before its consumer and call-time resolution of cycles. DataStore still initializes at script evaluation. The shell retains startup, route guards, password-change routing, navigation and rendering. Defer removal of globals, classic output and utility bridge to Phase 3.4 once callers move.
- `src/types/firebase-compat.d.ts`, `services.d.ts` and `workflows.d.ts` reuse Phase 3.1 academic projections. They describe SDK snapshots, writes, Auth, storage, messaging, callbacks, session users, roster and paging, assignments, resource uploads, quizzes, leave, exams, library records, fines, analytics inputs and external payloads. Types describe in-memory records only. No coercion of stored SDK values or new database fields. The open DocumentFields index follows the dynamic Compat document format. Dynamic fields, initialization assumptions and caught SDK errors remain less statically constrained than typed form inputs. No compiler suppressions. `tsconfig.app.json` adds ES2024 library definitions for existing APIs including Promise.withResolvers, retaining the ES2022 target and strict checks.
- The Firebase 10.8.1 Compat tags including Functions, Storage and Messaging, project configuration, loopback override, local persistence, role sources, users mirror, reset flow and messaging worker URL remain in place. Auth loads users by UID with existing lowercase email fallback. Session keys include pas_session_user and pams_current_user. The forced-password view and its direct writes remain legacy. No extra instance beyond existing temporary provisioning. No changes to credentials, hosting, backend, rules, indexes, workers, views, CSS, assets or the three earlier baselines.
- Five controllers retain direct SDK or database work. Change password updates users. The student dashboard reads attendance, profiles, library data and subjects. Both digital learning controllers read resources or staff and subjects. Library reads fines and circulation. See the inventory for exact paths. Preserve these boundaries in future work.

## Verification

- Strict typecheck, production build, TSX render and all 118 output files passed. Each of the 43 emitted scripts matched its own compilation. The entry retained every service exactly once. In both standard npm dev and preview probes the entry, config, CSS, worker, utility bundle and typed Firebase script returned 200. Private files, raw TS and inactive seeder returned 404. Unknown Host returned 403. Vite's process lock initially blocked a concurrent probe, so the standard servers were checked separately.
- 101 of 101 existing checks passed. The three original suites passed 19, 21 and 12 cases. Browser checks passed 35 regressions and 14 stabilization cases. Coverage includes attendance scope, enrollment, quiz history and privacy, answer-key and deadline protections, leave approvals and absent balances, persisted academic create/update/link/delete checks, refresh, logout/login, report exports, laboratory navigation, repeat rendering and responsive checks. 178 of 178 utility comparisons passed. The unchanged baseline verifier checked 893 reference images across 129 states with 85 role-route captures.
- `services32.cjs` compares two sequential isolated VMs with independent storage and SDK doubles. All nine groups matched. The 45 bindings expose 503 method/getter entries counting aliases. The count describes signatures, including getters. The behavioral tests sample the methods listed above. Outputs, errors, cache state and 139 recorded operations across the groups matched. Init and observer checks run separately. `operations32.mjs` compares call trees, including 327 collection calls, 120 where clauses, 15 orderings, 100 limits, six cursors, 14 batches, 12 transactions and 13 snapshot listeners. It normalizes the equivalent local promotion ID and numeric Date subtraction. Counts are syntactic, include nested calls and can include non-SDK methods with the same names. Actual database testing used only demo-campusone emulators.
- The browser checks covered all five role dashboards in both modes, login and reload, ERP to LMS and back, digital ID and browser back. After reload a single page switched from admin to student to faculty and back to admin through logout. It verified both local session keys, the authenticated UID, unique listener keys, attachment balance, zero active listeners at logout and one primary app. Repeated init returned the same promise. The VM verified one Auth observer. Role manifests record the service bytes received by Chromium. No missing assets, unexpected request failures, console errors or page exceptions in the final comparisons. The manifests also record 38 aborted requests during navigation and two expected warnings for missing quiz submissions.
- Compared 98 images against Phase 2.6. The 70 regression captures span seven sizes and the 28 dashboard, workspace and ID captures cover desktop and phone sizes in both modes. All screen metadata matched. 43 pairs were byte-identical. 49 had no pixel with a channel difference over 16. The largest affected area was 6.6889% of faculty/balance-current-1440x900.jpg. 11 of 14 dev versus preview captures were identical. On the largest difference, the sidebar and content were at different positions during the existing responsive transition. Both captures showed the same 3/5 balance with 2 used. Other differences included date labels and a small vertical shift during the leave form transition. An intermediate run also showed variation in generated class row order with the same records present. No layout or style edits were made.

The run crossed midnight in Jaipur. The real-clock foundation runs passed in both modes, with Thursday becoming Friday in three page text lengths. For exact reference metadata the dashboard comparison repeated with the Playwright clock starting at 20:00 IST on 24 December 2026 and advancing normally. A diagnostic frozen clock stopped the faculty chart animation and was discarded. The real-time and advancing-clock runs both rendered the bars. The regression and deadline checks used the ordinary clock.
- The guidance scan returned the same five findings in the untouched js_backup_syntax_fix tree. No new findings in the migrated sources.

## Observations and limits

An early admin refresh followed by immediate logout recorded a denied department read. The unchanged dashboard makes five sequential reads. The academic persistence test could revoke credentials before the last read completed. The test now requires a successful dashboard load before starting the next logout scenario. No assertion was removed. Very fast logout during a pending dashboard load can still produce a denied read. The first network instrumentation also intercepted parallel script requests on reload and produced transient failures. The final harness checks the actual browser response bytes passively.

The original ExamResultService treats some asynchronous reads as immediate objects. Creation and filtered search can throw instead of completing, and some edit checks access fields of a pending Promise. The conversion preserves timing and the observed TypeErrors. These pre-existing issues need separate review. No business fix was authorized.

Keep [stabilization limits](STABILIZATION_REPORT.md), including unreadable versus absent quiz submissions, incomplete historical quiz fields, reference checks racing other clients and hybrid catalogs. No live password delivery, real secondary account creation, push delivery, Storage upload, remote Worker, external calendar, production index, historical record, real device or exhaustive permission certification. Services that can mutate administrative data were checked with controlled doubles or non-writing guards. No production data or live SDK credentials were needed.

## Reproduction and handoff

Use existing root packages, cached browser assets, emulator prerequisites and the isolation guards described in [the handoff](SESSION_HANDOFF.md). Run sequentially. The three original .mjs suite loaders use dist when CAMPUS_VITE is set. The migration harness updates build31, suites, browser, foundation, phase26 and verify31. New scripts are services32, operations32 and session32. The generated runs stay under tests/migration/node_modules/.runtime/results/phase32, separate from all original evidence.

```bash
npm run typecheck
npm run build
node tests/migration/build31.mjs
node tests/migration/utilities.cjs
node tests/migration/services32.cjs
node tests/migration/operations32.mjs
CAMPUS_VITE=preview bash tests/migration/run.sh suites
CAMPUS_VITE=dev PHASE25=foundation bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=foundation bash tests/migration/run.sh browser
CAMPUS_BASELINE_DATE=1 CAMPUS_VITE=dev PHASE25=foundation bash tests/migration/run.sh browser
CAMPUS_BASELINE_DATE=1 CAMPUS_VITE=preview PHASE25=foundation bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=checks bash tests/migration/run.sh browser
CAMPUS_VITE=preview PHASE25=stabilize bash tests/migration/run.sh browser
node tests/migration/verify31.cjs --services
python3 -B tests/migration/verify-post.py migration-docs/baseline-post-stabilization --stabilized
modern-web-guidance legacy-scan . --json
```

The migration rules, plan, status, handoff, service map and this report with its JSON companion record the work. Ready for Phase 3.3 review. No UI migration or legacy cleanup started. Wait for separate approval.
