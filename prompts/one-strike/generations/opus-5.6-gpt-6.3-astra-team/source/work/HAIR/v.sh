# v.sh POSE tag views [t]
venv/Scripts/python.exe tools/q.py gpu -- --python work/HAIR/view.py -- $1 $2 $3 ${4:-0} 2>&1 | grep -E "TIME|Error|line|Q:"; venv/Scripts/python.exe - $2 $3 <<'P'
import sys; from PIL import Image
t,v=sys.argv[1],sys.argv[2].split(','); a=[Image.open(f'stills/HAIR/{t}_{x}.png').convert('RGB') for x in v]; W,H=a[0].size
w=Image.new('RGB',(W*2,H*2)); [w.paste(i,((k%2)*W,(k//2)*H)) for k,i in enumerate(a)]; w.save(f'stills/HAIR/sheet_{t}.png')
P
date
