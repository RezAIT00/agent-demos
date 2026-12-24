import sys; sys.path.insert(0,'work/HANDS'); import numpy as np, wview, cv2, s04lay as Y, importlib
G=dict(np.load('work/HANDS/glove.npz')); P=dict(np.load('work/HANDS/parts.npz')); K=dict(np.load('work/HANDS/kat.npz'))
def grid(p,close=True):
    n,m=p.shape[:2]; i=np.arange(n*m).reshape(n,m); i=np.concatenate([i,i[:1]]) if close else i; return p.reshape(-1,3),np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4)
fr=[int(x) for x in sys.argv[1].split(',')]; ims=[]
for f in fr:
    t=float(Y.travel(f)); a=t/3.94; k=float(Y.push(f)); j=np.interp(k,[0,.0018,.0036,.0055],[0,1,2,3]); keys=[G['SAYA_L_v']]+[G[f'SAYA_L_k{i}'] for i in (1,2,3)]; i=min(int(j),2); hv=keys[i]*(1-j+i)+keys[i+1]*(j-i)
    sv=K['sword_v'].copy(); c,s=np.cos(a),np.sin(a); y=sv[:,1]-3.9555; z=sv[:,2]; sv[:,1]=c*y-s*z*-1*-1+3.9555; sv[:,2]=s*y*1+c*z   # rotate about X axis so that z decreases at y=0
    S={'a.hand':(Y.w(hv),G['SAYA_L_f']),'grip.sw':(Y.w(sv),K['sword_f']),'c.saya':(Y.w(K['saya_v']),K['saya_f']),'d':tuple([Y.w(grid(P['SAYA_L_tplate'])[0]),grid(P['SAYA_L_tplate'])[1]]),'grip2.x':tuple([Y.w(grid(P['SAYA_L_plate'])[0]),grid(P['SAYA_L_plate'])[1]])}
    if len(fr)==1: print('blade z at y0',sv[:,2].min(),'travel',t)
    ims.append(wview.persp(wview.Scene(S),*Y.cam(f),n=960 if len(fr)>1 else 1400))
cv2.imwrite(sys.argv[2],np.vstack([np.hstack(ims[i:i+2]) for i in range(0,len(ims),2)]))
