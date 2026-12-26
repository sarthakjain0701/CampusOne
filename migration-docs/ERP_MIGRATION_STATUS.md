# Phase 3.3C ERP inventory

38 active scripts at entry include 29 ERP route scripts, one shared ERP import dialog and eight deferred scripts. Eight more scripts are inactive. Sequence follows dependencies from academic catalogs to assignments, accounts and imports, identity, attendance, scheduling, examinations, leave, laboratories, reporting and administration. Faculty allocation belongs to ERP. No standalone fee route was found. Preserve existing external export, scanner and Firebase bridges for 3.4. Preserve earlier exam async limitations and mock catalog behavior.

The entries below index source references. Dashes indicate no direct match. Indirect operations remain in services. Source test references indicate mentions. Each verification line records exercised behavior. Checkpoints below retain the history. See [the report](PHASE_3_3C_REPORT.md) for the evidence limits and outstanding service issues.

## ChangePasswordView

js/views/changePasswordView.js → src/erp/ChangePasswordView.tsx · change-password · ADMIN, FACULTY, LAB_ASSISTANT, LIBRARIAN, STUDENT

MIGRATED AND VERIFIED · React active · writes · mismatch, successful password and role/user document timestamps

- Services — UIService, FirebaseService, DataStore
- Direct data and subscriptions — collection(collectionName), collection('users')
- Forms and validation — <form id="change-pwd-form" onsubmit="ChangePasswordView.handleSubmit(event)" style="width: 100%; text-align: left;", required
- Tables, filters and calculations — —
- Handlers and modal workflows — render, , handleSubmit
- Exports and integrations — firebase, localStorage
- Existing coverage references — shell33a.cjs, browser.cjs

## BulkImportModal

js/views/bulkImportModal.js → src/erp/BulkImportModal.tsx · students / faculty · ADMIN

MIGRATED AND VERIFIED · React active · roster and files · malformed CSV, XLSX template columns, sample records and previews

- Services — UIService, ExcelImportService, BulkImportValidationService
- Direct data and subscriptions — —
- Forms and validation — required, max="${Math.max(1, p.total)}", validated, validateFaculty, validateStudentsAsync
- Tables, filters and calculations — filter, table, Math.round, Math.max
- Handlers and modal workflows — _escapeHtml, open, close, render, _renderUploadStep, , _renderMappingStep, updateMapping, _renderPreviewStep, _renderProgressStep, _renderSuccessStep, handleFileSelect, setFilter, setSearch, downloadErrors, parseUploadedFile, runValidation, confirmImport
- Exports and integrations — XLSX, downloadStudentTemplate, downloadFacultyTemplate, downloadErrors, downloadErrorReport
- Existing coverage references — browser.cjs

## MarkAttendanceView

js/views/markAttendanceView.js → src/erp/MarkAttendanceView.tsx · mark-attendance · ADMIN, FACULTY, STUDENT

MIGRATED AND VERIFIED · React active · attendance · submit and persisted update

- Services — AuthorizationService, MasterTimetableService, UIService
- Direct data and subscriptions — —
- Forms and validation — —
- Tables, filters and calculations — filter, table
- Handlers and modal workflows — afterRender, fetchData, render, , onFilterChange, setStatus, markAll, editAttendance, cancelEdit, promptSave, _executeSave
- Exports and integrations — —
- Existing coverage references — phase25.cjs, browser.cjs

## AttendanceHistoryView

js/views/attendanceHistoryView.js → src/erp/AttendanceHistoryView.tsx · attendance-history · ADMIN, FACULTY, STUDENT

MIGRATED AND VERIFIED · React active · attendance and components · edit hydration, cancel, save, session transitions

- Services — AuthorizationService, DataStore, UIService
- Direct data and subscriptions — —
- Forms and validation — —
- Tables, filters and calculations — filter, search, table, Math.round, reduce
- Handlers and modal workflows — _escapeHtml, render, , renderStudentSubjectWiseView, toggleSubjectHistory, filterStudentSubjects, selectStudentSemester, retryStudentLoad, afterRender, fetchData, filterTable
- Exports and integrations — —
- Existing coverage references — shell33a.cjs, browser.cjs, components33b.cjs

## StudentsView

js/views/studentsView.js → src/erp/StudentsView.tsx · students · ADMIN

MIGRATED AND VERIFIED · React active · roster · filters, forms, provisioning, hold and removal

- Services — ExcelImportService, UIService, SemesterPromotionService
- Direct data and subscriptions — —
- Forms and validation — <form id="add-student-form" onsubmit="return false;", required, <form id="edit-student-form", <form id="promo-config-form" onsubmit="return false;", min="2", max="8"
- Tables, filters and calculations — search, filter, table, sort
- Handlers and modal workflows — render, , afterRender, loadStudents, _renderTableRows, onDepartmentChange, applyFilters, openAddModal, if, saveNewStudent, openEditModal, deleteStudent, toggleActionMenu, openDetailsDrawer, closeDetailsDrawer, openPromotionModal
- Exports and integrations — downloadStudentTemplate
- Existing coverage references — browser.cjs

## FacultyView

js/views/facultyView.js → src/erp/FacultyView.tsx · faculty · ADMIN

MIGRATED AND VERIFIED · React active · roster · filters, forms and import entry

- Services — ExcelImportService, UIService, AuthorizationService
- Direct data and subscriptions — —
- Forms and validation — <form id="add-fac-form" onsubmit="return false;", required, <form id="edit-fac-form" onsubmit="return false;"
- Tables, filters and calculations — filter, search, table
- Handlers and modal workflows — render, , afterRender, loadFaculty, _renderTableRows, onSearch, openAddModal, updateGeneratedEmail, onDesignationChange, saveNewFaculty, if, openEditModal, deleteFaculty, toggleActionMenu, openDetailsDrawer, closeDetailsDrawer
- Exports and integrations — downloadFacultyTemplate
- Existing coverage references — browser.cjs

## AdminManagementView

js/views/adminManagementView.js → src/erp/AdminManagementView.tsx · admin-management · ADMIN

MIGRATED AND VERIFIED · React active · roster · filters, creation, update, deactivation and deletion

- Services — UIService, AuthorizationService
- Direct data and subscriptions — —
- Forms and validation — <form id="add-admin-form" onsubmit="return false;", required, <form id="edit-admin-form" onsubmit="return false;"
- Tables, filters and calculations — filter, search, table
- Handlers and modal workflows — render, , afterRender, loadUsers, _applyFiltersAndRender, _renderTableRows, toggleActionMenu, onSearch, onRoleFilter, onStatusFilter, openAddModal, openEditModal, toggleStatus, confirmDeleteUser
- Exports and integrations — —
- Existing coverage references — browser.cjs

## DepartmentsView

js/views/departmentsView.js → src/erp/DepartmentsView.tsx · departments · ADMIN

MIGRATED AND VERIFIED · React active · catalog · creation, navigation, cancel and deletion

- Services — UIService
- Direct data and subscriptions — —
- Forms and validation — <form id="add-dept-form" onsubmit="return false;", required
- Tables, filters and calculations — —
- Handlers and modal workflows — render, , afterRender, openAddModal, saveDept, deleteDept
- Exports and integrations — —
- Existing coverage references — phase25.cjs, browser.cjs, components33b.cjs, verify33a.cjs

## SubjectsView

js/views/subjectsView.js → src/erp/SubjectsView.tsx · subjects · ADMIN

MIGRATED AND VERIFIED · React active · catalog · semester and credits, creation and deletion

- Services — UIService
- Direct data and subscriptions — —
- Forms and validation — <form id="add-sub-form" onsubmit="return false;", required, min="1", max="6"
- Tables, filters and calculations — table
- Handlers and modal workflows — render, , afterRender, openAddModal, saveSub, deleteSub
- Exports and integrations — —
- Existing coverage references — phase25.cjs, browser.cjs, verify33a.cjs

## ClassesView

js/views/classesView.js → src/erp/ClassesView.tsx · classes · ADMIN

MIGRATED AND VERIFIED · React active · catalog · academic year, semester, creation and deletion

- Services — UIService
- Direct data and subscriptions — —
- Forms and validation — <form id="add-cls-form" onsubmit="return false;", required
- Tables, filters and calculations — table
- Handlers and modal workflows — render, , afterRender, openAddModal, saveClass, deleteClass
- Exports and integrations — —
- Existing coverage references — phase25.cjs, browser.cjs, services32.cjs, phase26.cjs, verify33a.cjs

## AssignmentsView

js/views/assignmentsView.js → src/erp/AssignmentsView.tsx · assignments · ADMIN

MIGRATED AND VERIFIED · React active · catalog and roster · assignment and linked attendance authorization

- Services — UIService
- Direct data and subscriptions — —
- Forms and validation — <form id="assign-faculty-form" onsubmit="AssignmentsView.handleAssign(event)", required
- Tables, filters and calculations — table
- Handlers and modal workflows — afterRender, fetchData, render, , handleAssign, deleteAssignment, toggleActionMenu
- Exports and integrations — —
- Existing coverage references — browser.cjs, phase26.cjs, components33b.cjs, verify33b.cjs

## ReportsView

js/views/reportsView.js → src/erp/ReportsView.tsx · reports · ADMIN

MIGRATED AND VERIFIED · React active · phase25 · validation, group, low attendance, individual, charts and CSV

- Services — ReportService, AuthorizationService, UIService
- Direct data and subscriptions — —
- Forms and validation — min="1", max="100"
- Tables, filters and calculations — search, Math.ceil, Math.max, Math.min, table
- Handlers and modal workflows — render, , afterRender, initFilters, onFilterChange, _resetSelect, onReportTypeChange, setQuickDate, searchStudent, generateReport, _collectFilters, clearFilters, changePage, exportCSV, _refreshResultsArea, _renderResultsArea, _renderStudentReport, _renderGroupReport, _sCard, _dBand, _initCharts, initCharts
- Exports and integrations — exportCSV, exporting, exportReportCSV, Chart
- Existing coverage references — phase25.cjs, browser.cjs

## NotificationsView

js/views/notificationsView.js → src/erp/NotificationsView.tsx · notifications · ADMIN, FACULTY, LAB_ASSISTANT, LIBRARIAN, STUDENT

MIGRATED AND VERIFIED · React active · admin and writes · single announcement on double activation, reload and receipt

- Services — PushNotificationService, UIService
- Direct data and subscriptions — —
- Forms and validation — <form id="announcement-form" onsubmit="return false;", required
- Tables, filters and calculations — filter
- Handlers and modal workflows — _escapeHtml, afterRender, fetchData, render, , renderNotificationCard, openPublishAnnouncementModal, enablePushNotifications, setTab, markSingleRead, markAllRead, retryLoad
- Exports and integrations — fetch
- Existing coverage references — updates33a.cjs

## ProfileView

js/views/profileView.js → src/erp/ProfileView.tsx · profile · ADMIN, FACULTY, LAB_ASSISTANT, LIBRARIAN, STUDENT

MIGRATED AND VERIFIED · React active · components and navigation · account switching, profile reads and stale route guards

- Services — UIService
- Direct data and subscriptions — —
- Forms and validation — —
- Tables, filters and calculations — filter
- Handlers and modal workflows — resetSessionState, afterRender, retry, copyEmail, _escapeHtml, fetchData, render, 
- Exports and integrations — —
- Existing coverage references — shell33a.cjs, updates33a.cjs, phase25.cjs, services32.cjs, components33b.cjs

## SettingsView

js/views/settingsView.js → src/erp/SettingsView.tsx · settings · ADMIN

MIGRATED AND VERIFIED · React active · admin and settled · system administration controls and layout

- Services — UIService, ReferenceMigrationService, DataStore, PhaseBMigrationService
- Direct data and subscriptions — —
- Forms and validation — min="50", max="100", min="40", max="74"
- Tables, filters and calculations — search
- Handlers and modal workflows — render, , runReferenceMigration, resetData, runPhaseBDryRun, reconcileLocalHolidays
- Exports and integrations — —
- Existing coverage references — shell33a.cjs, browser.cjs, verify33b.cjs

## FacultyLeaveView

js/views/facultyLeaveView.js → src/erp/FacultyLeaveView.tsx · leave-management · FACULTY

MIGRATED AND VERIFIED · React active · leave · missing balance, half day, duplicate activation and policy refusal

- Services — LeaveService, UIService
- Direct data and subscriptions — —
- Forms and validation — required, <form class="card" style="padding:20px;" onsubmit="FacultyLeaveView.handleSubmit(event)"
- Tables, filters and calculations — calculateLeaveDuration, filter, table
- Handlers and modal workflows — _esc, _user, afterRender, loadData, _rerender, switchTab, updateForm, _recomputePreview, handleSubmit, cancelApp, render, , _renderApply, _renderList, _renderBalance, _renderTracking, _renderPolicies
- Exports and integrations — —
- Existing coverage references — phase25.cjs, browser.cjs, phase26.cjs

## LeaveApprovalView

js/views/leaveApprovalView.js → src/erp/LeaveApprovalView.tsx · leave-approvals · FACULTY

MIGRATED AND VERIFIED · React active · leave · role gates, required remarks and rejection

- Services — LeaveService, UIService
- Direct data and subscriptions — —
- Forms and validation — —
- Tables, filters and calculations — —
- Handlers and modal workflows — _esc, afterRender, loadData, _rerender, actHod, actLevel2, render, 
- Exports and integrations — —
- Existing coverage references — phase25.cjs, browser.cjs

## AdminLeaveView

js/views/adminLeaveView.js → src/erp/AdminLeaveView.tsx · admin-leave-management · ADMIN

MIGRATED AND VERIFIED · React active · leave · persisted working days

- Services — LeaveService, UIService
- Direct data and subscriptions — —
- Forms and validation — required, <form class="card" style="padding:18px; margin-bottom:16px;" onsubmit="AdminLeaveView.savePolicy(event)", min="0", <form class="card" style="padding:20px;" onsubmit="AdminLeaveView.saveWorkingDays(event)", <form class="card" style="padding:18px; margin-bottom:16px;" onsubmit="AdminLeaveView.saveApprover(event)"
- Tables, filters and calculations — filter, table
- Handlers and modal workflows — _esc, afterRender, loadData, _rerender, switchTab, finalAct, savePolicy, saveApprover, saveWorkingDays, render, 
- Exports and integrations — —
- Existing coverage references — phase25.cjs, browser.cjs

## TimetableView

js/views/timetableView.js → src/erp/TimetableView.tsx · timetable · ADMIN, FACULTY, STUDENT

MIGRATED AND VERIFIED · React active · schedule and files · slot writes, exceptions, master grid, Word and PDF

- Services — TimetableService, UIService, MasterTimetableService, AcademicCalendarService
- Direct data and subscriptions — —
- Forms and validation — required, <form id="add-master-slot-form" onsubmit="return false;", <form id="add-exception-slot-form" onsubmit="return false;", <form id="add-scheduled-slot-form" onsubmit="return false;", <form id="edit-scheduled-slot-form" onsubmit="return false;"
- Tables, filters and calculations — search, table, filter, sort, calculatedDay, parseInt
- Handlers and modal workflows — afterRender, fetchData, catch, render, , setActiveTab, renderWeeklyTab, renderTimetableGrid, renderTimetableList, handleWeeklySectionChange, filterWeeklyDay, setWeeklyViewMode, exportToPDF, if, exportToWord, getExportTableHtml, openAddMasterModal, openAddExceptionModal, renderScheduledSlotsTab, handleSearch, handleFilterChange, handleDateFilterChange, handleSpecificDateChange, handleRangeChange, handleSort, getSortIcon, goToPage, setPageSize, clearFilters, hasActiveFilters, renderScheduledSlotsTabOnly, onDateInputChange, openAddModal, openEditModal, processSaveSlot, showHolidayWarningModal, showWeeklyOffWarningModal, confirmDeleteModal
- Exports and integrations — exportToPDF, exportToWord, jsPDF, docx
- Existing coverage references — browser.cjs

## ExamResultsView

js/views/examResultsView.js → src/erp/ExamResultsView.tsx · exam-results · ADMIN, STUDENT

MIGRATED AND VERIFIED · React active · writes · grade boundaries, invalid scores and existing create failure with zero writes

- Services — ExamResultService, AuthorizationService, DataStore, UIService
- Direct data and subscriptions — —
- Forms and validation — validates, <form id="add-result-form" onsubmit="return false;", required, min="0", max="100"
- Tables, filters and calculations — calculateStudentSummary, table, toFixed, filter, search
- Handlers and modal workflows — afterRender, fetchData, render, , renderStudentView, renderFacultyView, renderAdminView, updateAdminFilter, searchByRegNo, clearFilters, selectSemester, filterFacultySubject, openAddModal, publishResult, unpublishResult, deleteResult
- Exports and integrations — print
- Existing coverage references — —

## HolidayCalendarView

js/views/holidayCalendarView.js → src/erp/HolidayCalendarView.tsx · holiday-calendar · ADMIN, FACULTY, LIBRARIAN, STUDENT

MIGRATED AND VERIFIED · React active · calendar · navigation, create, edit and delete

- Services — HolidayService, GoogleCalendarService, UIService
- Direct data and subscriptions — .subscribeHolidays
- Forms and validation — <form id="add-holiday-form" onsubmit="return false;", required, <form id="edit-holiday-form"
- Tables, filters and calculations — filter, parseInt, table
- Handlers and modal workflows — afterRender, fetchGoogleEvents, changeMonth, setToday, render, , renderCalendarGrid, renderHolidayList, setViewMode, setFilter, openHolidayDetails, openAddModal, openEditModal, deleteHoliday
- Exports and integrations — fetch
- Existing coverage references — —

## ExamFormView

js/views/examFormView.js → src/erp/ExamFormView.tsx · exam-form · STUDENT

MIGRATED AND VERIFIED · React active · exam · expiry, selection, declaration, review and cancellation

- Services — ExamFormService, UIService
- Direct data and subscriptions — —
- Forms and validation — —
- Tables, filters and calculations — filter, table, parseInt
- Handlers and modal workflows — _clearExpiryTimer, _scheduleExpiryRefresh, retry, render, , fetchData, afterRender, renderDashboard, renderFillForm, renderReviewForm, renderSuccessState, renderViewFormDetails, _ensurePeriodStillOpen, startApplication, toggleSubjectSelection, proceedToReview, toggleDeclaration, submitFormPrompt, executeSubmission, viewSubmittedForm, backToFill, backToDashboard, formatDateDisplay
- Exports and integrations — —
- Existing coverage references — —

## DigitalIdView

js/views/digitalIdView.js → src/erp/DigitalIdView.tsx · digital-id · ADMIN, FACULTY, LIBRARIAN, STUDENT

MIGRATED AND VERIFIED · React active · admin · ID rendering and controls

- Services — QRService, UIService
- Direct data and subscriptions — —
- Forms and validation — —
- Tables, filters and calculations — —
- Handlers and modal workflows — render, loadRealData, , switchTab, getStudentCardHtml, getFacultyCardHtml, printCard, downloadCard
- Exports and integrations — downloadCard, print
- Existing coverage references — shell33a.cjs, foundation.cjs

## ExamFormManagementView

js/views/examFormManagementView.js → src/erp/ExamFormManagementView.tsx · exam-form-management · ADMIN

MIGRATED AND VERIFIED · React active · period · validation, creation and closure

- Services — ExamFormService, TicketService, DataStore, UIService
- Direct data and subscriptions — .subscribeSubmissions, .subscribeAllHallTickets
- Forms and validation — <form id="create-exam-period-form", required
- Tables, filters and calculations — table, parseInt, filter
- Handlers and modal workflows — _escapeHtml, _formatTimestampIST, fetchData, afterRender, _findStudentForForm, _findTicketForForm, render, , formatDateDisplay, handleSearch, filterExam, filterStatus, filterDepartment, closePeriod, toggleFee, toggleApproval, publishTicketForForm, openCreatePeriodModal, openReviewModal
- Exports and integrations — —
- Existing coverage references — browser.cjs

## HallTicketView

js/views/hallTicketView.js → src/erp/HallTicketView.tsx · hall-ticket · STUDENT

MIGRATED AND VERIFIED · React active · exam · publication, approval, fees, print visibility and relocking

- Services — TicketService, ExamFormService
- Direct data and subscriptions — .subscribeStudentHallTickets
- Forms and validation — —
- Tables, filters and calculations — filter, table
- Handlers and modal workflows — _escapeHtml, afterRender, _syncSelectedTicket, selectTicket, fetchData, render, , renderHallTicket
- Exports and integrations — print
- Existing coverage references — —

## MidTermMarksView

js/views/midTermMarksView.js → src/erp/MidTermMarksView.tsx · mid-term-marks · ADMIN, FACULTY, STUDENT

MIGRATED AND VERIFIED · React active · marks · role controls, preload and filters for administrator, student and faculty

- Services — DataStore, TermMarksService, AuthorizationService, UIService
- Direct data and subscriptions — —
- Forms and validation — min="1", min="0", validates, <form id="add-mtm-form" onsubmit="return false;", required, <form id="edit-mtm-form" onsubmit="return false;", max="${mark.maxMarks}"
- Tables, filters and calculations — filter, toFixed, table, search, parseInt
- Handlers and modal workflows — afterRender, fetchData, render, selectStudentSemester, renderStudentSelfView, , renderHybridManagementView, renderDynamicContent, renderQuickSearchResultCard, renderClassStudentTable, renderStudentMarksPanel, executeQuickSearch, onFilterYearChange, onFilterDeptChange, onFilterSemChange, onFilterSecChange, onFilterAssessmentChange, onFilterSubjectChange, executeClassFilter, goToPage, clearAllFilters, viewStudentMarks, backToSearch, renderDynamicViewport, renderBulkMarksTable, saveBulkMarks, openAddMarksModal, openEditMarksModal, confirmDeleteMarksModal, openAuditHistoryModal
- Exports and integrations — —
- Existing coverage references — —

## LaboratoryView

js/views/laboratoryView.js → src/erp/LaboratoryView.tsx · laboratory · LAB_ASSISTANT

MIGRATED AND VERIFIED · React active · lab and navigation · laboratory route and no-assignment state

- Services — LaboratoryService, UIService
- Direct data and subscriptions — —
- Forms and validation — —
- Tables, filters and calculations — —
- Handlers and modal workflows — afterRender, selectLab, render, , renderLabDetails, renderStatusBadge
- Exports and integrations — —
- Existing coverage references — phase25.cjs

## LabProblemReportView

js/views/labProblemReportView.js → src/erp/LabProblemReportView.tsx · lab-problem-report · LAB_ASSISTANT

MIGRATED AND VERIFIED · React active · lab · ticket entry and validation

- Services — LabProblemService
- Direct data and subscriptions — —
- Forms and validation — required, <form id="labProblemForm" onsubmit="LabProblemReportView.submitReport(event)" style="display: flex; flex-direction: column; gap: 1.5rem;"
- Tables, filters and calculations — —
- Handlers and modal workflows — afterRender, submitReport, render, 
- Exports and integrations — —
- Existing coverage references — —

## MyLabReportsView

js/views/myLabReportsView.js → src/erp/MyLabReportsView.tsx · my-lab-reports · LAB_ASSISTANT

MIGRATED AND VERIFIED · React active · lab · visibility, detail and listener cleanup

- Services — LabProblemService
- Direct data and subscriptions — —
- Forms and validation — —
- Tables, filters and calculations — table, filter
- Handlers and modal workflows — afterRender, fetchData, viewDetails, closeModal, getModalHtml, , renderTable, render
- Exports and integrations — —
- Existing coverage references — components33b.cjs

## AdminLabReportsView

js/views/adminLabReportsView.js → src/erp/AdminLabReportsView.tsx · admin-lab-reports · ADMIN

MIGRATED AND VERIFIED · React active · lab · visibility, detail and listener cleanup

- Services — LabProblemService
- Direct data and subscriptions — —
- Forms and validation — —
- Tables, filters and calculations — filter, table
- Handlers and modal workflows — afterRender, fetchData, viewDetails, closeModal, updateStatus, getModalHtml, , renderTable, render
- Exports and integrations — —
- Existing coverage references — —

## Other scripts

- js/views/digitalLearningView.js · LMS · DEFERRED TO PHASE 3.3D
- js/views/quizView.js · LMS · DEFERRED TO PHASE 3.3D
- js/views/digitalLearningLabAssistantView.js · LMS · DEFERRED TO PHASE 3.3D
- js/views/libraryView.js · Library · DEFERRED TO PHASE 3.3D
- js/views/libraryBooksView.js · Library · DEFERRED TO PHASE 3.3D
- js/views/libraryCirculationView.js · Library · DEFERRED TO PHASE 3.3D
- js/views/libraryPlaceholderViews.js · Library · DEFERRED TO PHASE 3.3D
- js/views/librarian/librarySettingsView.js · Library · DEFERRED TO PHASE 3.3D
- js/views/attendanceAssignmentsView.js · INACTIVE AND PRESERVED
- js/views/librarian/libraryDashboardView.js · INACTIVE AND PRESERVED
- js/views/librarian/libraryCirculationView.js · INACTIVE AND PRESERVED
- js/views/librarian/libraryFinesView.js · INACTIVE AND PRESERVED
- js/views/librarian/libraryMembersView.js · INACTIVE AND PRESERVED
- js/views/librarian/libraryReservationsView.js · INACTIVE AND PRESERVED
- js/views/librarian/libraryReportsView.js · INACTIVE AND PRESERVED
- js/views/librarian/libraryLostView.js · INACTIVE AND PRESERVED
- js/views/dashboardAdmin.js · previously migrated
- js/views/dashboardFaculty.js · previously migrated
- js/views/dashboardLabAssistant.js · previously migrated
- js/views/dashboardLibrarian.js · previously migrated
- js/views/dashboardStudent.js · previously migrated
- js/views/loginView.js · previously migrated

## Checkpoints

- Inventory complete. Created ERP_MIGRATION_STATUS.md and updated three trackers. All 38 runtime scripts still active. Next integrate academic catalogs with the shared React modal and router. No C tests run yet.

- Catalog forms integrated. Created src/erp/{Catalog.ts,routes.ts,DepartmentsView.tsx,ClassesView.tsx,SubjectsView.tsx}, tests/migration/erp33c.cjs. Modified router, RouteContent, views.d.ts, Overlays, vite.config.mts, build31, phase25, browser, suites and components33b tests. React owns all three routes with existing services. Typecheck, build and 109 output checks passed. Next run isolated catalog writes and visual checks. Other routes unchanged.

- Catalog emulator pass for departments, classes and subjects. Verified native constraints, cancellation, single writes on repeated clicks, stored defaults, re-entry and deletes. Initial preview 4 of 12 identical. Matched original string display for absent hod, academicYear and credits. Integrated assignmentsView.js as src/erp/AssignmentsView.tsx using original faculty catalog and assignment batch service. Updated registry, router, Vite, build assertions and ERP tests. Next verify rerendered catalogs and assignment authorization record lifecycle.

- Catalog and assignment emulator pass. One assignment and matching facultySubjectAssignments record after repeated submit, both removed on deletion. 12 of 14 desktop and phone images identical, subject modal below pixel threshold and assignment first card displaced 3px on desktop. Recheck pointer position. Created src/erp/BulkImportModal.tsx and extended Overlays for React dialog steps. Strict types pass. Legacy bulkImportModal.js still live until student and faculty callers integrated. Next wire student table, forms, drawer and promotion.

- StudentsView.tsx and useRoster.ts integrated for studentsView.js. React table, 50-record cursor, filters, drawer, enrollment, edits, delete and promotion form use the same services. Student import uses BulkImportModal.tsx. Original import still needed for faculty. Updated Vite, build31, router, view types, registry. Next integrate faculty before exercising both routes.

- FacultyView.tsx, BulkImportModal.tsx and StudentsView.tsx active. Vite omits the three original controllers. Typecheck and 105 outputs passed. Faculty add list reads an empty _depts array in the original, limiting UI creation. Preserve this limitation. Next run ERP_GROUP=roster PHASE25=erp tests, then admin management.

- Created AdminManagementView.tsx, extended useRoster for multi-collection cursors. Admin list, filters, create, edit, status and removal integrated via Vite, registry and guarded router. Strict typecheck, build and 104 output assertions passed. Roster test reached imports, details, searches and promotion inputs. Guard blocked unconfigured secondary Auth signup. Test now injects local secondaryAuthOverride. Rerun pending. Assignment image matches off hover. Next password and profile.

- Roster preview passed after emulator binding. Verified repeated student and admin submit counts, persistence, hold, account editing, deactivation and deletion, import invalid preview/filter, plus search, drawers and promotion inputs. Valid imports, large pagination and promotion writes pending. Created ProfileView.tsx and ChangePasswordView.tsx. Updated CompatUser type, StudentData cache cleanup, Vite, route registry and moved obsolete legacy render test to digital-learning. Next verify profile and password via shell and updates.

- Shell and live updates preview passed with migrated identity routes. Created MarkAttendanceView.tsx and integrated guarded attendance loading, role restrictions, mark/edit and confirmation through existing attendanceService. Updated Vite, build31, router, registry, declarations, phase25 and erp33c. Next verify emulator attendance writes and migrate attendanceHistoryView.js.

- AttendanceHistoryView.tsx integrated for attendanceHistoryView.js, including scoped sessions, semester summaries, untagged history, filters and LMS return. Updated registry, Vite, router and tests. First mark test raced the asynchronous duplicate check by clicking a hidden previous confirmation. Wait for active confirmation and retest history, permissions and stored updates.

- Attendance emulator writes and history check passed. Integrated FacultyLeaveView.tsx, LeaveApprovalView.tsx and AdminLeaveView.tsx via registry, router and Vite. LeaveAttachment.storagePath is optional at the existing validation boundary, matching the legacy metadata. No default balances. Added application, approval, workflow and duration tests. Next run isolated leave group and stabilization checks.

- Stabilization suite passed. Leave worker requests initially blocked. Enabled only the two loopback UAT leave POSTs in the isolated leave group and reran. Integrated LaboratoryView.tsx and LabProblemReportView.tsx for selection, equipment, scoped maintenance and form submission. Next migrate live ticket tables and detail dialogs.

- Resume audit on main f2ba7f0. Attendance history last clean targeted workflow. Leave assertions passed but preview had stale asset references. Integrated previously unregistered MyLabReportsView.tsx, AdminLabReportsView.tsx and useLabReports.ts. Updated Vite, build31, route registry, router and tests. ERP evidence now split by group. Next verify clean rebuilt leave and laboratory runs. Eleven other modules remain.

- Lab preview passed both roles with ticket creation, ownership, detail portal and listener cleanup. Integrated NotificationsView.tsx (tabs, read receipts, publication and consent) and SettingsView.tsx (guarded admin actions, audit, confirmations) through Vite, router and registry. Next verify isolated interaction checks. Never run live migration or reset.

- Leave and laboratory emulator reruns passed with no missing assets. Preserved 409 balance and 400 missing-remarks rejections. Compared six images per group against both references. Lab desktop differences confined to header, leave differences pending final inspection. DigitalIdView.tsx integrated with QR utility, photo fallback, print clone and role previews. Next exercise settings, notifications and digital ID, then calendar.

- HolidayCalendarView active in React with calendar and list modes, subscription disposal and original Google sync arguments. Typecheck and 89-output production build passed. Next verify emulator CRUD and migrate HallTicketView. Preview admin and update workflows passed.

- Calendar CRUD passed against demo Firestore. HallTicketView now uses React ticket selection, student listener and eligibility-gated print layout. Typecheck passed. Build and student checks pending with exam forms.

- Student exam portal activated, including eligibility, subject choices, declaration, confirmation and timer disposal. Hall ticket and exam form typecheck and production output contracts passed (87 files). Next run student gates, then admin management.

- Exam form and ticket student tests passed including locked, draft, fee, approval, relock, subject selection and declaration. Admin review, status filters, two listeners and period modal now active in React. Typecheck and 86-output build passed. Next verify admin period and migrate results.

- Admin period validation, create and close passed. ExamResultsView role routes converted and typechecked. React consumes resolved service data and awaits actions for modal feedback. No change to service or policy. Next migrate mid-term marks and verify both.

- MidTermMarksView now renders student semester, search, class and mark panels, bulk entry, audit, edit and delete dialogs through React. Awaited permission and persistence results. Typecheck and 84-output build passed. Next verify marks and migrate reports.

- Marks role checks passed. ReportsView activated with service-backed filter options, student and class reports, chart cleanup and CSV. Production typecheck and 83-output contract passed. Next run report regression and convert timetable.

- Report validation, chart values, student and group reports and CSV passed in preview checks. Timetable weekly and scheduled surfaces, PDF and Word adapters, master, exception, date, edit and warning dialogs integrated. All 29 ERP routes plus import now React active. Build verified. Next run full regression and targeted timetable tests.

- All 30 Phase 3.3C targets integrated. Full post capture completed with 0 missing states. Initial mobile exam results overflow traced to the old onclick selector. Fixed wrapping and JSX spaces, retained the original explicit mid-term preload hook, corrected history Edit hydration, converted attendance confirmations to TSX. Original and preview text probes and timetable CRUD, exception, master and Word/PDF downloads completed. 52 original cases, 178 utility comparisons, 35 checks, 14 stabilization cases, 18 shell and 10 async checks passed. Next finish component, foundation, navigation and write checks, recheck changed routes and run verify33c. No backend, rules or Git operations.

- Recovered on main f2ba7f0. No additional missing modules. Last completed module is TimetableView with CRUD, exception, master, PDF and Word. Undocumented changes found in AttendanceHistoryView, ProfileView, MarkAttendanceView, ChangePasswordView, ReportsView, MidTermMarksView, RouteContent and verification scripts. The restored session cache and route guards passed the pending student component recheck with one dashboard profile request. All 41 component cases now pass individually. Both foundation modes and the 101 case verifier passed. React remains active for all ERP routes, no service or CSS changes. Next finish targeted captures, navigation and write probes, then run the aggregate 3.3C verifier and finalize the four tracking documents.

- All 29 ERP routes passed direct links, reload and history. Attendance changes, roster, marks, catalog and five settled capture pairs completed. Replayed preceding dialogs for the admin recaptures and confirmed the full metadata, filenames and width checks. Finish the write and file probes, then run the single aggregate comparison and document results.

- Completed write and export checks, including both XLSX previews, Word XML and a rendered PDF. The existing exam-result create error was reproduced without a write. All 30 module checkpoints now include evidence. The [verification report](PHASE_3_3C_REPORT.md) describes coverage and remaining limitations. Stop on main after Phase 3.3C.
