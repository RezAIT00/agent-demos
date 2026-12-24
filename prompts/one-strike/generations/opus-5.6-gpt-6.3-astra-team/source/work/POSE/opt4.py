import sys; sys.path.insert(0,'core')
from common import *
import samurai as S, re, random
random.seed(int(args()[0]))
W=S.place_matrix
def ev(p):
    r=[]; D=S.solve(p,r); f=lambda k,l:float(re.search(k+r' ([\d.]+)',l).group(1)); b=[(f('reach',l),f('gap',l),f('wrist-bend',l)) for l in r[:2]]
    cg=min(S.do_clear(D,D['sword']@Vector((0,.02,-.02-.03*i))) for i in range(9)); cw=min(S.do_clear(D,D['hand.'+s]@S.J['hand.'+s][0]) for s in 'RL'); ce=min(S.do_clear(D,D['forearm.'+s]@S.J['forearm.'+s][0]) for s in 'RL')
    return D,b,cg,cw,ce
res=[]
if args()[1]=='clash':
  for it in range(1500):
    c=dict(p=(0,0,1.42),n=(1,random.uniform(.45,.95),0),spread=random.uniform(37,46),along=random.uniform(.34,.44)); y=random.uniform(0,.09); cy=random.uniform(-22,6); sp=random.uniform(2,14); pz=random.uniform(.66,.72); pp=random.uniform(8,22); cp=random.uniform(0,10); sep=random.uniform(.255,.285); tot=0; info=[]
    for k,sg in (('A_CLASH',1),('B_CLASH',-1)):
        p=S.copy.deepcopy(S.POSES[k]); p['contact']=c; p['chest']=(cy,cp,p['chest'][2]); p['spine']=(p['spine'][0],sp,0); p['pelvis']=(0,0,pz); p['pelvis_r']=(p['pelvis_r'][0],pp,0)
        D=S.solve(p); e=W(p)@D['head']@Vector((0,-.13,1.635)); p['place']=(p['place'][0]-sep*sg-e.x,y*sg,p['place'][2]); D,b,cg,cw,ce=ev(p); e=W(p)@D['head']@Vector((0,-.13,1.635))
        tot+=sum(max(0,q[2]-15)**2/250 for q in b)+60*(b[0][1]+b[1][1])+((1.32-e.z)/.02)**2*.4+max(0,.05-cg)*250+max(0,.055-cw)*250+max(0,.05-ce)*200+max(0,20-pp-sp-cp)*.1; info.append((k,[round(v) for q in b for v in (q[0]*100,q[2])],'clr',[round(x*100,1) for x in (cg,cw,ce)],[round(v,2) for v in e],[round(v,3) for v in p['place'][:2]]))
    tot+=(sep-.255)*40+max(0,42-c['spread'])*.15
    res.append((round(tot,2),{a:(tuple(round(v,3) for v in b) if isinstance(b,tuple) else round(b,3)) for a,b in c.items()},dict(cy=round(cy,1),cp=round(cp,1),sp=round(sp,1),pz=round(pz,3),pp=round(pp,1)),info))
else:
  for k in ('A_STANCE','B_STANCE','A_AFTER','B_AFTER'):
    D,b,cg,cw,ce=ev(S.POSES[k]); print('OPT',k,b,'clear grip/wrist/elbow',[round(x*100,1) for x in (cg,cw,ce)])
res.sort(key=lambda r:r[0]); [print('OPT',r) for r in res[:4]]
