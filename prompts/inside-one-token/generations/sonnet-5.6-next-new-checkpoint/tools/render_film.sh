#!/usr/bin/env bash
# The whole film in resumable pieces: 3600 frames as 18 segments of 200, each one turn in the
# shared GPU queue. Finished segments are skipped, so this can be run again after any stop.
# Render the page at 2x (3840x2160), 24 to 72 shutter sub-frames per frame.
cd "$(dirname "$0")/.." || exit 1
mkdir -p .cache/seg
for s in $(seq 0 200 3400); do
  e=$((s + 200))
  out=.cache/seg/final_$(printf %04d "$s").mp4
  for try in 1 2 3 4; do
    [ -f "$out" ] && break
    echo "== segment $s-$e (try $try) $(date +%H:%M:%S)"
    node D:/demos/_gpu/turn.mjs --name inside-one-token -- node tools/capture.mjs --start "$s" --end "$e" \
      --samples 24 --max 72 --ss 2 --crf 16 --preset slow --out "$out" 2>&1 | grep -v "X4000\|X3577\|X3571\|X4008\|X3556" | grep "turn\]\|GPU\|200/200\|wrote\|FAILED\|rror\|exists"
  done
  [ -f "$out" ] || { echo "segment $s failed four times"; exit 1; }
done
echo "ALL SEGMENTS DONE $(date +%H:%M:%S)"
