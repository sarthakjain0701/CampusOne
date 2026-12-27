# Final frontend inventory · Phase 3.4

The Vite entry is generated from index.html. Script order is part of the contract. It keeps original public settings, the local-only UAT switch, role lookup, the synchronous utility bundle, existing catalog data and ordered typed services. The last script is the bundled React entry. src/main.tsx registers one DOMContentLoaded callback, attaches the public router and mounts the StrictMode shell with the overlay portal. Authentication restoration gates protected content.

See [verification evidence](PHASE_3_4_VERIFICATION.json) for per-route captures and the phase34 section for resource sizes and hashes, browser dependencies, DOM sites and individual JavaScript paths. [Compatibility decisions](COMPATIBILITY_INVENTORY.md) cover startup order, removal impact and retained contract tests.

## Screens

Login uses src/LoginView.tsx. ApplicationShell, ui/Headers, ui/Sidebars and dashboards/RouteContent own authenticated layout. The router validates permission before selecting a page. The settings denial and defensive page-missing branches use src/modules/RouteMessages.tsx. Admin categories and the student workspace use the applicable dashboard.

| Role | Visits | React dashboard | Authorized paths exercised |
| --- | ---: | --- | --- |
| ADMIN | 34 | src/dashboards/AdminDashboard.tsx | dashboard, mark-attendance, attendance-history, admin-lab-reports, digital-learning, quizzes, admin-leave-management, timetable, exam-results, mid-term-marks, holiday-calendar, digital-id, exam-form-management, students, faculty, admin-management, departments, subjects, classes, assignments, reports, notifications, profile, settings, change-password, admin-category/student-management, admin-category/faculty-management, admin-category/academic-management, admin-category/attendance, admin-category/examination, admin-category/digital-learning, admin-category/reports-analytics, admin-category/campus-operations, admin-category/system-administration |
| FACULTY | 14 | src/dashboards/FacultyDashboard.tsx | dashboard, mark-attendance, attendance-history, digital-learning, quizzes, leave-management, leave-approvals, timetable, mid-term-marks, holiday-calendar, digital-id, notifications, profile, change-password |
| LAB_ASSISTANT | 8 | src/dashboards/LabAssistantDashboard.tsx | dashboard, laboratory, digital-learning, lab-problem-report, my-lab-reports, notifications, profile, change-password |
| LIBRARIAN | 13 | src/dashboards/LibrarianDashboard.tsx | library-dashboard, library-books, library-circulation, library-members, library-reservations, library-fines, library-reports, library-settings, notifications, profile, digital-id, holiday-calendar, change-password |
| STUDENT | 16 | src/dashboards/StudentDashboard.tsx | dashboard, attendance-history, digital-learning, quizzes, timetable, exam-results, mid-term-marks, hall-ticket, holiday-calendar, library, exam-form, digital-id, notifications, profile, change-password, mark-attendance |

| Original reference | Active source | Route or subview |
| --- | --- | --- |
| js/views/changePasswordView.js | src/erp/ChangePasswordView.tsx | change-password |
| js/views/bulkImportModal.js | src/erp/BulkImportModal.tsx | students / faculty |
| js/views/markAttendanceView.js | src/erp/MarkAttendanceView.tsx | mark-attendance |
| js/views/attendanceHistoryView.js | src/erp/AttendanceHistoryView.tsx | attendance-history |
| js/views/studentsView.js | src/erp/StudentsView.tsx | students |
| js/views/facultyView.js | src/erp/FacultyView.tsx | faculty |
| js/views/adminManagementView.js | src/erp/AdminManagementView.tsx | admin-management |
| js/views/departmentsView.js | src/erp/DepartmentsView.tsx | departments |
| js/views/subjectsView.js | src/erp/SubjectsView.tsx | subjects |
| js/views/classesView.js | src/erp/ClassesView.tsx | classes |
| js/views/assignmentsView.js | src/erp/AssignmentsView.tsx | assignments |
| js/views/reportsView.js | src/erp/ReportsView.tsx | reports |
| js/views/notificationsView.js | src/erp/NotificationsView.tsx | notifications |
| js/views/profileView.js | src/erp/ProfileView.tsx | profile |
| js/views/settingsView.js | src/erp/SettingsView.tsx | settings |
| js/views/facultyLeaveView.js | src/erp/FacultyLeaveView.tsx | leave-management |
| js/views/leaveApprovalView.js | src/erp/LeaveApprovalView.tsx | leave-approvals |
| js/views/adminLeaveView.js | src/erp/AdminLeaveView.tsx | admin-leave-management |
| js/views/timetableView.js | src/erp/TimetableView.tsx | timetable |
| js/views/examResultsView.js | src/erp/ExamResultsView.tsx | exam-results |
| js/views/holidayCalendarView.js | src/erp/HolidayCalendarView.tsx | holiday-calendar |
| js/views/examFormView.js | src/erp/ExamFormView.tsx | exam-form |
| js/views/digitalIdView.js | src/erp/DigitalIdView.tsx | digital-id |
| js/views/examFormManagementView.js | src/erp/ExamFormManagementView.tsx | exam-form-management |
| js/views/hallTicketView.js | src/erp/HallTicketView.tsx | hall-ticket |
| js/views/midTermMarksView.js | src/erp/MidTermMarksView.tsx | mid-term-marks |
| js/views/laboratoryView.js | src/erp/LaboratoryView.tsx | laboratory |
| js/views/labProblemReportView.js | src/erp/LabProblemReportView.tsx | lab-problem-report |
| js/views/myLabReportsView.js | src/erp/MyLabReportsView.tsx | my-lab-reports |
| js/views/adminLabReportsView.js | src/erp/AdminLabReportsView.tsx | admin-lab-reports |
| js/views/digitalLearningView.js | src/modules/DigitalLearningView.tsx | digital-learning |
| js/views/quizView.js | src/modules/QuizView.tsx | quizzes |
| js/views/digitalLearningLabAssistantView.js | src/modules/DigitalLearningLabAssistantView.tsx | digital-learning |
| js/views/libraryView.js | src/modules/LibraryView.tsx | library |
| js/views/libraryBooksView.js | src/modules/LibraryBooksView.tsx | library-books |
| js/views/libraryCirculationView.js | src/modules/LibraryCirculationView.tsx | library-circulation |
| js/views/libraryPlaceholderViews.js | src/modules/LibraryPlaceholderViews.tsx | library-members, library-reservations, library-fines, library-reports |
| js/views/librarian/librarySettingsView.js | src/modules/LibrarySettingsView.tsx | library-settings |

## REQUIRED RUNTIME DEPENDENCY · service inventory

Each row gives the exact classic URL, TypeScript source, public contracts and source references outside its definition. Rows follow the original activation list. Each script is compiled once at its existing URL. Service files share classic lexical bindings, singleton state and global access by computed name. A second import graph could initialize duplicate Firebase, cache or listener state. All 43 responses and 45 named exports were checked on each role. Group IDs link to the nine differential batches in services32.cjs. Presence alone does not demonstrate a live operation. Keep each public identity and use the indicated comparison group plus affected feature probes before changing it.

| Public URL | Implementation | Exports | Group | Direct references under src |
| --- | --- | --- | ---: | --- |
| js/services/dataStore.js | src/services/dataStore.ts | DataStore | 1 | erp/AttendanceHistoryView.tsx, erp/ChangePasswordView.tsx, erp/ExamFormManagementView.tsx, erp/ExamResultsView.tsx, erp/MidTermMarksView.tsx, erp/SettingsView.tsx, services/academicCalendarService.ts, services/authService.ts, services/firebaseService.ts, services/holidayService.ts, services/midTermMarksService.ts, services/qrService.ts, services/reportService.ts |
| js/services/uiService.js | src/services/uiService.ts | UIService | 1 | LoginView.tsx, compatibility/LegacyModalBody.tsx, dashboards/LibrarianDashboard.tsx, erp/AdminLabReportsView.tsx, erp/AdminLeaveView.tsx, erp/AdminManagementView.tsx, erp/AssignmentsView.tsx, erp/AttendanceHistoryView.tsx, erp/BulkImportModal.tsx, erp/Catalog.ts, erp/ChangePasswordView.tsx, erp/ClassesView.tsx, erp/DepartmentsView.tsx, erp/DigitalIdView.tsx, erp/ExamFormManagementView.tsx, erp/ExamFormView.tsx, erp/ExamResultsView.tsx, erp/FacultyLeaveView.tsx, erp/FacultyView.tsx, erp/HolidayCalendarView.tsx, erp/LabProblemReportView.tsx, erp/LaboratoryView.tsx, erp/LeaveApprovalView.tsx, erp/MarkAttendanceView.tsx, erp/MidTermMarksView.tsx, erp/NotificationsView.tsx, erp/ProfileView.tsx, erp/ReportsView.tsx, erp/SettingsView.tsx, erp/StudentsView.tsx, erp/SubjectsView.tsx, erp/TimetableView.tsx, erp/useRoster.ts, modules/DigitalLearningLabAssistantView.tsx, modules/DigitalLearningView.tsx, modules/LibraryBooksView.tsx, modules/LibraryCirculationView.tsx, modules/LibrarySettingsView.tsx, modules/QuizView.tsx, routing/router.ts, services/excelImportService.ts, services/pushNotificationService.ts, services/reportService.ts, ui/Overlays.tsx |
| js/services/authorizationService.js | src/services/authorizationService.ts | AuthorizationService | 1 | erp/AdminManagementView.tsx, erp/AttendanceHistoryView.tsx, erp/ExamResultsView.tsx, erp/FacultyView.tsx, erp/MarkAttendanceView.tsx, erp/ReportsView.tsx, modules/DigitalLearningView.tsx, services/attendanceService.ts, services/examResultService.ts, services/midTermMarksService.ts, services/reportService.ts |
| js/services/authService.js | src/services/authService.ts | authService | 1 | LoginView.tsx, dashboards/StudentData.ts, erp/AdminLabReportsView.tsx, erp/AttendanceHistoryView.tsx, erp/ChangePasswordView.tsx, erp/ExamFormManagementView.tsx, erp/ExamFormView.tsx, erp/ExamResultsView.tsx, erp/FacultyLeaveView.tsx, erp/HallTicketView.tsx, erp/HolidayCalendarView.tsx, erp/MarkAttendanceView.tsx, erp/MidTermMarksView.tsx, erp/NotificationsView.tsx, erp/ProfileView.tsx, erp/ReportsView.tsx, erp/SettingsView.tsx, erp/TimetableView.tsx, modules/DigitalLearningLabAssistantView.tsx, modules/DigitalLearningView.tsx, modules/LibrarySettingsView.tsx, modules/LibraryView.tsx, modules/QuizView.tsx, routing/router.ts, services/assignmentService.ts, services/attendanceService.ts, services/examFormService.ts, services/examResultRepository.ts, services/examResultService.ts, services/hallTicketService.ts, services/labProblemService.ts, services/laboratoryService.ts, services/learningService.ts, services/leaveService.ts, services/midTermMarksService.ts, services/notificationService.ts, services/phaseBMigrationService.ts, services/quizService.ts, services/realtimeSyncService.ts, services/semesterPromotionService.ts, services/studentService.ts |
| js/services/firebaseService.js | src/services/firebaseService.ts | FirebaseService | 1 | LoginView.tsx, dashboards/StudentData.ts, erp/ChangePasswordView.tsx, modules/DigitalLearningLabAssistantView.tsx, modules/DigitalLearningView.tsx, routing/router.ts, services/adminService.ts, services/assignmentService.ts, services/attendanceAssignmentService.ts, services/attendanceService.ts, services/authService.ts, services/bulkImportValidationService.ts, services/classService.ts, services/cloudFunctionsService.ts, services/departmentService.ts, services/examFormService.ts, services/examResultRepository.ts, services/facultyService.ts, services/hallTicketService.ts, services/holidayService.ts, services/labProblemService.ts, services/laboratoryService.ts, services/learningService.ts, services/leaveService.ts, services/libraryService.ts, services/librarySettingsService.ts, services/masterTimetableService.ts, services/midTermMarksService.ts, services/notificationService.ts, services/phaseBMigrationService.ts, services/pushNotificationService.ts, services/qrService.ts, services/quizService.ts, services/referenceMigrationService.ts, services/semesterPromotionService.ts, services/studentService.ts, services/subjectService.ts, services/timetableService.ts |
| js/services/realtimeSyncService.js | src/services/realtimeSyncService.ts | RealtimeSyncService | 1 | routing/router.ts, services/authService.ts, services/examFormService.ts, services/hallTicketService.ts, services/holidayService.ts, services/notificationService.ts |
| js/services/pushNotificationService.js | src/services/pushNotificationService.ts | PushNotificationService | 2 | erp/NotificationsView.tsx, services/authService.ts |
| js/services/notificationService.js | src/services/notificationService.ts | notificationService | 2 | dashboards/AdminDashboard.tsx, dashboards/StudentDashboard.tsx, erp/AdminLabReportsView.tsx, erp/NotificationsView.tsx, modules/DigitalLearningLabAssistantView.tsx, routing/router.ts, services/attendanceService.ts, services/authService.ts, services/examFormService.ts, services/examResultService.ts, services/hallTicketService.ts, services/libraryService.ts, services/masterTimetableService.ts, services/qrService.ts, services/timetableService.ts, ui/Headers.tsx, ui/Layouts.tsx |
| js/services/learningService.js | src/services/learningService.ts | LearningResourceService | 2 | dashboards/StudentDashboard.tsx, dashboards/StudentData.ts, modules/DigitalLearningLabAssistantView.tsx, modules/DigitalLearningView.tsx, services/authService.ts |
| js/services/cloudFunctionsService.js | src/services/cloudFunctionsService.ts | CloudFunctionsService, BackendSimulationService | 2 | services/adminService.ts, services/facultyService.ts, services/studentService.ts |
| js/services/departmentService.js | src/services/departmentService.ts | departmentService | 3 | dashboards/AdminDashboard.tsx, erp/ClassesView.tsx, erp/DepartmentsView.tsx, erp/ExamFormManagementView.tsx, erp/ExamResultsView.tsx, erp/FacultyView.tsx, erp/MidTermMarksView.tsx, erp/StudentsView.tsx, erp/SubjectsView.tsx, erp/TimetableView.tsx, services/bulkImportValidationService.ts, services/midTermMarksService.ts, services/timetableService.ts |
| js/services/subjectService.js | src/services/subjectService.ts | subjectService | 3 | dashboards/AdminDashboard.tsx, dashboards/FacultyDashboard.tsx, dashboards/StudentData.ts, erp/AssignmentsView.tsx, erp/AttendanceHistoryView.tsx, erp/ExamFormManagementView.tsx, erp/ExamFormView.tsx, erp/ExamResultsView.tsx, erp/MarkAttendanceView.tsx, erp/MidTermMarksView.tsx, erp/SubjectsView.tsx, erp/TimetableView.tsx, modules/DigitalLearningLabAssistantView.tsx, modules/DigitalLearningView.tsx, modules/QuizView.tsx, services/attendanceAssignmentService.ts, services/authorizationService.ts, services/learningService.ts, services/midTermMarksService.ts, services/timetableService.ts |
| js/services/classService.js | src/services/classService.ts | classService | 3 | dashboards/AdminDashboard.tsx, dashboards/FacultyDashboard.tsx, dashboards/StudentData.ts, erp/AssignmentsView.tsx, erp/ClassesView.tsx, erp/ExamResultsView.tsx, erp/MarkAttendanceView.tsx, erp/MidTermMarksView.tsx, erp/StudentsView.tsx, erp/TimetableView.tsx, services/attendanceAssignmentService.ts, services/authorizationService.ts, services/studentService.ts, services/timetableService.ts |
| js/services/assignmentService.js | src/services/assignmentService.ts | assignmentService | 3 | dashboards/FacultyDashboard.tsx, erp/AssignmentsView.tsx, modules/DigitalLearningView.tsx, services/authorizationService.ts, types/academic.ts |
| js/services/attendanceAssignmentService.js | src/services/attendanceAssignmentService.ts | AttendanceAssignmentService | 3 | Public or dynamic access only |
| js/services/attendanceService.js | src/services/attendanceService.ts | attendanceService | 3 | erp/AttendanceHistoryView.tsx, erp/MarkAttendanceView.tsx, types/academic.ts |
| js/services/studentService.js | src/services/studentService.ts | studentService | 4 | dashboards/AdminDashboard.tsx, dashboards/FacultyDashboard.tsx, dashboards/StudentData.ts, erp/AttendanceHistoryView.tsx, erp/BulkImportModal.tsx, erp/DigitalIdView.tsx, erp/ExamFormManagementView.tsx, erp/ExamFormView.tsx, erp/ExamResultsView.tsx, erp/HallTicketView.tsx, erp/MarkAttendanceView.tsx, erp/MidTermMarksView.tsx, erp/ProfileView.tsx, erp/StudentsView.tsx, erp/TimetableView.tsx, modules/DigitalLearningView.tsx, modules/LibraryView.tsx, routing/router.ts, services/attendanceService.ts, services/authorizationService.ts, services/bulkImportValidationService.ts, services/midTermMarksService.ts |
| js/services/facultyService.js | src/services/facultyService.ts | facultyService | 4 | dashboards/AdminDashboard.tsx, dashboards/FacultyDashboard.tsx, dashboards/StudentData.ts, erp/AssignmentsView.tsx, erp/BulkImportModal.tsx, erp/DigitalIdView.tsx, erp/FacultyView.tsx, erp/ProfileView.tsx, erp/TimetableView.tsx, modules/DigitalLearningView.tsx, routing/router.ts, services/bulkImportValidationService.ts, services/timetableService.ts |
| js/services/excelImportService.js | src/services/excelImportService.ts | ExcelImportService | 4 | erp/BulkImportModal.tsx, erp/FacultyView.tsx, erp/StudentsView.tsx, services/bulkImportValidationService.ts |
| js/services/bulkImportValidationService.js | src/services/bulkImportValidationService.ts | BulkImportValidationService | 4 | erp/BulkImportModal.tsx |
| js/services/adminService.js | src/services/adminService.ts | adminService | 4 | erp/AdminManagementView.tsx, routing/router.ts |
| js/services/academicCalendarService.js | src/services/academicCalendarService.ts | AcademicCalendarService | 5 | erp/TimetableView.tsx, services/attendanceAssignmentService.ts, services/timetableService.ts |
| js/services/masterTimetableService.js | src/services/masterTimetableService.ts | MasterTimetableService | 5 | dashboards/FacultyDashboard.tsx, dashboards/StudentData.ts, erp/MarkAttendanceView.tsx, erp/TimetableView.tsx, services/attendanceService.ts |
| js/services/timetableService.js | src/services/timetableService.ts | TimetableService | 5 | dashboards/FacultyDashboard.tsx, dashboards/StudentData.ts, erp/TimetableView.tsx, services/attendanceAssignmentService.ts |
| js/services/holidayService.js | src/services/holidayService.ts | HolidayService | 5 | erp/HolidayCalendarView.tsx, services/academicCalendarService.ts, services/leaveService.ts |
| js/services/googleCalendarService.js | src/services/googleCalendarService.ts | GoogleCalendarService | 5 | erp/HolidayCalendarView.tsx, services/holidayService.ts |
| js/services/campusIntelligenceService.js | src/services/campusIntelligenceService.ts | CampusIntelligenceService | 5 | dashboards/StudentDashboard.tsx, dashboards/StudentData.ts |
| js/services/examResultRepository.js | src/services/examResultRepository.ts | examResultRepository | 6 | services/examResultService.ts |
| js/services/examResultService.js | src/services/examResultService.ts | ExamResultService | 6 | erp/ExamResultsView.tsx |
| js/services/examFormService.js | src/services/examFormService.ts | ExamFormService | 6 | dashboards/StudentData.ts, erp/ExamFormManagementView.tsx, erp/ExamFormView.tsx, erp/HallTicketView.tsx |
| js/services/hallTicketService.js | src/services/hallTicketService.ts | hallTicketService | 6 | erp/ExamFormManagementView.tsx, erp/HallTicketView.tsx, services/examFormService.ts |
| js/services/midTermMarksService.js | src/services/midTermMarksService.ts | midTermMarksService | 6 | erp/MidTermMarksView.tsx |
| js/services/quizService.js | src/services/quizService.ts | QuizService | 7 | modules/QuizView.tsx |
| js/services/leaveService.js | src/services/leaveService.ts | LeaveService | 7 | erp/AdminLeaveView.tsx, erp/FacultyLeaveView.tsx, erp/LeaveApprovalView.tsx, types/academic.ts |
| js/services/qrService.js | src/services/qrService.ts | QRService | 7 | erp/DigitalIdView.tsx |
| js/services/reportService.js | src/services/reportService.ts | ReportService | 7 | erp/ReportsView.tsx |
| js/services/librarySettingsService.js | src/services/librarySettingsService.ts | LibrarySettingsService | 8 | modules/LibrarySettingsView.tsx, services/libraryService.ts |
| js/services/libraryService.js | src/services/libraryService.ts | LibraryPolicy, LibraryService | 8 | dashboards/LibrarianDashboard.tsx, modules/LibraryBooksView.tsx, modules/LibraryCirculationView.tsx, modules/LibraryView.tsx, routing/router.ts |
| js/services/laboratoryService.js | src/services/laboratoryService.ts | LaboratoryService | 8 | erp/LaboratoryView.tsx |
| js/services/labProblemService.js | src/services/labProblemService.ts | LabProblemService | 8 | dashboards/LabAssistantDashboard.tsx, erp/AdminLabReportsView.tsx, erp/LabProblemReportView.tsx, erp/MyLabReportsView.tsx, erp/useLabReports.ts, routing/router.ts |
| js/services/phaseBMigrationService.js | src/services/phaseBMigrationService.ts | PhaseBMigrationService | 9 | erp/SettingsView.tsx |
| js/services/semesterPromotionService.js | src/services/semesterPromotionService.ts | SemesterPromotionService | 9 | erp/StudentsView.tsx |
| js/services/referenceMigrationService.js | src/services/referenceMigrationService.ts | ReferenceMigrationService | 9 | erp/SettingsView.tsx |

## Utilities and other scripts

- src/utils/validation.ts supports validation calls from admin, student, faculty and academic services. src/utils/attendanceCalculator.ts supports report and attendance calculations. src/utils/qrGenerator.ts supports digital ID drawing, canvas and SVG. src/compatibility/utilities.ts publishes the three original names at js/utils/campusone.js. Keep one instance of each. The 178 comparisons use the actual shipped entry.
- src/config/roleConfig.ts retains the public role catalog and getDashboardForRole. FirebaseService validates role keys. src/config/localUatBootstrap.ts runs before Firebase, preserving host checks, opt-in persistence, emulator endpoints and banner. The 18 isolated startup comparisons cover entry, persistence, exit and off-loopback behavior.
- js/config.js remains the unchanged public web configuration. js/mock/mockData.js remains the existing literal catalog read by DataStore and fallback consumers. Neither contains an application controller. No production data was replaced.
- REQUIRED THIRD-PARTY INTEGRATION covers the original Firebase Compat SDK, fonts, Lucide, Chart.js, SheetJS, html2pdf and docx. The build preserves existing URLs, including unpinned sources, integrity attributes and order. The local test cache avoids calling external endpoints. The original calendar, Storage, push and Worker integration contracts remain unchanged.
- REQUIRED BROWSER OR SERVICE WORKER INTERFACE includes firebase-messaging-sw.js, hash and history events, focus, DOM measurement, storage, canvas, SVG, charts, file controls, object URLs, print document creation and download links. Their active sites are indexed in phase34.dom.
- BACKEND DEPENDENCY includes functions and Cloudflare Worker sources. These remain outside the frontend output. Test harnesses are TEST-ONLY DEPENDENCY. Backups, source references and the inactive seeder are INACTIVE ORIGINAL SOURCE. None should be deployed as part of the Vite distribution.
- Phase 5 review candidates include superseded source files once original comparisons no longer need them, obsolete reference artifacts and archived directories. No deletion is approved here. Keep the seeder disabled and never infer safe activation from its presence.

## Script classification

The complete path lists are in phase34.categorized. This includes original JavaScript at paths whose build counterparts are compiled from TypeScript. A source reference is counted separately from the generated bundle.

| Classification | Paths |
| --- | ---: |
| tests | 34 |
| reference | 1 |
| tooling or example | 4 |
| backend | 2 |
| service worker | 1 |
| source entry | 1 |
| inactive in Vite | 105 |
| public config | 1 |
| static catalog | 1 |
| archived | 83 |

## Installed versions

- react 19.3.1
- react-dom 19.3.1
- @types/node 22.20.8
- @types/react 19.3.4
- @types/react-dom 19.3.0
- @vitejs/plugin-react 6.4.0
- typescript 7.1.2
- vite 8.4.6

## Production output

Sizes are bytes. Gzip sizes are estimates using Node compression. Server negotiation is outside this measurement.

| File | Raw | Gzip |
| --- | ---: | ---: |
| assets/images/campus-background.jpg | 302231 | 301411 |
| assets/logo/CampusOne_Emblem.png | 672868 | 672717 |
| assets/logo/CampusOne_Logo.png | 1463548 | 1454606 |
| assets/logo/CampusOne_Wordmark.png | 1018577 | 1015306 |
| assets/logo/favicon.svg | 835 | 428 |
| assets/logo/poornima-attendance-icon.svg | 2020 | 770 |
| assets/logo/poornima-attendance-logo.svg | 1661 | 727 |
| assets/logo/poornima_logo_transparent.png | 71079 | 70701 |
| css/admin-portal.css | 38464 | 6792 |
| css/erp-overrides.css | 47950 | 8332 |
| css/student-portal.css | 47894 | 8205 |
| css/styles.css | 43162 | 9538 |
| firebase-messaging-sw.js | 1926 | 863 |
| index.html | 6240 | 1693 |
| js/app.js | 1074657 | 225537 |
| js/config.js | 1322 | 706 |
| js/config/localUatBootstrap.js | 2375 | 1174 |
| js/config/roleConfig.js | 1191 | 369 |
| js/mock/mockData.js | 31891 | 5375 |
| js/services/academicCalendarService.js | 4808 | 1689 |
| js/services/adminService.js | 14582 | 3974 |
| js/services/assignmentService.js | 5514 | 1912 |
| js/services/attendanceAssignmentService.js | 7271 | 2106 |
| js/services/attendanceService.js | 11823 | 3359 |
| js/services/authService.js | 3883 | 1192 |
| js/services/authorizationService.js | 9707 | 2340 |
| js/services/bulkImportValidationService.js | 23378 | 6075 |
| js/services/campusIntelligenceService.js | 4548 | 1405 |
| js/services/classService.js | 3301 | 1166 |
| js/services/cloudFunctionsService.js | 11127 | 3803 |
| js/services/dataStore.js | 16488 | 3635 |
| js/services/departmentService.js | 3279 | 1134 |
| js/services/examFormService.js | 15639 | 4194 |
| js/services/examResultRepository.js | 2799 | 805 |
| js/services/examResultService.js | 10889 | 2714 |
| js/services/excelImportService.js | 15187 | 5020 |
| js/services/facultyService.js | 10397 | 2711 |
| js/services/firebaseService.js | 11928 | 3265 |
| js/services/googleCalendarService.js | 2865 | 1240 |
| js/services/hallTicketService.js | 19495 | 4984 |
| js/services/holidayService.js | 6537 | 2064 |
| js/services/labProblemService.js | 7477 | 2080 |
| js/services/laboratoryService.js | 2258 | 660 |
| js/services/learningService.js | 15387 | 4244 |
| js/services/leaveService.js | 41710 | 9733 |
| js/services/libraryService.js | 30687 | 7514 |
| js/services/librarySettingsService.js | 3873 | 1348 |
| js/services/masterTimetableService.js | 9543 | 2530 |
| js/services/midTermMarksService.js | 13350 | 3408 |
| js/services/notificationService.js | 12839 | 3294 |
| js/services/phaseBMigrationService.js | 8624 | 2783 |
| js/services/pushNotificationService.js | 6098 | 2318 |
| js/services/qrService.js | 12502 | 2655 |
| js/services/quizService.js | 35059 | 9471 |
| js/services/realtimeSyncService.js | 6698 | 1973 |
| js/services/referenceMigrationService.js | 2463 | 887 |
| js/services/reportService.js | 12876 | 3108 |
| js/services/semesterPromotionService.js | 14181 | 4190 |
| js/services/studentService.js | 16252 | 4281 |
| js/services/subjectService.js | 3461 | 1197 |
| js/services/timetableService.js | 12470 | 3101 |
| js/services/uiService.js | 4529 | 1607 |
| js/utils/campusone.js | 2609 | 1313 |
