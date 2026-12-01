#!/usr/bin/env bash
# Final render -> composite -> MP4 -> grids and 12-frame contact sheet.
# usage: scripts/final.sh 60|30      (resumable: frames already on disk are skipped)
set -e
cd "$(dirname "$0")/.."
FPS=${1:-60}
STEP=$((60 / FPS))
BL="${BLENDER:-blender}"   # Blender 5.2.x executable
PY="${PYTHON:-python}"     # Python 3 with numpy and Pillow
# a few restarts cover a one-off driver hiccup; finished frames are never rendered twice
for attempt in 1 2 3 4; do
  if "$BL" -b --factory-startup --python scripts/render.py -- --frames 0:2040:$STEP --out renders/final_frames_${FPS} --samples 80 >> logs/final_render_${FPS}.log 2>&1 && grep -q "RENDER DONE" logs/final_render_${FPS}.log; then break; fi
  echo "render attempt $attempt ended early, resuming"
done
echo "frames on disk: $(ls renders/final_frames_${FPS}/f*.png | wc -l)"
"$PY" scripts/post.py --in renders/final_frames_${FPS} --out renders/final_post_${FPS} --seq --workers 8 > logs/final_post.log 2>&1
"$PY" scripts/deliver.py encode --frames renders/final_post_${FPS} --fps $FPS --pattern s%05d.png --name crash_test_final.mp4 --crf 18 > logs/final_encode.log 2>&1
"$PY" scripts/deliver.py sheet --video out/crash_test_final.mp4 --out out/crash_test_contact_sheet.png >> logs/final_encode.log 2>&1
"$PY" scripts/deliver.py grids --video out/crash_test_final.mp4 --prefix final >> logs/final_encode.log 2>&1
echo "FINAL DONE"
