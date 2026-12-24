# bl.sh "KEYS": build, keys split over two queue slots
Q="venv/Scripts/python.exe tools/q.py"; a=($1); n=${#a[@]}; h=$(((n+1)/2))
g(){ [ -n "$2" ] || return; $Q cpu -- --python core/samurai.py -- build ${@:2} > work/POSE/v/bl_$1.log 2>&1; grep -E "Error|POSE:|gap [1-9]|line |arm|Q:|parts|^\[|_[SCA][A-Z]*$" work/POSE/v/bl_$1.log; }
g 1 ${a[@]:0:$h} & g 2 ${a[@]:$h} & wait
