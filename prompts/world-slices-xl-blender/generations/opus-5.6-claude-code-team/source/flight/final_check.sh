#!/bin/bash
# All final checks for one country: bash flight/final_check.sh jp      clearance, moving things, past the cut face, materials with the film's texture cache, still alive. Two lanes side by side, up to 3 rounds when a check could not finish.
# The verdict goes to flight/passed.json (world/preflight.py reads it: no pass for exactly this file = no final render).
cd "{{FOLDER}}"; PY={{PYTHON}}; c=$1; F=countries/$c/$c.blend; O=flight/work/chk; b0=$($PY -c "import os;print(repr(os.path.getmtime('$F')))"); T0=$(date +%s); echo "== $c file $(date -r $F +%H:%M), start $(date +%H:%M)"
three() { local J=$1; for t in 1 2 3; do python flight/check_all.py workers=1 jobs=$J > flight/work/chk_final_${c}_$2$t.log 2>&1; J=$(grep FAILED flight/work/chk_final_${c}_$2$t.log | awk '{printf "%s%s:%s", s, $1, $2; s=","}'); [ -z "$J" ] && break; sleep 10; done; }
mats() { for t in 1 2 3; do python tools/ws.py cpu --max 200 --mem 9 -- blender -b --factory-startup --python flight/work/mats2.py -- $F cache=1 > $O/${c}_mats.txt 2>&1; grep -q "TESTED" $O/${c}_mats.txt && grep -q "Saved" $O/${c}_mats.txt && break; sleep 10; done; }
alive() { for t in 1 2 3; do python tools/ws.py cpu --max 100 --mem 12 -- blender -b $F --python flight/alive.py -- cc=$c raw=1 2>&1 | grep "ALIVE\|Error\|MEMORY\|killed" | sed 's/^[0-9:.]* *A/A/' > $O/${c}_alive.txt; grep -q "ALIVE $c \(PASS\|NOT A PASS\)" $O/${c}_alive.txt && break; sleep 10; done; }
{ alive; three $c:clear_moving b; } & { three $c:clearance,$c:fold_check a; mats; } & wait
grep "TESTED\|SVM\|not exist" $O/${c}_mats.txt | sed 's/^[0-9:.]* *//' | cut -c1-160; cut -c1-600 $O/${c}_alive.txt; grep OUTSIDE $O/${c}_fold_check.txt | cut -c1-500
$PY -X utf8 flight/passed.py $c $b0 $T0; $PY -X utf8 flight/clear_report.py > /dev/null; echo "== $c done $(date +%H:%M), $(( $(date +%s) - T0 )) s"
