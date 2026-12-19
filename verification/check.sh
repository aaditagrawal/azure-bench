#!/bin/sh
# Continue on violations so that the first counterexample doesn't hide others.
set -eu
cd "$(dirname "$0")/.."
export TZ=UTC
status=0
for model in verification/*.tla.ts; do
  result=0
  npx --yes tla@0.0.22 "$model" -noTE -deadlock || result=$?
  echo "$model exit=$result"
  if [ "$result" -ne 0 ]; then status=1; fi
done
exit "$status"
