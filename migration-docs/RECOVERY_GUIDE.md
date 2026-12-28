# Recovery and historical comparisons

The source checkpoint is main at `c582e5dee6a13710b80fe101607cd6f0317d3b48`. The [execution ledger](CLEANUP_EXECUTION_LOG.json) records initial SHA-256 digests, individual retirement approvals, archives and intermediate capture mappings. Keep the ledger, [original manifest](CLEANUP_MANIFEST.json), three baselines, commit objects and the reviewer's working-tree changes together. No branch or index change is required to inspect these records.

## Original application

1. Verify that the checkpoint object is available locally. A shallow clone may not contain it. Obtain a trusted full-history copy if necessary. Do not substitute HEAD or current build output.
2. Run the following checks from the repository root with installed dependencies and a fresh build. The resolver uses read-only Git plumbing with lazy fetching and replacement objects disabled. It verifies the manifest from the pinned commit and checks every requested file against the pinned SHA-256. It fails on missing inputs.
3. Run original comparisons explicitly. The browser server is restricted to loopback and the verified in-memory resource map. The complete 105-script reference is hash-checked. Ten inactive registrations are omitted from execution. The seeder is never served. No test requires restoring a live js directory.

```sh
git cat-file -t c582e5dee6a13710b80fe101607cd6f0317d3b48
node tests/migration/reference.cjs
node tests/migration/build31.mjs
node tests/migration/utilities.cjs
node tests/migration/services32.cjs
node tests/migration/operations32.mjs
node tests/migration/catalog5.cjs
CAMPUS_RUN=replay1 CAMPUS_REFERENCE=1 bash tests/migration/run.sh suites
CAMPUS_RUN=replay1 bash tests/migration/run.sh suites
```

For an individual recovery, use a fresh private review location. The following example reads one file, validates its exact digest and creates a new file exclusively. Run only when recovery is needed.

```python
from pathlib import Path
import hashlib, json, subprocess
log = json.loads(Path("migration-docs/CLEANUP_EXECUTION_LOG.json").read_text())
name = "js/app.js"
data = subprocess.check_output(["git", "--no-replace-objects", "show", log["commit"] + ":" + name])
assert hashlib.sha256(data).hexdigest() == log["inventory"][name]
with Path("tests/migration/.tmp/recovered-app.js").open("xb") as out:
    out.write(data)
```

Recover an entire batch using only the corresponding intent entries and their committed paths. Compare hashes before restoring any application path. Coordinate restoration of index.html, vite.config.mts, server.ps1, configuration declarations and test loaders with the matching source revision. A partial restoration can silently mix the two implementations. Rebuild and rerun both test modes before accepting a recovery. Never overwrite new user work.

## Preserved archives

- `archive/inactive-frontend.zip` contains 11 inactive JS files, including the two old UI helpers and the student data seeder.
- `archive/syntax-snapshots.zip` contains 83 old syntax backups plus the damaged login snapshot.

Both use the original repository-relative member names. Check archive digests and member digests against steps 9 and 10 of the ledger. Test decompression with Python zipfile.testzip and read an individual named member with zipfile.read. Never execute archived scripts, publish archives or run the seeder. If an archive is damaged, each member also has an exact matching Git object at the starting commit.

## Verification artifacts

Preserve the ignored `backups/phase_b_checkpoint/phase_a_working_tree.patch` exactly in place. Its original digest is in the ledger. There is no verified matching Git blob. Its companion rules snapshot and existing project archives remain untouched.

The ignored directory `tests/migration/node_modules/.runtime` holds offline vendor responses, old results, logs and sensitive local state. Do not publish or clear it. Keep phase34/before, phase4/phase34/before-fix and phase4/phase34/vite-preview under its results directory. The Phase 4 primary images and stabilized baselines are the comparison anchors. Preserve the new phase5b results independently of subsequent runs. A checkout alone cannot recreate these exact historical sessions.

Only intermediate screenshots with independent capture-log hashes and identical Git-tracked baseline bytes were deduplicated. The ledger's step 11 intent maps each former ignored path to its retained copy and digest. For forensic reconstruction of an older intermediate run, locate the exact path in that map, verify both the retained file and its pinned Git blob, then copy those bytes to the original relative path in a separate empty private review directory. Recheck the digest after copying. Do not populate fresh test results with recovered files or use them to claim a new test pass.

If interrupted, read the latest [status](PHASE_5B_STATUS.md), reconcile each recorded intent with actual files and hashes, and resume at the first incomplete operation. Never repeat a removal for a path that is already absent.

## Repeating the audit in isolation

Start with the [root instructions](../README.md). For a new audit, use a unique CAMPUS_RUN and set both audit flags **before** invoking the commands. The run name takes precedence over the historical output locations. Stop on any failed command. Keep the reserved results/phase5b directory intact.

```sh
export CAMPUS_RUN=review01 CAMPUS_PHASE4=1 CAMPUS_PHASE5B=1
R="tests/migration/node_modules/.runtime/results/local-$CAMPUS_RUN/phase34"
test ! -e "$R" || exit 1
mkdir -p "$R"
node tests/migration/utilities.cjs > "$R/utilities.log"
node tests/migration/resources34.mjs > "$R/resources.json"
node tests/migration/loading33a.cjs
/usr/bin/python3 -B tests/migration/engines4.py
CAMPUS_REFERENCE=1 bash tests/migration/run.sh suites
bash tests/migration/run.sh suites
CAMPUS_REFERENCE=1 PHASE25=independent bash tests/migration/run.sh browser
PHASE25=independent bash tests/migration/run.sh browser
```

Use the complete group list in the [Phase 4 reproduction section](PHASE_4_REPORT.md) with the same date, role, detail, ERP and audit flags. Add CAMPUS_REFERENCE=1 on **every** original run. Use CAMPUS_VITE=dev for the second foundation mode. Record group exit codes in the new runs.log. For the historical comparison, supply the preserved pre-cleanup start.json as a historical input in the new run folder. It identifies the source checkpoint, never the state of a new run. Verify its digest against the verification record. Never copy prior test outputs into new measurements.

After collecting all groups, use the following sequence on the reviewed source snapshot. The status and source checks require the audited tree. A different revision or local edits can invalidate that check. Do not edit past digests to force a match.

```sh
node tests/migration/verify33d.cjs --phase34 --preflight
node tests/migration/verify33d.cjs --phase34 > "$R/comparison.json"
node tests/migration/verify34.cjs "$R/comparison.json" > "$R/verified.json"
node tests/migration/verify4.cjs
node tests/migration/verify5.cjs > "$R/cleanup.json"
```

The last step also requires the local Phase 4 images. The earlier regions4.py investigation belongs to its original snapshot. It is outside the cleanup comparison.
