#!/bin/bash
# round 2: one --prio job at a time
q() { venv/Scripts/python.exe tools/q.py gpu --prio --timeout $1 -- --python core/shot.py -- "${@:3}" > tmp/wet/$2.log 2>&1; echo "$2 exit $?"; grep -E "STILL graded|STATS|WARN:|FAILED|Traceback|^Q:|beads per" tmp/wet/$2.log | cut -c1-260; }
C="S08 --frames 14 --crop .3,0,.68,1 --scale 0.5 --spp 32 --grade --out stills/WET"
case $1 in
 s8) q 400 s8old $C --set rain=0 --tag old
     cmp -s core/wet.py work/WET/wet_v6.py && cp work/WET/wet_p2.py core/wet.py && echo "published $(date +%T)" || echo "NOT published: core/wet.py changed meanwhile"
     q 400 s8new $C --set rain=0 --tag new;;
 s2) q 700 s2mot S02 --frames 30,31,32,33,34,35,36,37 --scale 0.4 --spp 24 --grade --stats --out stills/WET/mot;;
esac
