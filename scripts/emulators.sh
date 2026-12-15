#!/usr/bin/env bash
# Starts the Firebase emulators (Auth, Firestore, the `api` function) for local work.
# Data lives in .emulator-data/ and is saved when you stop them with Ctrl+C.
# First run seeds a college, departments and the invite code LOCAL01.
set -euo pipefail
cd "$(dirname "$0")/.."

# The emulators need Java; Homebrew's openjdk is keg-only, so put it on the PATH.
for j in /opt/homebrew/opt/openjdk@21/bin /opt/homebrew/opt/openjdk/bin /usr/local/opt/openjdk@21/bin; do
  [ -x "$j/java" ] && export PATH="$j:$PATH" && break
done
command -v java >/dev/null || { echo "Java not found: brew install openjdk@21"; exit 1; }
command -v firebase >/dev/null || { echo "Firebase CLI not found: npm i -g firebase-tools"; exit 1; }
[ -d functions/node_modules ] || (cd functions && npm install)

mkdir -p .emulator-data
SEED=""
[ -f .emulator-data/firebase-export-metadata.json ] || SEED="node functions/scripts/seed-emulator.js"

if [ -n "$SEED" ]; then
  # first run: start, seed, then keep running with the seeded data saved on exit
  firebase emulators:exec --project sapienscampus-97b6a --only auth,firestore \
    --export-on-exit .emulator-data "$SEED"
fi
exec firebase emulators:start --project sapienscampus-97b6a --only auth,firestore,functions \
  --import .emulator-data --export-on-exit .emulator-data
