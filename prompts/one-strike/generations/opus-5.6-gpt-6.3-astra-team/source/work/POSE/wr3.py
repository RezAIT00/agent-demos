import sys; sys.path.insert(0,'core')
from common import *
import samurai as S, re, copy
g=S.grip(); S.grip=lambda:g; f=lambda k_,l:float(re.search(k_+r' ([\d.]+)',l).group(1))
for k,s in (('B_STANCE','L'),('B_STANCE','R'),('A_AFTER','L'),('A_AFTER','R')):
    r=[]
    for a in range(-15,16,3):
        for ww in (0,.2,.8):
            p=copy.deepcopy(S.POSES[k]); p['grip_turn']={s:(a,0)}; p['elbow_w']=ww; rep=[]; D=S.solve(p,rep); E=D['forearm.'+s]@S.J['forearm.'+s][0]; W=D['forearm.'+s]@S.J['forearm.'+s][1]; r.append((f('wrist-bend',rep['RL'.index(s)]),a,ww,round(min(S.do_clear(D,q) for q in (E,(E+W)/2)),3),tuple(round(x,2) for x in (-E.y,E.x,E.z))))
    p=S.POSES[k]; rep=[]; S.solve(p,rep); print('W3',k,s,'now',rep['RL'.index(s)][-14:],'best',sorted(r)[:4])
