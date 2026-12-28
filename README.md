# CampusOne

CampusOne is a college ERP and learning portal for administrators, faculty, students, lab assistants and librarians. It covers attendance, academic records, learning materials, quizzes, library workflows and reporting.

## Development

Use Node.js 20.19+ on the 20.x line or 22.12+ and the matching npm. This repository pins React, React DOM, strict TypeScript and Vite in the root lockfile. Run from the repository root.

```sh
npm ci
npm run typecheck
npm run dev
```

Open the loopback URL printed by Vite. Use `/?uat=1#/dashboard` **only with local emulators running**. Without the UAT opt-in the application uses its configured Firebase project. Do not test with live accounts. The local setting persists for the tab. Close the test context after use.

```sh
npm run build
npm run preview
```

Build runs the strict compiler and produces `dist/`. Preview serves the built document. To use the existing PowerShell static server, build first, then run `./server.ps1` on a Windows host with PowerShell. It serves dist on loopback port 5000. Rebuild after edits. For static hosting the web root is dist, including the worker and generated script URLs. The repository root and src are private development inputs. Never expose archives, test state or configuration directories through a static server.

## Project layout

| Location | Responsibility |
|---|---|
| src/main.tsx, ApplicationShell.tsx, LoginView.tsx | React startup and authentication UI |
| src/routing, dashboards, ui | Hash routes, role guards, dashboards, shared controls and layout |
| src/erp, modules | ERP, digital learning, quizzes and library |
| src/services, utils, types | Business services, utilities and contracts |
| src/config, data, compatibility | Public settings, UAT, roles, existing fallback records and public interfaces |
| index.html, vite.config.mts | Ordered entry and restricted serving/build plugin |
| css, assets | Existing custom CSS, icons and brand assets |
| firebase-messaging-sw.js | Messaging service worker |
| firebase.json, firestore.rules, firestore.indexes.json | Existing Firebase and emulator inputs |
| functions, cloudflare-worker | Separate backend projects. Keep the Spark-compatible client workflow |
| tests, tests/migration | Emulator, browser, VM, parity and evidence checks |
| archive, migration-docs | Non-runtime recovery material and migration history |

The compiled shell and classic script URLs under `js/` are Vite outputs. Edit TypeScript under src. Preserve synchronous service order and global contracts. There is no source js directory. Older static-entry instructions in historical project notes describe the pre-migration application.

## Testing without production access

Build first. The standalone local checks require no live Firebase credentials.

```sh
node tests/migration/cleanup5.cjs
node tests/migration/reference.cjs
node tests/migration/build31.mjs
node tests/migration/catalog5.cjs
node tests/migration/utilities.cjs
node tests/migration/services32.cjs
node tests/migration/operations32.mjs
node tests/migration/verify34.cjs --startup
node tests/migration/resources34.mjs
```

The first check needs only built resources and local source inventory. Historical comparisons need the pinned Git objects described in [recovery](migration-docs/RECOVERY_GUIDE.md). Stop existing Vite instances before resource checks.

Install the Firebase CLI and a compatible Java runtime separately. The guarded Bash runner uses an available Firestore emulator, Python 3, the demo project, a loopback Worker and isolated test data. The default suite uses built services and actual React modules. Run one command at a time with the ports free.

```sh
bash tests/migration/run.sh suites
CAMPUS_REFERENCE=1 bash tests/migration/run.sh suites
PHASE25=foundation CAMPUS_BASELINE_DATE=1 bash tests/migration/run.sh browser
```

Browser runs additionally require a compatible Playwright package, Chrome and the cached public responses under `tests/migration/node_modules/.runtime/assets`. Set PLAYWRIGHT_PATH and CHROME_PATH when the defaults differ. Preserve the hidden runtime directory before package maintenance. Local results default to `results/local` inside that runtime. Set CAMPUS_RUN to a fresh alphanumeric identifier to keep separate results. Reserve Phase 4 and Phase 5B evidence locations for their respective audit runs.

For manual emulator startup with synthetic data, use a separate terminal and keep all ports local.

```sh
firebase emulators:start --only auth,firestore --project demo-campusone --config firebase.json
```

Auth uses port 9099 and Firestore uses 8080. Do not run the automated launcher against an already running instance. The automated workflows prepare their own synthetic identities. The historical student seeder must remain inactive.

## Limitations

[Migration records](migration-docs/README.md) distinguish local verification from production readiness. Existing exam results, onboarding, permissions, async behavior and historical visual differences remain documented in [known issues](migration-docs/KNOWN_ISSUES.md). Live integrations, real notifications and deployment require separate validation. See [production readiness](migration-docs/PRODUCTION_READINESS.md).
