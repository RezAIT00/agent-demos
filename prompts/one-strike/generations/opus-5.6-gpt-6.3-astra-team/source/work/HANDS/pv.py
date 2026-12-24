import sys; sys.path.insert(0,'work/HANDS'); import numpy as np, wview
G=np.load('work/HANDS/glove.npz'); P=np.load('work/HANDS/parts.npz'); k=sys.argv[1]
def grid(p,close=True):
    n,m=p.shape[:2]; i=np.arange(n*m).reshape(n,m); i=np.concatenate([i,i[:1]]) if close else i; return p.reshape(-1,3),np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4)
def tube(p,r):
    t=np.gradient(p,axis=0); t/=np.linalg.norm(t,axis=1,keepdims=True); a=np.cross(t,[.3,.5,.8]); a/=np.linalg.norm(a,axis=1,keepdims=True); b=np.cross(t,a); w=np.linspace(0,2*np.pi,9); q=p[:,None]+r*(np.cos(w)[None,:,None]*a[:,None]+np.sin(w)[None,:,None]*b[:,None]); return grid(q,False)
S=wview.load('work/HANDS/prev.npz',['grip'] if k!='SAYA_L' else ['grip.saya','grip.tsuba']); S['a']=(G[k+'_v'],G[k+'_f']); S['b']=grid(P[k+'_plate']); S['c']=grid(P[k+'_tplate'])
for i in range(3): S[f'd{i}']=tube(P[k+f'_cord{i}'],.0012)
S['m']=(P[k+'_mailp'].reshape(-1,3),grid(P[k+'_mailp'],False)[1])
wview.sheet(S,f'stills/HANDS/p_{k}.png',eval(sys.argv[2]),float(sys.argv[3]),views=[(-1,-.1,.1),(-.15,1,.1),(1,-.1,.1),(.1,-1,.1),(-.8,.7,.6),(.8,-.8,.5)],n=520)
