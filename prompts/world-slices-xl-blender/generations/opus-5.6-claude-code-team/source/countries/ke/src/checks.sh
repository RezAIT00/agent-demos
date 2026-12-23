#!/bin/bash
# checks.sh cc : overhang, census, clearance, world space, one after the other
cd "{{FOLDER}}"; B="{{BLENDER}}"; W="python tools/ws.py cpu"; F="Traceback|Error|ws\]"; c=$1; fr=$([ $c = au ] && echo "1 1140" || echo 1300)
$W --max 300 -- "$B" -b countries/$c/$c.blend --python countries/ke/src/overhang.py -- $c $fr 2>&1 | grep -E "OVERHANG|^ +[0-9.]+ m |$F" | cut -c1-150
$W --max 200 -- "$B" -b countries/$c/$c.blend --python shared/gen/census.py -- $c 2>&1 | grep -E "CENSUS|$F" | cut -c1-300
$W --max 300 -- "$B" -b countries/$c/$c.blend --python flight/clearance.py -- cc=$c 2>&1 | grep -vE "^Blender|^$|^Info|^Read" | tail -8 | cut -c1-220
$W --mem 9 --max 300 -- "$B" -b --factory-startup --python tools/spacecheck.py -- countries/$c/$c.blend 2>&1 | grep -vE "^[0-9:.]+ +(blend|reports)|^Blender|^$" | cut -c1-220 | head -30
