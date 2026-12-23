#!/bin/bash
# go.sh "f0 f1 step" "name cols width frames zoom" ...   build once, then one collision check and up to 3 sketches side by side
cd "{{FOLDER}}"; BL="{{BLENDER}}"
"$BL" -b --factory-startup -noaudio --python seat03/build.py > seat03/tests/build.log 2>&1; grep "SOLVE\|S3 saved\|Error\|line " seat03/tests/build.log
r=$1; shift; "$BL" -b --factory-startup -noaudio seat03/out/birds.blend --python seat03/check.py -- $r > seat03/tests/chk.log 2>&1 &
for a in "$@"; do seat03/sk.sh $a & done; wait; grep "HIT\|CHECK\|Error\|line " seat03/tests/chk.log
