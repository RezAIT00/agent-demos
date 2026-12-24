"""fast clay preview without Blender: python work/MASK/clay.py A [out.png] [zoom cx cz]"""
import numpy as np, sys, cv2
from numba import njit
@njit(fastmath=True)
def ras(P,N,F,E,w,h,Zb,Nb,Eb):
    for t in range(F.shape[0]):
        a,b,c=F[t]; x0,y0=P[a,0],P[a,1];x1,y1=P[b,0],P[b,1];x2,y2=P[c,0],P[c,1]
        ar=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(ar)<1e-9: continue
        for y in range(max(0,int(np.floor(min(y0,y1,y2)))),min(h-1,int(max(y0,y1,y2))+1)+1):
            for x in range(max(0,int(np.floor(min(x0,x1,x2)))),min(w-1,int(max(x0,x1,x2))+1)+1):
                u=((x1-x)*(y2-y)-(x2-x)*(y1-y))/ar; v=((x2-x)*(y0-y)-(x0-x)*(y2-y))/ar; q=1-u-v
                if u<-1e-4 or v<-1e-4 or q<-1e-4: continue
                z=u*P[a,2]+v*P[b,2]+q*P[c,2]
                if z<Zb[y,x]:
                    Zb[y,x]=z; Nb[y,x]=u*N[a]+v*N[b]+q*N[c]; Eb[y,x]=u*E[a]+v*E[b]+q*E[c]
def nrm(v,f):
    n=np.zeros_like(v); fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for k in range(3):
        for a in range(3): n[:,a]+=np.bincount(f[:,k],fn[:,a],len(v))
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def view(parts,yaw,S=3.35,w=700,h=720,c=(0,-120,-6),pitch=0):
    Zb=np.full((h,w),1e9); Nb=np.zeros((h,w,3)); Eb=np.zeros((h,w)); r=np.radians(yaw); cy,sy=np.cos(r),np.sin(r)
    R=np.array([[cy,sy,0],[-sy,cy,0],[0,0,1]]); pr=np.radians(pitch); R=np.array([[1,0,0],[0,np.cos(pr),-np.sin(pr)],[0,np.sin(pr),np.cos(pr)]])@R
    for v,n,f,e in parts:
        q=(v-np.array(c))@R.T; P=np.stack([w/2+q[:,0]*S,h/2-q[:,2]*S,q[:,1]],1); ras(P,n@R.T,f,e,w,h,Zb,Nb,Eb)
    m=Zb<1e8; n=Nb/np.maximum(np.linalg.norm(Nb,axis=2,keepdims=True),1e-9); flip=n[...,1]>0; n[flip]*=-1
    def L(d): d=np.array(d,float); d/=np.linalg.norm(d); return np.clip(n@d,0,1)
    H=L((-.45,-.75,.75))**28*.5+L((.9,-.35,.25))**20*.35
    I=.10+.62*L((-.6,-.45,.8))+.28*L((.95,-.3,.1))+H; I*=np.clip(1-Eb*.10,.35,1.15)
    # screen-space depth shadowing
    b=cv2.GaussianBlur(np.where(m,Zb,np.median(Zb[m])).astype(np.float32),(0,0),S*2.2); I*=np.clip(1+(b-Zb)*.05,.35,1.2)
    I=np.where(m,I,.33); return (np.clip(I,0,1)**(1/1.6)*255).astype(np.uint8)
if __name__=='__main__':
    out=[]
    for w in sys.argv[1].split(','):
        g=np.load(f'work/MASK/geo_{w}.npz'); P=[]
        P.append((g['v'].astype(float),nrm(g['v'].astype(float),g['f']),g['f'],np.clip(g['c3'],-3,3)*-2.))
        if len(g['tv']): P.append((g['tv'].astype(float),nrm(g['tv'].astype(float),g['tf']),g['tf'],np.zeros(len(g['tv']))-1))
        if len(sys.argv)>4: S,cx,cz=map(float,sys.argv[3:6]); out.append(np.hstack([view(P,a,S,c=(cx,-150,cz)) for a in (0,35)]))
        else: out.append(np.hstack([view(P,0),view(P,40),view(P,-75)][:3 if len(sys.argv[1])==1 else 2]))
    o=sys.argv[2] if len(sys.argv)>2 else f'stills/MASK/clay_{sys.argv[1].replace(",","")}.png'; cv2.imwrite(o,np.vstack(out) if len(out)<2 else np.hstack(out)); print(o)
