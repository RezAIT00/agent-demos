import sys; sys.path.insert(0,'core')
from common import *
import samurai as S, re, random
random.seed(4); k=args()[0]; b0=S.POSES[k]; res=[]
c={'A_AFTER':dict(F=(.68,.92),L=(-.42,.0),U=(.66,.90),yaw=(-32,-2),el=(-14,6),roll=(-70,20)),'B_AFTER':dict(F=(.36,.52),L=(-.30,.02),U=(.74,.92),yaw=(-30,10),el=(-50,-30),roll=(-60,30))}[k]
for it in range(6000):
    r={a:random.uniform(*v) for a,v in c.items()}; y=math.radians(r['yaw']); e=math.radians(r['el']); d=Vector((math.cos(y)*math.cos(e),math.sin(y)*math.cos(e),math.sin(e))); dn=(Vector((0,0,-1))+d*d.z).normalized(); sd=Vector((-d.y,d.x,0)).normalized(); q=math.radians(r['roll']); ed=dn*math.cos(q)+sd*math.sin(q)
    p=dict(b0); p['sword']=dict(p=(r['F'],r['L'],r['U']),d=tuple(d),e=tuple(ed)); rep=[]; D=S.solve(p,rep); f=lambda k_,l:float(re.search(k_+r' ([\d.]+)',l).group(1)); b=[(f('reach',l),f('gap',l),f('wrist-bend',l)) for l in rep[:2]]
    cg=min(S.do_clear(D,D['sword']@Vector((0,.02,-.02-.03*i))) for i in range(9)); eh=[(D['forearm.'+s]@S.J['forearm.'+s][0]).z-(D['upperarm.'+s]@S.J['upperarm.'+s][0]).z for s in 'RL']; ce=min(S.do_clear(D,D['forearm.'+s]@S.J['forearm.'+s][0]) for s in 'RL')
    flat=abs(d.cross(ed).y); cost=sum(max(0,q_[2]-22)**2/120+60*q_[1]+max(0,q_[0]-.93)*60+max(0,.55-q_[0])*8 for q_ in b)+max(0,.05-cg)*200+max(0,.05-ce)*200+sum(max(0,h+.12)*25 for h in eh)+max(0,.55-flat)*8
    res.append((round(cost,2),b,[round(h,2) for h in eh],round(flat,2),{a:tuple(round(x,3) for x in v) for a,v in p['sword'].items()}))
res.sort(key=lambda r:r[0]); [print('OPT',k,*r) for r in res[:4]]
