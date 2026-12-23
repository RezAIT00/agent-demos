#!/bin/bash
# run_m.sh tag frames pct spp cols : queued test on my private master copy, then a contact sheet
T=$1; bash q.sh test_master.py $2 $3 $T $4 drop "{{FOLDER}}/seat05/tests/m/my_master.blend" "${@:6}" > tests/$T.log 2>&1; python sheet.py $T $2 ${5:-2}; echo done >> tests/$T.log
