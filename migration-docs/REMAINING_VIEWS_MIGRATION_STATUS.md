# Remaining views · Phase 3.3D

At entry main 0177eaa was clean. Despite its commit label the runtime still used the Phase 3.3C route map. Cross-check index.html, Vite exclusions, guarded router, role navigation, service globals and prior route captures. No independent assignment submission controller identified. Earlier login, shell, five dashboards and 30 ERP components remain React. The original scripts remain available to the reference entry.

Order · library information pages, portal, inventory, circulation and settings, then quizzes and resource views. Dependencies include shared overlays, auth, typed services, Lucide and the router.

## js/views/digitalLearningView.js

LMS · student workspace and staff navigation · digital-learning · ADMIN, FACULTY, STUDENT

Target src/modules/DigitalLearningView.tsx · MIGRATED AND VERIFIED · React active · see moduleChecks and roles in PHASE_3_3D_VERIFICATION.json

- Services and globals — App, AuthorizationService, FirebaseService, LearningResourceService, UIService, assignmentService, authService, facultyService, lucide, studentService, subjectService
- Database and integrations — collection('faculties'), collection('subjects'), download, downloadResource, downloadable, fetch, setTimeout, upload, uploadFileToStorage, uploaded, uploadedAt, uploadedBy, window.open
- Handlers and lifecycle — _applyResourceFilters, _ensureSectionResourcesLoaded, _escapeHtml, _formatFileSize, _getScopedStudentSubjects, _loadSubjectResourcesIfNeeded, _paginateList, _renderFilterBarHtml, _renderPaginationHtml, afterRender, changeSort, clearSubject, deleteResource, downloadResource, fetchData, filterBySubject, filterCategory, filterDate, filterLabCategory, filterSemester, goToPage, handleLabSearch, handleSearch, openEditModal, openResourceModal, openSubject, openUploadModal, render, renderAdminView, renderFacultyView, renderLabResourceCard, renderResourceCard, renderStudentView, resetAllFilters, selectStudentSemester, switchLmsSection, switchTab, toggleReviewed
- Forms and validation — <form, accept=".pdf,.doc,.docx,.ppt,.pptx,.mp4", max="100", onchange, onclick, oninput, required

## js/views/quizView.js

LMS · student workspace and staff navigation · quizzes · ADMIN, FACULTY, STUDENT

Target src/modules/QuizView.tsx · MIGRATED AND VERIFIED · React active · see moduleChecks and roles in PHASE_3_3D_VERIFICATION.json

- Services and globals — App, QuizService, UIService, authService, lucide, subjectService
- Database and integrations — none identified
- Handlers and lifecycle — _defaultDraftQuestion, _esc, _getCurrentUser, _isStaff, _renderQuizBuilder, _renderStudentAttempt, _renderStudentResult, _renderSubmissionsPanel, _rerender, addDraftQuestion, afterRender, backToList, cancelQuiz, loadData, openCreateQuiz, openEditQuiz, openStudentResult, publishQuiz, removeDraftQuestion, render, renderStaffView, renderStudentView, resetSessionState, saveQuizForm, selectAnswer, startAttempt, submitAttempt, updateDraftOption, updateDraftQuestion, viewSubmissions
- Forms and validation — <form, max="10", min="0.5", min="1", onchange, onclick, oninput, onsubmit, required

## js/views/digitalLearningLabAssistantView.js

LMS · student workspace and staff navigation · digital-learning · LAB_ASSISTANT

Target src/modules/DigitalLearningLabAssistantView.tsx · MIGRATED AND VERIFIED · React active · see moduleChecks and roles in PHASE_3_3D_VERIFICATION.json

- Services and globals — App, FirebaseService, LearningResourceService, UIService, authService, lucide, notificationService, subjectService
- Database and integrations — collection('learningResources'), fetch, upload, uploaded, uploadedAt
- Handlers and lifecycle — afterRender, deleteResource, fetchData, filterCategory, handleSearch, openEditModal, openUploadModal, render
- Forms and validation — <form, accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.mp4,.png,.jpg,.zip", onchange, onclick, onsubmit, required

## js/views/libraryView.js

Library · ERP · library · STUDENT

Target src/modules/LibraryView.tsx · MIGRATED AND VERIFIED · React active · see moduleChecks and roles in PHASE_3_3D_VERIFICATION.json

- Services and globals — App, LibraryPolicy, LibraryService, authService, lucide, studentService
- Database and integrations — collection('libraryFines'), collection('libraryTransactions'), fetch, setTimeout
- Handlers and lifecycle — afterRender, fetchData, render, retry
- Forms and validation — onclick, required

## js/views/libraryBooksView.js

Library · ERP · library-books · LIBRARIAN

Target src/modules/LibraryBooksView.tsx · MIGRATED AND VERIFIED · React active · see moduleChecks and roles in PHASE_3_3D_VERIFICATION.json

- Services and globals — App, LibraryService, UIService, lucide
- Database and integrations — fetch, setTimeout
- Handlers and lifecycle — afterRender, fetchBooks, filterBooks, openAddBookModal, openAddCopiesModal, render, retry, submitAddBookForm, submitAddCopiesForm
- Forms and validation — <form, max="50", min="1", onclick, onsubmit, required

## js/views/libraryCirculationView.js

Library · ERP · library-circulation · LIBRARIAN

Target src/modules/LibraryCirculationView.tsx · MIGRATED AND VERIFIED · React active · see moduleChecks and roles in PHASE_3_3D_VERIFICATION.json

- Services and globals — App, LibraryPolicy, LibraryService, UIService, lucide
- Database and integrations — fetch, listenToActiveTransactions, setTimeout
- Handlers and lifecycle — afterRender, fetchTransactions, loadAvailableCopies, openIssueModal, openReturnModal, processReissue, processReturn, render, renderTableRows, searchDropdown, submitIssueForm, submitReturnForm
- Forms and validation — <form, onchange, onclick, onsubmit, required

## js/views/libraryPlaceholderViews.js

Library · ERP · library-members, library-reservations, library-fines, library-reports · LIBRARIAN

Target src/modules/LibraryPlaceholderViews.tsx · MIGRATED AND VERIFIED · React active · see moduleChecks and roles in PHASE_3_3D_VERIFICATION.json

- Services and globals — lucide
- Database and integrations — none identified
- Handlers and lifecycle — render
- Forms and validation — none identified

## js/views/librarian/librarySettingsView.js

Library · ERP · library-settings · LIBRARIAN

Target src/modules/LibrarySettingsView.tsx · MIGRATED AND VERIFIED · React active · see moduleChecks and roles in PHASE_3_3D_VERIFICATION.json

- Services and globals — App, LibrarySettingsService, UIService, authService, lucide
- Database and integrations — fetch
- Handlers and lifecycle — afterRender, bindFormEvents, fetchSettings, markDirty, render, resetToDefaults, saveSettings
- Forms and validation — <form, max="10", max="15", min="0", min="1", onclick, onsubmit, required

## js/views/attendanceAssignmentsView.js

INACTIVE AND PRESERVED · no active role or workspace · no replacement. Check original declarations only.

- Services and globals — App, lucide
- Database and integrations — none identified
- Handlers and lifecycle — afterRender, render
- Forms and validation — onclick

## js/views/librarian/libraryDashboardView.js

INACTIVE AND PRESERVED · no active role or workspace · no replacement. Check original declarations only.

- Services and globals — App, LibraryService, lucide
- Database and integrations — fetch
- Handlers and lifecycle — afterRender, fetchData, render
- Forms and validation — onclick

## js/views/librarian/libraryCirculationView.js

INACTIVE AND PRESERVED · no active role or workspace · no replacement. Check original declarations only.

- Services and globals — none identified
- Database and integrations — none identified
- Handlers and lifecycle — render
- Forms and validation — onclick

## js/views/librarian/libraryFinesView.js

INACTIVE AND PRESERVED · no active role or workspace · no replacement. Check original declarations only.

- Services and globals — none identified
- Database and integrations — none identified
- Handlers and lifecycle — render
- Forms and validation — none identified

## js/views/librarian/libraryMembersView.js

INACTIVE AND PRESERVED · no active role or workspace · no replacement. Check original declarations only.

- Services and globals — none identified
- Database and integrations — none identified
- Handlers and lifecycle — render
- Forms and validation — none identified

## js/views/librarian/libraryReservationsView.js

INACTIVE AND PRESERVED · no active role or workspace · no replacement. Check original declarations only.

- Services and globals — none identified
- Database and integrations — none identified
- Handlers and lifecycle — render
- Forms and validation — none identified

## js/views/librarian/libraryReportsView.js

INACTIVE AND PRESERVED · no active role or workspace · no replacement. Check original declarations only.

- Services and globals — none identified
- Database and integrations — none identified
- Handlers and lifecycle — render
- Forms and validation — none identified

## js/views/librarian/libraryLostView.js

INACTIVE AND PRESERVED · no active role or workspace · no replacement. Check original declarations only.

- Services and globals — none identified
- Database and integrations — none identified
- Handlers and lifecycle — render
- Forms and validation — none identified

## Checkpoints

- LibraryPlaceholderViews · four original informational screens ported verbatim to functional TSX. Confirmed all four routes and responsive captures. No new membership, fines, reservations or reports operations.
- LibraryView · converted the student portal with profile fallback, parallel scoped queries, timeout, retry and policy calculations. The first populated student capture differed because the preview transaction test issued and returned a book before capture. Align fixtures in the next comparison.
- LibraryBooksView · React table, pagination, delayed search and portal forms active. Tested required fields, persisted book and two copies.
- LibraryCirculationView · active transactions subscription with cleanup, independent copy selector, issue, reissue and return active. Verified persisted status, due date change and available count restoration.
- LibrarySettingsView · typed settings form, dirty badge, reset and save active. Emulator readback verified save and uncommitted defaults. Initial library run had a missing quiz asset while changing the build entry. Repeat on stable output before acceptance.
- QuizView · list, staff authoring, submissions, attempts and results ported. The original checks the authoritative deadline on rendering and submission. No ticking countdown or auto-submit exists. Retain the service, session reset and lifecycle test API. Strict typecheck passed. Next integrate remaining learning roles, then verify.

- React owns the eight prior library and LMS controllers. The settings access-denied and page-not-found messages were also embedded in router.ts. Both now use RouteMessages.tsx. The old host remains for the inactive attendance assignments entry. Stable library retest passed, including transaction readback and 16 comparison pairs. The prior 404 cleared. Strict checking, 74 outputs and 178 utilities passed. Quiz stabilization and the 35 browser checks passed. Finish LMS interactions, remaining prior regressions, production route audit and the full visual verification.

- DigitalLearningView · ported all sections, pagination, course and semester selection, filters, review, file metadata and dialogs. Verified student lazy course loading, assignment review, staff file selection and cancellation. The isolated Storage test double drove 50% progress and one completed upload on double activation. Verified the assignment due date, persisted file metadata, edit and removal in demo Firestore.
- DigitalLearningLabAssistantView · converted the scoped query, listing, filters, upload and edit forms. Verified the lab role, file selection, cancellation and filter reset. Existing notification call uses five positional arguments against a single-object service. Retained its call shape without changing service behavior.
- QuizView · admin draft, protected author edit and result list, unassigned faculty denial, student selection retained on redraw, one immutable pending submission after double activation. Strengthened session boundaries and restricted compatibility diagnostics to non-draft fields. Verify those changes on the final bundle. Original student visual probe needs the same modal-specific selector as preview.

- Resumed on main 0177eaa. Confirmed all 8 active script replacements, both route messages and all Vite exclusions. Previous 101 checks, 178 utility comparisons, 28 shell and update checks, 41 component cases, both foundation modes, library workflows, loading captures and first LMS interaction pass complete. Continuing isolated ERP checks. Next verify final LMS session guards and targeted comparisons, runtime audit, compatibility inventory and one full screenshot comparison. See module checkpoints.

- Verification checkpoint · catalog, attendance, leave, lab, administration, calendar, exams, marks, scheduling, roster, writes, navigation and file probes passed. Inspected the exported timetable with the seeded Monday 09–10 DEMO101 slot. Original and preview settled and review captures and original collapsed reference complete. Pending targeted visual retry after emulator startup, final LMS and library probes, route audit and pixel comparison.

- Library checkpoints · LibraryView portal, LibraryPlaceholderViews four existing screens, LibraryBooksView catalog and copies, LibraryCirculationView full loan cycle with listener cleanup and LibrarySettingsView save/reset passed on preview. DigitalLearningLabAssistantView selection, DigitalLearningView review and resource operations and QuizView publication, cancellation, deadline, immutable attempt, navigation and logout passed. Assignment metadata matched after settling. Restored quiz form whitespace after 12 labels. Typecheck, build, 74 outputs and scan rechecked. Pending staff builder recapture, route audit and aggregate comparisons.

- Active legacy view audit complete · exact eight inactive response paths, globals, zero render calls, one React host for all 85 role-route visits. Preflight passed including ERP recaptures and exact metadata. Additional settled LMS pairs and final 893-image comparison pending. Retain all source and compatibility paths.


## Final checkpoint

The mappings above supersede the interim notes. All eight implementations have passed their applicable role, workflow and visual checks. No partially migrated or blocked active scripts. SettingsDenied and PageNotFound are in src/modules/RouteMessages.tsx. The latter is a defensive fallback outside normal guarded navigation. Shared lifecycle and resource code is in src/modules/usePage.tsx and LearningPage.tsx.

The 85 route probes found one React content host per visit, eight inactive scripts and no legacy render or afterRender calls. All eight remain INACTIVE AND PRESERVED. Compatibility infrastructure is DEFERRED TO PHASE 3.4. See the [report](PHASE_3_3D_REPORT.md) for residual visual and integration limitations and the changed file inventory. No outstanding Phase 3.3D implementation. Stop before Phase 3.4.
