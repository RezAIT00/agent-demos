"""wr2.py KEY SEED : bring the CLASH wrists straight; head matrix, sword and feet stay"""
import sys; sys.path.insert(0,'core')
from common import *
import samurai as S, re, random, time, copy
k=args()[0]; random.seed(int(args()[1])); b0=S.POSES[k]; g=S.grip(); S.grip=lambda:g; D0=S.solve(b0); H0=D0['head']@S.J['head'][0]
P0=[*b0['pelvis_r'],*b0['spine'],*b0['chest'],0,0,0,0,.3]; SD=[6,4,3,6,5,4,6,5,5,5,5,.004,.004,.1]; LO=[-22,-9,-7,-14,-12,-9,-14,-12,-10,-15,-15,-.012,-.012,-.3]; HI=[22,9,7,14,12,9,14,12,10,15,15,.012,.012,.3]
def mk(x):
    p=copy.deepcopy(b0); p['pelvis_r']=tuple(x[:3]); p['spine']=tuple(x[3:6]); p['chest']=tuple(x[6:9]); p['grip_turn']={'R':(x[9],x[11]),'L':(x[10],x[12])}; p['elbow_w']=x[13]
    for s in 'RL': pass
    # head place: solve the FK of the torso only, move the pelvis
    Rp=S.R3(p['pelvis_r']); D={'root':Matrix.Identity(4)}; D['pelvis']=S.M4(Rp,S.V(p['pelvis']),S.J['pelvis'][0]); R=Rp
    for b in ('spine','chest'): R=R@S.R3(p[b]); h,t,par=S.J[b]; D[b]=S.M4(R,D[par]@h,h)
    Rn=R.to_quaternion().slerp(S.R3(p['head']).to_quaternion(),.5).to_matrix(); h,t,par=S.J['neck']; D['neck']=S.M4(Rn,D[par]@h,h); d=H0-D['neck']@S.J['head'][0]; q=S.V(p['pelvis'])+d; p['pelvis']=(-q.y,q.x,q.z); return p
f=lambda k_,l:float(re.search(k_+r' ([\d.]+)',l).group(1))
def cost(x):
    p=mk(x); rep=[]; D=S.solve(p,rep); a=[(f('reach',l),f('gap',l),f('wrist-bend',l)) for l in rep[:2]]; lg=[(f('reach',l),f('gap',l)) for l in rep[2:]]; c=0
    for i,(r,gp,b) in enumerate(a): c+=max(0,b-(17 if i==0 else 14))**2/20+60*gp
    cl=[]
    for s in 'RL':
        E=D['forearm.'+s]@S.J['forearm.'+s][0]; W=D['forearm.'+s]@S.J['forearm.'+s][1]; cl.append(min(S.do_clear(D,q) for q in (E,(E+W)/2,E*.2+W*.8))); c+=(max(0,.034-cl[-1])*150)**2; Sh=D['upperarm.'+s]@S.J['upperarm.'+s][0]; c+=max(0,E.z-Sh.z+.05)*80
    c+=sum(60*q[1]+max(0,q[0]-.985)*200 for q in lg); c+=max(0,.62-p['pelvis'][2])*300+max(0,p['pelvis'][2]-float(args()[2]))*300
    c+=sum(((x[i]-P0[i])/HI[i])**2 for i in range(13))*.45; return c,a,[round(q,3) for q in cl],p
best=(cost(P0),P0); print('W2',k,'start',round(best[0][0],1),best[0][1:3]); t0=time.time(); sc=1.; n=0
while time.time()-t0<24:
    n+=1; x=[min(P0[i]+HI[i],max(P0[i]+LO[i],best[1][i]+random.gauss(0,SD[i]*sc)*(random.random()<.5))) for i in range(14)]; c=cost(x)
    if c[0]<best[0][0]: best=(c,x); sc=min(1.5,sc*1.15)
    else: sc=max(.08,sc*.995)
c,x=best; p=c[3]; print('W2',k,'n',n,'cost',round(c[0],2),'arms',c[1],'clear',c[2]); print('W2',k,{a:(tuple(round(v,4) for v in p[a]) if isinstance(p[a],tuple) else p[a]) for a in ('pelvis','pelvis_r','spine','chest','grip_turn','elbow_w')})
