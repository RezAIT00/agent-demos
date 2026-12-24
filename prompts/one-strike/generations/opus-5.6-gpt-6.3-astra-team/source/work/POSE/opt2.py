import sys; sys.path.insert(0,'core')
from common import *
import samurai as S, re, random
random.seed(1)
def bends(p):
    r=[]; D=S.solve(p,r); f=lambda k,l:float(re.search(k+r' ([\d.]+)',l).group(1)); return D,[ (f('reach',l),f('gap',l),f('wrist-bend',l)) for l in r[:2]]
W=S.place_matrix; best=[]
for it in range(2500):
    c=dict(p=(0,0,1.42),n=(1,random.uniform(.35,1.0),0),spread=random.uniform(36,50),along=random.uniform(.36,.46)); S.CONTACT.update(c); tot=0; info=[]
    y=random.uniform(-.02,.10); cy=random.uniform(-26,-2); sp=random.uniform(4,14); pz=random.uniform(.66,.70); pp=random.uniform(12,22)
    for k,sg in (('A_CLASH',1),('B_CLASH',-1)):
        p=S.copy.deepcopy(S.POSES[k]); p['contact']=c; p['chest']=(cy,p['chest'][1],p['chest'][2]); p['spine']=(p['spine'][0],sp,0); p['pelvis']=(0,0,pz); p['pelvis_r']=(p['pelvis_r'][0],pp,0)
        D,b=bends(p); e=W(p)@D['head']@Vector((0,-.13,1.635)); dx=-.26*sg-e.x; p['place']=(p['place'][0]+dx,y*sg,p['place'][2]); D,b=bends(p); e=W(p)@D['head']@Vector((0,-.13,1.635))
        tot+=max(0,b[0][2]-12)**2/100+max(0,b[1][2]-12)**2/100+50*(b[0][1]+b[1][1])+((1.33-e.z)/.015)**2*.3+(abs(p['place'][0])<.6)*3+sum((q[0]<.32)*4 for q in b); info.append((k,[round(v) for q in b for v in (q[0]*100,q[2])],[round(v,2) for v in e],[round(v,3) for v in p['place'][:2]]))
    best.append((tot,{a:(b if not isinstance(b,float) else round(b,3)) for a,b in c.items()},dict(cy=round(cy,1),sp=round(sp,1),pz=round(pz,3),pp=round(pp,1)),info))
best.sort(key=lambda b:b[0])
for b in best[:6]: print('OPT',b)
