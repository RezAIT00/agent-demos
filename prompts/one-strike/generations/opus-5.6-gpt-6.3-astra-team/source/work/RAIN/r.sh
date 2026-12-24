#!/bin/bash
# r.sh LOG args... : render through the gpu queue, short summary
L=work/RAIN/$1.log; shift
venv/Scripts/python.exe tools/q.py gpu --timeout 420 -- --python core/shot.py -- "$@" > $L 2>&1
grep -hE "Error|Traceback|line [0-9]|Q:|WARN|STILL|BUILD|STATS|COST" $L | grep -v HIP | cut -c1-260 | sort -u | tail -40; date
