# CampusOne migration rules

## Phase 4 authorization and stop

The user authorized independent regression verification and corrections of proven migration regressions only. Keep main, original application and baselines, pre-existing defects, data models, rules, backend and application design intact. Use isolated synthetic emulators only. Phase 4 is complete. No Phase 5, cleanup, staging, commit, push or deployment. See [Phase 4 checkpoints](PHASE_4_STATUS.md). Earlier phase boundaries below are historical.

## Phase 3.4 authorization · historical

In-place migration on main is approved through Phase 3.4 only. See [scope and checkpoints](PHASE_3_4_STATUS.md). Supersedes the prior stop and deferral only for verified migration compatibility removal, typed integration and dependency audit. Keep public behavior, authentication, permissions, original sources, configuration, backend, database, CSS, versions, tests and all reference evidence. Isolated loopback tests only. No staging, commits, pushing, deployment, destructive cleanup or further phases.

## Phase 3.3D authorization · historical

```text
# CAMPUSONE — PHASE 3.3D
# LMS, LIBRARY AND REMAINING ACTIVE VIEW MIGRATION

Phase 3.3C has been successfully completed.

PHASE 3.3D IS EXPLICITLY APPROVED IN ITS ENTIRETY.

Continue the existing CampusOne ERP + LMS technology
migration from vanilla JavaScript to React,
TypeScript and Vite.

This is the final individual view migration phase
before integration and compatibility cleanup.

The primary objective is to migrate every remaining
active legacy application view into genuine React
TSX implementations.

Preserve all existing functionality, business logic,
visual appearance and database behaviour.

==================================================
1. RESTORE PROJECT CONTEXT
==================================================

Read the following documentation as required:

- migration-docs/SESSION_HANDOFF.md
- migration-docs/MIGRATION_RULES.md
- migration-docs/MIGRATION_STATUS.md
- migration-docs/MIGRATION_PLAN.md
- migration-docs/UI_MIGRATION_STATUS.md
- migration-docs/SERVICE_MIGRATION_STATUS.md
- migration-docs/ERP_MIGRATION_STATUS.md
- migration-docs/STABILIZATION_REPORT.md
- migration-docs/PHASE_3_3B_REPORT.md
- migration-docs/PHASE_3_3C_REPORT.md
- migration-docs/PHASE_3_3C_VERIFICATION.json

Use the authoritative reference baseline:

migration-docs/baseline-post-stabilization/

Inspect the current working tree.

Preserve every previously completed migration phase
and all existing user changes.

Do not repeat complete architectural analysis.
Do not recreate existing infrastructure.
Do not reinstall dependencies unnecessarily.
Do not repeat previously completed migration work.

==================================================
2. CURRENT APPLICATION STATE
==================================================

Previous phases have successfully migrated:

- React application root
- Application shell
- Login interface
- Authentication and session integration
- Hash-based routing
- Role-based route protection
- ERP/LMS workspace switching
- Firebase integration
- 43 active business services
- 3 shared utilities
- Shared React layouts
- Sidebar and navbar
- Mobile navigation
- Shared modals and notifications
- All five role-specific dashboards
- Student ERP and LMS dashboards
- Dashboard charts
- 30 ERP implementations
- 29 ERP routes
- Shared ERP import dialog

Phase 3.3C reported:

- 30/30 ERP implementations verified
- 101/101 regression checks
- 178/178 utility comparisons
- 9/9 service verification groups
- 28/28 shell and asynchronous checks
- 41/41 shared component checks
- 85/85 role-route combinations
- 893/893 screenshots compared
- 556 byte-identical screenshots
- 129 visual states matching baseline metadata
- TypeScript checking passed
- Production build passed

Remaining legacy inventory:

- 8 active legacy view scripts
- 8 inactive legacy view scripts

Treat these as historical verification results.

Verify actual current implementation independently.

==================================================
3. AUTHORIZED SCOPE
==================================================

Migrate all remaining active legacy view
implementations.

This includes existing functionality such as:

- LMS interfaces
- Course management
- Learning resources
- Study materials
- Assignments
- Assignment submissions
- Quiz management
- Quiz attempts
- Quiz submission history
- LMS assessments
- Library management
- Librarian interfaces
- Book and catalog management
- Book circulation
- Existing LMS and library reports
- Remaining active role-specific screens
- Remaining application views not migrated during
  previous phases

This list is illustrative.

Determine the actual scope using the current source
inventory, route definitions and runtime evidence.

Do not assume all listed modules exist.

Do not introduce missing features.

The target is zero remaining active legacy view
controllers after successful migration, where
technically achievable within the approved scope.

Inactive legacy scripts must remain inactive.

Do not delete inactive scripts.

Do not undertake final compatibility infrastructure
removal during this phase.

That belongs to Phase 3.4.

==================================================
4. GIT AND PROJECT PROTECTION
==================================================

I am intentionally working on the existing main branch.

Working on main is explicitly authorized.

Perform an in-place migration within the existing
project directory.

- Do not create another branch.
- Do not switch branches.
- Do not create another project.
- Do not stage files.
- Do not commit.
- Do not push.
- Do not reset files.
- Do not restore files through Git.
- Do not execute destructive Git operations.
- Do not deploy anything.

Read-only Git inspection is allowed.

Inspect current Git status and current commit.

Preserve all existing committed and uncommitted work.

Preserve:

- Previous React implementations
- Previous TypeScript implementations
- Existing assets
- Existing CSS
- Backend implementations
- Firebase configuration
- Environment files
- Backup directories
- Testing infrastructure
- Migration documentation
- Baseline evidence

Do not prematurely delete original source files.

==================================================
5. ABSOLUTE PRESERVATION RULES
==================================================

This is exclusively a technology migration.

DO NOT:

- Redesign the application.
- Modernize the visual appearance.
- Change existing layouts.
- Modify business requirements.
- Add new features.
- Remove existing features.
- Change calculations.
- Change existing validation behaviour.
- Change academic policies.
- Change assignment deadlines.
- Change quiz deadlines.
- Change grading behaviour.
- Change library policies.
- Change user permissions.
- Modify authentication behaviour.
- Modify authorization behaviour.
- Modify database structures.
- Replace existing persistent data with mock data.
- Introduce placeholder implementations.
- Perform unrelated refactoring.
- Perform unnecessary optimization.
- Fix unrelated existing bugs.
- Introduce unnecessary dependencies.

Preserve all Phase 2.5 and Phase 2.6 stabilization
fixes.

Every application modification must be directly
justified by Phase 3.3D migration requirements.

==================================================
6. STAGE A — REMAINING VIEW INVENTORY
==================================================

Inspect all remaining active and inactive legacy
view implementations.

Reconcile the reported inventory:

- 8 active legacy view scripts
- 8 inactive legacy view scripts

Create:

migration-docs/REMAINING_VIEWS_MIGRATION_STATUS.md

For each remaining implementation, identify:

- Original source filename
- Existing routes
- Existing authorized roles
- Existing workspace
- Existing service dependencies
- Existing direct Firestore operations
- Existing external integrations
- Existing global dependencies
- Existing event handlers
- Existing forms and validation
- Existing lifecycle behaviour
- Existing listener ownership
- Target React implementation
- Migration status
- Runtime integration status
- Verification status

Cross-check script inclusion, dynamic loading,
route registration and actual runtime usage.

Do not rely exclusively on filename counts.

Identify any active view that previous inventories
may have missed.

Classify each implementation as:

- Active LMS implementation
- Active library implementation
- Active remaining application view
- Shared implementation
- Previously migrated
- Inactive and intentionally preserved
- Integration-only dependency
- Blocked

Determine the safest dependency-aware migration order.

Continue directly into implementation.

==================================================
7. MODULE-BY-MODULE MIGRATION
==================================================

Migrate one active view or closely related module
group at a time.

For each implementation:

1. Inspect the complete original implementation.
2. Identify every existing workflow.
3. Identify every interactive element.
4. Identify role-specific functionality.
5. Identify all relevant business services.
6. Identify direct database operations.
7. Identify asynchronous execution requirements.
8. Identify existing validation rules.
9. Identify existing visual states.
10. Convert markup into React TSX.
11. Convert interactions into React handlers.
12. Integrate existing TypeScript business services.
13. Preserve existing data flow.
14. Preserve initialization and cleanup behaviour.
15. Connect the migrated implementation to its route.
16. Verify the React implementation is active.
17. Prevent duplicate legacy controller execution.
18. Run targeted regression tests.
19. Compare original and migrated screenshots.
20. Save a persistent migration checkpoint.

Do not perform uncontrolled bulk conversion.

Do not mark an implementation complete merely
because a React component file exists.

Verify actual route integration and runtime usage.

==================================================
8. VISUAL AND CSS PRESERVATION
==================================================

Preserve the exact existing website appearance.

Preserve:

- Existing layouts
- Existing CSS classes
- Existing element IDs where required
- Existing DOM hierarchy where required
- Colours
- Typography
- Font sizes
- Font weights
- Margins
- Padding
- Borders
- Border radius
- Shadows
- Icons
- Images
- Cards
- Forms
- Buttons
- Tables
- Tabs
- Modals
- Dropdowns
- Filters
- Search controls
- Animations
- Transitions
- Hover effects
- Active states
- Disabled states
- Loading states
- Error states
- Empty states
- Mobile responsiveness
- Tablet responsiveness
- Print layouts
- Existing accessibility attributes

Preserve existing stylesheet files.

Do not introduce Tailwind CSS or another UI framework.

Reuse existing shared React components where the
appearance and behaviour are equivalent.

Avoid unnecessary React wrapper elements.

Do not change labels, terminology, instructions,
button names or existing user-facing messages.

Do not introduce unrelated design improvements.

==================================================
9. LMS AND COURSE INTERFACES
==================================================

Migrate existing LMS interfaces and course-related
views.

Where implemented, preserve:

- Course lists
- Enrolled courses
- Assigned courses
- Subject lists
- Course details
- Course categories
- Learning resource listings
- Existing course filters
- Existing course navigation
- Faculty resource management
- Student resource access
- Existing academic session selection
- Existing semester selection
- Existing subject selection
- Course progress indicators
- Existing resource visibility conditions

Preserve the existing relationship between academic
ERP data and LMS functionality.

Reuse existing TypeScript services.

Do not change:

- Course enrollment rules
- Subject allocation rules
- Faculty assignment rules
- Student eligibility
- Resource access permissions
- Existing course identifiers
- Existing department relationships
- Existing academic relationships

Verify applicable workflows for all authorized roles.

Verify direct navigation, refresh, workspace switching
and repeated navigation.

Do not create course functionality that does not
already exist.

==================================================
10. LEARNING RESOURCES AND FILE MANAGEMENT
==================================================

Migrate existing learning material interfaces.

Preserve existing:

- Resource creation
- Resource editing
- Resource deletion
- Study material uploads
- File selection
- Resource downloads
- Resource links
- Resource metadata
- Existing resource categories
- Existing file previews
- Existing visibility controls
- Existing resource filters
- Existing download behaviour

Preserve:

- Accepted file formats
- File size restrictions
- File naming behaviour
- Storage paths
- Existing metadata fields
- Existing access permissions
- Existing upload progress behaviour
- Existing error handling
- Existing resource ordering

Do not replace the current file storage provider.

Do not modify Firebase Storage rules.

Do not introduce a new upload architecture.

Prevent migration-related duplicate uploads,
duplicate resource records and duplicate deletions.

Use isolated test doubles or a configured local
Storage emulator for automated upload verification.

Do not perform live uploads or deletions.

Mark unavailable live integration verification
as unverified.

==================================================
11. ASSIGNMENT MANAGEMENT
==================================================

Migrate existing assignment interfaces and workflows.

Where implemented, preserve:

- Assignment creation
- Assignment editing
- Assignment deletion
- Assignment publication
- Assignment descriptions
- Assignment attachments
- Assignment deadlines
- Student submissions
- Submission history
- Submission status
- Resubmission policies
- Faculty submission review
- Existing grading functionality
- Existing feedback
- Existing download functionality

Preserve exact existing:

- Submission eligibility
- Deadline calculations
- Date and time interpretation
- Timezone handling
- Late submission behaviour
- Existing file restrictions
- Marks validation
- Maximum marks
- Submission identifiers
- Submission timestamps
- Existing role permissions

Do not introduce new grading policies.

Do not change submission deadlines.

Do not change submission attempt limits.

Ensure React rendering does not trigger assignment
creation or submission automatically.

Prevent duplicate submissions caused by repeated
clicks or component lifecycle changes.

Verify applicable workflows using isolated fixtures.

==================================================
12. QUIZ MANAGEMENT AND ASSESSMENTS
==================================================

Treat quiz and assessment migration as a particularly
sensitive functional migration.

Preserve existing:

- Quiz creation
- Quiz editing
- Quiz publication
- Quiz visibility
- Question lists
- Question types
- Answer options
- Question ordering
- Marks allocation
- Existing negative marking behaviour
- Existing attempt restrictions
- Existing quiz eligibility
- Quiz availability windows
- Quiz deadlines
- Student quiz attempts
- Answer selection
- Existing timer behaviour
- Existing automatic submission behaviour
- Manual submission
- Submission confirmation
- Submission history
- Result visibility
- Existing faculty review functionality

Only preserve functionality actually implemented.

Do not introduce new quiz features.

Do not modify question evaluation algorithms.

Do not change answer evaluation rules.

Do not change backend or Worker responsibility
for quiz submission and grading.

Do not expose protected answer keys in:

- React component props
- Browser-rendered markup
- Client state
- Browser storage
- Console logs
- Test artifacts
- Generated reports

Preserve the current answer-key protection
architecture.

Preserve student submission privacy and existing
authorization boundaries.

Verify using isolated fixtures that:

- Eligible students can access their quizzes.
- Ineligible students retain existing restrictions.
- Students can access their own submission history
  according to the existing rules.
- Students cannot access another student's protected
  submissions.
- Faculty access remains consistent with existing
  authorization.
- Existing deadlines remain enforced.
- Existing grading visibility remains unchanged.

Do not bypass restrictions for testing convenience.

==================================================
13. QUIZ TIMER AND ASYNCHRONOUS BEHAVIOUR
==================================================

If the current implementation contains quiz timers
or timed assessments, preserve their exact semantics.

Inspect existing behaviour before implementation.

Preserve:

- Timer initialization
- Existing timer source of truth
- Remaining-time calculation
- Deadline interpretation
- Existing refresh behaviour
- Existing navigation behaviour
- Existing automatic submission conditions
- Existing timeout behaviour
- Existing answer persistence
- Existing manual submission behaviour

Prevent migration-related:

- Timer restart on React rerender
- Multiple simultaneous timers
- Incorrect countdown speed
- Duplicate automatic submissions
- Duplicate manual submissions
- Stale timers after navigation
- Incorrect submission payloads
- Lost answers during rerender
- State updates after component unmount
- New deadline bypasses

Use controlled clocks and isolated test fixtures
for timer verification where practical.

Do not alter server-side deadline enforcement.

Do not change existing assessment rules.

Do not modify production timestamps or records.

==================================================
14. PRESERVE PREVIOUS QUIZ STABILIZATION
==================================================

Phase 2.6 previously resolved student quiz access
and submission history issues.

Preserve those fixes explicitly.

Preserve existing Firestore query constraints,
authorization behaviour and submission ownership.

The previous reports documented an existing
security-rule limitation involving missing and
inaccessible quiz submissions.

Do not weaken Firestore security rules.

Do not introduce additional access permissions.

Do not conceal genuine authorization errors by
silently treating them as missing records.

Preserve the existing documented behaviour.

Previously documented rendering-loop problems
must not be reintroduced during React migration.

Verify repeated navigation and listener cleanup.

==================================================
15. LIBRARY AND LIBRARIAN INTERFACES
==================================================

Migrate all existing active library-related
interfaces into React and strict TypeScript.

Where implemented, preserve:

- Library dashboard integrations
- Book catalog
- Book search
- Book filtering
- Book categories
- Book details
- Existing book identifiers
- Book creation
- Book editing
- Book deletion
- Student library records
- Faculty library records
- Library membership
- Book issue workflows
- Book return workflows
- Book renewal workflows
- Reservation workflows
- Due dates
- Overdue records
- Fine calculations
- Existing library reports
- Library notifications
- Existing barcode or QR interactions

Do not invent missing functionality.

Preserve all existing:

- Library policies
- Issue limits
- Renewal limits
- Loan duration
- Due date calculations
- Fine calculations
- Fine rounding behaviour
- Availability status
- Inventory quantities
- Borrower relationships
- Existing authorization conditions
- Existing transaction boundaries

Do not modify library business services
unnecessarily.

Preserve existing atomic operations and Firestore
transaction behaviour.

Prevent migration-related:

- Duplicate book issues
- Duplicate returns
- Duplicate inventory updates
- Incorrect availability counts
- Incorrect borrower assignments
- Duplicate fines
- Lost transaction updates

Verify applicable workflows using isolated local
emulator fixtures.

Do not modify production library records.

==================================================
16. REMAINING ACTIVE APPLICATION VIEWS
==================================================

Inspect every remaining active legacy view that
does not fall directly under LMS or library.

If it is part of the currently functioning
application, migrate it into React and TypeScript
within this phase.

Preserve:

- Existing public interfaces
- Existing route semantics
- Existing role-specific behaviour
- Existing data access
- Existing interactions
- Existing visual appearance
- Existing navigation
- Existing initialization sequence
- Existing cleanup behaviour

Do not migrate unrelated backend implementations.

Do not activate previously inactive features.

Do not interpret an inactive or archived script
as an instruction to enable its functionality.

If an implementation cannot be safely migrated,
document its exact dependencies and blocker.

Continue with other independent views.

==================================================
17. FORMS, TABLES AND INTERACTIONS
==================================================

Convert existing interactions into React-compatible
event handlers and state management.

Preserve:

- Form structure
- Input names
- Input types
- Default values
- Required fields
- Native validation
- Existing custom validation
- Validation messages
- Conditional fields
- Dependent dropdowns
- File inputs
- Date inputs
- Search functionality
- Filtering
- Pagination
- Sorting
- Record selection
- Bulk actions
- Confirmation dialogs
- Submission workflows
- Existing keyboard behaviour
- Existing input composition behaviour
- Existing unsaved form state behaviour

Reuse shared React implementations from Phase 3.3B
where appropriate.

Prevent:

- Duplicate submissions
- Unintended page reloads
- Lost form values
- Unexpected field resets
- Duplicate database operations
- Stale validation state
- React controlled/uncontrolled warnings
- Unnecessary component remounting

Preserve existing data representations, including
differences between zero, empty strings, false,
null and undefined.

==================================================
18. GENUINE REACT AND TYPESCRIPT MIGRATION
==================================================

Every migrated application view must use genuine
React TSX implementations.

Do not classify the following as complete migration:

- Wrapping legacy JavaScript controllers inside React.
- Rendering complete original views through innerHTML.
- Rendering complete legacy HTML strings using
  dangerouslySetInnerHTML.
- Renaming JavaScript files to TSX.
- Leaving original inline JavaScript event attributes
  in newly migrated React markup.
- Delegating full rendering to original controllers.
- Creating TypeScript interfaces without migrating
  the actual implementation.

Use:

- React functional components
- Strict TypeScript
- Typed component props
- Existing React application shell
- Existing React shared components
- Existing TypeScript business services
- Appropriate hooks
- Explicit event handlers
- Stable component identities
- Proper effect cleanup
- Accurate data interfaces
- Typed asynchronous operations

Avoid:

- Widespread any
- @ts-ignore
- @ts-nocheck
- Unsafe type assertions
- Disabling TypeScript checks
- New unnecessary dependencies
- Excessive abstractions
- Duplicate business logic
- Competing implementations
- Unnecessary global state

Do not disable React development safeguards to
hide lifecycle problems.

Previously established temporary compatibility
bridges may remain where genuinely needed until
Phase 3.4.

==================================================
19. DATABASE OPERATION PRESERVATION
==================================================

Reuse the existing migrated TypeScript services.

Preserve Firebase 10.8.1 Compat integration.

Faithfully migrate any remaining direct Firestore
operations embedded in active legacy views.

Preserve exact existing:

- Collection names
- Document paths
- Document IDs
- Field names
- Existing data types
- Query conditions
- Query filters
- Query ordering
- Query limits
- Pagination cursors
- Batch writes
- Transactions
- Atomic operations
- Timestamp behaviour
- Server timestamps
- Merge behaviour
- Update semantics
- Document references
- Existing authorization constraints
- Subscription behaviour

Do not introduce new database structures.

Do not change existing database relationships.

Do not introduce PostgreSQL, Prisma, Supabase
or another database system.

Prevent migration-related:

- Duplicate database queries
- Duplicate data writes
- Duplicate snapshot subscriptions
- Duplicate document creation
- Duplicate transactions
- Unnecessary repeated fetching
- Infinite rendering loops
- Stale asynchronous callbacks
- Cross-account data exposure
- Stale state after logout

Ensure listener cleanup during navigation and
component unmounting.

Never initiate unintended database writes from
React rendering.

==================================================
20. BACKEND AND PRODUCTION PROTECTION
==================================================

Do not modify:

- Firebase project configuration
- Firestore security rules
- Firestore indexes
- Firebase Storage rules
- Authentication providers
- Cloud Functions
- Cloudflare Worker implementation
- Backend APIs
- Environment files
- Production credentials

All automated verification must use isolated
Firebase emulators, isolated fixtures or test doubles.

Verify isolation before executing workflows.

Prevent live:

- Authentication operations
- Firestore operations
- Database writes
- File uploads
- File deletions
- Worker submissions
- Quiz submissions
- Assignment submissions
- Library transactions
- Account provisioning
- Notifications
- External service operations

Do not deploy anything.

Do not start ngrok or another public tunnel.

Preserve existing ngrok compatibility.

If a workflow cannot be safely isolated, mark
the affected verification as unverified.

Continue remaining independent migration work.

==================================================
21. MODULE-LEVEL REGRESSION TESTING
==================================================

For each migrated view, verify applicable:

- Initial rendering
- All authorized role interfaces
- Existing permission restrictions
- Direct URL navigation
- Browser refresh
- Browser back and forward navigation
- Workspace switching
- Search
- Filtering
- Sorting
- Pagination
- Existing form validation
- Modal opening and closing
- Record creation
- Record editing
- Record deletion
- Cancellation behaviour
- Submission behaviour
- Existing calculations
- Database persistence
- Repeated submissions
- Loading states
- Empty states
- Error states
- Permission failures
- File interactions
- Existing exports
- Repeated navigation
- Listener registration and cleanup
- Logout and account switching

Use deterministic isolated fixtures.

Verify actual stored data and database operation
counts where applicable.

Add meaningful regression tests for newly migrated
LMS and library workflows.

Ensure tests exercise the actual migrated React
implementations.

Do not weaken original test assertions.

Do not silently skip failed tests.

Fix migration-introduced regressions before declaring
the affected implementation verified.

==================================================
22. COMPLETE REGRESSION VERIFICATION
==================================================

Preserve all previously established automated tests:

- 101 regression checks
- 178 utility equivalence checks
- 9 service verification groups
- 28 shell and asynchronous checks
- 41 shared component checks
- All Phase 3.3C ERP regression tests

Discover the actual complete existing test inventory.

Execute targeted tests after individual modules.

Do not repeatedly execute expensive full regression
suites after every file modification.

Before completing Phase 3.3D:

- Run npm run typecheck.
- Run npm run build.
- Verify npm run dev.
- Verify npm run preview.
- Execute applicable previous regression suites.
- Execute all new LMS regression tests.
- Execute all new library regression tests.
- Verify all five dashboards.
- Verify all 30 previously migrated ERP implementations
  through their applicable regression coverage.
- Verify login and logout.
- Verify session restoration.
- Verify account switching.
- Verify ERP/LMS switching.
- Verify protected routes.
- Verify all 85 established role-route combinations.
- Verify migrated LMS workflows.
- Verify migrated library workflows.
- Check React warnings.
- Check browser console errors.
- Check missing assets.
- Check duplicate Firebase operations.
- Check listener cleanup.
- Check production build resource integrity.

Report unavailable tests separately.

Do not count skipped tests as passing.

==================================================
23. VISUAL REGRESSION TESTING
==================================================

Use the existing original visual reference:

migration-docs/baseline-post-stabilization/

The Phase 3.3C verification reported:

- 893 screenshots compared
- 556 byte-identical screenshots
- 129 states matching baseline metadata
- Some remaining pixel differences

Preserve these historical results.

Use previous Phase 3.3C verification evidence as
an additional comparison reference.

Do not assume every previously identified visual
difference has been resolved.

For every migrated view, compare applicable:

- Original page layout
- LMS course interfaces
- Resource listings
- Assignment interfaces
- Quiz attempt screens
- Quiz history
- Timer displays
- Result displays
- Library catalog
- Library transaction interfaces
- Tables
- Forms
- Modals
- Loading states
- Empty states
- Validation messages
- Existing responsive layouts

Use all seven established viewport sizes where
applicable.

Preserve consistent browser settings, fixtures
and screenshot conditions.

Account for legitimate dynamic differences involving:

- Dates
- Timestamps
- Countdown timers
- Record ordering
- Transition timing
- Asynchronous loading
- Dynamic content

Wait for relevant transitions to settle before
comparing static interface states.

Use controlled test clocks where appropriate.

Investigate meaningful differences.

Do not hide differences through broad masking,
excessive thresholds or replacing reference images.

Do not overwrite original baseline screenshots.

Perform targeted comparisons during implementation.

At final verification, perform the complete applicable
893-screenshot comparison once.

Store new verification evidence separately.

Report:

- Total screenshots compared
- Byte-identical screenshots
- Known dynamic differences
- Newly introduced differences
- Confirmed regressions
- Corrected regressions
- Remaining unexplained differences
- Untested states

Matching screenshot metadata alone must not be
treated as proof of visual equivalence.

==================================================
24. ACTIVE LEGACY VIEW ELIMINATION AUDIT
==================================================

This is a major acceptance criterion of Phase 3.3D.

After migrating all identified active interfaces,
perform a comprehensive runtime inventory.

Inspect:

- Application entry points
- Route registration
- Dynamic script loading
- Static script references
- Legacy view registries
- Global view objects
- Existing render() calls
- Existing afterRender() calls
- Legacy view host usage
- Dynamic HTML rendering
- Existing inline event handlers
- Runtime loaded JavaScript assets
- Production build output

Determine whether any active application screen
still depends on legacy view rendering.

Verify every migrated route renders through an actual
React TSX implementation.

Classify remaining JavaScript implementations as:

- Inactive legacy source
- Original source retained for reference
- Temporary compatibility infrastructure
- Existing third-party library
- Service worker
- Backend implementation
- Testing utility
- Required integration
- Remaining active legacy view
- Blocked migration

The desired result is zero active legacy view
controllers.

Do not artificially achieve this by:

- Disabling existing routes
- Removing existing features
- Renaming legacy files
- Hiding legacy scripts from the inventory
- Wrapping full legacy views in React
- Excluding failing routes from verification

If any active legacy view remains, identify its
exact implementation, scope and blocker.

Do not falsely declare complete frontend migration.

Do not perform final compatibility cleanup yet.

==================================================
25. PRESERVE EXISTING LIMITATIONS
==================================================

Previous phases reported existing limitations:

- Exam-result creation service failure
- Faculty department selection limitation
- Existing asynchronous exam-result handling issues
- Immediate logout interrupting pending reads
- Previously documented permission limitations
- Unverified live integrations
- Existing unrelated mock catalogs
- Legacy findings confined to backup files

Do not perform unrelated fixes during this phase.

Preserve the distinction between:

- Pre-existing application defects
- Migration-introduced regressions
- Unverified functionality
- External integration limitations

Do not worsen existing issues.

Fix migration-introduced regressions.

Document unrelated findings for later review.

Do not introduce additional stabilization phases.

==================================================
26. PREPARE FOR PHASE 3.4
==================================================

Once remaining active application views have been
migrated, prepare a compatibility dependency inventory.

Create:

migration-docs/COMPATIBILITY_INVENTORY.md

Identify:

- Remaining global window objects
- Temporary TypeScript compatibility bridges
- Remaining legacy view host dependencies
- Global modal invocation contracts
- Global notification invocation contracts
- Existing compatibility adapters
- Remaining original script dependencies
- Remaining direct DOM manipulation
- Existing CDN integrations
- Existing third-party library dependencies
- Existing external integration dependencies
- Files potentially eligible for future removal

For each item, record:

- Current purpose
- Active callers
- Runtime dependency
- Whether removal appears safe
- Required verification before removal
- Recommended Phase 3.4 treatment

Do not remove infrastructure solely because no
obvious static references were found.

Do not remove inactive legacy source files.

Do not begin Phase 3.4 implementation.

This stage is documentation and preparation only.

==================================================
27. CHECKPOINT AND INTERRUPTION RECOVERY
==================================================

CRITICAL REQUIREMENT:

This phase may span multiple Codex usage windows
and multiple conversations.

Maintain persistent implementation checkpoints.

Update:

- migration-docs/REMAINING_VIEWS_MIGRATION_STATUS.md
- migration-docs/UI_MIGRATION_STATUS.md
- migration-docs/MIGRATION_STATUS.md
- migration-docs/SESSION_HANDOFF.md

Create a checkpoint:

- After completing remaining view inventory.
- After completing each individual active script.
- After completing each substantial submodule.
- After completing complex quiz interactions.
- After completing timer and submission logic.
- After completing library transaction workflows.
- After meaningful verification batches.
- Before beginning another major implementation.
- After completing the active legacy view audit.

For every checkpoint record:

- Current implementation stage
- Current module
- Original filename
- Migrated filename
- Completed functionality
- Modified files
- Created files
- Runtime integration status
- Completed verification
- Pending verification
- Partially implemented functionality
- Remaining dependencies
- Known discrepancies
- Exact next implementation steps

Use accurate status categories:

- NOT STARTED
- IN PROGRESS
- PARTIALLY MIGRATED
- MIGRATED BUT UNVERIFIED
- MIGRATED AND VERIFIED
- BLOCKED
- INACTIVE AND PRESERVED
- DEFERRED TO PHASE 3.4

Keep checkpoints sufficiently frequent.

Ensure implementation changes are saved directly
to project files.

Keep the application runnable at meaningful
checkpoints wherever practical.

Do not rely on receiving advance warning before
usage exhaustion.

Ensure a fresh Codex conversation can recover
unfinished implementation from the working tree
and migration documentation.

These checkpoints are progress records.

Do not stop for approval after each checkpoint.

==================================================
28. CONTEXT AND USAGE EFFICIENCY
==================================================

Work efficiently without sacrificing migration
quality or verification accuracy.

Avoid:

- Repeated full-project analysis
- Repeated reading of unchanged documentation
- Excessive terminal output
- Unnecessary file generation
- Repeated dependency installation
- Printing entire source files unnecessarily
- Repeated full screenshot generation
- Repeating successfully completed work
- Duplicate documentation
- Excessive progress explanations

Use targeted source inspection.

Use concise terminal output.

Keep detailed implementation evidence inside
migration documentation.

Preserve all original requirements during context
compaction.

If resuming an interrupted session, reconcile actual
implementation before repeating work.

==================================================
29. FINAL COMPLETENESS VERIFICATION
==================================================

Before declaring Phase 3.3D complete:

- Account for all eight previously active legacy scripts.
- Account for all eight previously inactive scripts.
- Verify every active LMS route.
- Verify every active library route.
- Verify every other remaining active application view.
- Verify every migrated route uses genuine React.
- Verify original controllers are not executing
  alongside their migrated replacements.
- Verify no active application route was removed.
- Verify all previously migrated ERP functionality
  remains available.
- Verify all five existing application roles.
- Verify existing workspace switching.
- Verify existing permission boundaries.
- Verify database operation equivalence.
- Verify previous TypeScript services remain active.
- Verify existing CSS remains preserved.
- Verify backend resources remain unchanged.
- Verify no unintended production operations occurred.
- Verify active legacy dependencies are accurately
  documented.

Do not calculate completion solely using file counts.

Do not claim completion based solely on compilation,
production builds or screenshot comparisons.

==================================================
30. FINAL DELIVERABLES
==================================================

Create:

migration-docs/PHASE_3_3D_REPORT.md

Create machine-readable verification evidence:

migration-docs/PHASE_3_3D_VERIFICATION.json

Complete:

migration-docs/REMAINING_VIEWS_MIGRATION_STATUS.md
migration-docs/COMPATIBILITY_INVENTORY.md

Include:

- Total remaining application views discovered
- Total LMS implementations migrated
- Total library implementations migrated
- Total other remaining views migrated
- Total implementations verified
- Partially migrated implementations
- Remaining active legacy view scripts
- Remaining inactive legacy scripts
- Original-to-migrated file mappings
- Active React route inventory
- Remaining compatibility mechanisms
- Existing database operation verification
- Quiz functionality verification
- Assignment functionality verification
- Library transaction verification
- File handling verification
- Role permission verification
- TypeScript checking results
- Production build results
- Existing automated regression results
- Newly introduced regression results
- Role-route verification results
- Visual comparison results
- Remaining discrepancies
- Known limitations
- Unverified functionality
- Files created and modified
- Readiness for Phase 3.4

Provide an explicit answer to:

Does any active application screen still depend
on legacy JavaScript view rendering?

Support the answer with source and runtime evidence.

Review Git diff and untracked files.

Report unexpected modifications to protected files.

Update all migration tracking and handoff documents.

Provide a concise final completion summary.

==================================================
31. EXECUTION AUTHORITY
==================================================

PHASE 3.3D IS FULLY AUTHORIZED.

Begin implementation immediately after restoring
the required context.

Continue autonomously through all remaining
authorized active view implementations.

Do not ask for approval after each file.

Do not ask for approval after each module.

Do not stop after completing the inventory.

Do not stop after migrating a sample LMS view.

Do not stop after completing quiz interfaces.

Do not stop after completing library interfaces.

Continue until the entire approved scope has been
implemented and verified or a genuine blocker
prevents further progress.

If an individual implementation is blocked, continue
independent migration work.

Only request my intervention when:

- Existing functionality must change.
- An intentional visual change becomes necessary.
- Existing business rules must change.
- Backend modification becomes necessary.
- Database schema modification becomes necessary.
- Security-rule modification becomes necessary.
- A destructive operation requires authorization.
- A genuine technical decision cannot be resolved
  from the existing source implementation.

Do not introduce additional migration phases.

Do not begin Phase 3.4 implementation.
Do not remove final compatibility infrastructure.
Do not perform destructive legacy cleanup.

DO NOT COMMIT.
DO NOT PUSH.
DO NOT DEPLOY.

STOP AFTER PHASE 3.3D.
```


## Phase 3.3C authorization

The user authorized the complete ERP migration and verification on main. The latest resume request preserves earlier implementation, checkpoint and isolation requirements. Stop after 3.3C. The earlier phase-specific stopping points below are historical.

```text
# CAMPUSONE — PHASE 3.3C
# COMPLETE ERP MODULE MIGRATION TO REACT + TYPESCRIPT

Phase 3.3B has been successfully completed.

PHASE 3.3C IS EXPLICITLY APPROVED IN ITS ENTIRETY.

Continue the existing CampusOne ERP + LMS migration
from vanilla JavaScript to React + TypeScript + Vite.

This phase focuses on migrating individual ERP
application modules, their interfaces, interactions,
forms, workflows and view-level logic into genuine
React TSX implementations.

Preserving existing functionality, business logic,
data integrity and visual appearance is mandatory.

==================================================
1. RESTORE PROJECT CONTEXT
==================================================

Read the following documentation as required:

- migration-docs/SESSION_HANDOFF.md
- migration-docs/MIGRATION_RULES.md
- migration-docs/MIGRATION_STATUS.md
- migration-docs/MIGRATION_PLAN.md
- migration-docs/UI_MIGRATION_STATUS.md
- migration-docs/SERVICE_MIGRATION_STATUS.md
- migration-docs/STABILIZATION_REPORT.md
- migration-docs/PHASE_3_3A_REPORT.md
- migration-docs/PHASE_3_3B_REPORT.md
- migration-docs/PHASE_3_3B_VERIFICATION.json

Use the authoritative visual and functional baseline:

migration-docs/baseline-post-stabilization/

Inspect the existing working tree.

Preserve all previously completed implementations,
including any unstaged and uncommitted changes.

Do not recreate existing infrastructure.
Do not repeat complete architectural analysis.
Do not reinstall dependencies unnecessarily.
Do not repeat completed migration work.

==================================================
2. CURRENT VERIFIED APPLICATION STATE
==================================================

Previously completed implementations include:

- React application root
- React application shell
- React login interface
- TypeScript routing and route protection
- Authentication and session management
- Firebase integration
- ERP/LMS workspace switching
- 43 migrated active business services
- 3 migrated shared utilities
- Shared React layouts
- Sidebar and navbar
- Mobile navigation
- Shared modals and confirmations
- Toasts and notifications
- All five role-specific dashboards
- Student ERP and LMS dashboards
- Dashboard charts
- Legacy view compatibility infrastructure

Phase 3.3B reported:

- 101/101 existing regression checks
- 178/178 utility equivalence checks
- 9/9 service verification groups
- 28/28 shell and asynchronous checks
- 41/41 shared component checks
- 85/85 role-route combinations
- 893/893 baseline screenshots compared
- 607 byte-identical screenshots
- 7/7 identical login screenshots
- TypeScript checking passed
- Production build passed

Remaining legacy view inventory:

- 38 active legacy view scripts
- 8 inactive legacy view scripts

Treat these as previous verification results.

Verify the current implementation independently.

Preserve all previously migrated components and
successful stabilization fixes.

==================================================
3. AUTHORIZED SCOPE
==================================================

Migrate individual existing ERP modules to genuine
React and strict TypeScript implementations.

The scope includes existing ERP functionality such as:

- Student management
- Faculty management
- User administration
- Academic management
- Department management
- Class management
- Subject management
- Academic session management
- Academic promotion workflows
- Attendance management
- Attendance records and summaries
- Timetable management
- Faculty scheduling
- Examination management
- Examination eligibility
- Results and grading
- Faculty leave management
- Leave approval workflows
- Administrative workflows
- Student records
- Faculty records
- ERP-specific profile interfaces
- ERP-specific settings
- ERP-specific notifications
- ERP reports and analytics
- Fees and financial modules where implemented
- ERP imports and exports
- All other existing ERP-specific screens

This list is illustrative.

Determine the actual module inventory from existing
source files, routes and application behaviour.

Do not invent functionality that does not exist.

Do not create missing ERP modules.

OUTSIDE THIS PHASE:

- Individual LMS-specific modules
- Course and learning resource interfaces
- Assignment interfaces
- Quiz interfaces
- Library-specific modules
- Remaining unrelated legacy screens
- Database migration
- Backend modernization
- Application redesign
- New feature development
- Final removal of legacy infrastructure

These belong to later authorized phases.

If an implementation is shared between ERP and LMS,
migrate only the portion necessary for this phase
while preserving compatibility with remaining views.

==================================================
4. GIT AND FILE PROTECTION
==================================================

I am intentionally working on the existing main branch.

Working on main is explicitly authorized.

Perform an in-place migration within the existing
project root.

- Do not create another Git branch.
- Do not switch branches.
- Do not create a duplicate project.
- Do not stage files.
- Do not commit.
- Do not push.
- Do not reset or restore files.
- Do not execute destructive Git commands.
- Do not deploy anything.
- Do not expose the application publicly.

Read-only Git inspection is permitted.

Inspect Git status and current commit before
implementation.

Preserve all previous unstaged changes.

Do not overwrite unrelated user changes.

Preserve:

- Existing React components
- Existing TypeScript services
- Existing utility implementations
- Existing CSS
- Firebase configuration
- Backend implementations
- Testing infrastructure
- Original baseline evidence
- Migration documentation
- Backup directories
- Environment files

Do not prematurely delete original ERP source files.

==================================================
5. ABSOLUTE PRESERVATION REQUIREMENTS
==================================================

This is exclusively a technology migration.

DO NOT:

- Redesign any application screen.
- Introduce new ERP features.
- Remove existing ERP functionality.
- Modify business requirements.
- Modify existing calculations.
- Change existing validation rules.
- Change academic policies.
- Change attendance policies.
- Change leave policies.
- Change examination eligibility conditions.
- Change financial calculations.
- Change user permissions.
- Change authorization behaviour.
- Change existing workflows.
- Replace actual data with mock data.
- Introduce placeholder implementations.
- Perform unrelated optimization.
- Perform unrelated refactoring.
- Fix unrelated legacy bugs.
- Add unnecessary dependencies.
- Change user-facing terminology.

Preserve all previously stabilized functionality.

Every modification must be directly justified by
the migration requirements.

==================================================
6. STAGE A — ERP MODULE INVENTORY
==================================================

Inspect all remaining active and inactive legacy
view scripts.

Reconcile the current inventory with the reported:

- 38 active legacy scripts
- 8 inactive legacy scripts

Classify each remaining implementation as:

- ERP — Phase 3.3C
- LMS — Phase 3.3D
- Library — Phase 3.3D
- Shared implementation
- Previously migrated implementation
- Inactive and preserved
- Remaining integration — Phase 3.4

Create:

migration-docs/ERP_MIGRATION_STATUS.md

For each ERP module, identify:

- Original source file
- Target React component
- Existing route
- Authorized user roles
- Existing business services
- Direct Firestore operations
- Forms and validation logic
- Tables and filtering behaviour
- Existing calculations
- Event handlers
- Modal interactions
- Export functionality
- Real-time subscriptions
- External integrations
- Existing test coverage
- Migration status
- Runtime integration status
- Verification status

Determine an implementation sequence based on
actual service and module dependencies.

Do not spend excessive time repeating previous
analysis.

Continue directly into migration.

==================================================
7. MODULE-BY-MODULE IMPLEMENTATION METHOD
==================================================

Migrate one individual ERP module or closely related
module group at a time.

For every module:

1. Inspect the complete original implementation.
2. Identify all existing user workflows.
3. Identify every interactive element.
4. Identify role-specific behaviour.
5. Identify all existing business logic.
6. Identify services and Firestore operations.
7. Identify asynchronous execution requirements.
8. Identify all validation conditions.
9. Identify all visual states.
10. Convert markup into React TSX.
11. Convert event handling into React handlers.
12. Integrate existing TypeScript business services.
13. Preserve existing data flow.
14. Preserve initialization and cleanup behaviour.
15. Connect the React implementation to its route.
16. Verify the migrated implementation is active.
17. Execute targeted regression tests.
18. Perform visual comparison.
19. Update migration documentation.
20. Continue to the next module.

Do not migrate all modules through one uncontrolled
bulk conversion.

Do not mark a module complete until its actual
implementation is integrated.

If a module cannot be completely verified, record
its exact verification limitations.

==================================================
8. VISUAL AND CSS PRESERVATION
==================================================

Preserve the original application appearance with
the highest achievable visual equivalence.

Preserve existing:

- Page layouts
- Existing dashboard surroundings
- Content positioning
- CSS classes
- Element IDs
- DOM hierarchy where required
- Colours
- Typography
- Font weights
- Font sizes
- Margins
- Padding
- Borders
- Border radius
- Shadows
- Backgrounds
- Icons
- Images
- Buttons
- Tables
- Forms
- Cards
- Modals
- Tabs
- Filters
- Dropdowns
- Search controls
- Animations
- Hover effects
- Active states
- Disabled states
- Responsive breakpoints
- Mobile behaviour
- Tablet behaviour
- Print layouts
- Existing accessibility attributes

Do not replace existing CSS.

Do not introduce Tailwind CSS or another UI framework.

Reuse the shared React components migrated during
Phase 3.3B wherever their behaviour and appearance
match the original implementation.

Do not force different interfaces into a single
generic design.

Avoid unnecessary DOM wrapper elements.

Do not change existing user-facing text, labels,
messages or button names.

==================================================
9. STUDENT, FACULTY AND USER MANAGEMENT
==================================================

Migrate existing user management interfaces while
preserving every original workflow.

Where implemented, preserve:

- Student registration
- Faculty registration
- User creation
- User editing
- User deletion
- User activation and deactivation
- Role assignment
- Student enrollment identifiers
- Faculty identifiers
- Department assignment
- Class assignment
- Subject allocation
- Search
- Sorting
- Filtering
- Pagination
- Bulk imports
- Spreadsheet validation
- Existing profile management
- Existing password workflows
- Existing confirmation dialogs

Preserve user provisioning behaviour.

Reuse existing TypeScript services.

Do not introduce new account creation methods.

Do not change existing account lifecycle rules.

Do not change Firebase Authentication providers.

Ensure repeated submissions do not introduce
duplicate accounts or database records.

Verify cancellation and validation behaviour.

All account-creation testing must use isolated
authentication environments.

==================================================
10. ACADEMIC MANAGEMENT
==================================================

Migrate academic management interfaces, including
existing implementations for:

- Departments
- Classes
- Subjects
- Academic sessions
- Semesters
- Student-class relationships
- Faculty-subject relationships
- Academic assignments
- Promotion workflows
- Existing academic configuration

Preserve all existing relationships, identifiers
and persistence behaviour.

Preserve all Phase 2.6 academic persistence fixes.

Verify applicable operations using isolated test data:

- Creating records
- Editing records
- Deleting records
- Assigning existing records
- Filtering academic data
- Refreshing the application
- Logging out and logging in again
- Navigating away and returning

Confirm that persistent data remains consistent.

Do not reintroduce mock data fallbacks where real
persistence was previously established.

Preserve previously documented unrelated mock
catalog behaviour.

Do not enable previously disabled automatic academic
promotion or background processes.

==================================================
11. ATTENDANCE MANAGEMENT
==================================================

Migrate existing attendance-related interfaces.

Preserve all existing applicable functionality:

- Student attendance views
- Faculty attendance views
- Attendance marking
- Attendance editing
- Attendance submission
- Attendance history
- Subject-wise attendance
- Date-wise attendance
- Attendance calculations
- Attendance percentages
- Attendance filtering
- Attendance summaries
- Attendance eligibility indicators
- Existing QR-based attendance interactions
- Existing reporting functionality

Reuse the existing TypeScript attendance calculator
and QR generator where applicable.

Preserve exact calculation inputs and outputs.

Do not change:

- Attendance thresholds
- Percentage formulas
- Rounding rules
- Present and absent definitions
- Existing attendance categories
- Date and timezone interpretation
- Attendance submission restrictions
- Existing permissions

Preserve previously resolved student attendance
access behaviour.

Verify that repeated rendering or navigation cannot
cause duplicate attendance submissions.

Test applicable edge cases including:

- No attendance records
- Empty class lists
- Existing attendance records
- Repeated submission attempts
- Existing permission restrictions
- Date and subject changes

Use isolated Firebase emulator data.

==================================================
12. TIMETABLE AND SCHEDULING
==================================================

Migrate existing timetable and scheduling interfaces.

Preserve existing:

- Timetable layouts
- Weekly and daily views
- Time slots
- Subject assignments
- Faculty assignments
- Classroom assignments
- Existing scheduling restrictions
- Conflict detection
- Timetable exceptions
- Existing substitutions
- Existing date and weekday calculations
- Existing filters
- Existing print functionality

Do not modify scheduling algorithms.

Do not change existing conflict detection rules.

Do not change time formats or timezone handling.

Verify applicable creation, editing, deletion,
navigation and conflict scenarios using isolated data.

==================================================
13. EXAMINATIONS, RESULTS AND GRADING
==================================================

Migrate existing ERP examination and result interfaces.

Distinguish ERP examination functionality from
LMS-specific quiz functionality.

Preserve existing:

- Examination scheduling
- Examination eligibility
- Examination registration
- Marks entry
- Result publication
- Grade calculation
- Marks validation
- Subject-wise results
- Semester-wise results
- Existing academic performance calculations
- Existing examination deadlines
- Existing result downloads
- Existing report cards

Do not change:

- Marks distribution
- Passing criteria
- Grade boundaries
- GPA or CGPA formulas
- Weightage calculations
- Eligibility conditions
- Result visibility rules
- Rounding and precision
- Deadline enforcement

Preserve existing authorization boundaries.

The previous migration report documented pre-existing
exam-result asynchronous handling limitations.

Do not perform unrelated corrections to these issues.

Ensure the migration does not introduce additional
asynchronous failures or worsen existing behaviour.

Document any differences accurately.

==================================================
14. FACULTY LEAVE MANAGEMENT
==================================================

Migrate existing leave management interfaces.

Preserve existing:

- Leave applications
- Leave types
- Leave balances
- Eligibility conditions
- Date selection
- Leave duration calculations
- Approval workflows
- Rejection workflows
- Cancellation workflows
- Leave history
- Existing status indicators
- Existing notifications
- Role-specific approval permissions

Preserve Phase 2.6 missing-balance handling.

Do not assign arbitrary leave balances.

Do not modify leave entitlements or policies.

Do not change approval responsibilities.

Do not bypass authorization restrictions.

Preserve the existing behaviour for newly provisioned
faculty accounts.

Verify relevant transitions and permissions using
isolated emulator fixtures.

Prevent duplicate leave applications and duplicate
approval actions caused by React lifecycle changes.

==================================================
15. ADMINISTRATION AND FINANCIAL MODULES
==================================================

Migrate remaining existing ERP administrative
interfaces.

Where implemented, include:

- Administrative settings
- Existing institutional configuration
- Academic administration
- Fee management
- Payment records
- Outstanding balances
- Existing receipts
- Financial summaries
- Existing administrative reports
- Other ERP-specific management utilities

Preserve exact existing:

- Financial calculations
- Currency formatting
- Decimal precision
- Discounts
- Payment status
- Outstanding balance calculations
- Receipt identifiers
- Existing transaction workflows
- Existing authorization requirements

Do not introduce new payment integrations.

Do not execute live financial transactions.

Do not perform live payment-provider operations.

Use isolated test doubles for external financial
integrations.

If an ERP function does not exist in the original
application, do not create it.

==================================================
16. FORMS AND INTERACTIVE CONTROLS
==================================================

Convert existing ERP form interactions into genuine
React implementations.

Preserve:

- Form structure
- Input types
- Input names
- Default values
- Placeholder text
- Required fields
- Native validation
- Custom validation
- Existing validation messages
- Conditional fields
- Dependent dropdowns
- Checkbox behaviour
- Radio button behaviour
- Date inputs
- File inputs
- Existing autocomplete behaviour
- Form submission behaviour
- Reset behaviour
- Cancellation behaviour
- Unsaved form state behaviour
- Existing keyboard interactions
- Focus behaviour
- Existing disabled states

Preserve the difference between:

- Empty values
- Null values
- Undefined values
- Numeric zero
- Boolean false
- String representations of numbers

Do not introduce unintended type coercion.

Prevent migration-related:

- Duplicate form submissions
- Accidental page reloads
- Lost input values
- Stale validation messages
- Incorrect field resets
- Controlled/uncontrolled input warnings
- Submission of stale state
- Duplicate database writes

Preserve existing submission and error recovery
workflows.

==================================================
17. TABLES, SEARCH AND FILTERING
==================================================

Migrate existing ERP tables into React TSX.

Reuse existing shared React table infrastructure
where appropriate.

Preserve:

- Column ordering
- Column headings
- Row ordering
- Row formatting
- Existing record identifiers
- Sorting behaviour
- Filtering behaviour
- Search behaviour
- Search normalization
- Pagination
- Page sizes
- Existing pagination cursors
- Record counts
- Row selection
- Bulk actions
- Existing action buttons
- Empty table states
- Loading indicators
- Horizontal scrolling
- Mobile table behaviour
- Sticky headers where implemented

Use stable React keys based on existing identifiers
where available.

Do not use unstable rendering keys that cause form
or table state loss.

Preserve existing server-side and client-side
filtering differences.

Do not convert pagination strategies unnecessarily.

Verify search, filter and pagination combinations.

==================================================
18. REPORTS, IMPORTS AND EXPORTS
==================================================

Migrate ERP-specific interfaces for existing:

- PDF generation
- Spreadsheet imports
- Excel exports
- CSV exports
- Word document generation
- Printing
- Existing downloadable reports
- Existing file selection
- Existing import validation

Reuse existing libraries and implementations where
appropriate.

Preserve:

- Exported filenames
- Column names
- Column order
- Data formatting
- Existing report layouts
- Existing headers and footers
- Date formatting
- Existing calculations
- Existing validation errors
- File size restrictions
- Accepted file formats
- Existing import templates

Verify generated output contains correct data.

Do not treat a successful download alone as
successful report verification.

Preserve all previously implemented report fixes.

Do not introduce live external uploads during testing.

If an integration belongs to Phase 3.4, preserve
its current behaviour and document the remaining
integration work.

==================================================
19. FIREBASE AND DATABASE OPERATION PRESERVATION
==================================================

Reuse the existing 43 migrated TypeScript services.

Preserve Firebase 10.8.1 Compat integration.

Some legacy ERP views may contain direct Firestore
operations.

Migrate those operations faithfully while preserving
their existing behaviour.

Preserve:

- Collection names
- Document IDs
- Document paths
- Field names
- Existing data types
- Query conditions
- Query operators
- Query ordering
- Query limits
- Pagination cursors
- Transactions
- Batch writes
- Atomic operations
- Server timestamps
- Existing merge behaviour
- Existing read conditions
- Existing write conditions
- Existing real-time subscriptions

Do not introduce new database schemas.

Do not change existing relationships.

Do not introduce alternative databases.

Do not change authorization behaviour.

Prevent migration-related:

- Duplicate Firestore queries
- Duplicate snapshot listeners
- Duplicate document creation
- Duplicate updates
- Duplicate transactional operations
- Stale asynchronous callbacks
- Unexpected repeated data fetching
- Cross-account data leakage
- Stale user data after logout

Ensure listeners, subscriptions and asynchronous
operations respect component lifecycles.

Do not trigger database writes during rendering.

Use explicit event handlers for user-initiated
operations and preserve existing required background
behaviour.

==================================================
20. GENUINE REACT IMPLEMENTATION
==================================================

Every successfully migrated ERP module must have
a genuine React TSX implementation.

Do not classify the following as completed migration:

- Wrapping entire legacy views inside React.
- Rendering existing HTML strings through innerHTML.
- Using dangerouslySetInnerHTML for complete modules.
- Loading original controllers unchanged inside
  React components.
- Simply renaming JavaScript files to TSX.
- Creating TypeScript wrappers around unchanged
  JavaScript implementations.
- Leaving original inline event handlers active
  inside migrated React markup.

Use:

- React functional components
- Strict TypeScript
- Typed props
- Appropriate state management
- Explicit React event handlers
- Existing shared React components
- Existing TypeScript business services
- Appropriate lifecycle cleanup
- Stable component identity
- Accurate data interfaces

Avoid:

- Widespread any
- @ts-ignore
- @ts-nocheck
- Unsafe type assertions
- Disabling compiler checks
- Unnecessary dependencies
- Excessive abstractions
- Unnecessary state management libraries
- Duplicate business logic

Do not disable React development safeguards to
conceal lifecycle problems.

The actual migrated implementation must be used
by its application route.

==================================================
21. LEGACY VIEW COMPATIBILITY
==================================================

Preserve compatibility with remaining LMS, library
and other legacy modules.

Use the existing compatibility infrastructure from
Phases 3.3A and 3.3B.

For every migrated ERP route:

- Activate its new React implementation.
- Prevent duplicate legacy controller execution.
- Preserve original navigation semantics.
- Preserve shared service compatibility.
- Preserve existing modal and toast behaviour.
- Preserve required external invocation contracts.

Do not remove global compatibility APIs still used
by remaining legacy modules.

Do not allow React and legacy code to compete for
ownership of the same DOM subtree.

Do not prematurely remove original source files.

Document compatibility bridges and remaining
dependencies for Phase 3.4.

==================================================
22. PRODUCTION AND BACKEND PROTECTION
==================================================

Do not modify:

- Firebase configuration
- Firestore security rules
- Firestore indexes
- Firebase Storage rules
- Authentication providers
- Cloud Functions
- Cloudflare Worker implementations
- Backend APIs
- Existing production credentials
- Environment configuration

All automated testing must use isolated Firebase
emulators or isolated test doubles.

Confirm isolation before executing database workflows.

Prevent production:

- Authentication operations
- Database reads and writes
- Account creation
- Account deletion
- Academic record modification
- Attendance submission
- Examination submission
- Financial transactions
- Leave approvals
- Push notifications
- External Worker submissions
- File uploads
- Automatic database seeding

Do not deploy anything.

Do not start ngrok or public tunnels.

Preserve existing manual ngrok compatibility.

If a workflow cannot be safely isolated,
mark it as unverified.

Continue independent migration work.

==================================================
23. MODULE-LEVEL REGRESSION TESTING
==================================================

For every migrated ERP module, verify applicable:

- Initial rendering
- Existing role permissions
- Direct URL navigation
- Browser refresh
- Browser back and forward navigation
- Loading states
- Empty states
- Error states
- Search
- Filtering
- Sorting
- Pagination
- Form validation
- Record creation
- Record editing
- Record deletion
- Confirmation dialogs
- Cancellation
- Repeated submissions
- Database persistence
- Permission failures
- Data refresh
- Modal functionality
- Export functionality
- Existing calculations
- Listener cleanup
- Repeated navigation

Use deterministic isolated test fixtures.

Verify actual stored data and operation counts
where applicable.

Do not rely solely on screenshots to demonstrate
functional correctness.

Add meaningful regression tests for migrated ERP
workflows, especially data-changing operations.

Verify that tests exercise the actual migrated
React implementations.

Do not weaken original assertions.

Do not silently skip failing tests.

Fix migration-introduced regressions before marking
the affected module as verified.

==================================================
24. COMPLETE REGRESSION VERIFICATION
==================================================

Preserve all previous automated verification:

- 101 existing regression checks
- 178 utility equivalence checks
- 9 service verification groups
- 28 shell and asynchronous checks
- 41 shared component checks

Run targeted tests after individual modules.

Do not execute every expensive test suite after
every individual file modification.

At meaningful integration checkpoints, verify:

- Strict TypeScript checking
- Production build
- Relevant component tests
- Relevant business service tests
- Relevant React interaction tests

Before completing Phase 3.3C:

- Run npm run typecheck.
- Run npm run build.
- Verify npm run dev.
- Verify npm run preview.
- Execute all applicable existing regression suites.
- Execute all newly introduced ERP tests.
- Verify all five role dashboards.
- Verify login and logout.
- Verify session restoration.
- Verify account switching.
- Verify role-based route protection.
- Verify student ERP/LMS switching.
- Verify all 85 established role-route combinations
  where safely executable.
- Verify migrated ERP workflows.
- Verify remaining legacy module compatibility.
- Check browser console errors.
- Check React warnings.
- Check duplicate Firebase operations.
- Check listener cleanup.
- Check missing assets.
- Check production output integrity.

Report actual results accurately.

==================================================
25. VISUAL REGRESSION TESTING
==================================================

Use the existing post-stabilization visual baseline:

migration-docs/baseline-post-stabilization/

The previous Phase 3.3B comparison reported:

- 893 screenshots compared
- 607 byte-identical screenshots
- 286 non-identical screenshots
- No confirmed remaining visual regressions
- Some individually unexplained pixel differences

Preserve these historical findings.

Use the previous Phase 3.3B evidence as an additional
reference when investigating new differences.

Do not automatically attribute existing differences
to the current migration.

Do not automatically dismiss new differences as
pre-existing.

For each migrated ERP module, compare applicable:

- Original page layout
- Table views
- Form views
- Modal states
- Edit states
- Existing filters
- Empty states
- Loading states
- Validation messages
- Responsive layouts
- Print layouts

Use the seven established viewport sizes where
applicable.

Use consistent browser settings and test fixtures.

Account for legitimate variation involving:

- Dates
- Timestamps
- Record ordering
- Transition timing
- Chart animations
- Asynchronous data loading

Wait for rendering and transitions to settle when
performing static comparisons.

Investigate meaningful visual differences.

Do not introduce broad screenshot masks.
Do not increase thresholds to conceal regressions.
Do not overwrite original baselines.

Perform targeted comparisons during migration.

At final verification, execute the complete applicable
893-screenshot comparison once.

Store migrated verification evidence separately.

Report:

- Total screenshots compared
- Byte-identical screenshots
- Known dynamic differences
- Newly introduced differences
- Confirmed regressions
- Corrected regressions
- Remaining unexplained differences
- Untested visual states

==================================================
26. CHECKPOINT AND INTERRUPTION RECOVERY
==================================================

CRITICAL REQUIREMENT:

This migration may span multiple usage windows
or conversations.

Maintain persistent, module-level implementation
checkpoints.

Update the following documents regularly:

- migration-docs/ERP_MIGRATION_STATUS.md
- migration-docs/UI_MIGRATION_STATUS.md
- migration-docs/MIGRATION_STATUS.md
- migration-docs/SESSION_HANDOFF.md

Create a persistent checkpoint:

- After completing the ERP inventory.
- After completing each individual ERP module.
- After completing each substantial submodule.
- After completing complex form migrations.
- After completing major database integrations.
- After completing meaningful verification batches.
- Before undertaking another large implementation.

Do not wait until an entire group of modules has
been completed before saving progress.

For complex modules, divide work into smaller
implementation checkpoints.

For each checkpoint, record:

- Current module
- Completed functionality
- Original filenames
- Migrated filenames
- Files created
- Files modified
- Active runtime implementation
- Completed verification
- Pending verification
- Partially migrated functionality
- Existing compatibility requirements
- Known discrepancies
- Exact next implementation step

Use accurate status categories:

- NOT STARTED
- IN PROGRESS
- PARTIALLY MIGRATED
- MIGRATED BUT UNVERIFIED
- MIGRATED AND VERIFIED
- BLOCKED
- DEFERRED TO PHASE 3.3D
- INACTIVE AND PRESERVED

Ensure the application remains runnable at meaningful
checkpoints wherever practical.

Save implementation directly to project files.

Do not depend on receiving an advance warning before
usage exhaustion.

Ensure a fresh Codex session can recover unfinished
work from the working tree and documentation.

These checkpoints are progress records, not
mandatory stopping points.

Continue autonomously after every checkpoint.

==================================================
27. CONTEXT AND USAGE EFFICIENCY
==================================================

Minimize unnecessary context consumption without
compromising implementation correctness.

Avoid:

- Repeated architectural analysis
- Repeated reading of unchanged documentation
- Unnecessary project-wide searches
- Excessive terminal output
- Repeated dependency installation
- Printing entire source files unnecessarily
- Running the complete screenshot suite after
  every module
- Repeating successfully completed work
- Excessive progress explanations
- Duplicate documentation

Use targeted implementation inspection.

Use concise command output.

Keep detailed results inside migration documentation.

Preserve all original requirements during context
compaction.

If resuming from an interrupted session, inspect
actual implementation before repeating work.

==================================================
28. FINAL MIGRATION COMPLETENESS AUDIT
==================================================

Before declaring Phase 3.3C complete:

- Account for every original ERP view.
- Confirm each migrated ERP route uses React.
- Confirm migrated controllers are not executing
  alongside original implementations.
- Verify all existing business workflows.
- Verify existing permissions.
- Verify data persistence.
- Verify the previous TypeScript services remain active.
- Verify existing dashboards remain functional.
- Verify previous application shell functionality.
- Verify remaining LMS and library compatibility.
- Confirm no protected backend resources were modified.
- Confirm no unintended database changes occurred.
- Confirm no unrelated features were introduced.
- Identify remaining legacy dependencies.

Reconcile the previous legacy inventory:

- 38 active legacy scripts
- 8 inactive legacy scripts

Classify the updated inventory as:

- Migrated ERP implementations
- Remaining active LMS scripts
- Remaining library scripts
- Remaining shared legacy dependencies
- Original files retained only for reference
- Inactive preserved scripts
- Partially migrated modules
- Blocked implementations

Do not estimate migration completeness from file
counts alone.

Do not claim successful migration based only on
compilation, production builds or screenshot checks.

==================================================
29. FINAL DELIVERABLES
==================================================

Create:

migration-docs/PHASE_3_3C_REPORT.md

Create machine-readable verification evidence:

migration-docs/PHASE_3_3C_VERIFICATION.json

Include:

- Total ERP modules discovered
- Total ERP modules migrated
- Total ERP modules verified
- Partially migrated modules
- Blocked ERP modules
- Original-to-migrated file mappings
- Remaining active legacy scripts
- Remaining inactive legacy scripts
- Remaining LMS and library modules
- React component inventory
- Form migration status
- Existing database operation preservation
- Data persistence verification
- Role permission verification
- Existing calculation verification
- Import and export verification
- TypeScript checking results
- Production build results
- Existing automated regression results
- New ERP regression results
- Role-route verification results
- Visual comparison results
- Remaining discrepancies
- Known limitations
- Unverified functionality
- Compatibility mechanisms
- Files created and modified
- Readiness for Phase 3.3D

Update all relevant tracking and handoff documents.

Review Git diff and untracked files.

Report any unexpected changes to protected files.

Provide a concise completion summary in chat.

==================================================
30. EXECUTION AUTHORITY
==================================================

PHASE 3.3C IS FULLY AUTHORIZED.

Begin actual implementation immediately after
restoring necessary project context.

Continue autonomously through all authorized
ERP modules and internal checkpoints.

Do not ask for approval after each file.

Do not ask for approval after each module.

Do not stop after completing the inventory.

Do not stop after migrating a sample ERP module.

Do not stop after completing student management.

Do not stop after completing attendance management.

Continue through the complete approved ERP scope.

If one module is blocked, continue independent
implementation work.

Only request my intervention when:

- Existing functionality must change.
- An intentional visual change is required.
- Existing business rules must change.
- Backend modification is necessary.
- Security-rule modification is necessary.
- Database schema modification is necessary.
- A destructive operation requires authorization.
- A genuine technical decision cannot be resolved
  from the existing implementation.

Do not introduce additional migration phases.

Do not begin Phase 3.3D.
Do not begin Phase 3.4.
Do not migrate unrelated LMS functionality.
Do not perform final legacy cleanup.

DO NOT COMMIT.
DO NOT PUSH.
DO NOT DEPLOY.

STOP AFTER PHASE 3.3C.
```

## Phase 3.3B authorization

Resume from the last unfinished checkpoint. Preserve all previous work and evidence. Stop after verification of 3.3B.

```text
# CAMPUSONE — PHASE 3.3B
# SHARED REACT UI COMPONENTS AND DASHBOARD MIGRATION

Phase 3.3A has been successfully completed.

PHASE 3.3B IS EXPLICITLY APPROVED IN ITS ENTIRETY.

Continue the existing CampusOne ERP + LMS migration
from vanilla JavaScript to React + TypeScript + Vite.

This phase focuses on genuine React conversion of
shared UI components, application layouts, navigation
interfaces and all role-specific dashboards.

Functional and visual preservation remain the
highest priorities.

==================================================
1. RESTORE EXISTING PROJECT CONTEXT
==================================================

Read the following documentation as required:

- migration-docs/SESSION_HANDOFF.md
- migration-docs/MIGRATION_RULES.md
- migration-docs/MIGRATION_STATUS.md
- migration-docs/MIGRATION_PLAN.md
- migration-docs/UI_MIGRATION_STATUS.md
- migration-docs/PHASE_3_2_REPORT.md
- migration-docs/PHASE_3_3A_REPORT.md
- migration-docs/PHASE_3_3A_VERIFICATION.json

Use the authoritative visual and functional baseline:

migration-docs/baseline-post-stabilization/

Inspect the current working tree for existing
implementations and uncommitted changes.

Preserve every previously completed migration phase.

Do not recreate the existing React foundation.
Do not repeat completed architectural analysis.
Do not reinstall dependencies unnecessarily.
Do not repeat previously completed migration work.

==================================================
2. CURRENT VERIFIED APPLICATION STATE
==================================================

The following implementations have already been
migrated during previous phases:

- React application root
- React application shell
- React login interface
- TypeScript hash-based routing
- Protected route handling
- Authentication and session integration
- ERP/LMS workspace switching
- Legacy view hosting infrastructure
- 43 active TypeScript business services
- 3 TypeScript shared utilities
- Firebase integration

Previous Phase 3.3A verification results:

- 101/101 regression checks
- 178/178 utility equivalence checks
- 9/9 service verification groups
- 28/28 shell and asynchronous checks
- 85/85 role-route combinations
- 893/893 baseline screenshots compared
- 7/7 login screenshots identical
- TypeScript checking passed
- Production build passed

51 legacy view scripts remain intentionally
preserved according to the previous report.

Treat these as historical verification results.

Verify the actual current implementation and
preserve all previously successful functionality.

==================================================
3. AUTHORIZED PHASE 3.3B SCOPE
==================================================

Migrate the following existing implementations
into genuine React + TypeScript components:

- Shared application layouts
- Sidebar
- Navigation bar
- Mobile navigation
- Navigation menus
- Dashboard-specific layouts
- All five role-specific dashboards
- Student ERP dashboard
- Student LMS dashboard
- Shared dashboard cards
- Statistics and summary widgets
- Dashboard charts
- Shared notification interfaces
- Shared modal infrastructure
- Shared confirmation dialogs
- Shared toast infrastructure
- Existing reusable table components
- Shared loading indicators
- Shared empty states
- Shared reusable controls
- Existing shared UI components discovered
  during source inspection

Only migrate components and functionality that
actually exist in the current application.

Do not introduce new UI components solely because
they appear in this illustrative scope.

OUTSIDE THE CURRENT SCOPE:

- Individual ERP module content
- Individual LMS module content
- Complete migration of all remaining views
- Backend modernization
- Database migration
- Application redesign
- New feature development
- Final legacy cleanup

Individual module contents belong to Phase 3.3C
and Phase 3.3D.

==================================================
4. GIT AND PROJECT PROTECTION
==================================================

I am intentionally working on the existing main branch.

Working on main is explicitly authorized.

Perform an in-place migration within the current
project directory.

- Do not create another Git branch.
- Do not switch branches.
- Do not create a duplicate application.
- Do not stage files.
- Do not commit.
- Do not push.
- Do not reset or restore files.
- Do not perform destructive Git operations.
- Do not deploy.
- Do not expose the application publicly.

Read-only Git inspection is permitted.

Inspect Git status before implementation.

Preserve all previous modified and untracked files.

Pay particular attention to preserving uncommitted
changes from Phase 3.1, Phase 3.2 and Phase 3.3A.

Preserve:

- Existing React implementations
- Existing TypeScript services
- Existing utilities
- Original application assets
- Existing CSS files
- Backend implementations
- Firebase configuration
- Migration documentation
- Existing automated tests
- Original baseline evidence
- Backup directories
- Environment files

Do not prematurely delete original source files.

==================================================
5. ABSOLUTE VISUAL PRESERVATION
==================================================

The existing website design must remain unchanged.

This phase must reproduce the existing visual
interface using React components.

DO NOT:

- Redesign the application.
- Improve the existing visual design.
- Modernize the visual appearance.
- Introduce new colours.
- Replace fonts.
- Change font sizes or weights.
- Change margins or padding.
- Change component dimensions.
- Modify existing responsive breakpoints.
- Change dashboard layouts.
- Redesign sidebar or navbar.
- Change icons.
- Change branding.
- Change animations or transitions.
- Replace existing CSS.
- Introduce Tailwind CSS.
- Introduce Material UI, Shadcn or Bootstrap.
- Introduce any new UI framework.
- Rewrite existing CSS for convenience.
- Change user-facing text.
- Introduce unrelated accessibility or design changes.

Preserve existing:

- DOM hierarchy where required
- CSS class names
- Element IDs
- CSS selectors
- CSS variables
- CSS loading order
- Inline styling behaviour
- Fonts
- Icons
- Images
- Backgrounds
- Gradients
- Shadows
- Borders
- Hover effects
- Focus behaviour
- Active states
- Scroll behaviour
- Dropdown positioning
- Modal positioning
- Z-index behaviour
- Mobile layouts
- Tablet layouts
- Dark and light themes where implemented
- Existing accessibility attributes

Avoid unnecessary React wrapper elements.

Use React Fragments where appropriate.

Existing stylesheets should remain unchanged wherever
technically possible.

If an unavoidable CSS modification is required,
document its exact reason and verify that it does
not introduce visual changes.

==================================================
6. STAGE A — SHARED UI AND DASHBOARD INVENTORY
==================================================

Inspect the existing implementation of:

- Application layouts
- Navigation interfaces
- Sidebar and navbar rendering
- Existing dashboard controllers
- Existing shared UI utilities
- Dashboard data sources
- Chart integrations
- Modal implementations
- Notification components
- Responsive navigation behaviour
- Legacy view compatibility boundaries

Identify every role-specific dashboard using actual
application routes and source files.

Do not assume dashboard names or role structures.

Create or update the existing:

migration-docs/UI_MIGRATION_STATUS.md

For each component, record:

- Original implementation
- Existing source filename
- Target React component
- Existing callers
- Existing event handlers
- Existing CSS dependencies
- Existing service dependencies
- Existing data subscriptions
- Existing lifecycle behaviour
- Migration status
- Runtime integration status
- Verification status

Determine the safest implementation order.

Do not perform unnecessary full-project analysis.

Continue directly into implementation.

==================================================
7. STAGE B — SHARED REACT LAYOUTS
==================================================

Migrate the existing shared application layout
implementations to React TSX.

Reuse the React application shell established
during Phase 3.3A.

Preserve:

- Existing page structure
- Header positioning
- Sidebar positioning
- Main content positioning
- Dashboard content containers
- Navigation boundaries
- Content scrolling behaviour
- Fixed and sticky positioning
- Responsive layout behaviour
- Content width and height calculations
- Existing mobile layout transitions
- Existing layout-specific CSS selectors

Create reusable layout components where existing
implementations genuinely share structure.

Do not force unrelated role layouts into a single
generic design.

Preserve role-specific layout differences.

React must own the migrated layout elements.

Remaining legacy module views must continue rendering
inside isolated legacy content containers.

Do not allow React and legacy JavaScript to compete
for ownership of the same DOM subtree.

==================================================
8. STAGE C — SIDEBAR MIGRATION
==================================================

Convert the complete existing sidebar implementation
into genuine React + TypeScript components.

Preserve all existing:

- Sidebar dimensions
- Logo and branding
- Menu items
- Menu ordering
- Menu categories
- Nested navigation
- Collapsible sections
- Expand and collapse behaviour
- Active route highlighting
- Selected menu indicators
- Icons
- Notification badges
- Role-specific visibility
- Workspace-specific visibility
- Existing permission-based visibility
- Hover effects
- Tooltips
- Scrolling behaviour
- Mobile drawer behaviour
- Existing animation timing
- Existing collapsed-state persistence
- User information
- Logout controls

Use the TypeScript routing and authorization logic
already established during Phase 3.3A.

Do not create a competing navigation system.

Do not duplicate route authorization logic.

Preserve every existing menu destination.

Ensure active navigation state remains synchronized
during:

- Direct URL navigation
- Page refresh
- Browser back navigation
- Browser forward navigation
- Workspace switching
- Role-specific redirects
- Login
- Logout

Verify all five application roles.

==================================================
9. STAGE D — NAVBAR AND MOBILE NAVIGATION
==================================================

Convert the existing navbar and associated navigation
controls into React TSX.

Preserve all applicable existing functionality:

- Page titles
- Breadcrumbs
- Search controls
- Profile information
- Profile dropdowns
- Account controls
- Notifications
- Notification counts
- Workspace switching
- Theme controls
- Mobile hamburger menu
- Sidebar toggles
- Logout actions
- Existing shortcut buttons

Preserve the exact existing UI and interaction
behaviour.

Maintain:

- Outside-click behaviour
- Escape-key behaviour
- Focus handling
- Dropdown placement
- Active states
- Existing keyboard interactions
- Touch interaction behaviour
- Mobile overlays
- Body scroll locking
- Overlay cleanup
- Menu closing after navigation

Avoid duplicate global event listeners.

Avoid competing document click handlers between
React and legacy implementations.

Ensure that opening and closing menus repeatedly
does not create stale event handlers.

==================================================
10. STAGE E — SHARED REACT COMPONENTS
==================================================

Identify genuinely shared or repeated UI patterns.

Migrate appropriate existing UI implementations into
reusable React components.

Examples where already implemented:

- Dashboard cards
- Statistics cards
- Summary widgets
- Status badges
- Buttons
- Shared dropdowns
- Shared tables
- Shared pagination controls
- Loading indicators
- Empty states
- Error states
- Confirmation dialogs
- Modal containers
- Toast messages
- Shared notification interfaces
- Shared form controls

Use strictly typed component props.

Preserve existing:

- Component appearance
- DOM structure
- Existing CSS classes
- Existing IDs where required
- Interaction behaviour
- Disabled states
- Loading states
- Error messages
- Existing validation behaviour
- Existing formatting
- Native browser behaviour

Do not introduce a new design system.

Do not create generic abstractions unnecessarily.

Do not force visually or functionally different
components into one implementation.

Do not migrate every module-specific table, form
or modal during this phase.

Module-specific implementations belong to
Phase 3.3C and Phase 3.3D.

==================================================
11. STAGE F — MODALS, TOASTS AND NOTIFICATIONS
==================================================

Migrate existing shared modal and notification
infrastructure into React-compatible implementations.

Preserve:

- Existing modal invocation behaviour
- Modal sizes
- Modal content positioning
- Confirmation callbacks
- Cancellation callbacks
- Return values
- Promise resolution behaviour
- Backdrop behaviour
- Keyboard controls
- Focus restoration
- Existing closing animations
- Toast positioning
- Toast ordering
- Toast duration
- Notification display
- Notification unread counts
- Existing read receipt behaviour

Preserve compatibility with legacy JavaScript views
that still invoke shared modal and toast functions.

Provide minimal typed compatibility bridges where
required.

Do not break existing global invocation contracts.

Avoid duplicate modal roots.

Avoid duplicate notifications.

Avoid duplicate read receipts or unintended
Firestore writes.

Ensure timers, callbacks, event listeners and
temporary DOM elements are cleaned up correctly.

Do not rewrite notification business services.

==================================================
12. STAGE G — ROLE-SPECIFIC DASHBOARD MIGRATION
==================================================

Migrate every existing role-specific dashboard into
genuine React + TypeScript components.

Identify all dashboards from the actual route and
controller inventory.

Include both student ERP and LMS dashboard variants
where implemented.

Migrate one dashboard or logically related dashboard
group at a time.

For every dashboard:

1. Inspect the complete original implementation.
2. Identify all existing business services.
3. Identify all Firestore operations.
4. Identify all dashboard calculations.
5. Identify interactive controls.
6. Identify event handlers and initialization logic.
7. Identify existing charts and widgets.
8. Identify role-specific conditions.
9. Convert markup to React TSX.
10. Convert dashboard-specific event handling.
11. Integrate existing TypeScript services.
12. Preserve asynchronous execution behaviour.
13. Verify dashboard functionality.
14. Compare against the original visual baseline.
15. Update migration documentation.

Preserve all existing dashboard elements including:

- Summary cards
- Statistical counters
- Charts
- Quick actions
- Navigation shortcuts
- Recent activity
- Attendance summaries
- Academic information
- Timetable summaries
- Assignment summaries
- Examination summaries
- Leave summaries
- Announcements
- Notification panels
- Role-specific widgets
- Existing data visualizations

Only migrate elements that actually exist.

Do not introduce new dashboard functionality.

Do not redesign dashboards.

Do not change existing widget order.

Do not change calculations or aggregation behaviour.

Do not replace real data with placeholder values.

Do not remove existing mock datasets where they
remain part of documented application behaviour.

==================================================
13. DASHBOARD DATA AND BUSINESS LOGIC
==================================================

Reuse the 43 migrated TypeScript business services.

Preserve existing:

- Service method calls
- Data-fetching conditions
- Query execution timing
- Loading behaviour
- Refresh behaviour
- Real-time subscription behaviour
- Record ordering
- Filtering
- Sorting
- Date formatting
- Timezone handling
- Numeric formatting
- Percentage calculations
- Rounding behaviour
- Missing data handling
- Error handling
- Existing fallback behaviour

Do not rewrite service implementations unless a
minimal integration correction is technically required.

If dashboards contain direct Firestore operations,
migrate those operations faithfully while preserving
their exact existing semantics.

Do not introduce new database queries.

Do not change document paths, query filters,
pagination, limits, ordering or data models.

Do not introduce additional database operations
because of React rerendering.

Prevent:

- Duplicate data requests
- Duplicate snapshot listeners
- Duplicate writes
- Infinite rendering loops
- Stale asynchronous responses
- Stale dashboard information after logout
- Previous user's data appearing after account changes
- State updates after unmount
- Incorrect dashboard initialization order

Preserve existing refresh and subscription behaviour.

Do not introduce a new caching architecture.

==================================================
14. STAGE H — DASHBOARD CHART MIGRATION
==================================================

Preserve existing chart libraries and versions.

Do not replace Chart.js or another existing charting
library unnecessarily.

Integrate existing charts into React components
using appropriate refs and lifecycle management.

Preserve:

- Chart types
- Chart dimensions
- Existing datasets
- Dataset ordering
- Labels
- Colours
- Legends
- Axis configuration
- Tooltips
- Animation behaviour
- Responsive behaviour
- Existing calculations
- Chart loading and empty states
- Existing interaction callbacks

Ensure chart instances are correctly initialized,
updated and destroyed.

Prevent:

- Duplicate chart instances
- Canvas reuse errors
- Duplicate event listeners
- Memory leaks
- Unexpected chart resets
- Unnecessary chart recreation
- Incorrect chart dimensions after navigation

Verify charts after repeated navigation, role changes,
workspace switching and viewport resizing.

Do not introduce new charting dependencies.

==================================================
15. LEGACY VIEW COMPATIBILITY
==================================================

Individual ERP and LMS module views remain legacy
implementations until their authorized phases.

Preserve the legacy hosting infrastructure established
during Phase 3.3A.

Ensure compatibility between:

- React application shell
- React layouts
- React navigation components
- React dashboards
- React shared UI components
- Remaining legacy view controllers
- Existing TypeScript business services

React should own migrated application layouts
and dashboard content.

Legacy implementations should only own explicitly
isolated legacy view containers.

Do not allow existing legacy code to overwrite
React-managed DOM elements.

Preserve compatibility with existing:

- Global functions
- Navigation callbacks
- Modal invocation APIs
- Toast invocation APIs
- Existing view lifecycle methods
- Existing service references
- DOM queries required by legacy modules

Prevent React rerenders from unnecessarily destroying
mounted legacy views or resetting their form state.

Verify that existing legacy modules continue working
after migration of the surrounding UI.

When a dashboard is successfully migrated, ensure
its original legacy controller is no longer executing
alongside the migrated implementation.

Do not delete original source files prematurely.

Document every temporary compatibility mechanism
and its intended removal phase.

==================================================
16. GENUINE REACT MIGRATION REQUIREMENTS
==================================================

All migrated UI must use genuine React TSX.

Do not classify the following as successful migration:

- Wrapping legacy HTML strings inside React.
- Rendering entire dashboards through innerHTML.
- Using dangerouslySetInnerHTML for migrated layouts
  or dashboard content.
- Loading original dashboard controllers unchanged
  inside newly created React components.
- Renaming JavaScript files to TSX.
- Creating React wrappers that delegate complete
  rendering to legacy JavaScript.
- Retaining inline JavaScript event attributes in
  newly migrated React components.

Temporary legacy rendering is permitted exclusively
inside designated legacy compatibility boundaries.

Use:

- React functional components
- Typed component props
- Appropriate React state
- Existing TypeScript services
- Appropriate hooks
- Explicit event handlers
- Proper lifecycle cleanup
- Stable keys and component identity
- Typed callback contracts

Avoid:

- Widespread any
- @ts-ignore
- @ts-nocheck
- Unsafe type assertions
- Disabling strict TypeScript
- Unnecessary dependencies
- Unnecessary state management libraries
- Excessive component abstraction
- Duplicate global state
- Unnecessary useEffect dependencies

Do not disable React development safeguards to
conceal lifecycle problems.

==================================================
17. BACKEND AND DATABASE PROTECTION
==================================================

Preserve Firebase 10.8.1 Compat integration.

Preserve existing Firebase configuration.

Do not modify:

- Firestore schemas
- Firestore security rules
- Firestore indexes
- Firebase Storage rules
- Authentication providers
- Firebase Hosting configuration
- Existing backend APIs
- Cloud Functions
- Cloudflare Worker implementation
- Environment variables
- Production credentials

Do not introduce PostgreSQL, Supabase, Prisma
or another database technology.

Do not perform production testing.

All automated database verification must use
isolated Firebase emulators or isolated test doubles.

Confirm safe isolation before executing workflows.

Prevent live operations involving:

- Production authentication
- Production database reads and writes
- Account provisioning
- External Worker submissions
- Push notifications
- Firebase Storage
- Automated background operations
- Database seeders

Do not start ngrok or public tunnels.

If safe testing is unavailable, mark the relevant
integration as unverified.

Continue independent implementation work.

==================================================
18. REGRESSION TESTING
==================================================

Use the existing testing infrastructure:

tests/migration/

Preserve all previously established verification:

- 101 existing regression checks
- 178 utility equivalence checks
- 9 service verification groups
- 28 shell and asynchronous checks

Execute all applicable existing tests.

Do not weaken or remove test assertions.

Add targeted regression tests for newly migrated
React components and dashboard interactions.

Verify:

APPLICATION SHELL

- Existing React root initialization
- Login and logout
- Session restoration
- Role-based navigation
- Protected routes
- ERP/LMS switching

SIDEBAR AND NAVIGATION

- Menu visibility
- Active menu highlighting
- Sidebar collapse and expansion
- Dropdown interactions
- Mobile drawer interactions
- Direct route navigation
- Browser back and forward
- Refresh behaviour
- Existing role restrictions

DASHBOARDS

- All five application roles
- Student ERP dashboard
- Student LMS dashboard
- Correct dashboard data
- Dashboard calculations
- Quick actions
- Dashboard navigation
- Existing charts
- Loading states
- Error states
- Empty states
- Existing refresh behaviour
- Existing real-time updates

SHARED COMPONENTS

- Modal opening and closing
- Confirmation and cancellation
- Toast invocation
- Notification display
- Shared table interactions
- Keyboard navigation
- Existing form behaviour

LEGACY COMPATIBILITY

- Representative remaining ERP modules
- Representative remaining LMS modules
- Repeated dashboard-to-module navigation
- Legacy form state preservation
- Existing global callback compatibility
- Listener cleanup

TECHNICAL VERIFICATION

- npm run typecheck
- npm run build
- npm run dev
- npm run preview
- Browser console errors
- React warnings
- Duplicate event handlers
- Duplicate Firebase requests
- Chart lifecycle errors
- Memory leaks
- Missing assets
- Broken routes

Verify all 85 previously established role-route
combinations where safely executable.

Run targeted verification after individual batches.

Run complete applicable regression verification
before declaring Phase 3.3B complete.

Fix migration-introduced regressions.

Do not fix unrelated existing issues.

==================================================
19. VISUAL REGRESSION TESTING
==================================================

Visual equivalence is a critical acceptance criterion
for Phase 3.3B.

Use the existing stabilized reference:

migration-docs/baseline-post-stabilization/

Compare original and migrated screenshots across
all seven established viewport sizes.

Prioritize:

- All role dashboards
- Student ERP dashboard
- Student LMS dashboard
- Shared application layouts
- Sidebar expanded state
- Sidebar collapsed state
- Navbar
- Mobile navigation
- Dropdowns
- Modals
- Notifications
- Dashboard charts
- Dashboard cards
- Representative legacy module layouts

Use targeted screenshot comparisons throughout
individual implementation batches.

At final verification, perform the complete applicable
893-screenshot baseline comparison because the migrated
shared layouts may affect every application route.

Do not regenerate the original baseline.

Store migrated screenshots and comparison evidence
separately.

Use consistent test fixtures, browser settings,
viewport sizes and application states.

Account for known dynamic differences involving:

- Dates and times
- Changing record order
- Transition timing
- Chart animations
- Asynchronous data arrival

Wait for relevant transitions and rendering to
settle before comparing static states.

Investigate meaningful differences.

Do not hide visual regressions through:

- Broad screenshot masking
- Excessive comparison thresholds
- Removing failing comparisons
- Replacing original reference screenshots

Do not treat every screenshot comparison as an
automatic verification pass.

Report separately:

- Screenshots compared
- Identical screenshots
- Dynamic differences
- Confirmed visual regressions
- Corrected regressions
- Remaining unexplained discrepancies
- Untested states

==================================================
20. PRESERVE PREVIOUS STABILIZATION WORK
==================================================

Preserve all previously verified fixes from
Phase 2.5 and Phase 2.6.

Preserve the existing behaviour of:

- Student attendance access
- Student quiz access
- Quiz submission history
- Quiz submission privacy
- Leave balance handling
- Academic record persistence
- Existing report generation
- Previously corrected rendering issues

Preserve documented existing limitations.

The previous report identified existing concerns
involving asynchronous exam-result handling and
pending dashboard reads during immediate logout.

Do not perform unrelated fixes for these issues.

Ensure the React migration does not introduce
additional occurrences or worsen existing behaviour.

Document newly discovered unrelated issues separately.

Do not create additional stabilization phases.

==================================================
21. CHECKPOINT AND INTERRUPTION RECOVERY
==================================================

This phase may span multiple usage windows.

Work in incremental, manageable implementation batches.

Maintain frequent persistent checkpoints.

Update the following after every meaningful batch:

- migration-docs/MIGRATION_STATUS.md
- migration-docs/UI_MIGRATION_STATUS.md
- migration-docs/SESSION_HANDOFF.md

Use the following internal checkpoint structure:

CHECKPOINT 1
Shared UI and dashboard dependency inventory.

CHECKPOINT 2
Shared React application layouts.

CHECKPOINT 3
Sidebar and navigation interfaces.

CHECKPOINT 4
Navbar and mobile navigation.

CHECKPOINT 5
Shared reusable components.

CHECKPOINT 6
Modal, toast and notification infrastructure.

CHECKPOINT 7
First role-specific dashboard migration.

CHECKPOINT 8
Remaining dashboards, with a separate persistent
checkpoint after each dashboard.

CHECKPOINT 9
Dashboard charts and lifecycle verification.

CHECKPOINT 10
Legacy module compatibility verification.

CHECKPOINT 11
Complete regression and visual verification.

Adjust implementation order where actual dependencies
require it.

These checkpoints are progress records, not mandatory
stopping points.

After each checkpoint, record:

- Completed implementations
- Created files
- Modified files
- Migrated components
- Migrated dashboards
- Remaining legacy controllers
- Active runtime implementations
- Compatibility bridges
- Tests executed
- Verification results
- Pending verification
- Known discrepancies
- Partially completed work
- Exact next implementation steps

Use accurate status categories:

- NOT STARTED
- IN PROGRESS
- MIGRATED BUT UNVERIFIED
- MIGRATED AND VERIFIED
- PARTIALLY MIGRATED
- BLOCKED
- LEGACY AND INTENTIONALLY PRESERVED

Ensure the application remains runnable at meaningful
checkpoints wherever practical.

Save actual implementation changes directly to files.

Do not rely on receiving advance warning before
usage exhaustion.

Ensure that a fresh Codex session can resume safely
using the working tree and migration documentation.

If interrupted during a checkpoint, the next session
must be able to identify unfinished implementation.

==================================================
22. CONTEXT AND USAGE EFFICIENCY
==================================================

Minimize unnecessary context consumption without
compromising migration quality.

Avoid:

- Repeated project-wide analysis
- Repeated reading of unchanged documentation
- Excessive terminal output
- Printing entire source files unnecessarily
- Repeated dependency installation
- Repeated full screenshot generation
- Repeating completed verification unnecessarily
- Excessive progress explanations
- Duplicate documentation

Use targeted source inspection and concise test
output wherever practical.

Do not sacrifice correctness to reduce usage.

Keep progress messages concise.

Keep detailed implementation evidence inside
migration documentation.

If conversation context is compacted, preserve
all previous requirements and continue the active
migration.

Do not restart completed work.

==================================================
23. FINAL COMPLETENESS AUDIT
==================================================

Before completing Phase 3.3B, verify:

- React owns all successfully migrated layouts.
- React owns migrated sidebar and navbar components.
- All five role dashboards are accounted for.
- Both student workspace dashboards are accounted for.
- Migrated dashboards use actual React TSX.
- Existing TypeScript business services remain active.
- No duplicate dashboard implementation is executing.
- Existing dashboard data remains equivalent.
- Existing navigation remains functional.
- Remaining legacy modules continue to function.
- Existing role permissions remain unchanged.
- Existing CSS remains preserved.
- Previous migration phases remain functional.
- No unrelated features were introduced.
- No backend or database modifications occurred.

Reconcile the original 51 remaining legacy view
scripts against the current implementation.

Report separately:

- Newly migrated views
- Original files retained only for reference
- Remaining active legacy views
- Inactive legacy views
- Partially migrated views
- Blocked implementations

Do not calculate migration completion using file
counts alone.

Do not claim completion based solely on successful
compilation or production builds.

==================================================
24. FINAL DELIVERABLES
==================================================

Create:

migration-docs/PHASE_3_3B_REPORT.md

Create machine-readable verification evidence:

migration-docs/PHASE_3_3B_VERIFICATION.json

Include:

- Shared layout migration status
- Sidebar migration status
- Navbar migration status
- Mobile navigation migration status
- Shared component inventory
- Dashboard migration status by role
- Student workspace dashboard status
- Chart migration status
- Shared modal migration status
- Notification interface status
- Original-to-migrated file mappings
- Remaining legacy view scripts
- Temporary compatibility mechanisms
- TypeScript verification results
- Production build results
- Existing regression results
- New React component test results
- Role-route verification results
- Screenshot comparison results
- Identified visual differences
- Remaining limitations
- Unverified integrations
- Files created and modified
- Readiness for Phase 3.3C

Update all relevant tracking and handoff documents.

Review Git diff and untracked files.

Report any unexpected changes to protected files.

Provide a concise final completion summary.

==================================================
25. EXECUTION AUTHORITY
==================================================

PHASE 3.3B IS FULLY AUTHORIZED.

Start implementation immediately after restoring
the required context.

Continue autonomously through all approved stages
and checkpoints.

Do not ask for approval after every component.

Do not ask for approval after every dashboard.

Do not stop after completing layouts.
Do not stop after completing sidebar migration.
Do not stop after migrating one dashboard.
Do not stop after creating shared components.

Continue until the complete authorized scope has
been implemented and verified, or a genuine blocker
prevents further progress.

If a particular component is blocked, continue
independent migration work.

Only request my intervention when:

- Existing functionality must change.
- An intentional visual change becomes necessary.
- Protected backend resources require modification.
- Database or security-rule changes are required.
- A destructive operation requires authorization.
- A genuine technical decision cannot be resolved
  from the existing implementation.

Do not expand the scope.

Do not begin Phase 3.3C.
Do not begin Phase 3.3D.
Do not perform final legacy cleanup.

DO NOT COMMIT.
DO NOT PUSH.
DO NOT DEPLOY.

STOP AFTER PHASE 3.3B.
```

## Phase 3.3A authorization

The scope below supersedes earlier stopping points. The resume request directs completion of interrupted verification on the existing working tree, preserving all prior work and restrictions. Stop after 3.3A. No Git mutations, public tunnel, deployment, cleanup or Phase 3.3B.

```text
# CAMPUSONE — PHASE 3.3A
# REACT APPLICATION SHELL, LOGIN AND ROUTING MIGRATION

Phase 3.1 and Phase 3.2 have been completed.

PHASE 3.3A IS EXPLICITLY APPROVED.

Continue the existing CampusOne ERP + LMS migration
from vanilla JavaScript to React + TypeScript + Vite.

This phase begins the actual React UI migration.

Preserving existing visual appearance, functionality
and application behaviour is the highest priority.

==================================================
1. RESTORE MIGRATION CONTEXT
==================================================

Read the following documentation as required:

- migration-docs/SESSION_HANDOFF.md
- migration-docs/MIGRATION_RULES.md
- migration-docs/MIGRATION_STATUS.md
- migration-docs/MIGRATION_PLAN.md
- migration-docs/PHASE_3_1_REPORT.md
- migration-docs/PHASE_3_2_REPORT.md
- migration-docs/SERVICE_MIGRATION_STATUS.md

Use the authoritative application baseline:

migration-docs/baseline-post-stabilization/

Inspect the current working tree.

Preserve every existing implementation from previous
phases, including all uncommitted changes.

Do not repeat previous architectural analysis.
Do not recreate existing project infrastructure.
Do not reinstall dependencies unnecessarily.

==================================================
2. CURRENT VERIFIED FOUNDATION
==================================================

Phase 3.1 and Phase 3.2 reported:

- React 19.3.1
- React DOM 19.3.1
- TypeScript 7.1.2
- Vite 8.4.6
- Strict TypeScript configuration
- 3 migrated shared utilities
- 43/43 active business services migrated
- Firebase integration migrated
- Authentication services migrated
- Session management migrated
- 101/101 regression checks passed
- 178/178 utility equivalence checks passed
- 9/9 service equivalence batches passed
- 5/5 role dashboards verified
- Production build passed
- TypeScript checking passed

The established visual baseline includes:

- 893 screenshots
- 85 role-route combinations
- 7 viewport sizes
- 5 application roles

Preserve all previously verified implementations.

Do not rewrite migrated services unnecessarily.

==================================================
3. PHASE 3.3 MIGRATION ROADMAP
==================================================

PHASE 3.3A — CURRENT TASK

- React application root
- Application bootstrap
- Login UI
- Authentication-driven rendering
- Routing implementation
- Navigation logic
- Protected route handling
- ERP/LMS workspace switching
- Legacy view compatibility

PHASE 3.3B — FUTURE TASK

- Shared React UI components
- Sidebar and navbar implementations
- Shared layouts
- Modals and reusable components
- Role-specific dashboards

PHASE 3.3C — FUTURE TASK

- Individual ERP modules
- Academic management
- Attendance
- Examinations
- Administration
- Other ERP functionality

PHASE 3.3D — FUTURE TASK

- LMS modules
- Remaining application views
- Remaining view-level interactions
- UI migration completeness verification

ONLY PHASE 3.3A IS AUTHORIZED.

Do not begin Phase 3.3B, 3.3C or 3.3D.

==================================================
4. GIT AND PROJECT PROTECTION
==================================================

I am intentionally working on the existing main branch.

Working on main is explicitly authorized.

- Do not create another branch.
- Do not switch branches.
- Do not create a duplicate application.
- Do not stage files.
- Do not commit.
- Do not push.
- Do not reset, restore or clean files.
- Do not perform Git state-changing operations.
- Do not deploy anything.

Read-only Git inspection is permitted.

Inspect Git status before implementation.

Preserve all existing modified and untracked files
from previous migration phases.

Preserve:

- Previous TypeScript implementations
- Existing migration documentation
- Baseline screenshots
- Testing infrastructure
- Existing backup directories
- Original assets
- Backend files
- Firebase configuration
- Environment files

Do not prematurely delete original application files.

==================================================
5. ABSOLUTE UI PRESERVATION
==================================================

The migrated application must visually reproduce
the existing application as accurately as possible.

DO NOT:

- Redesign any interface.
- Improve or modernize the visual appearance.
- Introduce new components with different styling.
- Change existing colours.
- Change typography.
- Change margins or padding.
- Change spacing.
- Change animations.
- Change transitions.
- Change responsive breakpoints.
- Change existing icons.
- Change existing branding.
- Change user-facing text.
- Modify existing CSS unnecessarily.
- Replace existing CSS with Tailwind.
- Introduce another UI framework.

Preserve existing:

- DOM hierarchy wherever required for compatibility
- CSS class names
- Element IDs
- CSS selectors
- CSS variables
- CSS loading order
- Existing stylesheets
- Fonts and assets
- Existing mobile behaviour
- Hover and focus behaviour
- Scroll behaviour
- Loading and empty states
- Accessibility attributes

Avoid unnecessary wrapper elements that could
introduce layout differences.

React conversion must not cause intentional visual
changes.

==================================================
6. STAGE A — APPLICATION SHELL ANALYSIS
==================================================

Inspect the existing application initialization,
especially js/app.js and related dependencies.

Identify:

- Application entry point
- Application root element
- Startup sequence
- Initialization dependencies
- Authentication observers
- Session restoration
- Existing router
- Hash change handlers
- Route authorization
- Role-based navigation
- Dashboard layout initialization
- Existing view rendering lifecycle
- Existing afterRender implementations
- Global event handlers
- Listener registration and cleanup
- ERP/LMS workspace switching
- Browser storage dependencies

Distinguish responsibilities belonging to:

- Migrated TypeScript services
- Application shell
- Authentication UI
- Navigation and routing
- Legacy view controllers
- Future shared React components

Create a concise migration checklist.

Do not repeat complete repository analysis.

Continue immediately into implementation.

==================================================
7. STAGE B — REACT APPLICATION ROOT
==================================================

Implement the genuine React application entry point
using React, TypeScript and TSX.

Establish an appropriate structure using the existing
Phase 3.1 architecture.

Possible components include:

- App.tsx
- ApplicationShell.tsx
- AuthBoundary.tsx
- LoginView.tsx
- RouteController.tsx
- WorkspaceController.tsx
- LegacyViewHost.tsx

Adapt filenames and structure to actual dependencies.

Avoid unnecessary abstractions.

Requirements:

- Initialize React correctly.
- Preserve the existing application root ID.
- Preserve initial application loading behaviour.
- Preserve initialization dependency order.
- Preserve existing Firebase initialization.
- Preserve existing session restoration.
- Preserve current startup error behaviour.
- Preserve original loading indicators.

React must become the active application shell.

Do not initialize competing application roots.

Do not allow legacy code and React to independently
control the same DOM subtree.

Ensure existing global scripts do not initialize
the application a second time.

Avoid duplicate event listeners and side effects.

Do not disable React development safeguards merely
to hide lifecycle problems.

==================================================
8. STAGE C — LOGIN UI MIGRATION
==================================================

Convert the existing login interface into genuine
React TSX components.

Preserve the exact existing:

- Login page layout
- Branding
- Logos
- Background
- Input fields
- Form structure
- Password visibility controls
- Buttons
- Icons
- Validation messages
- Loading states
- Error messages
- Existing login options
- Existing password workflows
- Keyboard submission behaviour
- Mobile responsiveness

Migrate existing login interactions to React event
handlers and state management.

Reuse the authentication services migrated during
Phase 3.2.

Do not rewrite authentication business logic.

Do not introduce additional authentication providers.

Do not change:

- Authentication credentials handling
- Login validation rules
- Login persistence
- Password reset behaviour
- Forced password change behaviour
- Permission handling
- Existing redirects
- Existing session expiration behaviour

Prevent duplicate login submissions.

Prevent duplicate authentication observers.

Preserve existing browser autofill behaviour.

Verify login, logout and session restoration for
all existing roles using isolated testing.

Do not perform production authentication tests.

==================================================
9. STAGE D — AUTHENTICATION-DRIVEN RENDERING
==================================================

Integrate the existing migrated authentication and
session services with the React application shell.

Correctly handle existing application states:

- Initial loading
- Authentication restoration
- Unauthenticated state
- Authenticated state
- Role identification
- Forced password changes
- Session expiration
- Account switching
- Logout
- Authentication errors

Preserve existing behaviour and state transitions.

Do not expose protected content before authentication
and authorization checks have completed.

Avoid:

- Unexpected login page flashes
- Incorrect dashboard flashes
- Stale account information
- Previous user data appearing after account switching
- Duplicate authentication requests
- Authentication redirect loops
- Duplicate session restoration
- State updates from obsolete authentication callbacks

Use proper effect cleanup and subscription ownership.

Preserve existing LocalStorage and SessionStorage
keys and values.

==================================================
10. STAGE E — ROUTING MIGRATION
==================================================

Migrate the existing custom hash-based routing
implementation into TypeScript and React-compatible
application logic.

Preserve all existing route semantics.

Do not replace the current routing system with a new
architecture unless technically necessary.

Do not introduce React Router unnecessarily.

Preserve:

- Existing URL hashes
- Existing route names
- Existing query parameters
- Existing deep links
- Direct URL access
- Browser refresh behaviour
- Browser back button
- Browser forward button
- Bookmarked URLs
- Existing route redirects
- Protected routes
- Existing unauthorized access behaviour
- Existing invalid route behaviour
- Role-specific default routes
- Existing workspace routes

Maintain compatibility with all 85 previously
identified role-route combinations.

Do not change the meaning of existing URLs.

Do not convert hash-based URLs into path-based URLs.

Prevent:

- Duplicate route handling
- Infinite navigation loops
- Missing hash change events
- Unexpected dashboard redirects
- Duplicate view initialization
- Duplicate navigation history entries

Ensure existing legacy views can continue initiating
navigation using their current public interfaces.

==================================================
11. STAGE F — ROLE-BASED NAVIGATION
==================================================

Migrate navigation coordination into the React
application shell.

Preserve all five existing application roles.

Maintain existing:

- Navigation permissions
- Route permissions
- Menu item visibility
- Default landing pages
- Navigation categories
- Active menu states
- Role-specific navigation options
- Existing redirect conditions
- Protected route decisions

Preserve existing sidebar and navbar markup through
the temporary compatibility mechanism where needed.

Full sidebar and navbar component migration belongs
to Phase 3.3B.

Do not redesign navigation.

Do not change access permissions.

Do not grant additional privileges.

Do not remove existing authorization checks.

Do not duplicate existing authorization business
logic unnecessarily.

Reuse the existing migrated TypeScript services.

==================================================
12. STAGE G — ERP AND LMS WORKSPACE SWITCHING
==================================================

Migrate student workspace switching into React-
compatible application state and routing logic.

Preserve:

- Existing ERP workspace
- Existing LMS workspace
- Workspace switch controls
- Existing workspace-specific navigation
- Default workspace behaviour
- Workspace persistence
- Existing route transitions
- Active menu state
- Existing redirect behaviour
- Browser refresh behaviour
- Session restoration
- Workspace-specific permissions

Verify:

- ERP to LMS switching
- LMS to ERP switching
- Repeated workspace switching
- Refresh within ERP
- Refresh within LMS
- Direct workspace URL access
- Back and forward navigation
- Logout and subsequent login

Prevent stale workspace data and duplicate listeners.

Do not migrate individual ERP or LMS module contents
during this phase.

==================================================
13. STAGE H — LEGACY VIEW COMPATIBILITY
==================================================

The existing 52 view controllers will remain legacy
implementations until later authorized phases.

Implement a minimal, clearly isolated compatibility
mechanism allowing the new React shell to host
existing legacy views.

React must own the application shell.

Legacy implementations may temporarily own explicitly
isolated view containers.

Preserve existing:

- render() behaviour
- afterRender() behaviour
- Initialization order
- DOM element availability
- Event handlers
- Existing global method access
- View-specific state
- Existing service access
- Chart initialization
- Existing form interactions
- Listener registration
- Existing cleanup behaviour

Ensure legacy rendering occurs only inside designated
containers.

Legacy views must not overwrite the React root.

Prevent:

- React and legacy DOM ownership conflicts
- Duplicate DOM IDs
- Duplicate rendering
- Duplicate afterRender execution
- Stale event handlers
- Stale Firestore listeners
- Memory leaks
- Duplicate chart instances
- Unexpected view state resets
- Stale asynchronous callbacks affecting new views

Preserve required synchronous execution semantics.

Temporary legacy HTML rendering is permitted only
inside explicitly isolated legacy view hosts.

Do not use dangerouslySetInnerHTML to implement
the newly migrated React application shell or login.

Do not classify hosted legacy views as React-migrated.

Document every temporary compatibility mechanism
and its planned removal phase.

==================================================
14. FIREBASE AND BACKEND PROTECTION
==================================================

Preserve the existing Firebase 10.8.1 Compat SDK.

Preserve all 43 migrated business services.

Do not change:

- Firebase configuration
- Firebase initialization semantics
- Firestore queries
- Collection names
- Document structures
- Database schemas
- Firestore security rules
- Firestore indexes
- Firebase Storage rules
- Cloud Functions
- Cloudflare Worker
- Backend APIs
- Environment configuration
- Existing external integration contracts

Do not introduce PostgreSQL or another database.

Do not modify production data.

Do not modify authentication providers.

Avoid introducing additional database reads or
writes through React rendering and effect lifecycles.

All automated testing must use isolated Firebase
emulators or isolated test doubles.

Prevent live external operations, including:

- Production account creation
- Production login attempts
- Production Firestore operations
- Live Worker submissions
- Live notifications
- Unintended Storage operations
- Automatic database seeding

If safe isolation is unavailable, mark the affected
verification as unverified.

Do not start ngrok or public tunnels.

==================================================
15. REACT AND TYPESCRIPT QUALITY
==================================================

Use genuine React implementations.

Follow the existing strict TypeScript configuration.

Use:

- Functional components
- Typed component props
- Appropriate React state
- Appropriate hooks
- Explicit event handlers
- Proper effect cleanup
- Existing TypeScript services
- Typed routing and workspace definitions

Avoid:

- Widespread any
- @ts-ignore
- @ts-nocheck
- Unsafe type assertions
- Unnecessary state management libraries
- Unnecessary routing libraries
- Unnecessary dependencies
- Global state duplication
- Excessive component abstraction
- Full-page legacy HTML wrappers disguised as React

Do not migrate or rewrite unrelated service logic.

Do not disable existing TypeScript checks.

==================================================
16. TESTING AND REGRESSION VERIFICATION
==================================================

Use the existing testing infrastructure:

tests/migration/

Use the stabilized visual baseline:

migration-docs/baseline-post-stabilization/

Preserve existing verification coverage:

- 101 regression checks
- 178 utility equivalence checks
- 9 service equivalence batches

Do not remove or weaken existing assertions.

Add targeted React shell and navigation regression
tests where appropriate.

Verify:

APPLICATION STARTUP

- Development server startup
- Production preview startup
- React root initialization
- Firebase initialization
- Initial loading behaviour
- Existing authenticated session restoration

AUTHENTICATION

- Login page rendering
- Valid login
- Invalid login
- Login validation
- Logout
- Session restoration
- Account switching
- Forced password flows where available

ROUTING

- All five role dashboards
- Existing protected routes
- Unauthorized access handling
- Direct URL navigation
- Browser refresh
- Back and forward navigation
- Invalid routes
- Existing role-specific redirects
- All 85 role-route combinations where safely testable

WORKSPACE

- ERP and LMS switching
- Repeated switching
- Workspace persistence
- Workspace navigation history

LEGACY COMPATIBILITY

- Legacy view initialization
- Existing form interactions
- Existing event handlers
- Existing modals and notifications
- Existing charts and tables
- Listener registration and cleanup
- Repeated navigation

TECHNICAL CHECKS

- npm run typecheck
- npm run build
- npm run dev
- npm run preview
- Browser console errors
- React warnings
- Missing assets
- Failed network requests
- Duplicate Firebase operations
- Duplicate event handlers
- Unexpected rendering loops

Run targeted tests after each implementation stage.

Run the complete applicable regression suite before
declaring Phase 3.3A complete.

Fix migration-introduced regressions.

Do not fix unrelated pre-existing issues.

==================================================
17. VISUAL REGRESSION TESTING
==================================================

UI preservation is particularly important in this phase.

Compare original and migrated screenshots for:

- Login page
- Initial loading states
- All five role dashboards
- Navigation states
- Protected route transitions
- Student ERP workspace
- Student LMS workspace
- Representative legacy views
- Mobile application shell
- Tablet application shell

Use the existing seven viewport sizes where applicable.

Preserve existing screenshot conditions and test data.

Use targeted visual comparisons during implementation.

Do not repeatedly regenerate all 893 screenshots
during every checkpoint.

Investigate meaningful visual differences.

Do not hide regressions using broad screenshot masks,
overly permissive thresholds or replacement baselines.

Do not overwrite original baseline screenshots.

Store new verification evidence separately.

Clearly report:

- Screenshots compared
- Visual differences identified
- Differences corrected
- Remaining discrepancies
- Untested states

==================================================
18. USAGE LIMIT AND CHECKPOINT MANAGEMENT
==================================================

IMPORTANT: The current available usage allowance
may be limited.

This task may be interrupted before completion.

Work efficiently without sacrificing correctness.

Avoid:

- Repeating previous analysis
- Excessive terminal output
- Unnecessary source file reading
- Repeated dependency installation
- Repeated full screenshot generation
- Verbose explanations
- Unnecessary documentation duplication

Create and maintain:

migration-docs/UI_MIGRATION_STATUS.md

Track the following checkpoints:

CHECKPOINT 1
- Application shell dependency mapping

CHECKPOINT 2
- React root and bootstrap

CHECKPOINT 3
- Login UI and authentication-driven rendering

CHECKPOINT 4
- Routing and protected navigation

CHECKPOINT 5
- ERP/LMS workspace switching

CHECKPOINT 6
- Legacy view compatibility integration

CHECKPOINT 7
- Regression and visual verification

Adjust implementation order where dependencies
require it.

After every meaningful implementation checkpoint,
update:

- migration-docs/MIGRATION_STATUS.md
- migration-docs/SESSION_HANDOFF.md
- migration-docs/UI_MIGRATION_STATUS.md

Record:

- Completed implementation
- Files created
- Files modified
- Current active implementation
- Temporary compatibility mechanisms
- Completed verification
- Pending verification
- Partially completed work
- Remaining problems
- Exact next implementation steps

Prefer small, coherent implementation batches that
leave the application runnable whenever practical.

Save actual implementation changes directly to files.

Do not depend on receiving an advance warning before
usage exhaustion.

Ensure a fresh session can recover the migration
progress using documentation and the working tree.

Do not mark incomplete work as complete.

Continue autonomously while authorized work remains.

==================================================
19. FINAL COMPLETION REPORT
==================================================

Create:

migration-docs/PHASE_3_3A_REPORT.md

Create machine-readable verification evidence where
practical:

migration-docs/PHASE_3_3A_VERIFICATION.json

Include:

- React application shell status
- React root integration status
- Login UI migration status
- Authentication integration status
- Routing migration status
- Protected route verification
- Role-based navigation verification
- ERP/LMS switching verification
- Legacy view compatibility status
- Remaining legacy view controllers
- Temporary compatibility mechanisms
- TypeScript checking results
- Production build results
- Existing regression test results
- New regression test results
- Visual comparison results
- Files created and modified
- Existing limitations
- Unverified functionality
- Readiness for Phase 3.3B

Review Git diff and untracked files.

Verify that previous TypeScript implementations,
backend files, Firebase configuration, security
rules and existing CSS remain preserved.

Provide a concise final summary.

Do not claim successful migration based solely
on compilation or passing builds.

==================================================
20. EXECUTION AUTHORITY
==================================================

PHASE 3.3A IS FULLY AUTHORIZED.

Begin implementation immediately after restoring
necessary project context.

Do not ask for approval after individual checkpoints.

Do not stop after creating the React root.
Do not stop after converting the login interface.
Do not stop after routing implementation.

Continue until the complete authorized scope has
been implemented and verified, or a genuine blocker
prevents further progress.

If one task is blocked, continue independent work.

Do not expand the authorized scope.

Do not migrate individual dashboards.
Do not migrate individual ERP or LMS modules.
Do not begin Phase 3.3B.
Do not perform final legacy cleanup.

DO NOT COMMIT.
DO NOT PUSH.
DO NOT DEPLOY.

STOP AFTER PHASE 3.3A.
```

## Phase 3.2 authorization

This authorization ends with Phase 3.2. Prior stopping points are historical.

```text
# CAMPUSONE — PHASE 3.2 MASTER MIGRATION PROMPT
# BUSINESS SERVICES, FIREBASE AND AUTHENTICATION

You are continuing the existing CampusOne ERP + LMS
technology migration project.

PHASE 3.2 IS EXPLICITLY APPROVED IN ITS ENTIRETY.

Continue the in-place migration from vanilla JavaScript
to React + TypeScript + Vite.

This project is an existing functional application.
Preserving its behaviour is the highest priority.

==================================================
1. RESTORE EXISTING PROJECT CONTEXT
==================================================

Read the following documentation before implementation:

- migration-docs/SESSION_HANDOFF.md
- migration-docs/MIGRATION_RULES.md
- migration-docs/MIGRATION_PLAN.md
- migration-docs/MIGRATION_STATUS.md
- migration-docs/STABILIZATION_REPORT.md
- migration-docs/PHASE_3_1_REPORT.md
- migration-docs/PHASE_3_1_VERIFICATION.json

Use the following as the authoritative visual and
functional reference:

migration-docs/baseline-post-stabilization/

Inspect the existing working tree and relevant source
files.

Preserve all existing Phase 3.1 implementation,
including any uncommitted changes.

Do not repeat the entire Phase 1 analysis.
Do not recreate the existing project foundation.
Do not reinstall dependencies unnecessarily.

Use existing documentation to minimize redundant work.

==================================================
2. PREVIOUSLY COMPLETED WORK
==================================================

The following phases have been completed:

- Phase 1: Architecture analysis
- Phase 2: Original application baseline
- Phase 2.5: Existing bug fixes
- Phase 2.6: Functional stabilization
- Phase 3.1: Modern technology foundation

Phase 3.1 reported the following installed versions:

- React 19.3.1
- React DOM 19.3.1
- TypeScript 7.1.2
- Vite 8.4.6

Successfully migrated utilities:

- Validation
- Attendance calculator
- QR generator

Previous verification results:

- 101/101 existing regression checks
- 178/178 utility equivalence checks
- 5/5 role dashboards in both development and preview
- 98 visual comparisons reviewed
- 118 production output files verified
- Strict TypeScript checking passed
- Production build passed

The post-stabilization baseline contains:

- 893 screenshots
- 85 role-route combinations
- 7 viewport sizes
- 5 application roles

Treat these as previous verification results.
Verify the current implementation independently.

Do not change installed dependency versions unless
technically necessary.

==================================================
3. COMPLETE MIGRATION ROADMAP
==================================================

PHASE 3.1 — COMPLETED

- React, TypeScript and Vite foundation
- Initial project structure
- Utility migration
- Compatibility infrastructure

PHASE 3.2 — CURRENT AUTHORIZED TASK

- Business service migration
- Shared types and interfaces
- Firebase integration migration
- Firestore operation preservation
- Authentication service migration
- Session management migration
- Service dependency integration
- Regression and equivalence testing

PHASE 3.3 — FUTURE TASK

- Application shell
- Routing implementation
- React UI components
- Dashboards
- View controllers
- Individual application screens

PHASE 3.4 — FUTURE TASK

- Remaining integrations
- Remaining legacy implementation migration
- Temporary compatibility removal
- Migration completeness audit

Only Phase 3.2 is authorized at this time.

Do not begin Phase 3.3.

==================================================
4. ABSOLUTE NON-NEGOTIABLE REQUIREMENTS
==================================================

This is strictly a technology migration.

DO NOT:

- Redesign any part of the application.
- Change existing UI or UX.
- Modify CSS or visual appearance.
- Change user-facing messages.
- Add new application features.
- Remove existing features.
- Change business logic.
- Change existing calculations.
- Change validation rules.
- Change existing workflows.
- Modify authentication behaviour.
- Modify authorization behaviour.
- Change role-based permissions.
- Modify database schemas.
- Modify Firestore security rules.
- Modify Firestore indexes.
- Modify backend implementations.
- Change API contracts.
- Introduce unrelated optimization.
- Perform unnecessary refactoring.
- Fix unrelated existing bugs.
- Introduce placeholder implementations.
- Replace functionality with mock data.
- Simplify complex logic based on assumptions.
- Remove apparently unused functionality without
  establishing its purpose.
- Introduce unnecessary dependencies.

Every application modification must be directly
justified by Phase 3.2 migration requirements.

Preserve all previously implemented stabilization fixes.

==================================================
5. GIT AND PROJECT PROTECTION
==================================================

I am intentionally working on the existing main branch.

Working on main is explicitly authorized.

Do not require or create another Git branch.

Perform migration within the existing project root.

Do not create a separate migrated application.

You are strictly prohibited from executing:

- git add
- git commit
- git push
- git pull
- git reset
- git clean
- git checkout
- git switch
- git restore
- git merge
- git rebase
- git stash

Do not perform any other Git state-changing operation.

Read-only Git commands are allowed.

Before implementation:

- Inspect Git status.
- Identify current branch.
- Identify current commit.
- Identify existing modified and untracked files.
- Preserve all previous user and migration changes.

Do not delete original service implementations
prematurely.

Preserve all existing:

- Migration documentation
- Baseline evidence
- Test infrastructure
- Backup directories
- Configuration files
- Credentials and environment files
- Unrelated source files

Do not deploy anything.
Do not start public tunnels.

I will manually handle Git and deployment.

==================================================
6. STAGE A — SERVICE INVENTORY AND DEPENDENCY MAP
==================================================

The original application contained approximately:

- 44 business services
- 42 actively loaded business services
- 52 view controllers
- 109 global assignments
- 327 Firestore collection references across the
  original application

Verify actual service inventory against existing files.

Create:

migration-docs/SERVICE_MIGRATION_STATUS.md

For each service, record:

- Original filename
- Target TypeScript filename
- Public methods
- Existing global object names
- Existing callers
- Service dependencies
- Firebase dependencies
- Browser storage dependencies
- Initialization requirements
- Existing side effects
- Migration status
- Runtime integration status
- Verification status

Identify:

- Independent services
- Shared foundational services
- Firebase-dependent services
- Authentication-dependent services
- Services with circular dependencies
- Services with browser or DOM dependencies
- Previously inactive services
- Services tightly coupled to view controllers

Determine a dependency-aware migration sequence.

Do not activate previously inactive services.

Do not spend excessive time repeating earlier analysis.

Continue directly into implementation.

==================================================
7. STAGE B — SHARED TYPES AND INTERFACES
==================================================

Extend the existing strict TypeScript foundation.

Reuse existing types introduced during Phase 3.1.

Create accurate TypeScript interfaces based on the
actual existing application implementation.

Where applicable, introduce types for:

- Users
- User roles
- Authentication sessions
- Students
- Faculty
- Administrators
- Departments
- Classes
- Subjects
- Courses
- Academic sessions
- Attendance records
- Timetables
- Assignments
- Learning resources
- Quizzes
- Quiz submissions
- Examinations
- Results
- Leave applications
- Leave balances
- Financial records
- Library records
- Notifications
- Reports
- Firebase documents
- Service responses
- External integration payloads

Only introduce entities and fields that actually exist.

Do not invent fields.
Do not redesign database structures.

Preserve:

- Existing property names
- Existing identifiers
- Optional fields
- Nullable values
- Timestamp representations
- Date formats
- Existing nested structures
- Existing enum-like values
- Existing API response structures

Adapt TypeScript definitions to existing application
data and runtime behaviour.

Do not change existing data to satisfy TypeScript.

Maintain strict TypeScript checking.

Avoid:

- Widespread any usage
- @ts-ignore
- @ts-nocheck
- Unsafe type assertions
- Fake declarations hiding runtime implementation gaps
- Disabling compiler checks
- Unnecessary generic abstractions

Use appropriate type narrowing and accurate interfaces.

==================================================
8. STAGE C — FIREBASE FOUNDATION
==================================================

Preserve Firebase 10.8.1 Compat SDK.

Do not migrate Firebase to the modular SDK.

Do not upgrade Firebase.

Migrate existing Firebase integration into accurately
typed TypeScript-compatible implementations.

Preserve:

- Existing Firebase configuration values
- Existing Firebase project
- Initialization order
- Existing app instance names
- Existing secondary application behaviour
- Firebase Authentication
- Firebase Firestore
- Firebase Storage
- Firebase Messaging
- Existing Functions SDK integration
- Local emulator configuration
- Existing UAT mode
- Existing persistence settings
- Existing authentication observers

Do not introduce additional Firebase instances unless
required by an existing implementation.

Prevent migration-related:

- Duplicate Firebase initialization
- Duplicate Auth observers
- Duplicate snapshot listeners
- Duplicate Firestore operations
- Authentication race conditions
- Accidental account switching
- Unexpected session termination
- Unnecessary reinitialization
- Duplicate notification handling

Preserve existing Firebase configuration sources and
protected files.

Preserve Firebase messaging service worker registration
URLs and existing behaviour.

Do not change Firebase Hosting configuration.

==================================================
9. STAGE D — BUSINESS SERVICE MIGRATION
==================================================

Migrate the complete existing business service layer
to genuine strict TypeScript implementations.

Work incrementally in dependency-aware batches of
approximately 3–6 related services.

Adjust batch sizes according to implementation
complexity and dependencies.

For every service:

1. Inspect its complete original implementation.
2. Identify existing public and private methods.
3. Identify all dependencies and callers.
4. Understand initialization side effects.
5. Identify database and external operations.
6. Define accurate TypeScript types.
7. Migrate the actual implementation.
8. Preserve existing business logic.
9. Preserve asynchronous execution behaviour.
10. Integrate the migrated implementation.
11. Verify runtime usage.
12. Run applicable equivalence tests.
13. Update the service migration checklist.

Preserve all existing:

- Public method names
- Function signatures
- Parameter order
- Optional arguments
- Default arguments
- Return values
- Return structures
- Promise behaviour
- Callback behaviour
- Error propagation
- Error messages
- Validation conditions
- Calculations
- Rounding and precision
- Date handling
- Timezone handling
- Object identity where required
- Method binding and this context
- Initialization sequence
- Service state
- Caching behaviour
- Browser storage keys
- Event dispatching
- Global accessibility
- Data synchronization

Do not perform mechanical file renaming.

Do not simply rename JavaScript files to TypeScript.

Do not create TypeScript wrappers that continue
delegating all implementation to the original
JavaScript and claim successful migration.

The actual business service logic must be migrated.

Previously inactive services must remain inactive.
Migrate them without activating them where appropriate,
or document their justified deferral.

==================================================
10. STAGE E — FIRESTORE OPERATION PRESERVATION
==================================================

Preserve exact existing Firestore operation behaviour.

Do not change:

- Collection names
- Document paths
- Document IDs
- Field names
- Existing field representations
- Query filters
- Query operators
- Query ordering
- Query limits
- Pagination behaviour
- Query cursors
- Timestamp handling
- Composite index requirements
- Transaction boundaries
- Batch write contents
- Atomic operations
- Merge behaviour
- Document update semantics
- Existing read conditions
- Existing write conditions

Preserve Firestore-specific values including:

- Timestamps
- Document references
- Server timestamps
- Field transforms
- Atomic increments
- Array operations
- Existing deletion markers

Do not convert Firestore-specific objects into plain
JSON when doing so changes their behaviour.

Preserve real-time:

- Snapshot listeners
- Subscription ownership
- Listener registration
- Listener cleanup
- Error handling
- Data synchronization

Ensure migration does not introduce additional
database operations through accidental execution.

Do not introduce new caching policies.

Do not change Firestore rules or indexes.

Do not introduce PostgreSQL, Prisma, Supabase or
any alternative database system.

Some Firestore operations may exist directly inside
legacy view controllers.

Do not migrate entire view controllers during this
phase solely to move those operations.

Document remaining view-level Firestore interactions
for Phase 3.3.

==================================================
11. STAGE F — AUTHENTICATION AND SESSION MANAGEMENT
==================================================

Migrate existing authentication-related service
implementations and session management to TypeScript.

Preserve existing:

- Login behaviour
- Logout behaviour
- Login persistence
- Session restoration
- Account switching
- Authentication state observers
- Role identification
- Role-based authorization
- Password reset workflows
- Forced password changes
- Authentication providers
- Protected route decisions
- LocalStorage keys
- SessionStorage keys
- Session expiration behaviour
- Existing redirect decisions
- Authentication error handling
- Existing secondary authentication instances
- User provisioning workflows

Preserve all five existing user roles.

Do not introduce additional roles.
Do not grant additional permissions.
Do not bypass existing authorization checks.

Keep existing application shell and view controllers
responsible for rendering and navigation until
Phase 3.3.

If authentication logic is tightly coupled to the
legacy application shell, extract only the necessary
service logic while preserving execution order.

Verify repeated:

- Login
- Logout
- Page refresh
- Session restoration
- Navigation
- Account switching

Ensure no duplicate listeners or stale user state
are introduced by migration.

==================================================
12. PRESERVE PREVIOUS BUG FIXES
==================================================

Explicitly preserve all verified Phase 2.5 and
Phase 2.6 stabilization work.

Include applicable regression coverage for:

- Student attendance permissions
- Student quiz access
- Student quiz submission history
- Student submission privacy
- Answer-key protection
- Quiz submission deadlines
- Faculty leave balance handling
- Missing leave balance documents
- Faculty leave approvals
- Department persistence
- Class persistence
- Subject persistence
- Academic records after page refresh
- Academic records after logout and login
- Previously resolved repeated rendering issues
- Previously resolved report generation issues

Do not introduce arbitrary default leave balances.

Do not reintroduce mock data fallbacks where genuine
persistent operations were already established.

Preserve existing unrelated mock catalog behaviour
unless a migration requirement explicitly affects it.

Preserve documented security-rule limitations.

Do not silently change application behaviour to
make a test pass.

==================================================
13. STAGE G — LEGACY COMPATIBILITY
==================================================

Existing dashboards and view controllers will remain
legacy JavaScript implementations until Phase 3.3.

Maintain compatibility with existing callers.

Reuse the compatibility infrastructure established
during Phase 3.1.

Provide typed compatibility bridges where required.

Preserve existing global service names temporarily.

Prevent:

- Duplicate service instances
- Duplicate method execution
- Competing legacy and migrated implementations
- Circular initialization problems
- Premature service execution
- Broken synchronous dependencies
- Missing global objects
- Incorrect method binding
- Broken inline event handlers
- Duplicate initialization side effects

The migrated TypeScript implementation must become
the active runtime implementation for every service
marked as migrated.

Do not execute original and migrated database-writing
implementations simultaneously for comparison.

Document every temporary compatibility mechanism.

Preserve the compatibility bridges required by
remaining legacy view controllers.

Track their future removal in Phase 3.4.

==================================================
14. PRODUCTION DATA AND BACKEND PROTECTION
==================================================

Protected resources include:

- Firebase project configuration
- Firestore security rules
- Firestore indexes
- Firebase Storage rules
- Cloud Functions
- Cloudflare Worker source
- Existing backend services
- Environment files
- Credentials
- Backup directories
- Original migration baselines

Do not modify these resources.

All automated database testing must use isolated
local Firebase emulators or isolated test doubles.

Verify isolation before executing application
workflows.

Pay particular attention to:

- Secondary Firebase Auth instances
- Firebase Storage access
- Cloudflare Worker submissions
- Firebase Messaging
- Automatic background operations
- Academic record seeders
- External integrations
- Account provisioning

Do not execute automated operations against
production resources.

Do not create, modify or delete production accounts.

Do not send live notifications.

Do not perform live Worker submissions.

Do not deploy any Firebase resources.

If safe isolation is unavailable, document the
affected verification as unverified.

Continue remaining independent implementation work.

Preserve existing manual ngrok compatibility.

Do not start ngrok or public tunnels.

==================================================
15. TESTING AND REGRESSION VERIFICATION
==================================================

Use the existing testing infrastructure located in:

tests/migration/

Preserve and execute all applicable existing checks:

- 101 existing regression checks
- 178 utility equivalence checks
- Additional service-level equivalence tests

Create targeted tests for migrated services where
existing coverage is insufficient.

Adapt test-loading mechanisms when necessary so that
tests exercise actual migrated TypeScript code.

Do not weaken existing assertions.
Do not delete existing tests.
Do not silently skip failing tests.
Do not report legacy-only tests as TypeScript
migration verification.

Verify applicable:

- Input and output equivalence
- Error handling
- Validation behaviour
- Database query construction
- Database write payloads
- Transaction behaviour
- Batch operations
- Listener registration and cleanup
- Authentication transitions
- Permission decisions
- Data persistence
- Browser storage behaviour
- Session restoration
- Service dependency interactions

After each completed service batch:

- Run strict TypeScript checks.
- Run relevant service tests.
- Run relevant regression checks.
- Verify runtime integration.
- Fix migration-introduced regressions.
- Record the results.

Run production builds at meaningful integration
checkpoints and at phase completion.

Avoid executing the entire expensive regression
suite after every individual service when targeted
verification is sufficient.

Before completing Phase 3.2:

- Run npm run typecheck.
- Run npm run build.
- Verify npm run dev.
- Verify npm run preview.
- Execute the complete applicable regression suite.
- Execute all utility equivalence checks.
- Execute new service equivalence checks.
- Verify all five role dashboards.
- Verify login, logout and session restoration.
- Verify student ERP and LMS workspace switching.
- Verify representative academic workflows.
- Verify representative service integrations.
- Check browser console errors.
- Check missing assets and failed requests.
- Check duplicate service execution.
- Check duplicate Firebase initialization.
- Check listener lifecycle behaviour.

Perform targeted visual comparisons against the
post-stabilization baseline.

Do not regenerate all 893 screenshots after every
implementation batch.

Store new verification evidence separately from
original baselines.

==================================================
16. CONTEXT AND USAGE LIMIT MANAGEMENT
==================================================

This is a substantial migration phase that may span
multiple usage windows or conversations.

Work efficiently in manageable batches.

Avoid:

- Repeated architectural analysis
- Excessive terminal output
- Printing complete source files unnecessarily
- Repeated dependency installation
- Repeated full baseline processing
- Unnecessary documentation duplication
- Verbose progress explanations
- Repeating successfully completed work

After EVERY completed service batch, update:

- migration-docs/MIGRATION_STATUS.md
- migration-docs/SESSION_HANDOFF.md
- migration-docs/SERVICE_MIGRATION_STATUS.md

Record:

- Current implementation stage
- Completed service names
- Remaining service names
- Modified files
- Created files
- Active TypeScript implementations
- Temporary compatibility bridges
- TypeScript verification results
- Regression results
- Known discrepancies
- Partially completed work
- Exact next implementation steps

Use the following status categories:

- NOT STARTED
- IN PROGRESS
- MIGRATED BUT UNVERIFIED
- MIGRATED AND VERIFIED
- BLOCKED
- INACTIVE AND PRESERVED

Keep checkpoints sufficiently frequent.

Do not depend on receiving advance warning before
usage limits or context limits are reached.

Ensure that another Codex conversation can resume
the migration safely using the working tree and
documentation.

If context compaction occurs, preserve all original
migration restrictions.

Do not interpret context compaction as authorization
to restart, redesign or expand the migration.

==================================================
17. FINAL COMPLETENESS AUDIT
==================================================

Before declaring Phase 3.2 complete, account for
every originally discovered business service.

Verify:

- Every service has an explicit migration status.
- Every migrated service has an actual TypeScript
  implementation.
- Active migrated services are used at runtime.
- Legacy service files are not executing alongside
  their migrated replacements.
- Previously inactive services remain inactive.
- Existing service contracts remain compatible.
- Existing database behaviour remains preserved.
- Existing authentication remains functional.
- Existing user permissions remain unchanged.
- Compatibility bridges are documented.
- Remaining view-level operations are documented.
- No unrelated application changes were introduced.
- Protected backend resources remain unchanged.

Do not claim complete migration based solely on
compilation or successful production builds.

Review Git diff and untracked files.

Identify any original service that could not be
fully migrated and explain the reason.

==================================================
18. FINAL DELIVERABLES
==================================================

Create:

migration-docs/PHASE_3_2_REPORT.md

Create machine-readable verification evidence where
practical:

migration-docs/PHASE_3_2_VERIFICATION.json

Include:

- Total services discovered
- Total services migrated
- Total services verified
- Total services actively using TypeScript
- Inactive services preserved
- Remaining legacy services
- Firebase integration migration status
- Authentication migration status
- Session management status
- Shared types introduced
- Compatibility bridges introduced
- Original-to-migrated file mappings
- TypeScript checking results
- Production build results
- Original regression results
- Utility equivalence results
- New service equivalence results
- Visual comparison results
- Database operation verification results
- Known limitations
- Unverified integrations
- Remaining view-level database operations
- Readiness for Phase 3.3

Update all relevant migration tracking documents.

Provide a concise completion summary in chat.

Keep detailed implementation evidence inside
migration documentation.

==================================================
19. EXECUTION AUTHORITY
==================================================

PHASE 3.2 IS FULLY AUTHORIZED.

Begin actual implementation immediately after
restoring necessary project context.

Continue autonomously through all approved stages.

Do not request approval after every service.
Do not request approval after every batch.
Do not stop after dependency mapping.
Do not stop after creating interfaces.
Do not stop after Firebase initialization.
Do not stop after migrating a few sample services.

Continue until the entire authorized scope has
been completed or a genuine blocker prevents
further progress.

If one service is blocked, continue with other
independent services.

Only request my intervention when:

- An existing functionality must change.
- A protected backend resource must be modified.
- A database schema modification is required.
- A security-rule modification is required.
- A destructive operation requires authorization.
- A genuine technical decision cannot be resolved
  from existing code and documentation.

Do not invent additional migration phases.

Do not begin Phase 3.3.
Do not migrate dashboards or application views.
Do not perform final legacy cleanup.

DO NOT COMMIT.
DO NOT PUSH.
DO NOT DEPLOY.

STOP AFTER PHASE 3.2.
```

## Phase 3.1 authorization

```text
# CAMPUSONE — PHASE 3.1
# PROJECT FOUNDATION AND INITIAL TECHNOLOGY MIGRATION

You are continuing an existing ERP + LMS application
migration project called CampusOne.

Phase 1, Phase 2, Phase 2.5 and Phase 2.6 have
already been completed.

PHASE 3.1 IS EXPLICITLY APPROVED.

Begin actual technology migration within the existing
project directory.

==================================================
1. RESTORE PROJECT CONTEXT
==================================================

Read the following documentation:

- migration-docs/SESSION_HANDOFF.md
- migration-docs/MIGRATION_RULES.md
- migration-docs/MIGRATION_PLAN.md
- migration-docs/MIGRATION_STATUS.md
- migration-docs/BASELINE_REPORT.md
- migration-docs/BUG_FIX_REPORT.md
- migration-docs/STABILIZATION_REPORT.md
- migration-docs/FILES.txt

Understand all previous technical decisions,
preservation requirements and migration restrictions.

The authoritative migration reference is:

migration-docs/baseline-post-stabilization/

The original application has already undergone
functional stabilization.

Preserve every previously implemented bug fix.

Do not repeat the entire architectural analysis.
Inspect relevant implementation files as necessary.

==================================================
2. CURRENT PROJECT BASELINE
==================================================

The existing application contains approximately:

- 44,476 active frontend source lines before stabilization
- 106 JavaScript source files
- 44 business services
- 52 view controllers
- 5 portal roles
- Firebase 10.8.1 Compat
- Custom hash-based routing
- Existing custom CSS
- Firebase and Cloudflare Worker integrations

Latest verified baseline:

- 101/101 regression checks passed
- 85/85 role-route combinations covered
- 893 baseline screenshots
- 7 viewport sizes

Treat these as historical baseline results.
Verify current results independently where applicable.

==================================================
3. COMPLETE MIGRATION ROADMAP
==================================================

Phase 3 is divided into four approved work boundaries:

PHASE 3.1 — Current task
- React project foundation
- TypeScript configuration
- Vite configuration
- Dependency management
- Shared types and interfaces
- Utility migration
- Temporary compatibility infrastructure
- Initial build and regression verification

PHASE 3.2 — Future task
- Business services migration
- Firebase integration migration
- Authentication and session management
- Database interaction services

PHASE 3.3 — Future task
- Application shell
- Routing
- Shared UI components
- Role-specific dashboards
- All view controllers and modules

PHASE 3.4 — Future task
- Remaining third-party integrations
- Remaining legacy implementation migration
- Temporary compatibility removal
- Migration completeness audit

ONLY PHASE 3.1 IS AUTHORIZED AT THIS TIME.

Do not begin Phase 3.2 without explicit approval.

==================================================
4. ABSOLUTE PROJECT RESTRICTIONS
==================================================

Perform an in-place migration.

I am intentionally working on the existing main branch.

- Do not create another Git branch.
- Do not switch branches.
- Do not create a duplicate project.
- Do not create a separate migrated application.
- Do not commit or push.
- Do not stage files.
- Do not execute destructive Git commands.
- Do not deploy anything.
- Do not start public tunnels.
- Preserve all existing user changes.
- Preserve existing backups.
- Preserve all baseline evidence.
- Preserve migration documentation.
- Do not modify unrelated files.

Read-only Git inspection is permitted.

Check Git status, current branch and current commit
before beginning implementation.

Record the starting commit in migration documentation.

==================================================
5. FUNCTIONAL AND VISUAL PRESERVATION
==================================================

This is exclusively a technology migration.

DO NOT:

- Redesign any interface.
- Change existing layouts.
- Change colours or typography.
- Modify existing responsive behaviour.
- Replace existing CSS.
- Introduce Tailwind CSS.
- Introduce a new UI framework.
- Add new application features.
- Remove existing features.
- Modify business logic.
- Modify calculations or validations.
- Modify existing workflows.
- Change existing routes.
- Change existing permissions.
- Change authentication behaviour.
- Change user-facing text.
- Fix unrelated bugs.
- Perform unrelated optimization.
- Modify existing database structures.
- Modify backend implementations.

Preserve all previously stabilized functionality.

The existing application must remain usable throughout
this incremental migration.

==================================================
6. STAGE A — REACT AND VITE FOUNDATION
==================================================

Set up React, TypeScript and Vite within the existing
project root.

Inspect the current Node.js and npm environment.

Select stable, mutually compatible dependency versions.

Required dependencies where applicable:

- react
- react-dom
- typescript
- vite
- @vitejs/plugin-react
- @types/react
- @types/react-dom

Avoid unnecessary dependencies.

Use npm and generate an appropriate package-lock.json.

Do not use scaffolding commands that overwrite existing
project files or generate unwanted demo applications.

Do not introduce default React or Vite branding,
example pages, logos, counters or sample components.

Configure the following commands:

- npm install
- npm run dev
- npm run build
- npm run preview
- npm run typecheck

Use port 5173 for local development where available.

Preserve the existing HTML entry point and application
startup behaviour wherever technically possible.

Ensure the existing application can run through Vite
during the incremental migration.

==================================================
7. STAGE B — TYPESCRIPT CONFIGURATION
==================================================

Configure TypeScript with strict type checking for all
newly migrated TypeScript and TSX implementations.

Configure appropriate:

- tsconfig.json
- Application TypeScript configuration
- Vite configuration
- DOM and browser types
- React JSX support
- Module resolution
- Vite environment declarations

Ensure gradual coexistence with existing JavaScript.

Do not require the entire legacy JavaScript codebase
to pass strict TypeScript checks during Phase 3.1.

Do not weaken strict checking for migrated files.

Avoid:

- Widespread any types
- @ts-ignore
- @ts-nocheck
- Unnecessary type assertions
- Fake declarations hiding implementation errors
- Disabling compiler checks to obtain passing builds

Use accurate interfaces and unknown types where
appropriate.

==================================================
8. STAGE C — PROJECT STRUCTURE
==================================================

Establish an appropriate modern source structure.

Suggested structure:

src/
  app/
  components/
  config/
  hooks/
  services/
  types/
  utils/
  views/
  integrations/
  compatibility/

Adapt this structure to the approved migration plan
and actual application dependencies.

Do not create unnecessary empty files, placeholder
implementations or artificial abstractions.

Keep existing source files available during migration.

Do not reorganize unrelated repository directories.

Do not modify:

- Backend directories
- Cloudflare Worker implementation
- Firebase security rules
- Firebase indexes
- Firebase project configuration
- Existing backup directories
- Existing production credentials

==================================================
9. STAGE D — SHARED TYPES AND INTERFACES
==================================================

Inspect existing application data structures and
introduce accurate reusable TypeScript types.

Prioritize types required by Phase 3.1 utilities and
the upcoming service migration.

Where supported by existing implementations, define
types for relevant entities such as:

- Users
- Roles
- Students
- Faculty
- Departments
- Classes
- Subjects
- Courses
- Attendance
- Examinations
- Assignments
- Quizzes
- Leave applications
- Notifications
- Academic records

Only include entities and fields supported by actual
source code and documented requirements.

Do not invent database fields.

Do not change existing database schemas.

Preserve existing:

- Field names
- Optional fields
- Null handling
- Document identifiers
- Firestore timestamps
- Date formats
- Existing data representations

Do not perform a speculative redesign of the data model.

Defer types requiring extensive business service
analysis to Phase 3.2.

==================================================
10. STAGE E — UTILITY MIGRATION
==================================================

Identify all existing shared utility implementations.

Migrate appropriate standalone utility functions
from JavaScript to TypeScript.

For every migrated utility:

1. Inspect the complete original implementation.
2. Identify all existing callers.
3. Understand input and output behaviour.
4. Preserve existing function signatures.
5. Preserve edge cases.
6. Preserve calculation precision.
7. Preserve date and timezone behaviour.
8. Preserve formatting and validation behaviour.
9. Implement accurate TypeScript types.
10. Verify equivalent behaviour through tests.

Use actual TypeScript implementations.

Do not simply rename files from .js to .ts.

Do not rewrite or simplify algorithms unnecessarily.

Maintain compatibility with existing JavaScript
callers during incremental migration.

Ensure the migrated implementation is actually used
before marking a utility as migrated.

Do not migrate business services, authentication
services or view controllers during this stage.

==================================================
11. STAGE F — TEMPORARY COMPATIBILITY
==================================================

The existing application relies on:

- Global window objects
- Script loading order
- Inline event handlers
- Existing DOM manipulation
- Global services
- Legacy view controllers
- Firebase Compat SDK
- Custom hash routing

Introduce the minimum compatibility infrastructure
required to support incremental migration.

Preserve existing:

- Global function availability
- Script execution order
- Dependency initialization
- DOM readiness behaviour
- Authentication startup
- Existing application entry point

Avoid duplicate script execution and initialization.

Avoid rendering legacy and React application roots
over the same DOM elements.

Use React only for explicitly owned elements during
this transitional phase.

Do not replace or rewrite the existing application
shell during Phase 3.1.

Do not claim that legacy views are migrated merely
because React has been initialized.

Document every temporary compatibility mechanism
and its planned removal phase.

==================================================
12. FIREBASE AND BACKEND PROTECTION
==================================================

Preserve the existing Firebase 10.8.1 Compat SDK.

Do not convert Firebase APIs to the modular SDK.

Do not upgrade Firebase unnecessarily.

Do not change:

- Firebase project configuration
- Firestore collections
- Firestore queries
- Firestore security rules
- Firestore indexes
- Authentication providers
- Storage configuration
- Messaging behaviour
- Backend APIs
- Cloud Functions
- Cloudflare Worker implementation
- Environment variable values
- Existing authorization logic

Ensure Firebase is not initialized multiple times
as a result of the new development environment.

Preserve the Firebase messaging service worker URL.

Do not introduce PostgreSQL, Supabase or Prisma.

==================================================
13. ASSETS AND BUILD COMPATIBILITY
==================================================

Preserve existing:

- CSS files
- CSS loading order
- Images and icons
- Fonts
- Static assets
- CDN dependencies
- Existing integrity attributes
- JavaScript dependencies
- Relative asset paths
- Service worker registration paths

Ensure all required legacy scripts and assets remain
available in both development and production builds.

Do not copy the entire repository into the public
directory or production build.

Do not expose:

- .env files
- Credentials
- Backend source files
- Migration documentation
- Test artifacts
- Emulator data
- Backup directories
- Private configuration files

Verify the generated production build contains only
the resources required to run the frontend.

Ensure development and production build behaviour
remain equivalent.

==================================================
14. NGROK AND DEVELOPMENT SERVER
==================================================

Maintain compatibility with manual ngrok testing.

- Do not hardcode temporary ngrok URLs.
- Do not disable host validation globally.
- Do not disable CORS protections.
- Do not change existing Firebase domain settings.
- Do not expose private project directories.
- Do not start an ngrok tunnel.

I will handle manual ngrok testing separately.

Preserve existing localhost and UAT emulator behaviour.

==================================================
15. TESTING AND VERIFICATION
==================================================

Use the existing testing infrastructure in:

tests/migration/

Use the latest stabilized reference in:

migration-docs/baseline-post-stabilization/

After implementation:

1. Verify npm installation.
2. Run TypeScript checks.
3. Run the production build.
4. Verify Vite development server startup.
5. Verify the production preview.
6. Verify original application initialization.
7. Verify login and session restoration.
8. Verify custom hash routing.
9. Verify all five role dashboards.
10. Verify student ERP/LMS switching.
11. Verify migrated utility behaviour.
12. Check browser console errors.
13. Check missing assets and network failures.
14. Check duplicate initialization.
15. Run all 101 existing regression checks where
    safely executable.

Perform targeted visual comparisons across affected
pages and representative viewport sizes.

Do not unnecessarily regenerate all 893 screenshots
during every implementation batch.

Preserve existing test assertions.

Ensure tests for migrated utilities exercise the new
TypeScript implementations, not only legacy code.

Use isolated local Firebase emulators for automated
testing.

Never perform automated production database writes,
account creation, live notifications or external
Worker submissions.

If testing cannot be safely isolated, mark the
affected tests as unverified.

Fix regressions introduced by Phase 3.1.

Do not fix unrelated pre-existing issues.

==================================================
16. USAGE AND CONTEXT MANAGEMENT
==================================================

Work efficiently in manageable implementation batches.

Avoid:

- Excessive terminal output
- Repeated repository analysis
- Reading unrelated source files
- Printing entire source files unnecessarily
- Repeated explanations
- Unnecessary dependency installations
- Unnecessary screenshot generation

After every completed stage or substantial batch,
update:

- migration-docs/MIGRATION_STATUS.md
- migration-docs/SESSION_HANDOFF.md

Maintain records of:

- Completed implementation
- Modified files
- Newly created files
- Migrated utilities
- Remaining utilities
- Dependencies introduced
- Temporary compatibility mechanisms
- Verification results
- Known issues
- Current implementation state
- Exact next steps

Keep checkpoints sufficiently frequent so that
unexpected usage exhaustion does not cause loss of
migration progress.

Do not depend on receiving advance warning before
the usage limit is reached.

If interrupted, a fresh Codex session must be able
to inspect the working tree and resume safely.

==================================================
17. COMPLETION REPORT
==================================================

Create:

migration-docs/PHASE_3_1_REPORT.md

Include:

- React version
- TypeScript version
- Vite version
- Dependencies added
- Project structure established
- Files created
- Files modified
- Utilities migrated
- Types introduced
- Compatibility mechanisms introduced
- Development server status
- Production build status
- TypeScript checking results
- Regression testing results
- Visual comparison results
- Remaining limitations
- Readiness for Phase 3.2

Review Git diff and untracked files.

Confirm whether any protected or unrelated files
were modified.

Provide a concise completion summary.

==================================================
18. EXECUTION AUTHORITY
==================================================

Phase 3.1 is fully authorized.

Begin implementation immediately after restoring
the required project context.

Do not ask for approval after every stage.

Continue autonomously until Phase 3.1 is complete
or a genuine blocker prevents further progress.

Do not expand the scope.

Do not begin Phase 3.2.

Do not commit.
Do not push.
Do not deploy.

STOP AFTER PHASE 3.1.
```

## Phase 2.6 authorization

```text
APPROVED — PROCEED WITH PHASE 2.6 ONLY.

Resolve all three proposed functional issues according
to your stabilization plan.

Additional requirements:

- Investigate and verify the actual root causes.
- Preserve existing business logic and workflows.
- Preserve existing UI and design.
- Do not introduce unrelated changes.
- Do not weaken permissions or security rules.
- Do not assign arbitrary default leave balances.
- Do not replace persistent data with mock data.
- Do not change database schemas.
- Do not modify backend or security rules without
  separate approval.
- Use isolated emulators for automated testing.
- Preserve all previous fixes and baseline evidence.
- Run all existing and newly added regression tests.
- Update all migration documentation and handoff files.
- Continue working on main without Git state changes.

Keep context consumption efficient.

If additional unrelated bugs are discovered, document
them separately instead of expanding the current scope.

This should be the final planned stabilization phase
before technology migration.

After completion, provide a concise migration
readiness report, including any unresolved issues.

Do not start Phase 3.
Do not create additional phases without my approval.
Do not commit, push or deploy.

Stop after Phase 2.6.
```

## Historical instructions through Phase 2.5

## Phase 2.5 authorization and limits

~~~~text
# CAMPUSONE — PHASE 2.5: PRE-MIGRATION BUG FIXES

Phase 1 and Phase 2 have been completed.

Before starting the React + TypeScript migration,
I want to resolve the existing application bugs
identified during Phase 2.

PHASE 2.5 IS EXPLICITLY APPROVED.

PHASE 3 IS NOT YET APPROVED.

==================================================
1. RESTORE PROJECT CONTEXT
==================================================

Read the following documentation:

- migration-docs/SESSION_HANDOFF.md
- migration-docs/MIGRATION_RULES.md
- migration-docs/MIGRATION_PLAN.md
- migration-docs/MIGRATION_STATUS.md
- migration-docs/BASELINE_REPORT.md
- migration-docs/FILES.txt

Understand the existing architecture, baseline
results and identified bugs.

Do not repeat the entire Phase 1 analysis.

The previous restriction against fixing existing
bugs is temporarily overridden ONLY for the specific
issues authorized in this prompt.

==================================================
2. GIT AND PROJECT PROTECTION
==================================================

I am intentionally working on the existing main
branch.

- Do not create another Git branch.
- Do not require a separate branch.
- Do not switch branches.
- Do not commit or push anything.
- Do not perform destructive Git operations.
- Preserve all unrelated user changes.
- Preserve existing migration documentation.
- Preserve original baseline evidence.
- Do not deploy anything.

I will manually handle Git commits and pushes.

==================================================
3. AUTHORIZED BUG FIXES
==================================================

Investigate and resolve the following existing bugs.

BUG 1 — STUDENT ATTENDANCE PERMISSION ERROR

- Investigate Firestore permission errors.
- Inspect attendance queries, authentication state,
  role permissions and document access patterns.
- Determine the exact root cause.
- Correct frontend query or access logic where
  consistent with existing authorization requirements.
- Do not weaken Firestore security rules.
- Do not bypass authentication or authorization.
- Do not grant additional permissions unnecessarily.

If a Firestore security rule or backend modification
is genuinely required, explain the proposed change
and wait for my approval for that specific change.

BUG 2 — QUIZ AND LEAVE REPEATED RENDERING

- Investigate repeated rendering behaviour.
- Identify recursive rendering, duplicate listeners,
  repeated callbacks and unnecessary refresh cycles.
- Correct the underlying root cause.
- Preserve existing quiz and leave workflows.
- Preserve real-time functionality.
- Verify listener cleanup during navigation.
- Ensure no duplicate database operations occur.

BUG 3 — ACADEMIC MANAGEMENT TABLE REFRESHING

- Investigate continuously refreshing tables.
- Identify unnecessary rendering or data fetching.
- Prevent refresh loops.
- Preserve legitimate real-time updates.
- Preserve filtering, pagination and sorting.
- Preserve current user interactions.

BUG 4 — ADMIN REPORT GENERATION EXCEPTION

- Reproduce the runtime exception.
- Identify its exact root cause.
- Fix report generation functionality.
- Verify applicable report types and formats.
- Preserve existing calculations and report layouts.
- Verify generated files contain correct data.

BUG 5 — LABORATORY PAGE NOT FOUND

- Investigate the Laboratory navigation route.
- Inspect route registration, view controllers,
  permissions and existing implementations.
- Restore the intended existing functionality
  wherever an implementation exists.
- Preserve navigation and role-based access.

If the Laboratory module has never been implemented,
report it as a missing feature.

Do not invent a new Laboratory module or create
placeholder functionality without my approval.

BUG 6 — MOBILE RESPONSIVENESS AND CLIPPING

- Inspect existing baseline screenshots.
- Identify unintended horizontal overflow,
  clipped elements and inaccessible controls.
- Fix mobile layout issues using minimal CSS changes.
- Preserve existing desktop appearance.
- Preserve existing design language.
- Preserve typography, colours and branding.
- Preserve intended scrollable tables.
- Do not redesign the mobile interface.
- Do not hide content to mask overflow problems.
- Do not apply global overflow restrictions as a
  substitute for correcting layout problems.

==================================================
4. STRICT BUG-FIXING RULES
==================================================

This phase is exclusively for existing bug fixes.

DO NOT:

- Start React migration.
- Introduce TypeScript.
- Install Vite.
- Change the technology stack.
- Redesign any page.
- Introduce new features.
- Remove existing functionality.
- Perform unrelated refactoring.
- Perform unnecessary optimization.
- Upgrade dependencies unnecessarily.
- Rename unrelated files.
- Change existing business requirements.
- Modify database schemas.
- Change Firebase configuration.
- Modify backend services without approval.
- Modify security rules without approval.
- Modify unrelated functionality.
- Rewrite entire files when targeted fixes suffice.

Prefer minimal, targeted and maintainable changes.

Fix root causes rather than hiding symptoms.

Do not suppress errors, remove error reporting,
disable validation or weaken existing tests to
make a bug appear resolved.

If additional unrelated bugs are discovered,
document them separately without fixing them.

==================================================
5. ROOT CAUSE AND REGRESSION TESTING
==================================================

For each authorized bug:

1. Reproduce the issue where safely possible.
2. Identify the root cause.
3. Record affected files and functions.
4. Implement the smallest appropriate correction.
5. Verify that the original issue is resolved.
6. Verify related functionality remains unchanged.
7. Add targeted regression coverage where practical.
8. Document the result.

Use the existing testing infrastructure located in:

tests/migration/

Run all 52 existing automated tests.

Preserve existing test assertions and coverage.

Additional regression tests may increase the
total test count.

Do not modify existing tests simply to make them pass.

==================================================
6. DATABASE AND FIREBASE PROTECTION
==================================================

Use the existing Firebase project configuration
without changing its values.

Use isolated local Firebase emulators for automated
testing wherever applicable.

Do not perform production database writes,
deletions, account creation or external submissions.

Do not introduce another cloud database.

Preserve existing ngrok behaviour.

I will manually test the application through ngrok
using the existing Firebase database.

==================================================
7. VISUAL VERIFICATION
==================================================

Use the original Phase 2 baseline containing:

- 691 screenshots
- 113 UI states
- 7 viewport sizes
- 5 user roles
- 46 route destinations

Compare affected pages before and after bug fixes.

Verify that unrelated UI remains unchanged.

Reattempt the six previously unverified quiz and
leave role-route combinations after resolving the
repeated rendering issues.

Verify all affected desktop, tablet and mobile
layouts.

==================================================
8. ESTABLISH UPDATED MIGRATION BASELINE
==================================================

After completing the bug fixes, establish an updated
baseline for the upcoming migration.

Do not overwrite or delete the original Phase 2
baseline evidence.

Store updated evidence separately in:

migration-docs/baseline-post-fixes/

Capture updated screenshots using the same testing
conditions and viewport matrix wherever possible.

Run the complete applicable regression suite again.

Record all approved differences between the original
baseline and the corrected application.

The verified post-fix baseline must become the
reference for Phase 3 migration.

Do not treat previously fixed bugs as behaviour
that must be preserved during migration.

==================================================
9. DOCUMENTATION AND SESSION CONTINUITY
==================================================

Create:

migration-docs/BUG_FIX_REPORT.md

For every issue document:

- Bug description
- Root cause
- Affected files
- Changes implemented
- Verification evidence
- Regression test results
- Remaining limitations

Update:

- MIGRATION_STATUS.md
- BASELINE_REPORT.md
- SESSION_HANDOFF.md
- MIGRATION_RULES.md
- MIGRATION_PLAN.md

Ensure the next Codex session understands:

- Which bugs have been fixed.
- Which bugs remain unresolved.
- Which baseline must be used.
- That working on main is explicitly authorized.
- That a separate Git branch is not required.
- That technology migration has not yet started.

Keep documentation sufficient for a fresh Codex
session to continue without previous chat history.

==================================================
10. AUTONOMOUS EXECUTION
==================================================

Proceed with all six authorized bug investigations
and fixes.

Do not ask for confirmation after every bug.

If one issue requires additional authorization,
continue independently with the remaining issues.

Manage context consumption efficiently.

Avoid unnecessarily lengthy terminal output and
repeated analysis.

Do not claim successful fixes without verification.

==================================================
11. COMPLETION REPORT
==================================================

Provide a concise report containing:

- Total bugs investigated
- Total bugs fixed and verified
- Bugs fixed but unverified
- Bugs remaining unresolved
- Root cause of each bug
- Files modified
- Existing automated test results
- New regression test results
- Updated screenshot count
- Remaining visual verification gaps
- Backend or security rule changes requiring approval
- Updated migration readiness assessment

Review the complete Git diff and confirm whether
any unrelated changes were introduced.

Do not commit.
Do not push.
Do not deploy.
Do not start migration.

STOP AFTER PHASE 2.5.

Wait for my explicit approval before Phase 3.
~~~~

## Earlier instructions

The following two briefs are retained verbatim. Apply the latest approval above first. Keep the Spark constraint and repository instructions in AGENTS.md. The target stack is an exception to the vanilla default only once migration is approved.

## Phase 2 authorization and limits

~~~~text
APPROVED — START PHASE 2 ONLY.

Proceed with the migration baseline and regression
testing preparation for CampusOne.

All original master prompt requirements remain active.
Use the existing Phase 1 analysis. Do not repeat the
entire analysis unnecessarily.

IMPORTANT: Manage context consumption efficiently.
Avoid excessive terminal output, repeated file reading
and unnecessarily lengthy responses.

==================================================
1. PROJECT PROTECTION
==================================================

- Perform all work within the existing project folder.
- Verify current Git branch and working tree.
- Do not perform Git state-changing operations.
- Do not modify existing application source code.
- Do not modify existing backend code.
- Do not modify Firebase configuration.
- Do not change existing database behaviour.
- Do not delete any existing files.
- Do not deploy anything.
- Do not start actual migration during this phase.

Only testing, documentation and migration tracking
files may be created where necessary.

==================================================
2. MIGRATION DOCUMENTATION
==================================================

Create the following persistent documentation files
inside a migration-docs directory.

1. MIGRATION_STATUS.md
2. MIGRATION_PLAN.md
3. MIGRATION_RULES.md
4. BASELINE_REPORT.md
5. SESSION_HANDOFF.md

MIGRATION_STATUS.md must contain:

- Current migration phase
- Overall progress
- Complete module checklist
- All services and view controllers
- Original-to-migrated file mapping
- Completed and pending tasks
- Verification status
- Known issues and blockers

MIGRATION_PLAN.md must contain:

- Phase 1 architectural findings
- Current technology stack
- Target technology stack
- Proposed directory structure
- Dependency requirements
- Module-wise migration sequence
- Technical risks and mitigation plans

MIGRATION_RULES.md must contain:

- All original master prompt requirements
- All preservation constraints
- UI and functionality restrictions
- Firebase and backend protection rules
- Git restrictions
- Testing requirements
- My additional instructions

Preserve every important requirement accurately.

==================================================
3. FIREBASE AND NGROK REQUIREMENTS
==================================================

Preserve the existing Firebase project, Firestore
database and Firebase SDK integration.

I will manually test the migrated application through
ngrok using the existing Firestore database.

- Do not introduce a separate cloud database.
- Do not change existing ngrok behaviour.
- Do not change Firebase project configuration.
- Do not change existing authentication behaviour.
- Do not migrate to PostgreSQL.
- Do not modify Firebase security rules.

For automated testing, use existing local Firebase
emulators wherever possible.

Verify isolation of secondary Firebase Authentication
instances, Firebase Storage, Cloudflare Worker and
other external integrations before executing tests.

Do not perform automated writes, updates, deletions
or account creation against production services.

If isolation cannot be guaranteed, skip the affected
test and document it as unverified.

==================================================
4. ORIGINAL APPLICATION BASELINE
==================================================

Establish a reference baseline before migration.

- Run the original application safely.
- Identify existing runtime errors.
- Record existing console errors.
- Record existing failed network requests.
- Document existing application bugs.
- Document existing navigation behaviour.
- Document important user workflows.
- Record existing calculations and validations.
- Document authentication and session behaviour.

Do not fix existing application bugs.

==================================================
5. VISUAL REGRESSION BASELINE
==================================================

Check Playwright and Chromium availability.

Install necessary local testing dependencies in an
isolated testing directory if required.

Capture baseline screenshots of accessible:

- Login screens
- All five role dashboards
- ERP and LMS workspaces
- Navigation and sidebars
- All available modules
- Forms and tables
- Modals and dropdowns
- Charts and reports
- Loading and empty states
- Responsive layouts

Use the viewport matrix proposed in Phase 1.

Store screenshots in an organized baseline directory
outside application source directories.

Use isolated test data and prevent sensitive user
information from appearing in saved artifacts.

Do not claim visual verification for inaccessible
pages or missing screenshots.

==================================================
6. EXISTING AUTOMATED TESTS
==================================================

Execute all applicable existing automated test suites
after verifying safe testing isolation.

Record:

- Total tests
- Passed tests
- Failed tests
- Skipped tests
- Blocked tests
- Existing failures
- Reasons for failures

Preserve existing test assertions.

Document how the current Node VM based test harness
will be adapted during TypeScript migration.

Do not modify existing test assertions to obtain
passing results.

==================================================
7. SESSION CONTINUITY — CRITICAL
==================================================

The current conversation has already consumed a
significant portion of its available context.

Prepare the project so that a completely fresh Codex
conversation can continue the migration without
requiring access to this conversation.

Create SESSION_HANDOFF.md containing:

- Project name and purpose
- Original migration objective
- Current architecture
- Target architecture
- All approved technical decisions
- All non-negotiable restrictions
- Summary of Phase 1 findings
- Summary of Phase 2 results
- Current Git state
- Important file locations
- Protected files and directories
- Firebase integration details without secrets
- Existing testing infrastructure
- Commands required to run tests
- Remaining migration tasks
- Known risks and unresolved issues
- Exact instructions for beginning Phase 3
- References to all migration documentation

Ensure the handoff is self-contained.

A new Codex session must be able to understand the
project and continue from Phase 3 by reading these
documents.

Do not store credentials, private keys, tokens or
sensitive database records in documentation.

==================================================
8. FINAL VERIFICATION
==================================================

Before completing Phase 2:

- Verify original application source files remain
  unchanged.
- Verify backend files remain unchanged.
- Verify Firebase configuration remains unchanged.
- Review Git status and Git diff.
- List all newly created files.
- Verify migration documentation is complete.
- Verify session handoff accuracy.

==================================================
9. COMPLETION REPORT
==================================================

Provide a CONCISE summary containing:

- Baseline screenshots captured
- Roles and modules covered
- Automated test results
- Existing bugs discovered
- Firebase isolation status
- Remaining risks
- Files created
- Migration readiness assessment
- Session handoff location

Keep detailed findings inside documentation files
instead of printing everything in the conversation.

Do not repeat the complete Phase 1 report.

STOP AFTER PHASE 2.

Do not start Phase 3.
Do not install React, TypeScript or Vite yet.
Wait for my explicit approval.
~~~~

## Original master prompt

~~~~text
# MASTER PROMPT — ERP + LMS COMPLETE CODEBASE MIGRATION

## ROLE

Act as a senior software architect, frontend migration
engineer, TypeScript expert and regression testing engineer.

You are responsible for migrating an existing, functional
ERP + LMS web application to a modern technology stack.

The application was originally developed using Google
Antigravity with Gemini models.

Treat this project as a production-critical application
containing existing business logic, workflows, database
integrations and user interfaces that must be preserved.

========================================================
1. PRIMARY OBJECTIVE
========================================================

Migrate the complete existing frontend codebase from:

CURRENT STACK
- HTML
- CSS
- Vanilla JavaScript
- Firebase Firestore
- Existing backend and integrations

TARGET STACK
- React (latest stable compatible version)
- TypeScript
- Vite
- Existing CSS
- Existing Firebase Firestore
- Existing backend and integrations

Use stable, mutually compatible dependencies.

The sole objective is technology stack migration.

The migrated application must look, feel and function
exactly like the existing application.

The user should experience no intentional difference
between the original and migrated application.

========================================================
2. ABSOLUTE NON-NEGOTIABLE RULES
========================================================

DO NOT:

- Redesign the application.
- Modernize the visual appearance.
- Add new features.
- Remove existing features.
- Modify business logic.
- Change application behaviour.
- Change existing workflows.
- Change existing calculations.
- Modify validation rules.
- Modify user permissions.
- Modify authentication behaviour.
- Modify authorization behaviour.
- Change database structures.
- Change existing backend functionality.
- Introduce unnecessary abstractions.
- Perform unrelated refactoring.
- Perform unnecessary optimization.
- Fix unrelated existing bugs.
- Replace working functionality with placeholders.
- Remove code simply because it appears unused.
- Rewrite complex logic based on assumptions.
- Simplify existing functionality.
- Introduce mock data into the application.
- Introduce demo implementations.
- Leave incomplete implementations.
- Silently skip any module.
- Change existing functionality for convenience.
- Make unrelated formatting changes.
- Modify files outside the project directory.

Every modification must be directly justified by
the migration requirements.

If existing code contains a bug, document it separately.
Do not fix it without explicit permission unless it
prevents the migration itself, in which case report it
before changing the affected behaviour.

========================================================
3. PROJECT DIRECTORY AND GIT PROTECTION
========================================================

The original project has already been pushed to Git.

Perform an IN-PLACE MIGRATION within the existing project
directory.

- Do not create a separate copy of the entire project.
- Do not create a migrated-project directory.
- Use the current project root.
- Preserve the existing Git repository.
- Preserve existing Git history.
- Respect all existing uncommitted user changes.
- Do not modify the .git directory.
- Do not modify .gitignore unnecessarily.
- Do not overwrite unrelated files.
- Do not delete original files until their replacements
  have been implemented and verified.
- Preserve all existing assets and configuration files
  unless a specific migration change is necessary.

Before starting, inspect the current Git status and
current branch using read-only commands.

You are STRICTLY PROHIBITED from executing:

- git add
- git commit
- git push
- git pull
- git reset
- git clean
- git restore
- git checkout
- git switch
- git merge
- git rebase
- git stash
- Any other Git operation that changes repository state

Git operations, final approval and deployment will be
handled manually by me.

Read-only Git commands are allowed.

========================================================
4. UI/UX PRESERVATION
========================================================

Maintain pixel-level visual equivalence wherever possible.

Preserve all existing:

- Page layouts
- Dashboard layouts
- Sidebars
- Navigation bars
- Headers and footers
- Colours and gradients
- Typography
- Font sizes and weights
- Margins and padding
- Borders and border radius
- Shadows
- Animations and transitions
- Hover effects
- Icons and images
- Buttons
- Forms
- Tables
- Charts and graphs
- Modals and popups
- Dropdowns
- Notifications and toasts
- Loading screens
- Skeleton loaders
- Empty states
- Error messages
- Dark and light themes
- Responsive breakpoints
- Mobile and tablet layouts
- Scrolling behaviour
- Print layouts

Preserve existing CSS wherever technically possible.

Do not introduce Tailwind CSS, Bootstrap, Material UI,
Shadcn UI or another UI framework unless it is already
part of the existing application.

Preserve existing CSS class names, element IDs,
selectors, CSS variables, DOM structure and styling
order wherever required for compatibility.

Do not introduce additional wrapper elements that
change layouts or existing CSS behaviour.

Do not change user-facing text, spelling, labels,
messages, branding or terminology.

========================================================
5. BUSINESS LOGIC AND FUNCTIONALITY
========================================================

Preserve every existing feature and module discovered
during analysis.

This includes, wherever present:

- Login and registration
- Authentication
- Role-based dashboards
- Admin management
- Student management
- Faculty management
- Attendance management
- Fee management
- Academic management
- Course management
- LMS functionality
- Assignments
- Examinations
- Results and grading
- Timetables
- Notifications
- Reports
- Analytics
- Search and filtering
- Sorting and pagination
- File uploads and downloads
- PDF generation
- Excel and CSV exports
- Printing
- Profile management
- Settings
- All other existing modules

This list is illustrative, not exhaustive.

Discover the actual modules from the source code.
Do not create modules that do not already exist.

Preserve:

- Function inputs and outputs
- Mathematical calculations
- Rounding and precision
- Date and time handling
- Time zones
- Validation conditions
- Conditional rendering
- Event handling
- Keyboard shortcuts
- Form submission behaviour
- Error handling
- Confirmation dialogs
- Default values
- State transitions
- Data formatting
- Asynchronous execution order
- Existing edge case behaviour

Every existing interactive element must continue
working after migration.

========================================================
6. FIREBASE AND FIRESTORE PROTECTION
========================================================

The application currently uses Firebase Firestore.

A PostgreSQL migration may happen in the future.
It is completely outside the scope of this task.

DO NOT:

- Introduce PostgreSQL.
- Introduce Supabase.
- Introduce Prisma.
- Replace Firebase.
- Change Firebase project configuration.
- Change Firebase credentials.
- Change Firestore security rules.
- Change Firebase Storage rules.
- Change Firestore indexes.
- Change collection names.
- Change document structures.
- Change document IDs.
- Change field names or data types.
- Change database relationships.
- Change database queries.
- Change authentication providers.
- Change user roles or permissions.
- Change Cloud Functions.
- Change existing Firebase Hosting configuration.
- Upgrade Firebase SDK unnecessarily.
- Run database migration scripts.
- Run Firebase deployment commands.
- Modify production database records.

Preserve existing:

- Firestore CRUD operations
- Real-time listeners
- Query filters
- Query ordering
- Transactions
- Batch writes
- Document references
- Authentication sessions
- Persistent login behaviour
- Firebase Storage integrations
- Existing data synchronization
- Server timestamps
- Offline behaviour, if implemented
- Existing error handling

Ensure React lifecycle changes do not introduce:

- Duplicate Firestore listeners
- Duplicate database writes
- Duplicate API requests
- Infinite render loops
- Memory leaks
- Unnecessary database reads
- Multiple Firebase initializations
- Authentication race conditions
- Duplicate form submissions

Use proper lifecycle cleanup where required.

Never use production database writes for automated
testing. Use an isolated test environment, Firebase
Emulator or mocks restricted to test files.

If safe database testing is unavailable, report the
affected functionality as unverified.

========================================================
7. BACKEND AND API PRESERVATION
========================================================

Keep the existing backend untouched.

Preserve all existing:

- API endpoints
- HTTP methods
- Request headers
- Request parameters
- Request bodies
- Response structures
- Authentication tokens
- API integrations
- Webhooks
- Third-party services
- Payment integrations
- File storage integrations
- Backend communication protocols

Do not introduce a new backend framework.

Do not create a new server unless it is technically
required and explicitly approved.

Do not change environment variable values.

Do not modify .env files or expose private credentials,
server secrets or service account keys in frontend code,
logs or reports.

========================================================
8. REACT AND TYPESCRIPT MIGRATION
========================================================

Use React with TypeScript and Vite.

Follow these migration principles:

- Convert HTML pages into equivalent React components.
- Convert JavaScript into equivalent TypeScript.
- Use TSX for React components.
- Use functional components and React Hooks.
- Preserve existing JavaScript logic.
- Reuse existing utility functions.
- Extract reusable components where appropriate.
- Maintain a clear and understandable folder structure.
- Preserve existing CSS and static assets.
- Use meaningful TypeScript interfaces and types.
- Enable strict TypeScript checking.
- Avoid unnecessary use of any.
- Avoid suppressing TypeScript errors.
- Avoid unnecessary type assertions.
- Avoid unnecessary external libraries.
- Avoid introducing complex state management.
- Do not introduce Redux or Zustand unless justified.
- Do not introduce unnecessary design patterns.
- Do not replace existing libraries unnecessarily.

Convert direct DOM manipulation into equivalent React
state, events, effects and refs where appropriate.

Preserve behaviour when converting:

- addEventListener
- onclick and other inline handlers
- DOMContentLoaded
- window.onload
- setTimeout
- setInterval
- DOM queries
- Dynamic HTML generation
- Global variables
- Custom events
- Browser history
- Third-party DOM libraries

Preserve compatibility with existing third-party
libraries and scripts.

Do not blindly rewrite working JavaScript logic.

React components should reproduce the existing
application's behaviour faithfully.

========================================================
9. ROUTING AND BROWSER COMPATIBILITY
========================================================

Preserve existing:

- URLs
- Page routes
- HTML page URLs
- Deep links
- Query parameters
- URL fragments
- Navigation behaviour
- Redirects
- Browser back and forward functionality
- Page refresh behaviour
- Bookmarked URLs
- Protected routes
- Role-based redirects
- LocalStorage keys
- SessionStorage keys
- Cookies
- Session persistence

Use React Router or an appropriate Vite multi-page
architecture based on the existing application.

Do not force a single-page application architecture
if it breaks existing behaviour or URL compatibility.

Users must be able to open existing URLs directly
without encountering unexpected 404 errors.

Do not change production hosting configuration without
my explicit approval. Report any required hosting
changes separately.

========================================================
10. LOCAL DEVELOPMENT AND NGROK SUPPORT
========================================================

I will manually test the migrated application using
localhost and ngrok.

Ensure the migrated application supports:

- npm install
- npm run dev
- npm run build
- npm run preview
- npm run typecheck

Use Vite's default development port 5173 where available.

Ensure compatibility with ngrok.

Requirements:

- Do not hardcode localhost URLs unnecessarily.
- Do not hardcode temporary ngrok URLs.
- Preserve existing API and Firebase connections.
- Ensure static assets load through ngrok.
- Ensure routing works through ngrok.
- Ensure page refresh works through ngrok.
- Support configurable ngrok hostnames if required.
- Do not disable Vite host validation globally.
- Do not disable CORS or other security protections.
- Do not modify Firebase authorized domains yourself.

Document any manual Firebase authentication domain
configuration required for ngrok testing.

Do not start public tunnels or expose the application
publicly yourself.

I will handle ngrok and external testing manually.

========================================================
11. PHASE 1 — COMPLETE READ-ONLY ANALYSIS
========================================================

Before making ANY code changes, perform a complete
read-only analysis of the existing project.

Inspect:

1. Complete source directory structure.
2. Existing technology stack.
3. All HTML pages.
4. All CSS files.
5. All JavaScript files.
6. All application modules.
7. All dashboards.
8. All user roles and permissions.
9. All Firebase integrations.
10. All Firestore operations.
11. All authentication flows.
12. All backend services.
13. All API integrations.
14. All third-party libraries.
15. All routes and navigation flows.
16. All assets.
17. All configuration files.
18. Existing dependencies.
19. Shared functions and global variables.
20. Cross-file dependencies.
21. Existing build and deployment configuration.
22. Potential migration risks.

Identify dynamically loaded files and functionality
that may not be discoverable through static imports.

Do not modify any project files during Phase 1.
Do not install dependencies during Phase 1.
Do not execute scripts with unknown side effects.

Present a detailed analysis containing:

- Current project architecture
- Actual technology stack
- Total source files
- Total pages
- Total modules
- Total user roles
- Existing dependencies
- Firebase integration overview
- Proposed target architecture
- Proposed directory structure
- Original-to-migrated file mapping
- Module-wise migration sequence
- Migration risks
- Files that must remain untouched
- Proposed dependency changes
- Testing strategy
- Any blockers or uncertainties

Clearly distinguish confirmed findings from assumptions.

STOP after completing Phase 1.

Wait for my explicit approval before starting Phase 2.

========================================================
12. PHASE 2 — MIGRATION BASELINE
========================================================

After my approval:

- Establish a baseline of the existing application.
- Capture original screenshots wherever possible.
- Document existing routes and interactions.
- Record important user workflows.
- Establish regression tests for critical functionality.
- Record existing build or runtime errors.
- Create a migration progress checklist.
- Establish original-to-migrated file mappings.

Use safe, non-destructive testing.

Do not modify production data.

If a baseline cannot be captured for a particular
feature, document the reason.

========================================================
13. PHASE 3 — ACTUAL CODEBASE MIGRATION
========================================================

Perform migration incrementally, module by module.

Recommended sequence:

1. Configure React, TypeScript and Vite.
2. Establish the project structure.
3. Preserve existing assets and CSS.
4. Migrate shared utility functions.
5. Integrate existing Firebase functionality.
6. Migrate authentication and session handling.
7. Migrate routing and navigation.
8. Migrate shared UI components.
9. Migrate individual dashboards.
10. Migrate individual application modules.
11. Migrate remaining integrations.
12. Verify cross-module interactions.
13. Verify the complete application.

Adjust this sequence based on actual dependencies
discovered during Phase 1.

For each module:

- Read the complete original implementation.
- Identify every dependency.
- Understand its existing behaviour.
- Implement the equivalent migrated version.
- Verify functionality.
- Compare visual appearance.
- Check TypeScript errors.
- Check runtime errors.
- Update the migration checklist.
- Proceed to the next module.

Do not rewrite the entire application blindly in one
operation.

Do not stop after creating the project structure or
migrating a few sample pages.

Complete the entire approved migration.

Once Phase 2 is approved, continue through all remaining
phases autonomously unless an actual blocker or required
behavioural change needs my decision.

========================================================
14. CONTEXT AND PROGRESS MANAGEMENT
========================================================

This may be a large codebase.

Maintain a MIGRATION_STATUS.md file after Phase 1
approval containing:

- Migration objectives
- Preservation requirements
- Complete module checklist
- Original-to-migrated file mappings
- Completed modules
- Pending modules
- Verified functionality
- Unverified functionality
- Known issues
- Important technical decisions
- Remaining tasks

Update this file regularly.

If the conversation context becomes full or the session
is interrupted, use this file to resume the exact
migration progress.

Do not forget previous requirements.
Do not restart completed work unnecessarily.
Do not mark partially migrated modules as complete.

========================================================
15. PHASE 4 — REGRESSION TESTING
========================================================

Perform comprehensive regression testing.

VISUAL TESTING

- Compare original and migrated screenshots.
- Verify desktop layouts.
- Verify tablet layouts.
- Verify mobile layouts.
- Verify typography and spacing.
- Verify themes and animations.
- Verify modal and dropdown positioning.

FUNCTIONAL TESTING

- Verify login and logout.
- Verify authentication persistence.
- Verify all available user roles.
- Verify dashboard functionality.
- Verify every module and page.
- Verify buttons and interactive elements.
- Verify forms and validations.
- Verify search, sorting and filtering.
- Verify navigation and redirects.
- Verify calculations.
- Verify reports and exports.
- Verify uploads and downloads.
- Verify loading and error states.
- Verify browser refresh and direct URLs.

DATABASE TESTING

- Verify equivalent Firestore query construction.
- Verify equivalent read and write behaviour safely.
- Verify real-time listeners.
- Verify transaction behaviour.
- Verify that duplicate operations do not occur.
- Verify authentication integration.

TECHNICAL TESTING

- Run TypeScript checks.
- Run production build.
- Run available automated tests.
- Check browser console errors.
- Check runtime exceptions.
- Check broken imports.
- Check missing assets.
- Check broken links.
- Check React warnings.
- Check missing dependencies.
- Check development server compatibility.

Use browser automation such as Playwright where
available and appropriate.

Fix migration-introduced regressions without changing
the original intended behaviour.

A successful build alone does not prove successful
migration.

Never claim a test passed if it was not executed.

========================================================
16. PHASE 5 — FINAL CLEANUP AND AUDIT
========================================================

After migration and verification:

- Identify obsolete original source files.
- Remove only files fully replaced by verified
  migrated implementations.
- Preserve files whose purpose is uncertain.
- Remove temporary migration artifacts where safe.
- Preserve existing assets and configuration.
- Verify that no functionality was omitted.
- Review the complete Git diff.
- Check for accidental unrelated modifications.
- Verify backend files remain unchanged.
- Verify Firebase configuration remains unchanged.
- Verify no credentials were exposed.
- Verify production build succeeds.

Do not delete unrelated or untracked user files.

Do not use destructive Git commands for cleanup.

========================================================
17. FINAL DELIVERABLES
========================================================

Provide a final migration report containing:

1. Original technology stack.
2. Final technology stack.
3. Total pages discovered.
4. Total pages migrated.
5. Total modules discovered.
6. Total modules migrated.
7. Original-to-migrated file mapping.
8. Files created.
9. Files modified.
10. Files removed and reasons.
11. Dependencies added and reasons.
12. Dependencies removed and reasons.
13. TypeScript verification results.
14. Production build results.
15. Visual regression results.
16. Functional regression results.
17. Firebase compatibility results.
18. Backend preservation results.
19. Known existing issues.
20. Migration-introduced issues, if any.
21. Untested functionality.
22. Manual testing checklist.
23. Local development instructions.
24. Ngrok testing instructions.
25. Remaining risks.

Use the following status categories:

- MIGRATED AND VERIFIED
- MIGRATED BUT UNVERIFIED
- PARTIALLY MIGRATED
- NOT MIGRATED
- BLOCKED

Provide evidence for every verification claim.

Do not claim 100% completion unless every discovered
module has been migrated and verified.

========================================================
18. FINAL AUTHORITY AND PRIORITIES
========================================================

Priority order:

1. Data integrity
2. Existing functionality preservation
3. Existing business logic preservation
4. Existing UI/UX preservation
5. Backend and Firebase preservation
6. Complete technology migration
7. Code maintainability
8. Performance optimization

When modernization conflicts with existing behaviour,
preserve existing behaviour.

When uncertain, inspect the original implementation
instead of inventing a solution.

If a technical limitation requires changing existing
functionality, pause the affected work and explain the
exact issue before proceeding with that change.

DO NOT DEPLOY.
DO NOT PUSH TO GIT.
DO NOT COMMIT.
DO NOT MIGRATE THE DATABASE.
DO NOT REDESIGN.
DO NOT ADD FEATURES.
DO NOT CHANGE BUSINESS REQUIREMENTS.

I will personally handle final testing through ngrok,
Git commits, Git push and deployment.

Begin with PHASE 1 — READ-ONLY ANALYSIS ONLY.
~~~~
