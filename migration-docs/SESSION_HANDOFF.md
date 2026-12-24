# CampusOne session handoff

## Phase 3.2 complete

**Stop here. Phase 3.3 needs separate approval.** Work began on clean main at `28495fbc7fbaeb2ca733c06108b6a257b6325e7f`. Changes are local and unstaged. Keep the [Phase 2.6 baseline](baseline-post-stabilization/), [foundation](PHASE_3_1_REPORT.md), original JS sources and all protected resources intact.

[Service inventory and batch results](SERVICE_MIGRATION_STATUS.md) · [Report, changed files and commands](PHASE_3_2_REPORT.md) · [Verification](PHASE_3_2_VERIFICATION.json)

46 of 112 sources verified through Vite including the three utilities and all 43 active services. 66 sources remain, including the inactive student seeder. The legacy shell and 52 controllers retain DOM ownership. No functional group has had its entire UI converted. All 101 regression and 178 utility checks passed. Keep the existing React and React DOM 19.3.1, Vite 8.4.6 and TypeScript 7.1.2 packages.

Use the corrected vanilla working tree and [Phase 2.6 evidence](baseline-post-stabilization/) as the migration reference. Start with [stabilization report](STABILIZATION_REPORT.md). Do not restore the six original bugs. Preserve all three stabilization fixes and their tests. The report distinguishes remaining verification limits from reproduced failures. No further bug fixes or rule changes are authorized.

## What to read

1. [MIGRATION_RULES.md](MIGRATION_RULES.md) contains the user briefs, latest first. Read the active instructions and the repository [AGENTS.md](../AGENTS.md) before any work.
2. [MIGRATION_STATUS.md](MIGRATION_STATUS.md) tracks all 112 frontend source files, proposed targets, preserved resources, fourteen functional groups, verification and remaining phases.
3. [MIGRATION_PLAN.md](MIGRATION_PLAN.md) explains architecture, sequence, dependencies, risks and mitigations.
4. [BASELINE_REPORT.md](BASELINE_REPORT.md) links role and route evidence, screenshots, observed failures and the VM adaptation plan. [FILES.txt](FILES.txt) inventories Phase 2 files.

## Project and authorization

CampusOne, formerly PAMS, is Poornima's college ERP and LMS for Jaipur. The sole objective is to move the existing HTML, CSS and vanilla JS frontend in place to stable compatible React, strict TypeScript and Vite while preserving the original experience, logic, validation, URLs, permissions, storage, backend and Firestore. The target stack is explicitly requested, overriding the old vanilla-only default once implementation is authorized. The root npm toolchain is installed. The application shell, authentication, services and views remain classic scripts. See the [Phase 3.1 report](PHASE_3_1_REPORT.md) for versions, constraints and repeatable verification.

The project root is /home/sarthak0701/CampusOne. At Phase 2 start and handoff, main tracked origin/main at local HEAD cda9405eeda75a24e1e4dcf5145acecbc8574de3. Initial worktree clean. At the Phase 2 handoff only migration-docs/ and tests/migration/ were new and untracked, including test evidence. Phase 2.5 and 2.6 also modify tracked frontend files in place. Preserve the entire working tree including the untracked evidence. Ignored transient runtime files live under tests/migration/node_modules/.runtime/. Treat every existing change as protected. Recheck on resumption. Do not infer that untracked files are safe to discard.

- All work stays inside this repository. No separate copy, unrelated refactoring, cleanup, premature source removal or changes to unrelated files. No Git mutations, staging, commits, pushing, switching, restoring, stashing or changes to .git. The user handles Git, final manual testing, ngrok and deployment.
- No redesign, added features, missing modules, new application mock data, permission changes, changed calculations, user-visible wording changes or fixes to existing bugs. If a limitation forces behavior changes, pause and explain first. Never weaken tests to make results pass.
- Preserve Firebase project and credentials, Auth providers, roles, lowercase email document IDs, Firestore structures, filters, order, transactions, timestamps, listeners, caches, external calls, Storage, messaging and all auth/session behavior. No production automated writes, resets, account creation or data migration. Skip and record unsafe cases. No PostgreSQL, replacement backend, paid service requirement, Functions dependency or Blaze upgrade.
- Protect .firebaserc, firebase.json, firestore.rules, firestore.indexes.json, worker and functions directories, environment files, server.ps1, original assets and reference materials, backups/, js_backup_syntax_fix/, loginView.js.broken and test assertions. Preserve Firebase config values during later typed conversion. Do not edit hosting, security rules, indexes, secrets, domains or production data. No tunnels or public exposure.
- Preserve the CSS order and existing role/workspace selectors, dimensions, DOM, responsiveness, print views and third-party integrations. Keep uncertainty explicit. Follow the project's modern-web-guidance instructions before frontend work and its requested scan after changes. No UI code was migrated in Phase 2.

## Current runtime and integration boundaries

Vite substitutes the utility bundle and compiles the 43 service tags from src/services. The single index.html loads ordered globals. js/app.js manages the hash router, admin categories, student ERP/LMS state, staff layouts and cleanup. There are 106 main JavaScript files, 105 referenced by index, 44 services, 52 controllers, four stylesheets and eight assets. One reference HTML document remains separate. Five real portal roles are ADMIN, FACULTY, STUDENT, LAB_ASSISTANT and LIBRARIAN. HOD, alternate HOD, Principal and Dean are also leave assignments. Keep the original routes including first-login change, history state and navigation restrictions.

Firebase 10.8.1 Compat configuration is in js/config.js. LocalUatBootstrap in js/config/localUatBootstrap.js overrides it only on localhost or 127.0.0.1 with ?uat=1, persisted in sessionStorage until ?uat=0. The normal default points to the existing Firebase project. **An ngrok URL does not activate UAT.** The user intends to test with existing Firestore and will manage any authorized domains. Configure only explicit Vite allowed hosts, keep CORS and host checks intact and use 5173 where available.

Read js/services/firebaseService.js, authService.js, authorizationService.js, cloudFunctionsService.js, realtimeSyncService.js and dataStore.js before changing lifecycle behavior. The primary login reads users/{uid} then falls back to admins, faculties or authorizedUsers by lowercase email, potentially creating a profile. Provisioning uses a separate app and private profiles. Avoid automation of live sign-in or provisioning. Firestore and legacy storage coexist. The optional Worker implementation at cloudflare-worker/campusone-scheduler/worker.js includes time, submission, grading, notification, library and leave processing. Preserve root /firebase-messaging-sw.js. The laboratory service and controller are active for lab assistants. Keep studentDataSeeder inactive.

## Baseline and gaps

Phase 2 captured 691 screenshots in 113 states. They are historical evidence in baseline/. Phase 2.5 captures all 85 role and route combinations, including all six previously unstable pairs. Phase 2.6 adds seven-size captures for the populated student quiz list, both leave balance states and persistent classes. See [BASELINE_REPORT.md](BASELINE_REPORT.md) for counts, limits, differences and per-role manifests. Browser coverage includes the existing Laboratory implementation and both CSV exports. Preserve the distinction between digital learning resources and the assessment route. Auth provisioning, Storage, push, Calendar, full Worker submissions, camera, live datasets and print fidelity still require independent verification.

## Historical Phase 2.6 static-server checks

Use the root directory. Node 22.22.1, Java 25, firebase-tools 15.28.1, cached Firestore emulator 1.22.0, Python 3, curl, Chrome and Playwright were available. No npm install was needed for the historical checks. Use the Vite commands in the Phase 3.1 report for the active typed utilities. tests/migration/run.sh defaults to the existing Playwright package in the user's cache under .cache/ms-playwright-go/1.57.0/package. PLAYWRIGHT_PATH may point at an equivalent installed package and CHROME_PATH at a compatible executable. FIREBASE_EMULATORS_PATH can point at an existing emulator cache. If dependencies are missing, isolate test-only dependencies in tests/migration/. Do not install frontend packages for baseline work.

Read-only validation of the delivered evidence

```bash
git --no-optional-locks status --short --branch
git --no-optional-locks diff --stat
git --no-optional-locks diff --cached --stat
python3 -B tests/migration/verify.py
python3 -B tests/migration/verify.py migration-docs/baseline-post-fixes
python3 -B tests/migration/verify-post.py migration-docs/baseline-post-stabilization --stabilized
```

Run only against local demo-campusone emulators, sequentially from the root. The original selectors and VM script loaders will require adaptation during a later migration. Use the public asset cache script only for missing dependencies. Network restrictions can require permission for local sockets. Never use the production configuration as a fallback.

```bash
PHASE25=post bash tests/migration/run.sh browser
PHASE25=post BASELINE_EXTRA=2 bash tests/migration/run.sh browser
PHASE25=checks bash tests/migration/run.sh browser
PHASE25=stabilize bash tests/migration/run.sh browser
bash tests/migration/run.sh suites
python3 -B tests/migration/collect-post.py tests/migration/node_modules/.runtime/candidate --stabilized
python3 -B tests/migration/verify-post.py tests/migration/node_modules/.runtime/candidate --stabilized
```

Each run uses fresh loopback Auth and Firestore emulators. The browser uses synthetic users, a loopback static server, cached public URLs and the local UAT time endpoint only. Ports 8080, 9099, 8787, 52749, 4400 and 4500 must be free. Do not expose the processes publicly. The Worker has no local quiz POST endpoint. The checks command and verify-post.py return nonzero on any failed check. The older Phase 2.5 evidence still records its original quiz failure. Review all results even if it exits nonzero. Run the unchanged suites independently.

Reruns write to ignored tests/migration/node_modules/.runtime/results/ under post/, checks/, stabilize/ and suites.json. Collect into a fresh candidate path each time. The collector refuses to overwrite an existing directory. The comparison command node tests/migration/compare.cjs takes the candidate and previous reference directories and prints JSON. See the fix report for file mapping. Preserve all three delivered sets. Never replace evidence to make a comparison pass. Retain original VM assertions. Changes in time, data, animations and JPEG encoding need review.

## Resuming after Phase 3.2

Wait for explicit approval. Review the working tree read-only and preserve uncommitted files. Use the root lockfile and the [Phase 3.2 test sequence](PHASE_3_2_REPORT.md). A plain root HTTP server exercises the original JavaScript. Only Vite dev and the compiled dist exercise the migrated layer. Keep emulator tests isolated and run them sequentially. Do not point automated tests at the default Firebase project.

When authorized for shell work, trace js/app.js startup, router guards, forced password change and workspace/session cleanup before moving DOM ownership. Preserve the five controllers with direct SDK operations listed in the service inventory until their own conversion. Keep the utility bundle, synchronous service order, aliases, Compat bootstrap and typed window bindings while any classic callers remain. Temporary bridge retirement belongs to Phase 3.4.

Preserve the existing exam result Promise behavior, quiz ownership warning, uninitialized leave balances and Phase 2.6 limitations. Account for the dashboard reads that may finish after an immediate logout. Live integrations are unverified. No backend changes, permission changes, Git mutations, deployment or additional phases are authorized.
