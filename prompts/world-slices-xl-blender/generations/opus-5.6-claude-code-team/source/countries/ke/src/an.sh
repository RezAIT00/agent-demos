#!/bin/bash
# an.sh species... : build and preview each animal in parallel ; raw:name:Model for a plain test
cd "{{FOLDER}}"
for s in "$@"; do ( IFS=: read a b c <<< "$s"; n=${b:-$a}; python tools/ws.py cpu --max 170 -- blender -b --python countries/ke/src/animals.py -- "$s" > /tmp/an_$n 2>&1; grep -hE "tris|Error|line |range|INFO" /tmp/an_$n | cut -c1-260
python tools/ws.py gpu --max 100 -- blender -b countries/ke/assets/an_$n.blend --python countries/ke/src/prev_an.py -- "{{FOLDER}}/countries/ke/stills/an_$n.png" 2>&1 | grep -E "SHOT|Error|line " ) & done; wait
