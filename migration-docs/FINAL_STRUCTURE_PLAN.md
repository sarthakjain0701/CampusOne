# CampusOne final structure recommendation

This is a proposal, with no moves or deletions. The original entry still runs from a static server. Retain it until its consumers and the independent test reference have an approved equivalent.

## Present layout at 775e758

```text
index.html                         common original document and Vite input
server.ps1                         root static entry
vite.config.mts                    exact tag substitution, transforms and URL allowlist
package.json, package-lock.json
tsconfig.json, tsconfig.app.json, tsconfig.node.json
src/
  main.tsx, ApplicationShell.tsx, LoginView.tsx
  routing/  ui/  dashboards/  erp/  modules/
  services/  config/  utils/  types/  compatibility/
js/
  app.js, config.js
  config/  mock/  services/  utils/  components/  views/
css/  assets/
firebase-messaging-sw.js
.firebaserc, firebase.json, firestore.rules, firestore.indexes.json
functions/
cloudflare-worker/
  campusone-scheduler/
  campusone-provision-user/
tests/
  migration/                       runners and evidence verification
  migration/node_modules/.runtime/ local comparison assets, evidence and state
  migration/.tmp/                  local cache
migration-docs/
  baseline/  baseline-post-fixes/  baseline-post-stabilization/
js_backup_syntax_fix/  backups/  PAMS.zip
Prompts/  temp_image_processing/  root references and tools
dist/  node_modules/               local output and dependencies
```

## Proposed after approved dependency work

```text
index.html                         canonical Vite input preserving production order
vite.config.mts                    same URL contract, strict serving boundary
package.json, package-lock.json
tsconfig.json, tsconfig.app.json, tsconfig.node.json
src/
  main.tsx, ApplicationShell.tsx, LoginView.tsx
  routing/router.ts
  ui/  dashboards/  erp/  modules/
  services/                        43 typed classic scripts
  config/                          typed role and UAT scripts
  utils/  types/  compatibility/    shared code, contracts and modal support
js/
  config.js
  mock/mockData.js
  [held inactive scripts and .broken snapshot until separate review]
css/  assets/images/  assets/logo/
firebase-messaging-sw.js
.firebaserc, firebase.json, firestore.rules, firestore.indexes.json
functions/  cloudflare-worker/
tests/                             existing suites, Worker and fixture harnesses
  migration/                       existing tests plus independent reference resolver
migration-docs/                    current records, evidence, three immutable baselines
AGENTS.md, .gitignore, env.example.js, server.ps1
[held archives, references, tools and other unresolved paths in place]
[ignored local build, packages, test evidence and caches]
```

Only category B originals are proposed for conditional source retirement. With all 93 gates passed, js would still contain two raw JS files, 11 inactive JS files and the damaged snapshot. Keep the latter 12 outside the served set. The eventual minimum in this architecture is the two raw files, contingent on separate inactive and archive decisions. The example tree groups held paths for readability. No path is implicitly disposable.

### Runtime and development

- Keep relative CSS, asset paths, worker URL, role-based hash navigation and existing build output names. Vite uses a custom document and no public directory. Do not add a second frontend root.
- Keep the 49 local script URLs in their verified order. In particular, dist/js/app.js, dist/js/config/*.js, dist/js/services/*.js and dist/js/utils/campusone.js remain generated even if their original JS counterparts are retired. Keep dist isolated from source and private files.
- Agree on supported root-static consumers before changing index.html. If they require the original application, retain it and stop that batch. If using the migrated static build is approved, serve a verified dist through the supported static workflow and check that it exposes only the intended resources. Preserve server.ps1 until then.
- Keep the original comparison root private and reproducible from a pinned commit plus validated external cache. Resolve it from tests only, outside served source, installed dependencies and build output. Keep the existing test directory. No second editable application.

### Recovery and documentation

Keep packages and lockfiles in their current ownership boundaries. Preserve scheduler and Firebase backend paths and all example configurations. Review the dormant provisioner package, Jimp tool, old repair utilities, branding duplicates, mobile HTML, diagrams, prompts, project reports, partial download and archives separately. A future documentation correction should distinguish the current Vite workflow from historical static instructions in AGENTS.md. Retain old phase documentation verbatim.

Preserve the three tracked baselines and verification records. Protect ignored Phase 4 and before-removal artifacts and the private patch with verified local recovery before dependency work. Do not place credentials or private evidence in dist. Use [the manifest](CLEANUP_MANIFEST.json) for individual decisions and [the execution plan](PHASE_5B_EXECUTION_PLAN.md) for gates.
