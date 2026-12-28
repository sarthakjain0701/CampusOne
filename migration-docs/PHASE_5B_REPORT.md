# Phase 5B cleanup report

**Technology migration complete for continued development. Production readiness remains blocked.** No confirmed cleanup-introduced application regression is open. Visual equivalence remains partial. See the [15 audit answers](MIGRATION_COMPLETION_REPORT.md), [file inventory](FINAL_CODEBASE_INVENTORY.md), [verification data](PHASE_5B_VERIFICATION.json), [checkpoint history](PHASE_5B_STATUS.md) and [recovery instructions](RECOVERY_GUIDE.md).

## Repository and storage

The starting point was clean main at c582e5dee6a13710b80fe101607cd6f0317d3b48. Read-only Git inspection found no staged changes before or after. The workspace measurement includes ignored artifacts and installed dependencies. It excludes .git, counts file entries using lstat and does not descend into linked directories.

| Measurement | Start | End |
|---|---:|---:|
| Workspace files | 13,225 | 12,992 |
| Workspace logical bytes | 1,001,269,611 | 1,032,061,807 |
| Non-ignored working files, including documentation | 2,979 | 2,809 |
| Non-ignored working files outside migration-docs | 440 | 262 |

- The non-ignored tree outside migration-docs shrank by 2,266,311 bytes including new tests and archives. The Git index still lists 2,979 files.
- Of 5,270 local evidence matches, 2,800 intermediate JPEG copies were retired in six batches. Each matched its original log, retained baseline and pinned Git bytes. Their logical size was **204,630,170 bytes**. Allocated blocks released totaled **210,132,992 bytes** (200.4 MiB). The other 2,470 were retained for replay, provenance or historical review.
- The whole workspace **grew by 30,792,196 logical bytes**. New Phase 5B results account for 103,737,025 bytes and the isolated dependency installation for 126,382,064 bytes. Both remain local and ignored. No installed dependency was removed. The 257 scratch copies created and retired during clean-build verification are excluded from savings.
- The final path reconciliation found exactly 190 retired working paths and 2,800 verified artifact paths absent from the initial file list. All other initial paths remain. The ignored Phase B patch, unique captures, three authoritative baselines and Phase 4 comparison files remain in place.

## Source retirement and compatibility

Nine gated batches retired 93 superseded implementations (1,650,999 bytes) and two original runtime data inputs (33,213 bytes). The groups covered three utilities, two configuration helpers, 43 services, 30 ERP, three LMS, five library, six login/dashboard, one bootstrap and two data scripts. Each batch has an intent, verified recovery source, outcome and validation in the [ledger](CLEANUP_EXECUTION_LOG.json).

Two ZIP files preserve 11 inactive scripts and 84 backup files including the damaged login copy. All 95 members were read back and matched against independent hashes. The student seeder remains inactive. No old frontend source tree remains. The inventory lists all seven remaining .js files, including the messaging worker, protected backend code and non-runtime tooling. There are 64 .ts and 57 .tsx sources under src.

The original static document registered 105 scripts. The current HTML uses the ordered Vite outputs. The optional local PowerShell server now serves dist after a build. PowerShell was unavailable here, so that launcher has source review only. Existing Firebase hosting and deployment settings remain unchanged. Compatibility requirements include synchronous global services, public script URLs, the hash router, storage keys, vendor SDKs, utility aliases and the trusted string modal host. No active legacy screen renderer or superseded service implementation was found.

Public config and catalog now compile from src/config/public.ts and src/data/catalog.ts. Independent transformation comparisons preserved executable content. All 18 datasets and 106 records passed checks covering order, value, object identity, mutability and fresh or populated storage. Existing fallback data remains intact.

The provisioning package, backend projects, example, historical tools, non-reproducible patch, user documents and historical captures have continuing dependencies or insufficient evidence for removal. All four package and lockfile pairs are unchanged. Scoped ignore additions cover local build, test, emulator, credential and editor artifacts. Eighteen inclusion and 13 exclusion checks passed. The already tracked partial download remains tracked.

## Tests and independent replay

| Former dependency | Active target | Cases and result |
|---|---|---|
| js/app.js | routing/router and ui/Sidebars | Phase B 17–19 and 21 passed for role permissions, action cards, workspace transitions, timetable, search and submenus |
| dashboardStudent.js | dashboards/StudentDashboard and StudentData | Phase B 19 and 21 passed for attendance navigation, timetable placement and LMS content |
| attendanceHistoryView.js | erp/AttendanceHistoryView | Phase B 19 passed for opening ERP attendance and returning to LMS |
| examFormView.js | erp/ExamFormView and typed service | Phase B 20 passed for midnight IST expiry across UI, service and rules |
| digitalLearningView.js | modules/DigitalLearningView | Phase B 21 passed for lazy loading, caching and pagination |
| quizView.js | modules/QuizView and typed service | Quiz 25 passed for deadlines, sanitization, expiry and closed state |

The default Node and browser paths select the migrated application. Tests use dist for services and utilities, plus an in-memory Vite bundle of the actual React modules for VM cases. Test-only exports, state hooks and server rendering are outside production. React event assertions exercise the callback and read rendered submenu attributes. The original branch retains its inline handler assertions. Both emulator modes produced exactly the independently recorded 52 case results, including a second run through the documented launcher.

Explicit reference mode resolves the immutable Git snapshot with SHA-256 validation against its manifest. All 105 registrations are verified. Ten dormant registrations are excluded from execution. Original browser resources come from the loopback map. Service and utility equivalence compare independent implementations. Never substitute a new build for missing pinned objects.

## Verification results

- Offline clean installation of 28 locked packages with scripts disabled in an isolated directory, npm ls, strict typecheck, additional unused and unreachable diagnostics, build, JSX and output checks passed. The modern-web-guidance scan reported zero findings.
- Development and preview each served 63 files and the UAT URL. Twelve excluded paths per mode, 18 startup comparisons and five post-cleanup route audits passed. All 63 outputs matched the isolated pre-removal simulation. Compared with Phase 4, only the ordered HTML and two compiled data resources changed hashes. The shell, services, styles, assets and worker matched exactly. No old views, archive, backend, private files, tests, emulator data or documentation were packaged.
- **405 of 405 checks passed** with zero skipped or failed in the final matrix. The breakdown is 52 Node/emulator, 35 post-fix, 14 stabilization, 178 utility, 18 shell, 41 shared UI, 10 asynchronous and 57 independent checks. The 53 workflow scenarios, 85 allowed role-route pairs, 255 guard decisions, 43 service contracts, 503 exposed methods and cleanup-specific checks are counted separately. All 30 ERP, three LMS and five library implementations were inventoried. Informational library pages retain their existing limited behavior.
- Login tests used Chrome, Firefox and WebKitGTK with controlled fixtures. Browser workflows used local demo-campusone Auth and Firestore, cached dependencies and doubles. The five final route-audit event maps were empty. Additional negative tests include deliberate Chart.js failure, offline and retry events, rejected requests, navigation cancellations and known missing-quiz warnings. No unexplained missing application resource or uncaught failure was found. Messaging registration, token flow and worker listeners were checked in isolation. No live message was sent.
- Earlier historical checks remain historical. The original 691-image evidence verified. The post-fix snapshot still records 34 of 35 with the known missing-submission case. The stabilized snapshot passes all 35 plus 14. No earlier reference was rewritten.
- Test integration corrections included the historical loopback origin, waiting for restored student identity before the chart reload probe and making historical mode explicit for direct test calls. Initial failures and successful retries are recorded. The resource probe was rerun after preview released its port. No production workflow or business rule was changed to obtain a pass.

## Visual review

Compared the same 893 captures with both references using the existing viewport matrix, raw hashes and unmodified pixel checks. All 893 recorded geometries matched Phase 4. **810 were byte-identical to Phase 4**, leaving 83 differences. No difference was masked or removed from the result.

| Comparison against Phase 4 | Images | Observations |
|---|---:|---|
| Small RGB differences | 19 | Peak channel change at most 6 |
| 1024 px page headers | 28 | Changes above 16 confined to the header through y=46. Inspected samples show the same titles with slightly different rendering |
| Faculty leave and laboratory | 28 | Header dates advanced from Dec 27 to Dec 28. Some also show small title or selected-tab differences |
| Student quiz cohort | 7 | The existing fixture generates deadlines relative to Date.now(). Both the day and time changed |
| Admin dashboard | 1 | Slight vertical displacement inside the attendance card. Existing hover transition is a possible cause |

Against the older stabilized set **545 were byte-identical**, compared with 548 in Phase 4. Five regained exact matches. Of the eight newly non-identical pairs, six had peak channel changes of at most 5 and two differed in 1024 px titles only. The precise cause of every raster or transition difference is unproven. Unchanged rendering code, matched metadata and regional inspection yielded no confirmed cleanup-induced UI regression. The 294 historical unresolved differences remain deferred.

A separate LMS quiz attempt initially sampled window scroll at 0 in the original and 71 in preview. Both initial sets were preserved. Repeating the pinned original alone reproduced 71 with text length 99 and identical strict position metadata. No scroll override, threshold change or reference substitution was used.

## Decision and review

Continue React and TypeScript development. Keep [existing defects](KNOWN_ISSUES.md) and [release blockers](PRODUCTION_READINESS.md) open, including exam-result creation, staff onboarding, faculty department selection, asynchronous and permission limits, historical visual differences, unrelated catalogs and untested live integrations. Local checks cannot establish production behavior.

The diff, untracked files, archives, protected hashes, staged state and whitespace checks were reviewed. The following commands are **manual recommendations** for a later decision after reviewing each path. No staging, commit, push or deployment was performed.

```sh
git status --short --untracked-files=all
git diff --check
git diff --stat
git add -A -- .gitignore README.md index.html server.ps1 vite.config.mts src/config/public.ts src/data/catalog.ts src/types/services.d.ts js js_backup_syntax_fix archive tests/migration tests/phase_b_emulator_and_unit_tests.mjs tests/req5_quiz_emulator_and_unit_tests.mjs tests/faculty_leave_emulator_tests.mjs migration-docs
git diff --cached --stat
git diff --cached --check
git commit -m "Complete CampusOne frontend migration and preserve independent regression references"
```
