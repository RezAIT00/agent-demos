# m.sh TAG A-B [args] motion frames
t=$1; f=$2; shift 2
venv/Scripts/python.exe tools/q.py gpu --prio --timeout 580 -- --python core/shot.py -- S09 --range $f --out stills/BACKDROP --tag $t "$@" 2>&1 | grep --line-buffered -E "WARN|Error|error|STILL|STATS|S09 |BUILD|File|Q:" | cut -c1-200
