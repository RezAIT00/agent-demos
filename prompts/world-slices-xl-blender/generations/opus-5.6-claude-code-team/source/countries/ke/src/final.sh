#!/bin/bash
# final.sh cc : full build, checks, 1080p stills. everything in the queue
cd "{{FOLDER}}"; c=$1
[ "$2" = nobuild ] || { bash countries/ke/src/K.sh $c full 2>&1 | grep -E "Error|BUILD|line|killed" | cut -c1-240; tail -1 /tmp/b_$c; grep -qE "exit 0" /tmp/b_$c || exit 1; }
python tools/ws.py gpu --max 1100 -- blender -b countries/$c/$c.blend --python countries/ke/src/multi.py -- countries/$c/stills/cp2_ 1920x1080 64 env @status/agent5/shots_${c}_cp2.txt > /tmp/cp2_$c 2>&1; grep -E "SHOT|Error|ws\]" /tmp/cp2_$c
