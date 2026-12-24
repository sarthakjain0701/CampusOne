# CampusOne migration rules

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
