#!/usr/bin/env bash
# Run from the project root. Requires cached Firestore emulator, Java and firebase-tools.
set -eu
root="$PWD"
test -f "$root/tests/migration/run.sh"
case "${1-}" in
  suites|browser) mode=$1 ;;
  *) echo 'Expected suites or browser'; exit 2 ;;
esac
export FIREBASE_EMULATORS_PATH="${FIREBASE_EMULATORS_PATH:-$HOME/.cache/firebase/emulators}"
export PLAYWRIGHT_PATH="${PLAYWRIGHT_PATH:-$HOME/.cache/ms-playwright-go/1.57.0/package}"
export PROJECT_ROOT="$root"
export HOME="$root/tests/migration/node_modules/.runtime"
export TMPDIR="$root/tests/migration/.tmp" XDG_CONFIG_HOME="$HOME/config" XDG_CACHE_HOME="$HOME/cache"
export JAVA_TOOL_OPTIONS="-Djava.io.tmpdir=$TMPDIR -XX:ActiveProcessorCount=4"
export CI=true FIREBASE_CLI_DISABLE_UPDATE_CHECK=true GCLOUD_PROJECT=demo-campusone
unset GOOGLE_APPLICATION_CREDENTIALS FIREBASE_TOKEN GOOGLE_CLOUD_PROJECT
# Normal runs exercise the migrated app. Original mode is explicit.
if [[ "${CAMPUS_REFERENCE:-}" == 1 ]]; then
  unset CAMPUS_VITE
else
  export CAMPUS_VITE="${CAMPUS_VITE:-preview}"
fi
if [[ -n "${CAMPUS_PHASE5B:-}" ]]; then export CAMPUS_PHASE4=1; fi
export TEST_RESULTS="$HOME/results$(node -p "require('./tests/migration/results.cjs')")"
mkdir -p "$TMPDIR" "$TEST_RESULTS"
cd "$HOME"
python3 -B - <<'PY'
import socket
for port in (8080,9099,8787,52749,4400,4500):
    print("Checking loopback port",port,flush=True)
    with socket.socket() as s:
        s.setsockopt(socket.SOL_SOCKET,socket.SO_REUSEADDR,1)
        s.bind(('127.0.0.1',port))
PY
firebase emulators:exec --only auth,firestore --project demo-campusone --config "$root/firebase.json" \
  "cd \"\$PROJECT_ROOT\" && node tests/migration/$mode.cjs"
