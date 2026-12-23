B="{{BLENDER}}"; "$B" -b --factory-startup -noaudio --python-expr "
import sys,json,math; sys.path.insert(0,r'{{FOLDER}}/seat05'); import drop
print('S5 fam',len(drop.FAM),'vmax',round(drop.VMAX*1e9),'sphere',round(4/3*math.pi*drop.R**3*1e9),'h',[round(f[1]*1000,1) for f in drop.FAM][::4], 'V0', drop.V0)
json.dump({f:drop.rows_at(f) for f in range(1,33)},open(r'{{FOLDER}}/seat05/tests/rows.json','w'))" 2>&1 | grep -E "S5|Error|line"
python - <<'EOP'
import json
from PIL import Image, ImageDraw
t=r'{{FOLDER}}/seat05/tests/'; d=json.load(open(t+'rows.json')); im=Image.new('RGB',(1600,560),'black'); dr=ImageDraw.Draw(im)
for i,f in enumerate([1,4,8,10,12,13,14,15,16,17,18,19,20,21,22,23]):
    cx=50+i*100; S=7000; z0=0.9606
    p=[(cx+r*S,20+(z0-z)*S) for r,z in d[str(f)]]; q=[(2*cx-x,y) for x,y in p]
    dr.line(p,fill='white',width=2); dr.line(q,fill='white',width=2); dr.text((cx-8,540),str(f),fill='yellow')
im.save(t+'rows.png')
EOP
