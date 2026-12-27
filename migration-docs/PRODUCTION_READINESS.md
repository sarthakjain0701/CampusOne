# CampusOne production readiness · Phase 4

**Production readiness is BLOCKED.** The browser and emulator work supports a local migration decision. It cannot establish that deployed rules, identities, devices or integrations work safely. No release or hosting change has been made.

## Local build boundary

A dependency dry run used the existing lockfile and offline cache with scripts disabled. npm ls reported the installed direct dependencies. Explicit typecheck, the build's typecheck, Vite build, the independent JSX and entry audit and resource comparison passed. The output has the same 63 paths as the Phase 3.4 artifact list. Only js/app.js has a different digest. The notification correction accounts for the changed bundle. The 43 scripts under js/services are compiled service outputs. The 52 original view scripts are absent. The output allowlist includes the public Firebase web configuration and the original mock catalog by design.

The resource audit checked both dev and preview with the local UAT URL, 12 negative paths per mode and 18 local configuration comparisons. No private configuration, server implementation, emulator state, archives, documentation, original screenshots or test artifacts appeared in the output inventory. A path or digest check alone cannot verify a third-party SDK, deployment cache or real service worker.

## Required before a production decision

1. Resolve the result creation failure and staff onboarding blocker under separate authorization. Review asynchronous result updates and permission decisions with the academic and security owners. Exercise draft, correction, publishing, withdrawal and report-card visibility with approved staging accounts.
2. Have authorized operators verify deployed rules and role assignments, secondary account rollback, actual email reset and session revocation. Confirm cross-account isolation and investigate remaining known warnings. Keep non-production identities and disposable fixtures separate.
3. Validate worker deployment, grading and leave decisions in a separately approved environment. Include notification delivery, Calendar consent and revocation, push opt-in and denial, background updates, Storage access, download expiry and offline cache updates. No live transaction was attempted.
4. Perform a supervised end-to-end bulk import and promotion rehearsal, including partial failure recovery. Verify the printed timetable, ID and hall ticket, actual scanner and mobile touch behavior. Extend Firefox and WebKit coverage through authenticated workflows.
5. Review unexplained visual deltas and high-impact workflows with campus owners. Recheck integrity, error monitoring and rollback before any production approval. Preserve historical references and reproduction evidence.

Phase 5 has not started. Cleanup requires its own explicit authorization. Keep the reference implementation, comparison fixtures, local guards, original rules, public runtime files and historical evidence available.
