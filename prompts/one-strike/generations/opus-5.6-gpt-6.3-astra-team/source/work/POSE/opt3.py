import sys; sys.path.insert(0,'core')
from common import *
import samurai as S, re, random
random.seed(2)
def bends(p):
    r=[]; D=S.solve(p,r); f=lambda k,l:float(re.search(k+r' ([\d.]+)',l).group(1)); return D,[ (f('reach',l),f('gap',l),f('wrist-bend',l)) for l in r[:2]]
def clear(D,key,z0,z1):
    """distance from the sword axis to the do (elliptic, as published: half x .205, front -.19, back .15, z 1.0-1.45) and skirt"""
    m=9
    for i in range(25):
        w=D[key]@Vector((0,0,z0+(z1-z0)*i/24))
        for b,za,zb,rx,yf,yb in (('spine',1.0,1.24,.195,.185,.14),('chest',1.22,1.45,.195,.185,.145),('pelvis',.72,1.05,.215,.20,.17)):
            q=D[b].inverted()@w
            if za-.03<q.z<zb+.03: e=((q.x/rx)**2+(q.y/(yf if q.y<0 else yb))**2)**.5; m=min(m,(e-1)*.19)
    return m
for k,P0 in S.POSES.items():
    D,b=bends(P0); print('OPT now',k,'grip clear cm',round(clear(D,'sword',-.262,.0)*100,1),'saya clear',round(clear(D,'saya',0,.74)*100,1),b)
res=[]; b0=S.POSES['A_STANCE']
for it in range(9000):
    az=math.radians(random.uniform(140,178)); el=math.radians(random.uniform(-32,2)); roll=math.radians(random.uniform(0,70)); d=Vector((math.cos(az)*math.cos(el),math.sin(az)*math.cos(el),math.sin(el))); u=(Vector((0,0,1))-d*d.z).normalized(); sd=u.cross(d); sd=sd if sd.x>0 else -sd
    ed=u*math.cos(roll)+sd*math.sin(roll); p=dict(b0); p['saya']=dict(p=(random.uniform(.22,.42),random.uniform(.02,.26),random.uniform(.02,.2)),d=tuple(d),e=tuple(ed))
    D,q=bends(p); cg=clear(D,'sword',-.262,.05); cs=clear(D,'saya',0.05,.74); c=max(0,q[0][2]-18)**2/100+max(0,q[1][2]-18)**2/100+60*(q[0][1]+q[1][1])+max(0,.055-cg)*400+max(0,.022-cs)*400+max(0,.38-q[0][0])*20+max(0,.38-q[1][0])*20+roll*1.0
    res.append((c,q,round(cg*100,1),round(cs*100,1),{a:tuple(round(x,3) for x in v) for a,v in p['saya'].items()}))
res.sort(key=lambda r:r[0])
for r in res[:5]: print('OPT',r)
