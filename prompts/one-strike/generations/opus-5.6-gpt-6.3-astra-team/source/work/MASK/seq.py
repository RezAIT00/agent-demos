import os,sys,glob; os.environ['OPENBLAS_NUM_THREADS']='1'
from PIL import Image
t=sys.argv[1]; fs=sorted(glob.glob(f'stills/MASK/S02_{t}_????.png')); print(len(fs)); fs=fs[::max(1,len(fs)//12)][:12]; w,h=640,360
W=Image.new('RGB',(w*3,h*4)); E=Image.new('RGB',(480*4,300*3))
import json; cams=json.load(open('core/cams/S02.json'))['f']
for i,f in enumerate(fs):
    im=Image.open(f).convert('RGB'); W.paste(im.resize((w,h),3),(i%3*w,i//3*h)); W2,H2=im.size; cx,cy=(.41,.29) if i<6 else (.42,.24); s=.2
    E.paste(im.crop((int(W2*(cx-s/2)),int(H2*(cy-s*.55)),int(W2*(cx+s/2)),int(H2*(cy+s*.55)))).resize((480,300),3),(i%4*480,i//4*300))
W.save(f'stills/MASK/seq_{t}.jpg',quality=92); E.save(f'stills/MASK/eye_{t}.jpg',quality=92); print(fs)
