# two.sh "POSE tag views" ... parallel sim+render+sheet per arg
PY=venv/Scripts/python.exe
for a in "$@"; do (set -- $a; $PY work/HAIR/sim.py $1 60000 | grep -E "fit|strands|Err" ; $PY tools/q.py gpu -- --python work/HAIR/view.py -- $1 $2 $3 ${4:-0} 2>&1 | grep -E "TIME|Error|line"; $PY - $2 $3 <<'P'
import sys; from PIL import Image
t,v=sys.argv[1],sys.argv[2].split(','); a=[Image.open(f'stills/HAIR/{t}_{x}.png').convert('RGB') for x in v]; W,H=a[0].size; n=2 if len(a)>1 else 1
w=Image.new('RGB',(W*n,H*((len(a)+n-1)//n))); [w.paste(i,((k%n)*W,(k//n)*H)) for k,i in enumerate(a)]; w.save(f'stills/HAIR/sheet_{t}.png')
P
) & done; wait; date
