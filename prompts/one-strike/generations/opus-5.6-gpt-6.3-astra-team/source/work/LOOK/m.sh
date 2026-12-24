# m.sh LOGNAME args...  : one multi run through the queue, short summary
L=$1; shift; venv/Scripts/python.exe tools/q.py gpu --timeout 280 -- --python work/LOOK/multi.py -- "$@" core/shot.py > work/LOOK/$L.log 2>&1; grep -E "^TIME|^DONE|Error|look.py|!! WARN|^Q:|GRADED|^BUILD" work/LOOK/$L.log | cut -c1-200
