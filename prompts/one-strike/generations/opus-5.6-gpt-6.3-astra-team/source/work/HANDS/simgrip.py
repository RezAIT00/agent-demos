import sys,json,time; sys.path.insert(0,'work/HANDS'); from glove import *; import wview
g=json.load(open('work/HANDS/grasp.json')); rig=Rig(); m=Mesh(3); W=rig.weights(m); o={}
def seam():
    """signed height over the finger mid-side plane (seam runs where it is 0), length along the finger, mask"""
    s=np.zeros(m.nv); u=np.zeros(m.nv); k=np.zeros(m.nv)
    for F in FS:
        b=rig.bi[F]; J=rig.J[F]; L0=0
        for j in range(3):
            d=nrm(J[j+1]-J[j]); pd=np.cross(rig.ax[F][j],d); q=m.v-J[j]; w=W[:,b+j]; s+=w*(q@pd+.0036); u+=w*(L0+q@d); k+=w; L0+=np.linalg.norm(J[j+1]-J[j])
    lat=np.clip((-.020-m.v[:,0])/.008,0,1)*np.clip((-.004-m.v[:,2])/.01,0,1); w=1-k; s+=w*(m.v[:,1]-.004); u+=w*(m.v[:,2]); return s,u,np.maximum(k,lat*w)
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def reshape():
    """less sausage: waists between the joints, flatter tapering tips. Palm side untouched, so the grip contact stays"""
    dv=np.zeros_like(m.v)
    for F in FS:
        b=rig.bi[F]; J=rig.J[F]; g_=.6 if F=='thumb' else 1.
        for j in range(3):
            d=nrm(J[j+1]-J[j]); L=np.linalg.norm(J[j+1]-J[j]); a=nrm(rig.ax[F][j]); pd=np.cross(a,d); q=m.v-J[j]; t=q@d/L; la=q@a; do=np.minimum(q@pd,0); w=W[:,b+j]*g_
            mid=np.sin(np.pi*np.clip(t,0,1))**2
            if j<2: kl,kd=.13*mid*(1 if j else .7*sst(.35,.6,t)),.15*mid*(1 if j else sst(.35,.6,t))
            else: kl,kd=(.05*mid+.15*sst(.35,1.15,t),.28*sst(.15,1.1,t)) if F!='thumb' else (.10*mid,.12*mid)
            dv-=(w*kl*la)[:,None]*a+(w*kd*do)[:,None]*pd
    for _ in range(4): dv=m.L@dv
    m.v=m.v+dv; print('reshape max mm',np.linalg.norm(dv,axis=1).max()*1e3)
reshape()
def flat(x,gp):
    """wider, flatter pads: leather squashed against what it holds"""
    a,b,n,z0,z1=(*gp,)
    f_=lambda p:sdf_grip(p,a,b,n); d=f_(x); e=1e-5; g_=np.stack([f_(x+[e,0,0])-d,f_(x+[0,e,0])-d,np.zeros(len(x))],1)/e; g_/=np.linalg.norm(g_,axis=1,keepdims=True)+1e-9
    fin=W[:,4:].sum(1); on=(d>0)&(d<.0026)&(x[:,2]>z0)&(x[:,2]<z1); mv=np.where(on,d*(1-sst(.0003,.0026,d)),0)*fin; mv=.5*mv+.5*(m.L@mv); return x-g_*np.minimum(mv,np.maximum(d,0))[:,None]
sd,su,sk=seam()
for i in range(3): sd=m.L@sd; 
o.update(rest=m.v,sd=sd,su=su,sk=sk,f=m.f,uv=m.uv,lab=m.lab)
def wristrot(p,B,fd):
    G=B@R.from_rotvec(p[:3]).as_matrix(); h=G.T@(-fd); ax=np.cross([0,0,1.],h); return nrm(ax)*np.arcsin(np.linalg.norm(ax))
wh=[a for a in sys.argv[1:] if a[0]!='-'] or ['R','L','SAYA_L']; old=dict(np.load('work/HANDS/glove.npz')) if __import__('os').path.exists('work/HANDS/glove.npz') else {}
for s,k in enumerate(wh):
    t=time.time(); mi=np.array(g[k]['mir']); B=np.array(g[k]['B']); fd=np.array(g[k]['fdir'])*mi
    keys=g[k].get('keys',[g[k]['p']]); p=np.array(keys[0]); wr=wristrot(p,B,fd); poses=closing(rig,p,B,wrist=wr); kw={}
    if k=='SAYA_L':
        kw=dict(grip_=(.0140,.0200,2.3,-1.,-.0036)); marks=[len(poses)-1]
        for a,b in zip(keys[:-1],keys[1:]):
            for q in (.33,.67,1.): poses.append(rig.fk(np.array(a)*(1-q)+np.array(b)*q,B,wr))
            marks.append(len(poses)-1)
    elif k=='R' and '--open' in sys.argv: marks=[15,25,len(poses)-1]
    else: marks=[len(poses)-1]
    v,i=sim(rig,m,W,poses,seed=dict(R=3,L=4,SAYA_L=7)[k],marks=marks,**kw); f=m.f if mi.prod()>0 else m.f[:,::-1]
    print(k,round(time.time()-t,1),'strain',np.percentile(i['strain'],[1,50,99]).round(3),'grip min mm',i['contact'].min()*1e3)
    gp=kw.get('grip_',(GA,GB,GN,-1.,1.)); sn=[flat(x,gp) for x in i['snaps']]
    if k=='R' and len(marks)>1: sn=sn[-1:]+sn[:-1]; marks=marks[-1:]+marks[:-1]     # base = closed, k1 = open, k2 = half
    Rm,T=poses[marks[0]]
    o.update({k+'_v':sn[0]*mi,k+'_f':f,k+'_strain':i['strain'],k+'_contact':i['contact'],k+'_Rm':Rm,k+'_T':T,k+'_mir':mi})
    for j,x in enumerate(sn[1:]): o[f'{k}_k{j+1}']=x*mi; o[f'{k}_Rm{j+1}'],o[f'{k}_T{j+1}']=poses[marks[j+1]]
if 'SAYA_L' in wh:
    v=o['SAYA_L_v']; b6=W[:,6]; b5=W[:,5]; n_=vnorm(v,o['SAYA_L_f']); r=np.hypot(v[:,0],v[:,1]); near=(b6>.6)&(r<.041); c=v[near][np.argsort(v[near][:,2])[:60]].mean(0); print('press point mm',c*1e3)
    x=v.copy(); x[:,2]-=.0016*sst(.2,.9,b6)                                         # the tip sinks towards the guard
    ov=1-sst(.0380,.0402,r); pl=.0026; x[:,2]=np.where(b6+b5>.3,np.maximum(x[:,2],x[:,2]*(1-ov)+np.maximum(x[:,2],pl)*ov),x[:,2])      # flat on the rim, free to bulge past it
    dist=np.linalg.norm(v-c,axis=1); free=(x[:,2]>pl+.0006)|(r>.040); x+=n_*(.00075*np.exp(-((dist-.0085)/.0042)**2)*free*sst(.2,.8,b6))[:,None]
    q=m.v-rig.J['thumb'][2]; d=nrm(rig.J['thumb'][3]-rig.J['thumb'][2]); al=q@d; lat=q@nrm(rig.ax['thumb'][2]); fold=np.abs(np.sin(np.pi*(al+.10*lat+.0011*np.sin(lat*520))/.0042)); x-=n_*(.00095*(1-fold)**1.5*np.exp(-(al/.0075)**2)*(b5+b6))[:,None]
    dv=x-v
    for _ in range(2): dv=.4*dv+.6*(m.L@dv)
    o['SAYA_L_sq']=v+dv; print('squash max mm',np.linalg.norm(dv,axis=1).max()*1e3)
old.update(o); np.savez('work/HANDS/glove.npz',**old)
P=wview.load('work/HANDS/prev.npz',['grip']); P.update({k:(o[k+'_v'],o[k+'_f']) for k in 'RL' if k in wh})
if 'R' in wh: wview.sheet({k:P[k] for k in ('grip','R')},'stills/HANDS/s2.png',(0,.0,-.055),.055,n=560)
if 'SAYA_L' in wh: S=wview.load('work/HANDS/prev.npz',['grip.saya','grip.tsuba']); S['SAYA_L']=(o['SAYA_L_v'],o['SAYA_L_f']); wview.sheet(S,'stills/HANDS/s3.png',(0,-.005,.035),.06,n=560)
