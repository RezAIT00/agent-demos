"""wr1.py KEY : what limits the wrists in CLASH. prints bend over the elbow circle, and the ideal elbow place"""
import sys; sys.path.insert(0,'core')
from common import *
import samurai as S, numpy as np
for k in ('A_CLASH','B_CLASH'):
    p=S.POSES[k]; D=S.solve(p); g=S.grip()
    for s in 'RL':
        m=D['sword']; W=m@Vector(g[s]['p']); fd=(m.to_3x3()@Vector(g[s]['d'])).normalized(); uh,ut,_=S.J['upperarm.'+s]; fh,ft,_=S.J['forearm.'+s]; l1=(ut-uh).length; l2=(ft-fh).length; Sh=D['clav.'+s]@uh; E=D['forearm.'+s]@fh; Ei=W-fd*l2
        f=lambda v:tuple(round(x,2) for x in (-v.y,v.x,v.z))
        w=(W-Sh).normalized(); a=w.orthogonal().normalized(); b=w.cross(a); r=[]
        for i in range(24):
            t=i*math.pi/12; q=a*math.cos(t)+b*math.sin(t); e,W2,_,_=S.ik(Sh,W,l1,l2,q); r.append((round(math.degrees((W2-e).angle(fd))),f(e),round(min(S.do_clear(D,x) for x in (e,(e+W2)/2,e*.2+W2*.8)),3)))
        r.sort(); print('W',k,s,'l1 %.2f l2 %.2f'%(l1,l2),'shoulder',f(Sh),'wrist',f(W),'elbow now',f(E),'ideal elbow',f(Ei),'dist shoulder-ideal %.2f'%(Ei-Sh).length); print('W    best on circle (bend, elbow, clearance)',r[:6])
