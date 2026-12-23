#!/bin/bash
# freeze.sh A 1 108 "1,24,36" [samples]  : frozen, self-contained render copy master_<X>.blend + audit of its range + full-size stills (queued)
cd "{{FOLDER}}/seat01"; X=$1; [ -e ../master/LOCKED_$X ] && { echo "master_$X is LOCKED, nothing done"; exit 1; }; BL="{{BLENDER}}"
bash run.sh --pack --out "{{FOLDER}}/master/master_$X.blend" | grep -vE " f380 "
python audit.py "{{FOLDER}}/master/master_$X.blend" $2 $3 > tests/audit_$X.log 2>&1 &
[ -n "$4" ] && node {{RENDER_QUEUE}} --name refuge-seat01 -- "$BL" -b --factory-startup -noaudio --enable-autoexec "{{FOLDER}}/master/master_$X.blend" --python preview.py -- "{{FOLDER}}/seat01/out/stills_$X" 100 ${5:-32} $4 blur > tests/stills_$X.log 2>&1
wait; date; echo FREEZE DONE
