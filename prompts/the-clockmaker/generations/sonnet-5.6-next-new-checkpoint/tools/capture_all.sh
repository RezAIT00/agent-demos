#!/bin/sh
# Runs capture.mjs one queue turn at a time until every chunk exists.
cd "$(dirname "$0")"
fails=0
while true; do
  node D:/demos/_gpu/turn.mjs --name the-clockmaker -- node capture.mjs 2>&1 | grep -v toNonIndexed | grep -v X4008
  rc=$(cat ../work/capture/rc 2>/dev/null)
  if [ "$rc" = "0" ]; then break; fi
  if [ "$rc" != "3" ]; then fails=$((fails+1)); echo "turn ended with rc=$rc (failure $fails)"; fi
  if [ $fails -ge 5 ]; then echo "giving up"; exit 1; fi
done
echo "capture complete"
