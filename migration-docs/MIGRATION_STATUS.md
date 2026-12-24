# CampusOne migration status

[Plan](MIGRATION_PLAN.md) · [Binding instructions](MIGRATION_RULES.md) · [Baseline evidence](BASELINE_REPORT.md) · [Session handoff](SESSION_HANDOFF.md)

## Phase 3.1 checkpoint

Started on clean main at `616513939d30fb69d555e48124323ad05162b2a8`. Preserve all prior fixes and [the stabilized reference](baseline-post-stabilization/). Only Phase 3.1 is approved. No Git mutations, public tunnel, backend work, deployment or Phase 3.2.

**Phase 3.1 complete. Stop pending explicit Phase 3.2 approval.** Read the [report and test commands](PHASE_3_1_REPORT.md) and [verification data](PHASE_3_1_VERIFICATION.json). All 101 existing regressions, 178 differential cases, strict type checking, build and both five-role runs passed.

Three of 112 frontend sources are migrated and verified. All three standalone utilities run through the Vite bridge. The static fallback and 109 other sources remain. Zero of 14 functional groups have been fully converted. The legacy shell owns the page. Installed React and React DOM 19.3.1, Vite 8.4.6 and TypeScript 7.1.2. Preserve the root npm files, strict configs, src tree, test harness updates and working changes. Do not start service conversion yet.

## Progress

- [x] Phase 1 read-only architecture and dependency assessment.
- [x] Phase 2 tracked source and route inventories, test isolation, original automated suites, browser captures, baseline exceptions and handoff.
- [x] Phase 2.5 student attendance scoping, quiz and leave rendering, academic table reloads, reports, Laboratory dispatch and responsive layout.
- [x] Phase 2.6 student quiz reads, missing faculty balances and persistent academic management.
- [x] Phase 3.1 project foundation and three standalone utility implementations.
- [ ] Phase 3.2 business services, Firebase and authentication after approval.
- [ ] Phase 3.3 shell, routing, components, dashboards and views after approval.
- [ ] Phase 3.4 remaining integrations, compatibility removal and audit after approval.
- [ ] Phase 4 cross-module, browser, emulator, typecheck, build, preview and visual comparison.
- [ ] Phase 5 audit, verified cleanup and final 25-item delivery. No Git mutations, tunnel, database migration or deployment.

Use MIGRATED AND VERIFIED, MIGRATED BUT UNVERIFIED, PARTIALLY MIGRATED, NOT MIGRATED or BLOCKED. Every unchecked row below is NOT MIGRATED. Mark a checkbox only after verification with linked evidence. Baseline capture alone is never migration verification.

## Functional checklist

- [ ] Authentication, password reset and change, account state, profile, digital identity and QR helpers.
- [ ] Admin, faculty, lab assistant, librarian and student dashboards, nine category pages, ERP and LMS, menus, search and history.
- [ ] Student, staff and admin management, roster privacy, provisioning, bulk imports, controlled promotion and reconciliation.
- [ ] Departments, subjects, classes, faculty assignments and subject authorization mirrors.
- [ ] Attendance entry and history, deprecated attendance assignments, Campus Intelligence, trends, targets and What-If.
- [ ] Scheduled and weekly timetables, exceptions, calendar, holidays, PDF and DOCX.
- [ ] LMS courses, assignments, materials, lab, videos, resource quizzes, review status, uploads, dedicated assessment authoring and attempts.
- [ ] Leave submission, policies, approvals, reservations, balances, history and handoff contract.
- [ ] Exams, eligibility, forms, periods, schedules, hall tickets, fees and approval flags, mid-term marks, audit and results.
- [ ] Laboratory reporting, admin review, personal reports and active assigned laboratory details.
- [ ] Library portal, inventory, circulation, reminders, fines, settings and inactive or placeholder variants.
- [ ] Reports, filters, charts, CSV exports and printing.
- [ ] Notifications, receipts, badges, dropdowns, device subscriptions and background worker.
- [ ] System settings, existing administrative controls and audit interfaces. Never run data migrations.

## Source checklist and proposed destinations

Checked utilities run through Vite and retain their original JavaScript files for historical comparisons. Other targets are proposed paths. The same-path entries require compatibility verification. Split a file further only where the existing implementation requires it.

### Entry, configuration, shared helpers and dataset

- [ ] `index.html` → `index.html + src/main.tsx`
- [ ] `js/app.js` → `src/App.tsx + src/layouts/ + src/routing/`
- [ ] `js/components/logoComponent.js` → `src/components/LogoComponent.tsx`
- [ ] `js/components/qrScannerModal.js` → `src/components/QrScannerModal.tsx`
- [ ] `js/config/localUatBootstrap.js` → `src/config/localUatBootstrap.ts`
- [ ] `js/config/roleConfig.js` → `src/config/roleConfig.ts`
- [ ] `js/config.js` → `src/config/config.ts`
- [ ] `js/mock/mockData.js` → `src/mock/mockData.ts`
- [x] `js/utils/attendanceCalculator.js` → `src/utils/attendanceCalculator.ts`
- [x] `js/utils/qrGenerator.js` → `src/utils/qrGenerator.ts`
- [x] `js/utils/validation.js` → `src/utils/validation.ts`

### All 44 services

- [ ] `js/services/academicCalendarService.js` → `src/services/academicCalendarService.ts`
- [ ] `js/services/adminService.js` → `src/services/adminService.ts`
- [ ] `js/services/assignmentService.js` → `src/services/assignmentService.ts`
- [ ] `js/services/attendanceAssignmentService.js` → `src/services/attendanceAssignmentService.ts`
- [ ] `js/services/attendanceService.js` → `src/services/attendanceService.ts`
- [ ] `js/services/authService.js` → `src/services/authService.ts`
- [ ] `js/services/authorizationService.js` → `src/services/authorizationService.ts`
- [ ] `js/services/bulkImportValidationService.js` → `src/services/bulkImportValidationService.ts`
- [ ] `js/services/campusIntelligenceService.js` → `src/services/campusIntelligenceService.ts`
- [ ] `js/services/classService.js` → `src/services/classService.ts`
- [ ] `js/services/cloudFunctionsService.js` → `src/services/cloudFunctionsService.ts`
- [ ] `js/services/dataStore.js` → `src/services/dataStore.ts`
- [ ] `js/services/departmentService.js` → `src/services/departmentService.ts`
- [ ] `js/services/examFormService.js` → `src/services/examFormService.ts`
- [ ] `js/services/examResultRepository.js` → `src/services/examResultRepository.ts`
- [ ] `js/services/examResultService.js` → `src/services/examResultService.ts`
- [ ] `js/services/excelImportService.js` → `src/services/excelImportService.ts`
- [ ] `js/services/facultyService.js` → `src/services/facultyService.ts`
- [ ] `js/services/firebaseService.js` → `src/services/firebaseService.ts`
- [ ] `js/services/googleCalendarService.js` → `src/services/googleCalendarService.ts`
- [ ] `js/services/hallTicketService.js` → `src/services/hallTicketService.ts`
- [ ] `js/services/holidayService.js` → `src/services/holidayService.ts`
- [ ] `js/services/labProblemService.js` → `src/services/labProblemService.ts`
- [ ] `js/services/laboratoryService.js` → `src/services/laboratoryService.ts` (active since Phase 2.5)
- [ ] `js/services/learningService.js` → `src/services/learningService.ts`
- [ ] `js/services/leaveService.js` → `src/services/leaveService.ts`
- [ ] `js/services/libraryService.js` → `src/services/libraryService.ts`
- [ ] `js/services/librarySettingsService.js` → `src/services/librarySettingsService.ts`
- [ ] `js/services/masterTimetableService.js` → `src/services/masterTimetableService.ts`
- [ ] `js/services/midTermMarksService.js` → `src/services/midTermMarksService.ts`
- [ ] `js/services/notificationService.js` → `src/services/notificationService.ts`
- [ ] `js/services/phaseBMigrationService.js` → `src/services/phaseBMigrationService.ts`
- [ ] `js/services/pushNotificationService.js` → `src/services/pushNotificationService.ts`
- [ ] `js/services/qrService.js` → `src/services/qrService.ts`
- [ ] `js/services/quizService.js` → `src/services/quizService.ts`
- [ ] `js/services/realtimeSyncService.js` → `src/services/realtimeSyncService.ts`
- [ ] `js/services/referenceMigrationService.js` → `src/services/referenceMigrationService.ts`
- [ ] `js/services/reportService.js` → `src/services/reportService.ts`
- [ ] `js/services/semesterPromotionService.js` → `src/services/semesterPromotionService.ts`
- [ ] `js/services/studentDataSeeder.js` → `src/services/studentDataSeeder.ts` (unloaded, preserve inactive)
- [ ] `js/services/studentService.js` → `src/services/studentService.ts`
- [ ] `js/services/subjectService.js` → `src/services/subjectService.ts`
- [ ] `js/services/timetableService.js` → `src/services/timetableService.ts`
- [ ] `js/services/uiService.js` → `src/services/uiService.ts`

### All 52 view controllers

- [ ] `js/views/adminLabReportsView.js` → `src/views/AdminLabReportsView.tsx`
- [ ] `js/views/adminLeaveView.js` → `src/views/AdminLeaveView.tsx`
- [ ] `js/views/adminManagementView.js` → `src/views/AdminManagementView.tsx`
- [ ] `js/views/assignmentsView.js` → `src/views/AssignmentsView.tsx`
- [ ] `js/views/attendanceAssignmentsView.js` → `src/views/AttendanceAssignmentsView.tsx`
- [ ] `js/views/attendanceHistoryView.js` → `src/views/AttendanceHistoryView.tsx`
- [ ] `js/views/bulkImportModal.js` → `src/views/BulkImportModal.tsx`
- [ ] `js/views/changePasswordView.js` → `src/views/ChangePasswordView.tsx`
- [ ] `js/views/classesView.js` → `src/views/ClassesView.tsx`
- [ ] `js/views/dashboardAdmin.js` → `src/views/DashboardAdmin.tsx`
- [ ] `js/views/dashboardFaculty.js` → `src/views/DashboardFaculty.tsx`
- [ ] `js/views/dashboardLabAssistant.js` → `src/views/DashboardLabAssistant.tsx`
- [ ] `js/views/dashboardLibrarian.js` → `src/views/DashboardLibrarian.tsx`
- [ ] `js/views/dashboardStudent.js` → `src/views/DashboardStudent.tsx`
- [ ] `js/views/departmentsView.js` → `src/views/DepartmentsView.tsx`
- [ ] `js/views/digitalIdView.js` → `src/views/DigitalIdView.tsx`
- [ ] `js/views/digitalLearningLabAssistantView.js` → `src/views/DigitalLearningLabAssistantView.tsx`
- [ ] `js/views/digitalLearningView.js` → `src/views/DigitalLearningView.tsx`
- [ ] `js/views/examFormManagementView.js` → `src/views/ExamFormManagementView.tsx`
- [ ] `js/views/examFormView.js` → `src/views/ExamFormView.tsx`
- [ ] `js/views/examResultsView.js` → `src/views/ExamResultsView.tsx`
- [ ] `js/views/facultyLeaveView.js` → `src/views/FacultyLeaveView.tsx`
- [ ] `js/views/facultyView.js` → `src/views/FacultyView.tsx`
- [ ] `js/views/hallTicketView.js` → `src/views/HallTicketView.tsx`
- [ ] `js/views/holidayCalendarView.js` → `src/views/HolidayCalendarView.tsx`
- [ ] `js/views/labProblemReportView.js` → `src/views/LabProblemReportView.tsx`
- [ ] `js/views/laboratoryView.js` → `src/views/LaboratoryView.tsx` (active since Phase 2.5)
- [ ] `js/views/leaveApprovalView.js` → `src/views/LeaveApprovalView.tsx`
- [ ] `js/views/librarian/libraryCirculationView.js` → `src/views/librarian/LibraryCirculationView.tsx`
- [ ] `js/views/librarian/libraryDashboardView.js` → `src/views/librarian/LibraryDashboardView.tsx`
- [ ] `js/views/librarian/libraryFinesView.js` → `src/views/librarian/LibraryFinesView.tsx`
- [ ] `js/views/librarian/libraryLostView.js` → `src/views/librarian/LibraryLostView.tsx`
- [ ] `js/views/librarian/libraryMembersView.js` → `src/views/librarian/LibraryMembersView.tsx`
- [ ] `js/views/librarian/libraryReportsView.js` → `src/views/librarian/LibraryReportsView.tsx`
- [ ] `js/views/librarian/libraryReservationsView.js` → `src/views/librarian/LibraryReservationsView.tsx`
- [ ] `js/views/librarian/librarySettingsView.js` → `src/views/librarian/LibrarySettingsView.tsx`
- [ ] `js/views/libraryBooksView.js` → `src/views/LibraryBooksView.tsx`
- [ ] `js/views/libraryCirculationView.js` → `src/views/LibraryCirculationView.tsx`
- [ ] `js/views/libraryPlaceholderViews.js` → `src/views/LibraryPlaceholderViews.tsx`
- [ ] `js/views/libraryView.js` → `src/views/LibraryView.tsx`
- [ ] `js/views/loginView.js` → `src/views/LoginView.tsx`
- [ ] `js/views/markAttendanceView.js` → `src/views/MarkAttendanceView.tsx`
- [ ] `js/views/midTermMarksView.js` → `src/views/MidTermMarksView.tsx`
- [ ] `js/views/myLabReportsView.js` → `src/views/MyLabReportsView.tsx`
- [ ] `js/views/notificationsView.js` → `src/views/NotificationsView.tsx`
- [ ] `js/views/profileView.js` → `src/views/ProfileView.tsx`
- [ ] `js/views/quizView.js` → `src/views/QuizView.tsx`
- [ ] `js/views/reportsView.js` → `src/views/ReportsView.tsx`
- [ ] `js/views/settingsView.js` → `src/views/SettingsView.tsx`
- [ ] `js/views/studentsView.js` → `src/views/StudentsView.tsx`
- [ ] `js/views/subjectsView.js` → `src/views/SubjectsView.tsx`
- [ ] `js/views/timetableView.js` → `src/views/TimetableView.tsx`

### Styles and service worker

- [ ] `css/admin-portal.css` → `css/admin-portal.css`
- [ ] `css/erp-overrides.css` → `css/erp-overrides.css`
- [ ] `css/student-portal.css` → `css/student-portal.css`
- [ ] `css/styles.css` → `css/styles.css`
- [ ] `firebase-messaging-sw.js` → `firebase-messaging-sw.js`

### Preserved public resources and testing dependencies

- [ ] `CampusOne_Mobile_UI_reference.html` → same URL and bytes
- [ ] `assets/images/campus-background.jpg` → same URL and bytes
- [ ] `assets/logo/CampusOne_Emblem.png` → same URL and bytes
- [ ] `assets/logo/CampusOne_Logo.png` → same URL and bytes
- [ ] `assets/logo/CampusOne_Wordmark.png` → same URL and bytes
- [ ] `assets/logo/favicon.svg` → same URL and bytes
- [ ] `assets/logo/poornima-attendance-icon.svg` → same URL and bytes
- [ ] `assets/logo/poornima-attendance-logo.svg` → same URL and bytes
- [ ] `assets/logo/poornima_logo_transparent.png` → same URL and bytes

Keep the original five tests/*.mjs scripts. Adapt the VM input loader only when needed during conversion. Preserve existing assertions and leave all backend code and configuration intact. No execution of studentDataSeeder, reference migration tools or production operations.

## Risks and open verification

- Keep corrected route-entry loading, scoped attendance, assigned labs, report exports and narrow layouts. Never reinstate the original loops, access errors on student attendance, report exception, missing lab or clipping.
- Keep new coverage for student quiz eligibility and submissions, absent balances and academic persistence. Review the remaining gaps in the stabilization report. Do not change permissions or data sources without further authorization.
- Deprecated attendance assignments, library placeholders, generic search and disconnected implementations remain outside this work.
- Secondary Auth, Storage, remote Worker submissions, push, Calendar, live deadlines and data-dependent states remain outside the full browser baseline.
- Baseline uses synthetic data. Mobile screenshots are resized Chromium viewports. Full manual testing, ngrok and deployment belong to the user.
- See the [foundation verification](PHASE_3_1_REPORT.md). Stop until Phase 3.2 approval, then follow SESSION_HANDOFF.md.
