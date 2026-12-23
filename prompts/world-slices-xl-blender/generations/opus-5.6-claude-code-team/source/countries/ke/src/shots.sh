#!/bin/bash
# shots.sh blend outprefix shots...   env RES SPP MAX ENV=env   (all shots in one Blender process)
cd "{{FOLDER}}"; B=$1; O=$2; shift 2; L=/tmp/shot_$(basename $O)_$$.log
python tools/ws.py gpu --max ${MAX:-170} -- blender -b $B --python countries/ke/src/multi.py -- $O ${RES:-960x540} ${SPP:-32} $ENV "$@" > $L 2>&1; grep -hE "SHOT|Error|killed|line |waited" $L
