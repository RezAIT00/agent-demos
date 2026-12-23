#!/bin/bash
# asm.sh : fresh own master copy, swapped in atomically
cd "{{FOLDER}}/seat04"; BL="{{BLENDER}}"
"$BL" -b --factory-startup -noaudio --enable-autoexec --python ../seat01/assemble.py -- --out "{{FOLDER}}/seat04/tests/m2.blend" > tests/asm.log 2>&1; grep "S1 saved\|bad:\|evaluation" tests/asm.log; mv -f tests/m2.blend tests/m.blend
