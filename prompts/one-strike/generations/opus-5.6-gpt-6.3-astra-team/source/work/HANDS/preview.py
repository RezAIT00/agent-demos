import sys,json; sys.path.insert(0,'work/HANDS'); from rig import *
g=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'work/HANDS/grasp.json')); rig=Rig(); m=Mesh(2); W=rig.weights(m); o={}
for k in g:
    if 'keys' in g[k]: g[k]['p']=g[k]['keys'][0]
    Rm,T=rig.fk(np.array(g[k]['p']),np.array(g[k]['B'])); v=dqs(m.v,W,Rm,T); f=m.f
    mi=np.array(g[k]['mir']); v=v*mi; f=f if mi.prod()>0 else f[:,::-1]
    o[k+'_v']=v; o[k+'_f']=f
t=np.linspace(0,2*np.pi,64,endpoint=False); c,s=np.cos(t),np.sin(t); r=(np.abs(c/GA)**GN+np.abs(s/GB)**GN)**(-1/GN)
v=np.concatenate([np.stack([r*c,r*s,0*c+z],1) for z in (0,-.26)]); i=np.arange(64); j=(i+1)%64
a=np.linspace(0,2*np.pi,64,endpoint=False); ts=np.concatenate([np.stack([.036*c,.039*s,0*c+z],1) for z in (-.0025,.0025)])
o['grip_v']=np.concatenate([v,ts]); o['grip_f']=np.concatenate([np.stack([i,j,j+64,i+64],1),np.stack([i,j,j+64,i+64],1)+128])
r=(np.abs(c/.014)**2.3+np.abs(s/.020)**2.3)**(-1/2.3); o['grip.saya_v']=np.concatenate([np.stack([r*c,r*s,0*c+z],1) for z in (.0036,.3)]); o['grip.saya_f']=np.stack([i,j,j+64,i+64],1)
o['grip.tsuba_v']=np.concatenate([np.stack([q*c,q*s,0*c+z],1) for q,z in ((.0,-.0025),(.039,-.0025),(.039,.0025),(0,.0025))]); o['grip.tsuba_f']=np.concatenate([np.stack([i,j,j+64,i+64],1)+64*k for k in range(3)])
np.savez('work/HANDS/prev.npz',**o)
