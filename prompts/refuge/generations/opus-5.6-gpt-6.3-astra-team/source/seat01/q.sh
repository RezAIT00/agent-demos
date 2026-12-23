#!/bin/bash
# q.sh <log name> <preview.py args...> : one queue turn of previews from the master
cd "{{FOLDER}}/seat01"; L=$1; shift; rm -f tests/$L.log
node {{RENDER_QUEUE}} --name refuge-seat01 -- "{{BLENDER}}" -b --factory-startup -noaudio --enable-autoexec "{{FOLDER}}/master/master.blend" --python preview.py -- "$@" > tests/$L.log 2>&1
grep -cE "^PREVIEW f" tests/$L.log
