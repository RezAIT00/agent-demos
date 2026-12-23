#!/bin/bash
# cycle.sh : build growth, assemble own copy of the master
cd "{{FOLDER}}/seat04"; BL="{{BLENDER}}"
./run.sh build.py > tests/build.log; grep "Error\|Trace\|line [0-9]\|SAVED\|cover" tests/build.log
"$BL" -b --factory-startup -noaudio --enable-autoexec --python ../seat01/assemble.py -- --out "{{FOLDER}}/seat04/tests/m.blend" > tests/asm.log 2>&1; grep "^S1" tests/asm.log | grep -i "bad\|saved\|evaluation\|fail\|lacks\|error"; date
