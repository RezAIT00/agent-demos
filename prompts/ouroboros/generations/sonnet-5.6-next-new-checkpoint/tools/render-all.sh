#!/usr/bin/env bash
# The whole final render, one GPU-queue turn per step. Safe to re-run: finished chunks are kept.
cd "$(dirname "$0")"
TURN="node <agent-skills>/skills/gpu-turns/turn.mjs --name ouroboros --"
for i in 0 1 2 3 4 5 6 7; do
  for try in 1 2 3; do
    if node capture.mjs status | grep -q "^$i done"; then break; fi
    $TURN node capture.mjs chunk $i && break
    echo "chunk $i failed (try $try)"
  done
done
node capture.mjs status
$TURN node capture.mjs audio || exit 1
$TURN node capture.mjs mux || exit 1
echo RENDER-COMPLETE
