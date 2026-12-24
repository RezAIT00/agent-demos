# r.sh tag "shot args" : queued shot render, log in tmp/splash/r_<tag>.log
venv/Scripts/python.exe tools/q.py gpu --prio --timeout 280 -- --python core/shot.py -- S05 --out stills/SPLASH --tag $1 $2 >tmp/splash/r_$1.log 2>&1 </dev/null
grep -E "WARN|Error|error|STILL|SHEET|MOTION|BUILD|COST|sec|HOLE|Q:|line [0-9]+|VRAM" tmp/splash/r_$1.log | grep -v HIPEW | cut -c1-260 | tail -n 30
