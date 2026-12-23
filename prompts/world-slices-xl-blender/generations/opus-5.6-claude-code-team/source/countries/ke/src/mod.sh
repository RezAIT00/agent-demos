#!/bin/bash
# mod.sh cc module [shots...]  : run countries/cc/src/module.py, then test shots of its asset file
cd "{{FOLDER}}"; cc=$1; m=$2; shift 2
python tools/ws.py cpu --max ${BMAX:-170} -- blender -b --python countries/$cc/src/$m.py -- $ARGS > /tmp/mod_$m 2>&1; grep -hE "tris|Error|line |killed" /tmp/mod_$m | cut -c1-240
[ $# -gt 0 ] && countries/ke/src/shots.sh countries/$cc/assets/$m.blend countries/$cc/stills/m_${m}_ "$@"
