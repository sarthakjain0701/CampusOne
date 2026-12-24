# Service migration inventory

Started on clean main at 28495fbc7fbaeb2ca733c06108b6a257b6325e7f. All paths below are relative to js/services and src/services unless otherwise indicated. 44 original files, 43 entry scripts. Each active script retains its original synchronous position and URL. Dependencies are direct references, including guarded fallbacks. Cycles are resolved at call time via the existing browser globals. Caller searches include lexical references and inline handlers. The method list includes getters, private helpers and inherited overrides.

DataStore, UI, Campus Intelligence and Google Calendar have no direct service dependencies. They still depend on existing datasets, DOM, globals or browser APIs. DataStore initializes immediately. App initializes Firebase after configuration and the loopback override. Services with database calls require that ready handle. Realtime listeners use the existing route, workspace and user ownership. LaboratoryService resolves its handle lazily. The exam result repository must precede ExamResultService.

Firebase and auth edges, DOM access and controller fan-out are listed per entry. In particular, keep UI, authentication, learning, notifications, timetable and quiz bindings available to inline and controller callers. No inactive initializer was added. The proposed seeder target is intentionally absent.

- Batch 1 · dataStore ui firebase auth realtimeSync authorization · MIGRATED AND VERIFIED
- Batch 2 · cloudFunctions pushNotification notification learning · MIGRATED AND VERIFIED
- Batch 3 · department class subject assignment attendanceAssignment attendance · MIGRATED AND VERIFIED
- Batch 4 · student faculty admin excelImport bulkImportValidation · MIGRATED AND VERIFIED
- Batch 5 · academicCalendar googleCalendar holiday masterTimetable timetable campusIntelligence · MIGRATED AND VERIFIED
- Batch 6 · examResultRepository examResult examForm hallTicket midTermMarks · MIGRATED AND VERIFIED
- Batch 7 · quiz leave qr report · MIGRATED AND VERIFIED
- Batch 8 · librarySettings library laboratory labProblem · MIGRATED AND VERIFIED
- Batch 9 · phaseBMigration referenceMigration semesterPromotion · MIGRATED AND VERIFIED

Verification means strict checking, compiled runtime and binding checks, plus targeted comparisons by batch. Static calls include guarded paths and methods of local maps and sets. Dynamic collection names are preserved in source. Caller paths are relative to js and omit the .js suffix. See the [report](PHASE_3_2_REPORT.md) for behavioral coverage and limitations.

## authService.js → authService.ts

- MIGRATED AND VERIFIED · entry 4, batch 1 · typed runtime
- Globals and startup · window.authService = authService;
- Methods · login, resetPassword, logout, getCurrentUser, getCurrentRole, isAuthenticated, isAuthorized
- Callers · app, views/reportsView, views/midTermMarksView, views/hallTicketView, views/examResultsView, views/notificationsView, views/facultyLeaveView, views/digitalLearningView, views/digitalLearningLabAssistantView, views/dashboardFaculty, views/quizView, views/examFormManagementView, views/settingsView, views/holidayCalendarView, views/timetableView, views/dashboardStudent, views/markAttendanceView, views/examFormView, views/digitalIdView, views/dashboardLibrarian, views/dashboardAdmin, views/dashboardLabAssistant, views/myLabReportsView, views/libraryView, views/adminLabReportsView, views/attendanceHistoryView, views/laboratoryView, views/changePasswordView, views/profileView, views/loginView, services/labProblemService, services/semesterPromotionService, services/attendanceService, services/learningService, services/midTermMarksService, services/phaseBMigrationService, services/hallTicketService, services/laboratoryService, services/assignmentService, services/realtimeSyncService, services/quizService, services/leaveService, services/studentService, services/notificationService, services/examResultService, services/examFormService, services/examResultRepository, views/librarian/librarySettingsView
- Dependencies · dataStore, firebase, learning, notification, pushNotification, realtimeSync · cyclic edges to learning, notification, realtimeSync
- Firebase and access · FirebaseService, authService, firebase, auth · static collections —
- Storage · DataStore, localStorage · browser and mutation calls sendPasswordResetEmail, signOut

## authorizationService.js → authorizationService.ts

- MIGRATED AND VERIFIED · entry 3, batch 1 · typed runtime
- Globals and startup · window.AuthorizationService = AuthorizationService;
- Methods · isStudent, isFaculty, isLabAssistant, isLibrarian, isAdmin, isAcademicStaff, getRoleDisplayName, getFacultyAssignments, getAuthorizedSubjectIds, getAuthorizedClassIds, getAuthorizedStudentIds, canAccessStudent, canAccessSubject, canAccessClass, canViewResult, canEditResult, canViewAttendance, canEditAttendance, canViewMidterm, canEditMidterm, filterStudentResultForRole, canAccessLibrary, renderAccessDeniedBanner
- Callers · views/facultyView, views/reportsView, views/midTermMarksView, views/examResultsView, views/digitalLearningView, views/markAttendanceView, views/adminManagementView, views/attendanceHistoryView, services/attendanceService, services/midTermMarksService, services/examResultService, services/reportService
- Dependencies · assignment, class, student, subject · cyclic edges to —
- Firebase and access · AuthorizationService · static collections —
- Storage · MOCK_DATA · browser and mutation calls —

## dataStore.js → dataStore.ts

- MIGRATED AND VERIFIED · entry 1, batch 1 · typed runtime
- Globals and startup · DataStore.init(); window.DataStore = DataStore;
- Methods · init, syncMockData, seedBatch1Data, seedBatch3Data, seedBatch4Data, seedData, get, set, invalidateCache, getCurrentUser, setCurrentUser, addItem, updateItem, deleteItem, saveAttendanceBatch, calculateStudentAttendance
- Callers · views/midTermMarksView, views/examResultsView, views/examFormManagementView, views/settingsView, views/attendanceHistoryView, views/changePasswordView, services/holidayService, services/authService, services/midTermMarksService, services/qrService, services/academicCalendarService, services/firebaseService, services/reportService
- Dependencies · — · cyclic edges to —
- Firebase and access · — · static collections —
- Storage · DataStore, MOCK_DATA, localStorage · browser and mutation calls set

## firebaseService.js → firebaseService.ts

- MIGRATED AND VERIFIED · entry 5, batch 1 · typed runtime
- Globals and startup · window.FirebaseService = FirebaseService;
- Methods · init, waitForAuthReady, subscribeAuthState, _notifyAuthSubscribers, _verifyAndRefreshProfile, loginWithEmailAndPassword, signOut, getCurrentUser
- Callers · app, views/digitalLearningView, views/digitalLearningLabAssistantView, views/dashboardStudent, views/changePasswordView, services/timetableService, services/holidayService, services/authService, services/labProblemService, services/bulkImportValidationService, services/classService, services/adminService, services/semesterPromotionService, services/pushNotificationService, services/cloudFunctionsService, services/facultyService, services/attendanceService, services/learningService, services/librarySettingsService, services/libraryService, services/midTermMarksService, services/phaseBMigrationService, services/hallTicketService, services/laboratoryService, services/qrService, services/assignmentService, services/departmentService, services/quizService, services/attendanceAssignmentService, services/referenceMigrationService, services/leaveService, services/studentService, services/subjectService, services/notificationService, services/masterTimetableService, services/examFormService, services/examResultRepository
- Dependencies · dataStore · cyclic edges to —
- Firebase and access · FirebaseService, firebase, auth, firestore, storage · static collections admins, authorizedUsers, faculties, users
- Storage · DataStore, localStorage · browser and mutation calls add, delete, onAuthStateChanged, set, signInWithEmailAndPassword, signOut

## realtimeSyncService.js → realtimeSyncService.ts

- MIGRATED AND VERIFIED · entry 6, batch 1 · typed runtime
- Globals and startup · window.RealtimeSyncService = RealtimeSyncService;
- Methods · registerListener, unsubscribeKey, cleanupInactiveViewListeners, cleanupWorkspaceListeners, unsubscribeAll, getDiagnostics
- Callers · app, services/holidayService, services/authService, services/hallTicketService, services/notificationService, services/examFormService
- Dependencies · auth · cyclic edges to auth
- Firebase and access · authService · static collections —
- Storage · — · browser and mutation calls delete, set, App

## uiService.js → uiService.ts

- MIGRATED AND VERIFIED · entry 2, batch 1 · typed runtime
- Globals and startup · window.UIService = UIService;
- Methods · showToast, openModal, closeModal, showConfirm, getSkeletonLoader
- Callers · app, views/facultyView, views/reportsView, views/subjectsView, views/midTermMarksView, views/studentsView, views/examResultsView, views/notificationsView, views/facultyLeaveView, views/digitalLearningView, views/digitalLearningLabAssistantView, views/assignmentsView, views/quizView, views/examFormManagementView, views/settingsView, views/holidayCalendarView, views/libraryCirculationView, views/timetableView, views/markAttendanceView, views/leaveApprovalView, views/examFormView, views/digitalIdView, views/dashboardLibrarian, views/adminManagementView, views/adminLeaveView, views/libraryBooksView, views/classesView, views/departmentsView, views/attendanceHistoryView, views/laboratoryView, views/changePasswordView, views/profileView, views/loginView, views/bulkImportModal, services/pushNotificationService, services/excelImportService, services/reportService, components/qrScannerModal, views/librarian/librarySettingsView
- Dependencies · — · cyclic edges to —
- Firebase and access · — · static collections —
- Storage · — · browser and mutation calls add, document, setTimeout

## cloudFunctionsService.js → cloudFunctionsService.ts

- MIGRATED AND VERIFIED · entry 38, batch 2 · typed runtime
- Globals and startup · window.CloudFunctionsService = CloudFunctionsService; window.BackendSimulationService = CloudFunctionsService;
- Methods · _generateSecureTempPassword, provisionUser
- Callers · services/adminService, services/facultyService, services/studentService
- Dependencies · firebase · cyclic edges to —
- Firebase and access · FirebaseService, firebase, auth, firestore · static collections admins, provisioningFailures, studentPrivateProfiles, users
- Storage · — · browser and mutation calls batch, commit, createUserWithEmailAndPassword, delete, sendPasswordResetEmail, set, signOut

## learningService.js → learningService.ts

- MIGRATED AND VERIFIED · entry 22, batch 2 · typed runtime
- Globals and startup · window.LearningResourceService = LearningResourceService;
- Methods · db, storage, clearCache, _invalidateCaches, _indexResources, _sortNewestFirst, getCachedSubjectResources, getAllResources, getResourceById, getSubjectsForStudent, getResourcesBySubjectLazy, getResourcesBySubject, getResourcesForSubjectsLazy, getLabResourcesLazy, getResourcesByType, getFacultyResources, _getProgressKey, getReviewedResourceIds, toggleResourceReviewed, validateMetadataOnlyPayload, uploadFileToStorage, createResource, updateResource, deleteResource, searchResources
- Callers · views/digitalLearningView, views/digitalLearningLabAssistantView, views/dashboardStudent, services/authService
- Dependencies · auth, firebase, subject · cyclic edges to auth
- Firebase and access · FirebaseService, authService, firebase, storage, storage · static collections authorizedUsers, learningResources, students
- Storage · localStorage · browser and mutation calls add, delete, put, set, update

## notificationService.js → notificationService.ts

- MIGRATED AND VERIFIED · entry 19, batch 2 · typed runtime
- Globals and startup · window.notificationService = notificationService;
- Methods · db, _getCurrentUid, _getCurrentEmail, fetchNotificationsFromFirestore, subscribeNotifications, clearCache, filterForUser, getNotifications, getUnreadNotifications, getUnreadCount, getBadgeText, markAsRead, markAllAsRead, createDeterministicNotification, createNotification
- Callers · app, views/notificationsView, views/digitalLearningLabAssistantView, views/dashboardStudent, views/dashboardAdmin, views/adminLabReportsView, services/timetableService, services/authService, services/attendanceService, services/libraryService, services/hallTicketService, services/qrService, services/examResultService, services/masterTimetableService, services/examFormService
- Dependencies · auth, firebase, realtimeSync · cyclic edges to auth, realtimeSync
- Firebase and access · FirebaseService, authService · static collections notificationReads, notifications
- Storage · — · browser and mutation calls add, batch, commit, onSnapshot, set, update, App, setTimeout

## pushNotificationService.js → pushNotificationService.ts

- MIGRATED AND VERIFIED · entry 9, batch 2 · typed runtime
- Globals and startup · window.PushNotificationService = PushNotificationService;
- Methods · _getDb, sanitizeLockScreenPayload, getInfrastructureStatus, _hashToken, requestPermissionAndRegister, deactivateCurrentDeviceToken
- Callers · views/notificationsView, services/authService
- Dependencies · firebase, ui · cyclic edges to —
- Firebase and access · FirebaseService, firebase, messaging, auth, messaging · static collections pushSubscriptions
- Storage · localStorage · browser and mutation calls delete, getToken, onMessage, register, set, signOut, Notification, navigator

## assignmentService.js → assignmentService.ts

- MIGRATED AND VERIFIED · entry 16, batch 3 · typed runtime
- Globals and startup · window.assignmentService = assignmentService;
- Methods · _getDb, getAssignments, addAssignment, deleteAssignment, syncExistingAssignmentsToAuth
- Callers · views/digitalLearningView, views/assignmentsView, views/dashboardFaculty, services/authorizationService
- Dependencies · auth, firebase · cyclic edges to —
- Firebase and access · FirebaseService, authService · static collections assignments, facultySubjectAssignments
- Storage · — · browser and mutation calls add, batch, commit, delete, set

## attendanceAssignmentService.js → attendanceAssignmentService.ts

- MIGRATED AND VERIFIED · entry 17, batch 3 · typed runtime
- Globals and startup · window.AttendanceAssignmentService = AttendanceAssignmentService;
- Methods · _getDb, getAssignments, getFacultyAssignments, createAssignment, updateAssignmentStatus, deleteAssignment, canMarkAttendance
- Callers · —
- Dependencies · academicCalendar, class, firebase, subject, timetable · cyclic edges to —
- Firebase and access · FirebaseService · static collections attendanceAssignments
- Storage · — · browser and mutation calls delete, set, update

## attendanceService.js → attendanceService.ts

- MIGRATED AND VERIFIED · entry 18, batch 3 · typed runtime
- Globals and startup · window.attendanceService = attendanceService;
- Methods · _getDb, getAttendance, getStudentAttendance, getStudentSubjectAttendance, checkDuplicateAttendance, getSessionAttendance, saveAttendance, _evaluateAndNotifyShortage
- Callers · views/markAttendanceView, views/attendanceHistoryView
- Dependencies · auth, authorization, firebase, masterTimetable, notification, student · cyclic edges to —
- Firebase and access · AuthorizationService, FirebaseService, authService · static collections attendance, classes, notifications, subjects
- Storage · — · browser and mutation calls batch, commit, set, update

## classService.js → classService.ts

- MIGRATED AND VERIFIED · entry 15, batch 3 · typed runtime
- Globals and startup · window.classService = classService;
- Methods · _collection, _ensureDb, getClassesFromFirestore, getClassById, getClasses, addClass, updateClass, deleteClass
- Callers · views/midTermMarksView, views/studentsView, views/examResultsView, views/assignmentsView, views/dashboardFaculty, views/timetableView, views/dashboardStudent, views/markAttendanceView, views/dashboardAdmin, views/classesView, services/timetableService, services/authorizationService, services/attendanceAssignmentService, services/studentService
- Dependencies · firebase · cyclic edges to —
- Firebase and access · FirebaseService · static collections classes
- Storage · MOCK_DATA · browser and mutation calls add, delete, runTransaction, update

## departmentService.js → departmentService.ts

- MIGRATED AND VERIFIED · entry 13, batch 3 · typed runtime
- Globals and startup · window.departmentService = departmentService;
- Methods · _collection, _ensureDb, getDepartmentsFromFirestore, getDepartmentById, getDepartments, addDepartment, updateDepartment, deleteDepartment
- Callers · views/facultyView, views/subjectsView, views/midTermMarksView, views/studentsView, views/examResultsView, views/examFormManagementView, views/timetableView, views/dashboardAdmin, views/classesView, views/departmentsView, services/timetableService, services/bulkImportValidationService, services/midTermMarksService
- Dependencies · firebase · cyclic edges to —
- Firebase and access · FirebaseService · static collections departments
- Storage · MOCK_DATA · browser and mutation calls add, delete, runTransaction, update

## subjectService.js → subjectService.ts

- MIGRATED AND VERIFIED · entry 14, batch 3 · typed runtime
- Globals and startup · window.subjectService = subjectService;
- Methods · _collection, _ensureDb, getSubjectsFromFirestore, getSubjectById, getSubjects, addSubject, updateSubject, deleteSubject
- Callers · views/facultyView, views/subjectsView, views/midTermMarksView, views/examResultsView, views/digitalLearningView, views/digitalLearningLabAssistantView, views/assignmentsView, views/dashboardFaculty, views/quizView, views/examFormManagementView, views/timetableView, views/dashboardStudent, views/markAttendanceView, views/examFormView, views/dashboardAdmin, views/attendanceHistoryView, services/timetableService, services/authorizationService, services/learningService, services/midTermMarksService, services/attendanceAssignmentService
- Dependencies · firebase · cyclic edges to —
- Firebase and access · FirebaseService · static collections subjects
- Storage · MOCK_DATA · browser and mutation calls add, delete, runTransaction, update

## adminService.js → adminService.ts

- MIGRATED AND VERIFIED · entry 39, batch 4 · typed runtime
- Globals and startup · window.adminService = adminService;
- Methods · _ensureDb, _withTimeout, getUsers, listenToUsers, getUserById, addUser, updateUser, updateUserStatus, deleteUser, invalidateCache, getAdmins, getAdminById, listenToAdmins, stopListening, addAdmin, updateAdmin, updateAdminStatus
- Callers · app, views/adminManagementView
- Dependencies · cloudFunctions, firebase · cyclic edges to —
- Firebase and access · FirebaseService, firebase, auth, firestore · static collections admins, authorizedUsers, faculties, users
- Storage · — · browser and mutation calls batch, commit, delete, set, update, setTimeout

## bulkImportValidationService.js → bulkImportValidationService.ts

- MIGRATED AND VERIFIED · entry 37, batch 4 · typed runtime
- Globals and startup · window.BulkImportValidationService = BulkImportValidationService;
- Methods · autoDetectColumnMapping, normalizeDateString, extractSafeAdditionalInfo, getMaxSemesterForProgramme, _fetchLiveFirestoreContext, validateStudentsAsync, validateFaculty, _mark
- Callers · views/bulkImportModal
- Dependencies · department, excelImport, faculty, firebase, student · cyclic edges to —
- Firebase and access · FirebaseService · static collections admins, authorizedUsers, departments, faculties, studentPrivateProfiles
- Storage · — · browser and mutation calls add

## excelImportService.js → excelImportService.ts

- MIGRATED AND VERIFIED · entry 36, batch 4 · typed runtime
- Globals and startup · window.ExcelImportService = ExcelImportService;
- Methods · sanitizeForSpreadsheetExport, _toCsvCell, formatExcelSerialDate, parseCsvText, downloadStudentTemplate, downloadFacultyTemplate, downloadErrorReport, _triggerDownload, parseSpreadsheet, parseExcel
- Callers · views/facultyView, views/studentsView, views/bulkImportModal, services/bulkImportValidationService
- Dependencies · ui · cyclic edges to —
- Firebase and access · — · static collections —
- Storage · — · browser and mutation calls add, FileReader, URL, XLSX, document

## facultyService.js → facultyService.ts

- MIGRATED AND VERIFIED · entry 12, batch 4 · typed runtime
- Globals and startup · window.facultyService = facultyService;
- Methods · generateOfficialEmail, _ensureDb, _collection, getFacultyFromFirestore, getFacultyById, loadFaculty, listenToFaculty, stopListening, addFaculty, updateFaculty, deleteFaculty, getFaculty, checkEmailCollision, checkEmployeeIdCollision, bulkImportFaculty, searchFaculty
- Callers · app, views/facultyView, views/digitalLearningView, views/assignmentsView, views/dashboardFaculty, views/timetableView, views/dashboardStudent, views/digitalIdView, views/dashboardAdmin, views/profileView, views/bulkImportModal, services/timetableService, services/bulkImportValidationService
- Dependencies · cloudFunctions, firebase · cyclic edges to —
- Firebase and access · FirebaseService, firebase, firestore · static collections users, faculties
- Storage · MOCK_DATA · browser and mutation calls delete, onSnapshot, update

## studentService.js → studentService.ts

- MIGRATED AND VERIFIED · entry 11, batch 4 · typed runtime
- Globals and startup · window.studentService = studentService;
- Methods · generateOfficialEmail, _ensureDb, _collection, _tryMergePrivateProfile, resolveStudentProfile, getStudentsFromFirestore, getStudentsByClassId, getStudentById, loadStudents, stopListening, addStudent, bulkProvisionStudents, updateStudent, deleteStudent, searchStudentsInList, getStudents
- Callers · app, views/midTermMarksView, views/hallTicketView, views/studentsView, views/examResultsView, views/digitalLearningView, views/dashboardFaculty, views/examFormManagementView, views/timetableView, views/dashboardStudent, views/markAttendanceView, views/examFormView, views/digitalIdView, views/dashboardAdmin, views/libraryView, views/attendanceHistoryView, views/profileView, views/bulkImportModal, services/authorizationService, services/bulkImportValidationService, services/attendanceService, services/midTermMarksService
- Dependencies · auth, class, cloudFunctions, firebase · cyclic edges to —
- Firebase and access · FirebaseService, authService, firebase, firestore · static collections classes, studentPrivateProfiles, students, users, authorizedUsers
- Storage · MOCK_DATA · browser and mutation calls delete, update, setTimeout

## academicCalendarService.js → academicCalendarService.ts

- MIGRATED AND VERIFIED · entry 23, batch 5 · typed runtime
- Globals and startup · window.AcademicCalendarService = AcademicCalendarService;
- Methods · getDayName, formatDate, getDateStatus
- Callers · views/timetableView, services/timetableService, services/attendanceAssignmentService
- Dependencies · dataStore, holiday · cyclic edges to —
- Firebase and access · — · static collections —
- Storage · DataStore · browser and mutation calls —

## campusIntelligenceService.js → campusIntelligenceService.ts

- MIGRATED AND VERIFIED · entry 40, batch 5 · typed runtime
- Globals and startup · window.CampusIntelligenceService = CampusIntelligenceService;
- Methods · calculateAttendancePercentage, calculateProjection, calculateTrend, calculateWhatIfScenario, generateSignal, generateStudentSignals
- Callers · views/dashboardStudent
- Dependencies · — · cyclic edges to —
- Firebase and access · — · static collections —
- Storage · — · browser and mutation calls —

## googleCalendarService.js → googleCalendarService.ts

- MIGRATED AND VERIFIED · entry 29, batch 5 · typed runtime
- Globals and startup · window.GoogleCalendarService = GoogleCalendarService;
- Methods · syncEventsToMemory, normalizeEvents, getEvents
- Callers · views/holidayCalendarView, services/holidayService
- Dependencies · — · cyclic edges to —
- Firebase and access · — · static collections —
- Storage · — · browser and mutation calls fetch

## holidayService.js → holidayService.ts

- MIGRATED AND VERIFIED · entry 28, batch 5 · typed runtime
- Globals and startup · window.HolidayService = HolidayService;
- Methods · _getDb, _mergeGoogleEvents, fetchHolidaysFromFirestore, subscribeHolidays, getAllHolidays, getHolidayById, getHolidays, getUpcomingHolidays, createHoliday, updateHoliday, deleteHoliday, searchHolidays
- Callers · views/holidayCalendarView, services/academicCalendarService, services/leaveService
- Dependencies · dataStore, firebase, googleCalendar, realtimeSync · cyclic edges to —
- Firebase and access · FirebaseService · static collections holidays
- Storage · DataStore · browser and mutation calls delete, onSnapshot, set

## masterTimetableService.js → masterTimetableService.ts

- MIGRATED AND VERIFIED · entry 24, batch 5 · typed runtime
- Globals and startup · window.MasterTimetableService = MasterTimetableService;
- Methods · db, getMasterTimetable, getAllMasterTimetables, saveMasterTimetable, deleteMasterTimetable, getExceptionsForDate, saveException, _notifyTimetableChange, deleteException, getDayOfWeekString, getScheduleForDate, getFacultyScheduleForDate, detectConflicts
- Callers · views/dashboardFaculty, views/timetableView, views/dashboardStudent, views/markAttendanceView, services/attendanceService
- Dependencies · firebase, notification · cyclic edges to —
- Firebase and access · FirebaseService · static collections masterTimetables, timetableExceptions
- Storage · — · browser and mutation calls add, delete, update

## timetableService.js → timetableService.ts

- MIGRATED AND VERIFIED · entry 25, batch 5 · typed runtime
- Globals and startup · window.TimetableService = TimetableService;
- Methods · getAllTimetables, getTimetableById, createTimetableEntry, updateTimetableEntry, deleteTimetableEntry, getScheduledSlots, getSummaryStats
- Callers · views/dashboardFaculty, views/timetableView, views/dashboardStudent, services/attendanceAssignmentService
- Dependencies · academicCalendar, class, department, faculty, firebase, notification, subject · cyclic edges to —
- Firebase and access · FirebaseService · static collections timetables
- Storage · — · browser and mutation calls add, delete, update

## examFormService.js → examFormService.ts

- MIGRATED AND VERIFIED · entry 32, batch 6 · typed runtime
- Globals and startup · window.ExamFormService = ExamFormService;
- Methods · db, getCurrentIstDateString, getDeadlineCutoffMs, isExamPeriodExpired, getNextExpiryDelayMs, getExamPeriods, getOpenExamPeriods, getAllSubmissions, subscribeSubmissions, getStudentExamForms, getExamFormById, checkStudentEligibility, createExamForm, submitExamForm, approveExamForm, rejectExamForm, searchExamForms, createExamPeriod, closeExamPeriod
- Callers · views/hallTicketView, views/examFormManagementView, views/dashboardStudent, views/examFormView
- Dependencies · auth, firebase, hallTicket, notification, realtimeSync · cyclic edges to —
- Firebase and access · FirebaseService, authService · static collections authorizedUsers, examForms, examPeriods, students
- Storage · — · browser and mutation calls add, onSnapshot, set, update

## examResultRepository.js → examResultRepository.ts

- MIGRATED AND VERIFIED · entry 26, batch 6 · typed runtime
- Globals and startup · window.examResultRepository = new FirebaseExamResultRepository();
- Methods · getAll, getById, getByStudent, create, update, delete, db
- Callers · services/examResultService
- Dependencies · auth, firebase · cyclic edges to —
- Firebase and access · FirebaseService, authService · static collections examResults
- Storage · — · browser and mutation calls add, delete, update

## examResultService.js → examResultService.ts

- MIGRATED AND VERIFIED · entry 27, batch 6 · typed runtime
- Globals and startup · window.ExamResultService = ExamResultService;
- Methods · getAllResults, getResultById, getStudentResults, getPublishedResults, calculateStudentSummary, createResult, calculateGrade, updateResult, publishResult, _notifyResultPublished, unpublishResult, deleteResult, searchResults
- Callers · views/examResultsView
- Dependencies · auth, authorization, examResultRepository, notification · cyclic edges to —
- Firebase and access · AuthorizationService, authService · static collections —
- Storage · — · browser and mutation calls delete, update

## hallTicketService.js → hallTicketService.ts

- MIGRATED AND VERIFIED · entry 33, batch 6 · typed runtime
- Globals and startup · window.hallTicketService = hallTicketService;
- Methods · db, isEligible, isPublished, buildTicketId, _requireAdmin, getStudentHallTickets, getHallTicket, subscribeStudentHallTickets, getAllHallTickets, subscribeAllHallTickets, ensureHallTicketPair, generateHallTicket, publishHallTicket, setFeePaymentStatus, setAdminApproval, _notifyHallTicketUnlocked
- Callers · views/hallTicketView, views/examFormManagementView, services/examFormService
- Dependencies · auth, firebase, notification, realtimeSync · cyclic edges to —
- Firebase and access · FirebaseService, authService · static collections authorizedUsers, examForms, examPeriods, hallTicketSchedules, hallTickets, subjects
- Storage · — · browser and mutation calls batch, commit, onSnapshot, set, update

## midTermMarksService.js → midTermMarksService.ts

- MIGRATED AND VERIFIED · entry 34, batch 6 · typed runtime
- Globals and startup · window.midTermMarksService = midTermMarksService;
- Methods · db, findStudentByRegistration, filterStudentsByClass, getStudentMarks, getMarksForStudent, addMarkRecord, updateMarkRecord, deleteMarkRecord, getAuditHistory, isFacultyAuthorized, invalidateCache
- Callers · views/midTermMarksView
- Dependencies · auth, authorization, dataStore, department, firebase, student, subject · cyclic edges to —
- Firebase and access · AuthorizationService, FirebaseService, authService, firebase, firestore · static collections midTermMarks
- Storage · DataStore · browser and mutation calls add, set, update

## leaveService.js → leaveService.ts

- MIGRATED AND VERIFIED · entry 21, batch 7 · typed runtime
- Globals and startup · window.LeaveService = LeaveService;
- Methods · db, _serverTs, _getActor, _getUid, _getEmail, _genId, getNotificationDocId, getLedgerDocId, getDateReservationId, _parseDateUtcMid, _enumerateDates, calculateLeaveDuration, getOfficialHolidays, getWorkflowConfig, saveWorkflowConfig, getLeavePolicies, saveLeavePolicy, getApproverAssignments, saveApproverAssignment, getMyApproverRoles, resolveApproversForApplicant, validateSupportingDocument, getLeaveBalance, _workerUrl, _callLeaveWorker, submitLeaveApplication, _emitNotification, _releaseReservationsForApp, cancelApplication, processHodDecision, processLevel2Decision, processFinalDecision, reassignFinalApprover, buildAccountsHandoffPayload, runInitialSetupDryRun, getMyApplications, getAllApplicationsForAdmin, getApprovalQueueForUser
- Callers · views/facultyLeaveView, views/leaveApprovalView, views/adminLeaveView
- Dependencies · auth, firebase, holiday · cyclic edges to —
- Firebase and access · FirebaseService, authService, firebase, auth, firestore · static collections approvalHistory, holidays, leaveApplications, leaveApproverAssignments, leaveBalanceLedger, leaveBalances, leaveDateReservations, leaveDocuments, leavePolicies, leaveWorkflowConfig, notifications, versions
- Storage · — · browser and mutation calls add, batch, commit, delete, runTransaction, set, update, fetch

## qrService.js → qrService.ts

- MIGRATED AND VERIFIED · entry 35, batch 7 · typed runtime
- Globals and startup · window.QRService = QRService;
- Methods · _getDb, generateStudentQR, generateStudentQRAsync, generateFacultyQR, validateQRCode, identifyUserAsync, identifyUser, regenerateQR
- Callers · views/digitalIdView, components/qrScannerModal
- Dependencies · dataStore, firebase, notification · cyclic edges to —
- Firebase and access · FirebaseService · static collections authorizedUsers, faculties
- Storage · DataStore · browser and mutation calls update

## quizService.js → quizService.ts

- MIGRATED AND VERIFIED · entry 20, batch 7 · typed runtime
- Globals and startup · window.QuizService = QuizService;
- Methods · db, _getActor, _getUid, _getEmail, _generateId, getSubmissionId, getPublishNotificationId, getReminderNotificationId, getAuthoritativeNowMs, syncServerTime, parseIstDeadlineToEpochMs, buildDeadlineMetadata, formatDeadlineIst, epochToIstInput, isQuizExpired, getTimeRemainingLabel, selectDueReminderWindow, sanitizeQuestionForStudent, sanitizeQuizForStudent, calculateScore, isStudentEligible, getFacultyAssignedSubjects, _requireFacultyOrAdmin, _validateQuestionsAndKeys, createQuiz, updateQuiz, updateDeadline, publishQuiz, cancelQuiz, _dispatchQuizPublishedNotifications, getQuizzesForFaculty, getQuizAnswerKey, getQuizSubmissions, getQuizzesForStudent, getMySubmission, getMySubmissions, submitQuizAttempt
- Callers · views/quizView
- Dependencies · auth, firebase · cyclic edges to —
- Firebase and access · FirebaseService, authService, firebase, auth, firestore · static collections authorizedUsers, faculties, facultySubjectAssignments, notifications, quizAnswerKeys, quizSubmissions, quizzes
- Storage · — · browser and mutation calls add, batch, commit, set, update, fetch

## reportService.js → reportService.ts

- MIGRATED AND VERIFIED · entry 41, batch 7 · typed runtime
- Globals and startup · window.ReportService = ReportService;
- Methods · getAcademicYears, getDepartments, getSemesters, getSections, getSubjectsForClass, searchStudentByRegNo, generateStudentReport, generateAttendanceReport, generateLowAttendanceReport, exportReportCSV
- Callers · views/reportsView
- Dependencies · authorization, dataStore, ui · cyclic edges to —
- Firebase and access · AuthorizationService · static collections —
- Storage · DataStore, MOCK_DATA · browser and mutation calls URL, document

## labProblemService.js → labProblemService.ts

- MIGRATED AND VERIFIED · entry 43, batch 8 · typed runtime
- Globals and startup · window.LabProblemService = LabProblemService;
- Methods · _ensureDb, _collection, getCategoryLabel, getStatusDetails, getPriorityDetails, createReport, getReportsByUser, getAllReports, getReportById, updateReportStatus, listenToUserReports, listenToAllReports, stopListening
- Callers · app, views/labProblemReportView, views/dashboardLabAssistant, views/myLabReportsView, views/adminLabReportsView
- Dependencies · auth, firebase · cyclic edges to —
- Firebase and access · FirebaseService, authService · static collections labProblemReports
- Storage · — · browser and mutation calls add, onSnapshot, update

## laboratoryService.js → laboratoryService.ts

- MIGRATED AND VERIFIED · entry 42, batch 8 · typed runtime
- Globals and startup · window.LaboratoryService = new LaboratoryService();
- Methods · constructor, init, ensureDb, getMyLaboratories, getLabEquipment, getLabInstructions, getMaintenanceReports
- Callers · views/laboratoryView
- Dependencies · auth, firebase · cyclic edges to —
- Firebase and access · FirebaseService, authService · static collections equipment, instructions, labProblems, laboratories
- Storage · — · browser and mutation calls —

## libraryService.js → libraryService.ts

- MIGRATED AND VERIFIED · entry 31, batch 8 · typed runtime
- Globals and startup · window.LibraryPolicy = LibraryPolicy; window.LibraryService = LibraryService;
- Methods · ISSUE_DAYS, FINE_PER_DAY, REMINDER_DAYS, MAX_BOOKS_PER_STUDENT, REISSUE_ENABLED, NEW_BOOK_NOTIF_ENABLED, RETURN_REMINDERS_ENABLED, calculateOverdueFine, daysSinceIssue, daysRemaining, getTransactionStatus, _toDay, calcDueDate, _getDb, getBooks, searchBooks, getBook, addBook, _sendNewBookNotification, updateBook, getBookCopies, addCopies, issueBook, returnBook, reissueBook, generateReturnReminders, getDashboardStats, listenToActiveTransactions, listenToBooks, getStudentLibraryHistory, seedTestData, stopListening
- Callers · app, views/libraryCirculationView, views/dashboardLibrarian, views/libraryBooksView, views/libraryView, components/qrScannerModal, views/librarian/libraryDashboardView
- Dependencies · firebase, librarySettings, notification · cyclic edges to —
- Firebase and access · FirebaseService · static collections authorizedUsers, libraryBookCopies, libraryBooks, libraryFines, libraryTransactions, notifications
- Storage · — · browser and mutation calls batch, commit, onSnapshot, runTransaction, set, update

## librarySettingsService.js → librarySettingsService.ts

- MIGRATED AND VERIFIED · entry 30, batch 8 · typed runtime
- Globals and startup · window.LibrarySettingsService = LibrarySettingsService;
- Methods · _getDb, getSettings, getSettingsSync, saveSettings, validateSettings, getDefaults
- Callers · services/libraryService, views/librarian/librarySettingsView
- Dependencies · firebase · cyclic edges to —
- Firebase and access · FirebaseService · static collections librarySettings
- Storage · — · browser and mutation calls set

## phaseBMigrationService.js → phaseBMigrationService.ts

- MIGRATED AND VERIFIED · entry 7, batch 9 · typed runtime
- Globals and startup · window.PhaseBMigrationService = PhaseBMigrationService;
- Methods · _getDb, _requireAdmin, runDryRunAudit, reconcileLocalHolidaysToFirestore
- Callers · views/settingsView
- Dependencies · auth, firebase · cyclic edges to —
- Firebase and access · FirebaseService, authService · static collections authorizedUsers, hallTickets, holidays, migrationAudit, subjects
- Storage · localStorage · browser and mutation calls add, batch, commit, set

## referenceMigrationService.js → referenceMigrationService.ts

- MIGRATED AND VERIFIED · entry 10, batch 9 · typed runtime
- Globals and startup · window.ReferenceMigrationService = ReferenceMigrationService;
- Methods · runMigration
- Callers · views/settingsView
- Dependencies · firebase · cyclic edges to —
- Firebase and access · FirebaseService · static collections —
- Storage · MOCK_DATA · browser and mutation calls set

## semesterPromotionService.js → semesterPromotionService.ts

- MIGRATED AND VERIFIED · entry 8, batch 9 · typed runtime
- Globals and startup · window.SemesterPromotionService = SemesterPromotionService;
- Methods · _getDb, _requireAdmin, getCurrentISTDate, getMaxSemesters, buildJobId, validateConfig, savePromotionConfig, getPromotionConfigs, getPromotionJobs, previewPromotionCohort, executeControlledPromotion, resumePartialPromotionJob
- Callers · views/studentsView
- Dependencies · auth, firebase · cyclic edges to —
- Firebase and access · FirebaseService, authService · static collections authorizedUsers, examResults, promotionConfigs, promotionJobs
- Storage · — · browser and mutation calls add, batch, commit, set, update

## studentDataSeeder.js → studentDataSeeder.ts

- INACTIVE AND PRESERVED · excluded from index and build. Original seed operations are intentionally deferred.
- Globals and startup · window.StudentDataSeeder = StudentDataSeeder;
- Methods · _getDb, seedLearningResources, seedExamResults, seedTimetable, seedAll
- Callers · —
- Dependencies · — · cyclic edges to —
- Firebase and access · firebase, firestore · static collections examResults, learningResources, timetables
- Storage · — · browser and mutation calls batch, commit, set

## Phase 3.3 view-level operations

These controllers still reference the SDK or service database handle. Keep their queries, transactions, ownership and cleanup with the controllers until the UI migration.

- js/views/changePasswordView.js · users · update
- js/views/dashboardStudent.js · attendance, authorizedUsers, libraryFines, libraryTransactions, subjects · get
- js/views/digitalLearningLabAssistantView.js · learningResources · get
- js/views/digitalLearningView.js · faculties, subjects · get
- js/views/libraryView.js · libraryFines, libraryTransactions · get
