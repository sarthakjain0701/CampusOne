# CampusOne

CampusOne is the ERP and learning portal for Poornima Institute of Engineering & Technology, Jaipur. Administrators, faculty, students, lab assistants and librarians use it for attendance, academic records, digital learning, quizzes, leave, library operations and reporting.

The frontend uses React 19, strict TypeScript, Vite and custom CSS. Firebase Compat provides browser access to Auth and Firestore. The repository retains PAMS and PAS names in existing APIs and storage keys. See [AGENTS.md](AGENTS.md) for contributor conventions and protected resources.

## Local development

Use Node.js 20.19+ on the 20.x line or 22.12+ and a compatible npm. Run commands at the repository root. The root lockfile pins the frontend toolchain.

```sh
npm ci
npm run typecheck
npm run dev
```

**Vite alone does not isolate Firebase.** Before testing login or data flows, start the [local emulators](#manual-emulator-session). Open the loopback URL printed by Vite with `/?uat=1#/dashboard` appended to the origin, for example `http://127.0.0.1:5173/?uat=1#/dashboard`. Confirm the **LOCAL UAT MODE — SYNTHETIC DATA ONLY** banner before using synthetic accounts. Without that opt-in the app uses its configured Firebase project.

The custom dev server disables HMR. Refresh the browser after source edits. Restart Vite after changing the root HTML or script list because the plugin reads them at startup. Use HTTP on loopback. Opening `index.html` directly from disk cannot resolve the generated scripts.

## Production build and local preview

```sh
npm run build
npm run preview
```

Build runs `npm run typecheck` and then Vite, which replaces the contents of `dist/`. Preview serves that build on loopback. Rebuild after edits. The same emulator precautions apply to preview.

For static hosting, use **only the contents of `dist/`** as the web root. Preserve the generated paths and `/firebase-messaging-sw.js`. Keep source, archives, configuration directories and test state private. The optional Windows PowerShell launcher `./server.ps1` serves the built directory on loopback port 5000. It was not executed during the Linux migration audit. Building or previewing does not deploy the application.

## Project layout

| Path | Responsibility |
|---|---|
| `index.html`, `vite.config.mts` | Ordered browser entry, custom Vite plugin and public resource allowlist |
| `src/main.tsx`, `src/ApplicationShell.tsx`, `src/LoginView.tsx` | React root, session lifecycle and login |
| `src/routing/`, `src/dashboards/`, `src/ui/` | Hash router, role dashboards, route dispatch, layouts, navigation and shared controls |
| `src/erp/` | ERP route definitions, views, hooks and import dialog |
| `src/modules/` | Digital learning, quizzes, library and route messages |
| `src/services/`, `src/utils/` | Typed business services, persistence adapters and reusable functions |
| `src/types/`, `src/compatibility/` | Domain types, Firebase and browser contracts, utility exports and modal compatibility |
| `src/config/`, `src/data/` | Public settings, local UAT bootstrap, role labels and existing fallback catalog |
| `css/`, `assets/` | Shared styles, ERP overrides, admin and student styles, branding and images |
| `firebase-messaging-sw.js` | Browser messaging worker copied unchanged into the build |
| `.firebaserc`, `firebase.json`, `firestore.rules`, `firestore.indexes.json` | Firebase project mapping, emulator settings, database rules and indexes |
| `functions/`, `cloudflare-worker/` | Separate backend packages and Worker implementation |
| `tests/`, `tests/migration/` | Emulator and unit suites, local Worker, browser harness and equivalence checks |
| `archive/`, `migration-docs/` | Offline recovery material, migration decisions, baselines and verification evidence |

## Frontend architecture

`src/main.tsx` exposes the router as `window.App` and mounts the application shell and shared overlays under one React StrictMode root. The shell subscribes to session and route changes. It selects login or an authenticated layout and sets the role and workspace attributes on `#app` for theming.

The router in `src/routing/router.ts` owns `#/<viewId>` navigation, role checks, titles and workspace transitions. `src/dashboards/RouteContent.tsx` resolves the screen to a dashboard, ERP component or LMS/library page. ERP route IDs are typed in `src/erp/routes.ts`. Use typed function components, JSX, shared UI controls and effect cleanup. Follow the [screen registration checklist](AGENTS.md#adding-or-changing-a-screen) when extending a route.

`npm run typecheck` runs `tsc -b` against `tsconfig.app.json` and `tsconfig.node.json`. Both projects use strict checks, isolated modules, verbatim module syntax, unused local and parameter checks, and no TypeScript emit. Use `import type` for types. Vite produces the browser files.

### How Vite builds the application

The `campusone-classic-frontend` plugin in `vite.config.mts` reads the root HTML, restricts development and preview requests and emits the allowed production files. The `js/` URLs in the document are generated paths. There is no source `js/` directory.

| Browser path, in startup order | Source and behavior |
|---|---|
| `js/config.js`, `js/config/*.js` | `src/config/public.ts` creates `window.PAMS_CONFIG`. The local UAT override runs before role configuration. |
| `js/utils/campusone.js` | Vite bundles `src/compatibility/utilities.ts` and utilities as an immediately invoked function exposing `Validation`, `AttendanceCalculator` and `QRGenerator`. |
| `js/mock/mockData.js` | `src/data/catalog.ts` supplies existing fallback records before DataStore starts. |
| `js/services/*.js` | The plugin transforms the selected `src/services/*.ts` files individually with Oxc. The ordered scripts expose synchronous service APIs on `window`. |
| `js/app.js` | Vite bundles React and `src/main.tsx` into the final self-contained shell script. |

The HTML selects active services. Adding a file to the directory alone does not load it. Keep classic service scripts free of runtime module imports and preserve dependency order. React screens use normal module imports within the shell bundle. The document also loads Inter, Lucide, Chart.js, spreadsheet and document libraries, and Firebase SDKs from external hosts.

## Firebase and protected resources

- The page loads Firebase **10.8.1 Compat** for App, Auth, Firestore, Storage, Functions and Messaging. `src/services/firebaseService.ts` initializes the shared client and connects Auth and Firestore to emulators in local UAT mode. The public web configuration lives in `src/config/public.ts`. Keep private credentials out of browser code.
- Login uses Firebase Email/Password with `@poornima.org` addresses. Preserve the active account check, `users/{uid}` lookup, lowercase-email role documents, password reset and forced password change. Browser state and route guards do not replace database authorization.
- Keep the project compatible with **Firebase Spark**. Account provisioning uses a secondary Firebase app in `src/services/cloudFunctionsService.ts`. The existing Functions SDK and `functions/index.js` do not make deployed Cloud Functions a frontend prerequisite.
- `cloudflare-worker/campusone-scheduler/worker.js` contains separate quiz, reminder and leave logic. Preserve the Worker and the `cloudflare-worker/campusone-provision-user/` package. Treat backend changes, Firebase settings, rules, indexes, schemas and deployment as separate work requiring explicit authorization.

## Testing without production access

Use synthetic data only. Keep emulators and servers on loopback. Do not exercise real email, uploads, notifications, external Workers or production writes. Build first so the checks read current service and shell output.

### Local build and equivalence checks

```sh
node tests/migration/cleanup5.cjs
node tests/migration/resources34.mjs
```

The first check verifies the output inventory, startup order and worker registration with doubles. The second starts temporary dev and preview servers to check public resources and excluded paths. Stop other Vite instances first.

The following checks use independent historical inputs. Keep the pinned Git objects described in the [recovery guide](migration-docs/RECOVERY_GUIDE.md) available locally. A shallow checkout may lack them.

```sh
node tests/migration/reference.cjs
node tests/migration/build31.mjs
node tests/migration/catalog5.cjs
node tests/migration/utilities.cjs
node tests/migration/services32.cjs
node tests/migration/operations32.mjs
node tests/migration/verify34.cjs --startup
```

### Automated emulator and browser suites

Install the Firebase CLI, a compatible Java runtime, the Firestore emulator, Bash and Python 3 separately. The guarded runner starts and stops its own Auth and Firestore emulators for `demo-campusone`. Run one command at a time with the ports free. Stop manually started emulators and the local Worker first.

```sh
bash tests/migration/run.sh suites
CAMPUS_REFERENCE=1 bash tests/migration/run.sh suites
PHASE25=foundation CAMPUS_BASELINE_DATE=1 bash tests/migration/run.sh browser
```

The first command exercises the migrated services and React modules in the Phase B, quiz and faculty leave suites. The second uses the pinned original application for comparison. The third runs the browser foundation checks against preview. Set `CAMPUS_VITE=dev` for development mode.

Browser checks require compatible Playwright and Chrome installations plus cached public responses under `tests/migration/node_modules/.runtime/assets`. Set `PLAYWRIGHT_PATH` and `CHROME_PATH` if the defaults differ. Preserve the hidden runtime directory before package maintenance. Results default to `results/local` inside that directory. Use a fresh `CAMPUS_RUN` name for separate runs. Keep the reserved historical result folders, reference images and archived material intact.

### Manual emulator session

For manual UAT, run the following in a separate terminal before opening the application.

```sh
firebase emulators:start --only auth,firestore --project demo-campusone --config firebase.json
```

Auth listens on 9099 and Firestore on 8080. For local Worker flows, use another terminal with the same demo project and loopback Firestore endpoint.

```sh
GCLOUD_PROJECT=demo-campusone FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node tests/uat_local_worker.mjs
```

The local Worker defaults to port 8787. The `?uat=1` flag works only on `127.0.0.1` or `localhost` and persists in sessionStorage for that tab. Use a fresh browser context and close it after testing. The automated harness supplies its own synthetic identities. Keep the historical student seeder inactive.

## Known limitations

The frontend migration is complete for continued development. **Production readiness remains blocked.** The [Phase 5B report](migration-docs/PHASE_5B_REPORT.md) records the tested scope and visual differences.

- The [Development Phase 1 follow-up](migration-docs/KNOWN_ISSUES.md#development-phase-1-follow-up) records local fixes for exam results, staff onboarding, quiz history and storage initialization. Deployed behavior remains unverified.
- The general global-search handler is a stub, one header displays a fixed academic year (`25-26`), and some services still use browser storage or catalog fallbacks. Library members, reservations, fines and reports are informational pages.
- Historical visual differences remain unresolved. Local tests cannot establish deployed permissions, live messaging, real device behavior or end-to-end external integrations. The separate provisioning package has a missing declared entry point.

See the [issue register](migration-docs/KNOWN_ISSUES.md), [production readiness review](migration-docs/PRODUCTION_READINESS.md) and [migration documentation index](migration-docs/README.md).
