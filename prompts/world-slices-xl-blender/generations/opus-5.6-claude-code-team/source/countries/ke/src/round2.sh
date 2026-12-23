#!/bin/bash
# everything after a material change: shared files, both countries, edges, counts, scan for world space, fold test, clearance
cd "{{FOLDER}}"; B="{{BLENDER}}"; W="python tools/ws.py cpu"; F="Traceback|Error|ws\]"
[ "$1" = shared ] && $W --max 300 -- "$B" -b --python countries/ke/src/fix_shared.py -- trees_au_ke.blend boats.blend birds.blend animals.blend traffic_lite.blend 2>&1 | grep -E "FIX|SAVED|FILE|$F" | cut -c1-200
# shared/a3lib.py traffic() stopped with a NameError in the version of 00:58: Australia waits (at most 40 min) for the repaired file
ok() { [ $(stat -c %Y shared/a3lib.py) -gt $(date -d "2026-12-22 01:00" +%s) ]; }
for c in ke au; do echo "==== $c"; if [ $c = au ]; then for i in $(seq 1 480); do ok && break; sleep 5; done; ok || { echo "a3lib.py still old, no Australia build"; continue; }; fi; bash countries/ke/src/K.sh $c full | grep -E "BUILD|STEP sa|Error" | cut -c1-130; grep -E "Traceback|ABUTMENT|ULURU|FIX SPACE|PLACE Z|place_z|PARKED" /tmp/b_$c | cut -c1-200; done
for c in "au 1 1140" "ke 1300"; do set -- $c; $W --max 300 -- "$B" -b countries/$1/$1.blend --python countries/ke/src/overhang.py -- $c 2>&1 | grep -E "OVERHANG|^ +[0-9.]+ m |$F" | cut -c1-150; done
for c in au ke; do $W --max 200 -- "$B" -b countries/$c/$c.blend --python shared/gen/census.py -- $c 2>&1 | grep -E "CENSUS|$F" | cut -c1-300; done
$W --max 300 -- "$B" -b --factory-startup --python tools/spacecheck.py -- countries/au/au.blend countries/ke/ke.blend 2>&1 | grep -vE "^[0-9:.]+ +(blend|reports)|^Blender|^$" | cut -c1-220 | head -60
for c in "au 1086 1185" "ke 1231 1272"; do set -- $c; $W --max 400 -- "$B" -b countries/$1/$1.blend --python countries/ke/src/foldlook.py -- $c 2>&1 | grep -E "FOLDLOOK|$F" | cut -c1-200; done
