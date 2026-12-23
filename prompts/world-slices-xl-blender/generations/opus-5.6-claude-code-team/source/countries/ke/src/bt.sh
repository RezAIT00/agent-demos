#!/bin/bash
# full build and the check for time-driven meshes: bt.sh cc f0,f1,...
cd "{{FOLDER}}"
bash countries/ke/src/K.sh $1 full 2>&1 | tail -3
grep -a "Traceback\|Error\|TAME\|moving\|KEEP-IN\|CLAMP\|PRIM\|CLIPS\|ICE\|BUILD\|line " /tmp/b_$1 | cut -c1-2500
python tools/ws.py cpu --mem 14 --max 600 -- blender -b countries/$1/$1.blend --python countries/ke/src/timecheck.py -- $1 $2 2>&1 | grep -a "TIME\|BIG\|CHANG\|^   \|Error" | cut -c1-2500
