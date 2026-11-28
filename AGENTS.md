# CampusOne (formerly PAMS) — Project Context for Codex

## 1. What this is
**CampusOne – "The All-in-One Education Portal"** for **Poornima Institute of Engineering & Technology, Jaipur**.
Originally "Poornima Attendance Management System (PAMS/PAS)"; many files/comments still use the old name.
A role-based college ERP: attendance, academics, exams, library, labs, user management.

## 2. Tech stack
- **Frontend:** Vanilla HTML/CSS/JS (ES6), no framework, no bundler. Single `index.html` loads every script via `<script>` tags (order matters).
- **CDN libs:** Lucide icons, Chart.js, Google Font Inter, Firebase **v10 compat** SDK (App, Auth, Firestore).
- **Backend:** Firebase project `poornima-attendance-syst-aa3f1` (config in `js/config.js` → `window.PAMS_CONFIG.FIREBASE_CONFIG`).
- **HARD CONSTRAINT: Firebase Spark (free) plan.** Do NOT depend on Cloud Functions, Cloud Run, Blaze-only features, or paid services. Everything runs client-side against Firestore.
- Serve over HTTP (not `file://`), e.g. `server.ps1` or any static server.
- Styles: `css/styles.css`, `css/erp-overrides.css`. Theming via `data-role` attribute on `#app`.

## 3. Code structure
```
index.html                 # entry, loads all scripts
js/config.js               # PAMS_CONFIG (roles, thresholds, firebase config)
js/config/roleConfig.js    # future role list (hod, dean, coe, registrar...) – mostly unused
js/app.js                  # SPA router (hash routes #/<viewId>), sidebar per role, RBAC route guard
js/services/*.js           # data/business logic, exposed as window globals
js/views/*.js              # each view = object with render(params) -> HTML string + optional afterRender()
js/views/librarian/*.js    # librarian portal views
js/components/, js/utils/  # logo, QR scanner modal, qr generator, validation, attendance calculator
js/mock/mockData.js        # legacy mock data (localStorage via DataStore)
firestore.rules            # security rules
functions/index.js         # OLD Cloud Function provisionUser – NOT used (Spark plan)
cloudflare-worker/         # only package.json (firebase-admin) – abandoned/empty, not used
js_backup_syntax_fix/      # old backup copy of js/ – ignore
```
Pattern: views call services; services use `window.FirebaseService.db` (Firestore). New views must be (1) added to `index.html`, (2) registered in `App.getNavigationForRole`, `getPageTitle`, `getViewHtml` and `postRenderView` in `js/app.js`.

## 4. Roles & authentication
Roles: `ADMIN`, `FACULTY`, `LAB_ASSISTANT`, `LIBRARIAN`, `STUDENT`.
- **Login:** Firebase **Email/Password** only, `@poornima.org` emails enforced (`authService.login` → `FirebaseService.loginWithEmailAndPassword`). Password reset via Firebase email.
- **Role resolution** (by lowercase email as doc ID):
  - `admins/{email}` → ADMIN
  - `faculties/{email}` → FACULTY / LAB_ASSISTANT / LIBRARIAN (field `role`)
  - `authorizedUsers/{email}` → STUDENT
  - Must have `status == 'ACTIVE'`. Session mirrored to `users/{uid}` and to localStorage key `pas_session_user`.
- `mustChangePassword` flag forces route `change-password` on first login.
- **User provisioning (Spark-compatible):** `js/services/cloudFunctionsService.js` → `CloudFunctionsService.provisionUser(userData, role)`. Creates the Auth account using a **secondary Firebase app** (so the admin stays logged in), writes the role profile + `users/{uid}`, rolls back Auth user on Firestore failure. Temp password = email prefix (padded to 6 chars). Used by `studentService`, `facultyService`, `adminService`.
- Bulk import of users via Excel: `excelImportService`, `bulkImportValidationService`, `views/bulkImportModal.js`.

## 5. Features done (by role)
**Admin** (sidebar in `app.js`): Dashboard (charts), Attendance, Attendance History, Lab Problem Reports, Digital Learning, Timetable (master timetable + exceptions), Exam Results, Mid-Term Marks, Holiday Calendar, Digital ID, Exam Form Management, **Students** (CRUD + real-time listener + provisioning + bulk import), **Staff Management** (faculty/lab assistant/librarian), **Admin Management**, Departments, Subjects, Classes, Faculty Assignment, Reports & Analytics, Notifications, Profile, System Settings.
**Faculty:** Dashboard, Mark Attendance (incl. QR), Attendance History, Digital Learning, Timetable, Mid-Term Marks entry, Holiday Calendar, Digital ID, Notifications, Profile.
**Student:** Dashboard with **Campus Intelligence** (deterministic attendance %, projections, What-If simulator – `campusIntelligenceService.js`, Spark Plan phases 1–2), Attendance History, QR attendance, Digital Learning, Timetable, Exam Results, Mid-Term Marks, Hall Ticket, Exam Form, Library Portal, Digital ID, Holiday Calendar.
**Lab Assistant:** Dashboard, Laboratory (labs/equipment), Digital Learning (lab view), Report Problem, My Reports.
**Librarian:** separate portal – Dashboard, Books & Inventory, Circulation, Members, Reservations, Fines, Reports, Settings, Lost books.

## 6. Firestore collections in use
`admins, faculties, authorizedUsers, users, students, departments, subjects, classes, assignments, attendance, attendanceAssignments, timetables, masterTimetables, timetableExceptions, examForms, examPeriods, examResults, hallTickets, midTermMarks, notifications, learningResources, laboratories, equipment, labProblems, instructions, libraryBooks, libraryBookCopies, libraryTransactions, libraryFines, libraryReservations, librarySettings` (+ libraryCategories/Authors/Publishers in rules).

## 7. Known gaps / tech debt (important for admin portal work)
- **`firestore.rules` only covers:** admins, faculties, authorizedUsers, users, library*, subjects, classes, departments. Everything else falls to **default deny** — collections like `attendance`, `students`, `timetables`, `examResults`, `midTermMarks`, `notifications`, `labProblems`, etc. need rules added (helpers `isAdmin()`, `isFaculty()`, `isStudent()`, `isLibrarian()`, `isLabAssistant()` already exist).
- Some services still partly use **localStorage / mock data** (`dataStore.js`, `mockData.js`, `holidayService`, `notificationService`, `reportService`, `qrService`, `academicCalendarService`, `midTermMarksService`) – hybrid state, migrate to Firestore.
- `faculty` vs `faculties` collection name inconsistency (one stray `collection('faculty')`).
- Global search in navbar is a stub (`App.handleGlobalSearch`). Academic year "25-26" is hardcoded in the navbar.
- `roleConfig.js` lists future roles (HOD, Dean, COE, Registrar, Finance, IT Support) not yet implemented.
- Firebase API key is committed in `js/config.js` (public web key; security relies on rules).
- Root contains many docs/diagrams (SRS, test cases, bug report, UML PNGs) – reference only.

## 8. Rules for future work
- Keep vanilla JS + global `window.*` service/view pattern; no build step unless explicitly decided.
- Stay Spark-plan compatible (no Cloud Functions).
- Don't break existing auth, RBAC, roles, routes, or collection schemas; extend them.
- Doc IDs for role collections = lowercase email.

## Modern Web Guidance (For New Code)
- Target Baseline Widely Available web features.
- Before writing any new HTML, CSS, or JS UI code, check `modern-web-guidance` and use native web platform APIs instead of legacy JS workarounds.
- After making new frontend changes, run `modern-web-guidance legacy-scan .` to ensure no new legacy patterns were introduced.
