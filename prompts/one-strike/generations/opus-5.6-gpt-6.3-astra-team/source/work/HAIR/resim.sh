# resim.sh POSE... : collider + sim through the queue
PY="$(cygpath -m "$PWD")/venv/Scripts/python.exe"
for p in "$@"; do $PY tools/q.py cpu -- --python work/HAIR/collide.py -- $p 2>&1 | grep -E "COL|Error|Q:" | cut -c1-300; $PY tools/q.py run --timeout 300 -- $PY work/HAIR/sim.py $p 60000 | grep -E "fit|strands|Err|sdf|Q:"; done; date
