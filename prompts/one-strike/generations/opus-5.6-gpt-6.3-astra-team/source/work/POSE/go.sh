# go.sh "KEYS" [build args]: build + 6-angle sheet per fighter, keys run side by side through the queue
Q="venv/Scripts/python.exe tools/q.py"; mkdir -p work/POSE/v
one(){ k=$1; L=work/POSE/v/$k.log
 [ -z "$NOBUILD" ] && $Q cpu -- --python core/samurai.py -- build $k $2 >$L 2>&1; grep -E "Error|POSE:|arm|leg|^\[|line " $L | grep -v PUBL | sed "s/^/$k /"
 cx=$(venv/Scripts/python.exe -c "import json;print(json.load(open('core/anchors.json'))['$k']['pelvis'][0])"); $Q cpu -- --python work/POSE/view.py -- $k $k ${AZ:-0,60,120,180,240,300} ${D:-4.6} ${Z:-.95} $cx ${EL:-.06} ${WH:-560,560} 2>&1 | grep -iE "error|line|Trace"; venv/Scripts/python.exe work/POSE/sheet.py work/POSE/v/$k.png 3 work/POSE/v/${k}_?.png; }
n=0; for k in $1; do one $k $2; done
