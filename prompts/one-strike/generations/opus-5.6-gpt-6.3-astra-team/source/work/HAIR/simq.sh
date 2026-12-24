PY="$(cygpath -m "$PWD")/venv/Scripts/python.exe"
for p in "$@"; do "$PY" tools/q.py run --timeout 300 -- "$PY" work/HAIR/sim.py $p 60000 2>&1 | grep -E "fit|strands|Err|sdf|Q:"; done; date
