# go.sh POSE tag views [strands] [time]
PY=venv/Scripts/python.exe
$PY work/HAIR/sim.py $1 ${4:-55000} && $PY tools/q.py gpu -- --python work/HAIR/view.py -- $1 $2 $3 ${5:-0} 2>&1 | grep -E "TIME|Error|line|Q:"; $PY work/HAIR/sheet.py $2 $3
