#!/bin/bash
# all.sh A_CLASH:3.4 B_AFTER:5 ... : all sims in one 'run' slot, then build+publish the ones that worked
PYW=$(cygpath -w "$PWD/venv/Scripts/python.exe"); L=work/CLOTH/data/multi_$$.txt
venv/Scripts/python.exe tools/q.py run --timeout 280 -- "$PYW" work/CLOTH/multi.py "$@" 2>&1 | tee $L
[ -n "$NOPUB" ] && exit 0
OK=$(grep "exit 0" $L | grep -v "^Q" | cut -d' ' -f1); [ -n "$OK" ] && venv/Scripts/python.exe tools/q.py cpu --timeout 200 -- --python work/CLOTH/build.py -- $OK 2>&1 | grep -E "PUBL|Error|line|Q:"
