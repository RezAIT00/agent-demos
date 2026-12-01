#!/usr/bin/env bash
# Low-quality pass over the whole video: every second frame (30 fps), 40 % size, few samples.
set -e
cd "$(dirname "$0")/.."
BL="${BLENDER:-blender}"   # Blender 5.2.x executable
PY="${PYTHON:-python}"     # Python 3 with numpy and Pillow
"$BL" -b --factory-startup --python scripts/render.py -- --frames 0:2040:2 --out renders/preview_frames --scale 40 --samples 24 --threshold 0.05 > logs/preview_render.log 2>&1
echo "preview frames rendered"
"$PY" scripts/post.py --in renders/preview_frames --out renders/preview_post --keep-size --seq --workers 8 > logs/preview_post.log 2>&1
echo "post done"
"$PY" scripts/deliver.py encode --frames renders/preview_post --fps 30 --pattern s%05d.png --name preview.mp4 --crf 20 > logs/preview_encode.log 2>&1
"$PY" scripts/deliver.py grids --video out/preview.mp4 --prefix preview >> logs/preview_encode.log 2>&1
echo "PREVIEW DONE"
