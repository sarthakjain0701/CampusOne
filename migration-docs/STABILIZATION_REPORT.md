# CampusOne Phase 2.6 stabilization report

24 December 2026 · main · working tree over cda9405

**Ready for a migration handoff with the verification limits below.** Stop here. Technology migration requires explicit approval. Preserve the working tree, including untracked evidence. No Git state operations, production access, backend edits, schema changes, rule changes, index changes or deployments were part of this work.

## What changed

### Student quizzes and submissions

The [previous failure](baseline-post-fixes/STUDENT-checks.json) was reproducible under the existing read rules. Publication, department and semester alone did not prove programme, section and enrollment eligibility. UID and email alone could not prove that each submission ID matched its quiz and authenticated owner. The emulator accepted a scoped quiz query and an existing owned document read. It denied broad lists, peer reads and reads of missing attempts.

[QuizService](../js/services/quizService.js) uses the authorized student roster, explicit subject enrollment or the existing cohort fallback, and the existing eligibility and answer sanitization checks. Combining three subjects with programme and section alternatives expanded to 162 filters in the emulator. One query per enrolled subject stays within the tested limit. The list retains its 100-quiz cap. The view reads only deterministic submission IDs for those quizzes in groups of ten. It checks the owner, email and quiz ID. The Firestore fallback now relies on the existing immutable create rule for the first attempt and duplicate prevention. The configured Worker path is unchanged.

[QuizView](../js/views/quizView.js) previously retained a selected result after the router cleared workspace state. [App](../js/app.js) now resets quiz state on logout. Pending quiz reads and submissions retain their original state object so they cannot populate the next session. The new [student cases](baseline-post-stabilization/STUDENT-stabilize.json) exercise eligible, expired, graded, private, draft and multi-subject examples, denied peer and key reads, a first and duplicate Firestore submission, denied academic writes and logout. See the [populated list](baseline-post-stabilization/student/quizzes-cohort-360x800.jpg).

### Faculty leave balances

A direct read of a missing period document could not pass the rule requiring the stored faculty UID. [LeaveService](../js/services/leaveService.js) now queries by faculty UID and selects the existing exact UID and period document ID. An empty match returns null. Read errors still propagate. No balance is created, credited or inferred. The existing policy, duration, validation and approval logic remain intact.

[Faculty cases](baseline-post-stabilization/FACULTY-stabilize.json) distinguish [an absent current period](baseline-post-stabilization/faculty/balance-missing-390x844.jpg) from [a configured entitlement](baseline-post-stabilization/faculty/balance-current-390x844.jpg) and check that another faculty member's balances cannot be read. Entitlement values exist only in disposable test fixtures.

### Academic management

Firestore supplied the management lists. Department and class writes mutated in-memory arrays, subject changes could remain in memory, and failed subject creation could report mock success. The [department](../js/services/departmentService.js), [class](../js/services/classService.js) and [subject](../js/services/subjectService.js) services now persist creates, updates and deletes in the existing collections. Document IDs take precedence over embedded IDs. Updates require an existing document and preserve unrelated fields. Department and subject forms pass their selected status. Assignment and staff quiz selectors consume persisted academic records.

Deletion checks use server reads. A department can be referenced by name, code or ID in classes, subjects or user profiles. Class checks cover assignments, authorized students and attendance. Subject checks cover assignments, faculty subject links, attendance and quizzes. Linked records are left intact. No implicit cascade or authorization change occurs.

[Admin cases](baseline-post-stabilization/ADMIN-stabilize.json) exercise service-level create, update and delete with real emulator reads, reload, logout and login, [the class list](baseline-post-stabilization/admin/classes-persistent-1440x900.jpg), assignment selectors and linked deletion failures. The original UI has no general edit screen. No new UI was added.

## Evidence

The [handoff](SESSION_HANDOFF.md) contains repeatable commands. All runs use fresh loopback demo-campusone Auth and Firestore emulators. Chrome uses synthetic accounts, cached assets and local UAT time. The Firestore submission test disables the Worker URL only inside its test page and restores it afterward.

| Coverage | Result |
| --- | --- |
| [Original suites](baseline-post-stabilization/suites.json) | 19 attendance and academic, 21 quiz, 12 leave |
| Phase 2.5 regression checks | 35/35 including student quiz access, formerly 34/35 |
| [Phase 2.6 cases](../tests/migration/phase26.cjs) | 14/14 across student, faculty and admin |
| [Updated reference](baseline-post-stabilization/) | 893 screenshots, 129 states, seven sizes, five roles, 85 role and route pairs, 50 destinations |

[Phase 2](baseline/) and [Phase 2.5](baseline-post-fixes/) retain their original evidence. The [comparison](baseline-post-stabilization/comparison.json) pairs every Phase 2.5 image with its current counterpart. Four additional states account for 28 new images. The verifier checks image hashes and sizes, coverage, login, logout, reload, route stability, recorded width issues and regression results. 696 of 865 pairs were byte-identical. Across the shared states, changes to recorded text lengths, flags, chart, table and form counts were confined to student quizzes, faculty leave management and admin assignments. Image differences are review aids. Dynamic data, timing and browser rendering can change pixels.

One intermediate faculty login failed after the emulator connection dropped. The network guard blocked an external connectivity probe. The final stabilization run used sequential roles in a fresh emulator and passed all 14 checks. Final manifests have no blocked requests or harness failures. Expected ownership warnings and aborted local connections at navigation remain recorded.

## Remaining limits

- The existing rule returns permission denied for a nonexistent submission and for a genuinely unreadable one. The client logs this specific outcome for the student's own deterministic read and keeps readable history visible. An unreadable existing attempt may look unattempted. Duplicate protection remains authoritative. No permission is inferred and other errors propagate.
- Scoped queries target canonical published documents. Historical quizzes with omitted or null programme or section fields may be absent from lists. The emulator cannot establish production index availability, historical record coverage, real-world read volume or remote Worker grading. No live checks were made.
- Reference checks protect the listed links at read time. Separate clients can create links between the check and deletion. They do not provide database-wide referential integrity. Other legacy screens still use synchronous mock catalogs, including the assignment screen's existing faculty source. This phase changed only the relevant academic selectors and management operations.
- Screenshots use resized Chromium viewports. Physical devices, external integrations and other [earlier coverage limits](BASELINE_REPORT.md) remain unverified.

## Separate observations

The guidance scan still reports five findings, exclusively under js_backup_syntax_fix/. The backup is unchanged. Existing placeholders and unrelated hybrid data paths remain outside the three approved fixes.
