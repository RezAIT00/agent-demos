import sys,time; sys.path[:0]=['core','work/LEGS']
from common import *
import build_leg as B, build_foot as BF
reset(); c=coll('T'); a=args(); suit=a[0]; t=time.time(); sd=1 if suit=='A' else 3
B.suneate(c,suit,'L',sd); print('sun',time.time()-t); 
if 'nohai' not in a: B.haidate(c,suit,'L',sd); print('hai',time.time()-t)
if 'foot' in a: BF.foot(c,suit,'L',sd)
s=setup_render(w=720,h=960,spp=40); ng='night' in a; tag=suit+('_n' if ng else '')
night_studio((.16,0,.5),.7,neutral=not ng)
if 'nohai' not in a: camera((.45,-2.2,.75),(.15,0,.55),52); render(f'stills/LEGS/leg_{tag}_1.png')
camera((.35,-1.0,.42),(.17,0,.33),48); render(f'stills/LEGS/leg_{tag}_2.png')
camera((1.0,.75,.45),(.17,0,.33),48); render(f'stills/LEGS/leg_{tag}_3.png')
