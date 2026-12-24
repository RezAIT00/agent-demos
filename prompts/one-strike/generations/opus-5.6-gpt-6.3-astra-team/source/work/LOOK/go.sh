# go.sh TAG "views" [opts]   : one Blender run per view, side by side through the queue, then graded
T=$1; V=$2; shift 2; PY=venv/Scripts/python.exe
for v in $V; do ( $PY tools/q.py gpu -- --python work/LOOK/test2.py -- $T $v "$@" > work/LOOK/$T.$v.log 2>&1; grep -E "^TIME|Error|Traceback|^Q:|line [0-9]+" work/LOOK/$T.$v.log | grep -v HIPEW
  [ -f work/LOOK/${T}_$v.exr ] && $PY post/grade.py --shot base --frames 1 --in work/LOOK/${T}_$v.exr --out stills/LOOK/${T}_$v.png ) & done; wait
