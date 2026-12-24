# one.sh POSE tag views [t] [nocol]
PY="$(cygpath -m "$PWD")/venv/Scripts/python.exe"
[ "$5" = nocol ] || $PY tools/q.py cpu -- --python work/HAIR/collide.py -- $1 2>&1 | grep -E "COL|Error|Q:"
$PY tools/q.py run --timeout 300 -- $PY work/HAIR/sim.py $1 60000 | grep -E "fit|strands|Err|sdf"; $PY tools/q.py gpu -- --python work/HAIR/view.py -- $1 $2 $3 ${4:-0} 2>&1 | grep -E "TIME|Error|line|Q:"; $PY work/HAIR/sheet.py $2 $3; mv stills/HAIR/sheet.png stills/HAIR/sheet_$2.png; date
