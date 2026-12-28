# CampusOne contributor instructions

CampusOne, “The All-in-One Education Portal”, is the ERP and learning portal for Poornima Institute of Engineering & Technology, Jaipur. PAMS and PAS are earlier names. Preserve those identifiers in public APIs, storage keys and data contracts.

Use the [README](README.md) for setup, the directory map, build and test commands. The [final inventory](migration-docs/FINAL_CODEBASE_INVENTORY.md) describes the completed frontend migration. Earlier reports, project diagrams, SRS documents and archived source describe historical snapshots.

## Project boundaries

- Keep React, strict TypeScript, the existing custom Vite build and custom CSS. Preserve the design, workflows, calculations, validation, accessibility, responsive behavior and public URLs unless the task explicitly changes them.
- **Stay compatible with Firebase Spark.** Do not introduce a dependency on Cloud Functions, Cloud Run, Blaze-only features or paid services. Keep the existing client provisioning path and the separate Cloudflare Worker integrations.
- Preserve authentication, authorization, role boundaries, Firestore schemas, document IDs and data persistence. Never weaken rules to get a test to pass. Do not replace persistent records with mock data or invent default leave balances.
- Treat Firebase settings, SDK versions, `firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json`, `firebase-messaging-sw.js`, `functions/` and `cloudflare-worker/` as protected. Change them only within explicitly authorized scope. Keep credentials, service accounts, private environment files and user data out of source, frontend bundles and test reports.
- The configured Firebase project is `poornima-attendance-syst-aa3f1`. Use `demo-campusone` and synthetic data with isolated loopback emulators or controlled doubles. Never use live accounts, production data, external submissions or real notifications for tests. Preserve existing test assertions, historical baselines and recovery material. Do not activate archived scripts or seeders.

## React and TypeScript

- `src/main.tsx` installs the overlay bridge, exposes the router as `window.App` and mounts one React root under `#app` in StrictMode. `src/ApplicationShell.tsx` subscribes to the router with `useSyncExternalStore`. Preserve the unresolved session state, login screen, authenticated layouts and the root `data-role` and `data-workspace` attributes.
- Use named function components in PascalCase `.tsx` files. Type props and events, pass the router's `Screen` where needed and keep business operations in services. Reuse `src/ui/` layouts, headers, sidebars, overlays, dashboard widgets and `Icon`. Keep the existing CSS class names and stylesheet order.
- Use JSX and React event handlers for application screens. Avoid global view objects, HTML-string rendering and document-wide DOM replacement. The existing `LegacyModalBody` is limited to trusted markup for the public string modal API. Never send untrusted input to it.
- Keep render functions free of side effects. Scope imperative integrations to refs. Clean up subscriptions, timers, event handlers and charts on unmount or session change. Guard late async responses and test repeated visits, StrictMode remounts and account switches.
- Keep both compiler projects strict. Use type-only imports for types, narrow unknown values and update declarations in `src/types/` and `src/compatibility/` alongside changed contracts. Do not bypass checks with suppressions or broad casts. Run `npm run typecheck` and `npm run build` for frontend changes.

## Adding or changing a screen

1. Put role dashboards in `src/dashboards/`, ERP views in `src/erp/` and digital learning, quiz and library pages in `src/modules/`. Shared React controls belong in `src/ui/`.
2. Register the component in `src/dashboards/RouteContent.tsx`. For ERP routes extend `src/erp/routes.ts` and the typed `pages` map. Other module routes use `remainingPages`. Preserve role-specific dashboard selection and the shared `#view-container`.
3. Review `getNavigationForRole`, `getPageTitle`, route guards and workspace transitions in `src/routing/router.ts`. Update the appropriate menus, search entries and role layouts. Check student ERP and LMS route lists and preserve the `campusone_student_ws_pref` key. Preserve `#/<viewId>`, direct links, refresh, history, return navigation, access denial and forced password changes. A visible menu entry alone never grants database access.
4. Import React pages through the component tree. Do not add per-view script tags. Verify authorized and denied roles, logout, session restoration and relevant workflows using the [isolated tests](README.md#testing-without-production-access).

## Build and service contracts

`vite.config.mts` implements the `campusone-classic-frontend` plugin. The root `index.html` defines the synchronous script order and selects active services. The plugin serves and emits a restricted file set. Preserve those restrictions, the utility bundle and the final React shell position. Edit sources under `src/`. Never hand-edit `dist/` or recreate a source `js/` directory.

- Keep independently transformed configuration, catalog and service files compatible with classic script execution. Vite strips TypeScript with Oxc for these files without bundling runtime imports. Preserve single initialization and established `window` bindings. If adding a service, update its contract, ordered script registration and applicable build and runtime tests.
- Keep reusable logic in `src/utils/`. The utility entry in `src/compatibility/utilities.ts` exposes validation, attendance calculations and QR generation to classic callers. Preserve synchronous access and initialization order.
- Use existing service APIs and the `FirebaseService` adapter. Preserve local storage keys, catalog object identity, fallback behavior and emulator overrides. Do not silently move data between browser storage and Firestore.

## Identity and provisioning

- The five active portal roles are `ADMIN`, `FACULTY`, `LAB_ASSISTANT`, `LIBRARIAN` and `STUDENT`. Additional labels in `src/config/roleConfig.ts` do not create new portal permissions.
- Keep Firebase Email/Password login and password reset restricted to `@poornima.org`. `authService.login` delegates to `FirebaseService.loginWithEmailAndPassword`. Login checks `users/{uid}` first, with role-document fallback. Preserve active-status checks, the `pas_session_user` key in localStorage and the `mustChangePassword` gate to `change-password`.
- Use lowercase email as the role document ID. `admins/{email}` is for admins, `faculties/{email}` holds faculty, lab assistants and librarians by role, and `authorizedUsers/{email}` is for students. Keep restricted student data separate in `studentPrivateProfiles/{email}`.
- `src/services/cloudFunctionsService.ts` implements client-side `CloudFunctionsService.provisionUser`. Preserve the active-admin check, secondary Firebase app, Web Crypto initial credential, optional password setup email, batched profile writes and rollback or reconciliation on failure. Keep the admin session intact. Preserve the student, staff and admin service callers and Excel import validation in `excelImportService`, `bulkImportValidationService` and `src/erp/BulkImportModal.tsx`.

## Role and data references

| Role | Workflows to preserve |
|---|---|
| Admin | Dashboard and charts, attendance and history, lab reports, learning, quizzes, leave, timetable and exceptions, exams and marks, holiday calendar, digital ID, students, staff, admins, bulk import, departments, subjects, classes, faculty assignment, reports, notifications, profile and settings |
| Faculty | Dashboard, attendance and QR, history, learning and quizzes, timetable, marks, leave and authorized approvals, holidays, digital ID, notifications and profile |
| Student | ERP and LMS dashboards, Campus Intelligence attendance projections and What-If simulator, attendance and QR, learning, quizzes, timetable, results, marks, hall ticket, exam form, library, digital ID and holidays |
| Lab assistant | Dashboard, laboratories and equipment, lab learning, problem reports, notifications and profile |
| Librarian | Separate dashboard, inventory, circulation, settings and information pages for members, reservations, fines and reports |

Consult the actual service queries and `firestore.rules` before assuming a collection or operation is allowed. Unmatched paths are denied. Important collection families include the following.

- Academic and attendance data use `students`, `departments`, `subjects`, `classes`, `assignments`, `facultySubjectAssignments`, `attendanceAssignments`, `attendance`, `timetables`, `masterTimetables`, `timetableExceptions` and `holidays`.
- Exams and learning use `examForms`, `examPeriods`, `examResults`, `hallTickets`, `midTermMarks`, `learningResources`, `quizzes`, `quizAnswerKeys` and `quizSubmissions`. Preserve answer-key isolation.
- Operations include `notifications`, `notificationReads`, `laboratories`, `equipment`, `labProblems`, `labProblemReports`, `instructions`, `leaveApplications`, `leavePolicies`, `leaveBalances` and `leaveBalanceLedger`.
- Library data includes `libraryBooks`, `libraryBookCopies`, `libraryTransactions`, `libraryFines`, `libraryReservations`, `librarySettings`, `libraryCategories`, `libraryAuthors` and `libraryPublishers`.

The student attendance projections and What-If simulator use `src/services/campusIntelligenceService.ts`. Preserve their deterministic calculations.

Keep [known limitations](README.md#known-limitations) separate from unrelated changes. Local migration verification does not authorize a production release.

## Modern Web Guidance for new code

- Target Baseline Widely Available web features.
- Before writing new HTML, CSS or JavaScript UI code, including React TSX, check `modern-web-guidance`. Prefer native web platform APIs over legacy workarounds.
- After making frontend changes, run `modern-web-guidance legacy-scan .` and check for newly introduced legacy patterns.
