import sys; sys.path[:0]=['core','work/LEGS']
from common import *
import build_foot as B
reset(); c=coll('T'); suit=args()[0] if args() else 'A'
B.foot(c,suit,'L',1 if suit=='A' else 3)
s=setup_render(w=960,h=720,spp=48)
night_studio((.2,0,.08),.35) if 'night' in args() else night_studio((.2,0,.08),.35,neutral=True)
t=(.205,-.01,.055); tag=suit+('_n' if 'night' in args() else '')
camera((-.05,-.55,.30),t,70); render(f'stills/LEGS/foot_{tag}_1.png')
camera((.62,-.22,.12),t,70); render(f'stills/LEGS/foot_{tag}_2.png')
if 'x' in args(): camera((.12,-.30,.14),(.213,-.05,.05),90); render(f'stills/LEGS/foot_{tag}_3.png')
