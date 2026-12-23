#!/bin/bash
# sk.sh name cols width frames[,..]   pose sketch on the CPU, one light process per ~8 frames, max 3 at once
cd "{{FOLDER}}"; BL="{{BLENDER}}"; F=${BLEND:-seat03/out/birds.blend}
"$BL" -b --factory-startup -noaudio "$F" --python seat03/dump.py -- "{{FOLDER}}/seat03/tests/sk_$1.npz" $4 ${5:-0.5,0.5,1} "$EX" 2>&1 | grep "DUMP\|Error\|line "; python seat03/draw.py seat03/tests/sk_$1.npz seat03/tests/sk_$1.png $2 $3; rm -f seat03/tests/sk_$1.npz
