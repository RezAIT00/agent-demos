#!/bin/bash
# queue one cheap render of the whole film, then make the mp4 and contact sheet
cd "{{FOLDER}}/seat01"; BL="{{BLENDER}}"
FF="{{FFMPEG}}"
T="node {{RENDER_QUEUE}} --name refuge-seat01 --"; N=${1:-blockout}
$T "$BL" -b --factory-startup -noaudio --enable-autoexec "{{FOLDER}}/master/master.blend" --python blockout.py -- 4 25 "{{FOLDER}}/seat01/tests/block" 2>&1 | grep -v -E "^Fra|Saved|Time:|^$" | tail -8
"$FF" -v error -y -framerate 6 -i tests/block/b_%04d.png -vf "fps=24,format=yuv420p" -c:v libx264 -crf 20 -threads 8 out/$N.mp4
"$FF" -v error -y -framerate 6 -i tests/block/b_%04d.png -vf "select='not(mod(n\,4))',scale=384:-1,tile=6x8" -frames:v 1 out/$N.png
date
