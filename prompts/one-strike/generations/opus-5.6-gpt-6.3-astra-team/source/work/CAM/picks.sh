#!/bin/bash
# quick check: picks.sh out "S01:1,78,108 S02:1,72"
PY=venv/Scripts/python.exe; Q="$PY tools/q.py cpu --timeout 100 -- --python work/CAM/previz.py --"; D=tmp/cam/p; rm -rf $D; mkdir -p $D
for q in A_STANCE B_STANCE A_CLASH B_CLASH A_AFTER B_AFTER SAYA DRAWN HALF BLADE MASKB; do $Q cache:$q 2>&1 | grep "CACHED\|Error\|line " & done; wait
for x in $2; do $Q ${x%%:*} --frames ${x##*:} --out $D 2>&1 | grep "Error\|line " & done; wait
$PY work/CAM/sheet.py tmp/cam/$1.jpg 3 640 $D/*.jpg; date
