"""Ending of S06: from FS the simulated water is blended (as distance fields) into two wobbling halves + ligaments that bead up and pinch off. Pure function of the frame.
python halves.py [f0-f1]   m/K1s (polished sim) -> m/final"""
import sys,os,json,shutil,math,numpy as np,warp as wp; sys.path.insert(0,'work/SPLIT')
import timing as tm; from rig import section,frame_R
wp.config.quiet=True; wp.init(); DEV="cuda:0"; H=.08; SRC,DST='work/SPLIT/m/K1s','work/SPLIT/m/final'; FS,FE=57,86; V0=math.pi/6*343
ss=lambda x:(lambda t:t*t*(3-2*t))(min(1.,max(0.,x)))
@wp.func
def smin(a:float,b:float,k:float):
    h=wp.max(k-wp.abs(a-b),0.0)/k; return wp.min(a,b)-h*h*h*k/6.0
@wp.kernel
def sdf(m:wp.uint64,w:float,o:wp.vec3,h:float,c:wp.array(dtype=wp.vec3),ax:wp.array(dtype=wp.mat33),ra:wp.array(dtype=wp.vec3),b:wp.array(dtype=wp.vec4),bk:wp.array(dtype=float),nb:int,out:wp.array3d(dtype=float)):
    i,j,k=wp.tid(); p=o+wp.vec3(float(i),float(j),float(k))*h; d=float(1e3)
    for s in range(2):
        q=ax[s]*(p-c[s]); r=ra[s]; k0=wp.length(wp.cw_div(q,r)); k1=wp.length(wp.vec3(q[0]/(r[0]*r[0]),q[1]/(r[1]*r[1]),q[2]/(r[2]*r[2]))); e=k0*(k0-1.0)/wp.max(k1,1e-4)
        if k0<0.05: e=-wp.min(r[0],wp.min(r[1],r[2]))
        for a in range(nb):
            v=b[s*nb+a]
            if v[3]>0.0: e=smin(e,wp.length(p-wp.vec3(v[0],v[1],v[2]))-v[3],bk[s*nb+a])
        d=wp.min(d,e)
    if w<1.0:
        qq=wp.mesh_query_point_sign_normal(m,p,6.0); g=float(6.0)
        if qq.result: g=wp.length(wp.mesh_eval_position(m,qq.face,qq.u,qq.v)-p)*qq.sign
        d=g*(1.0-w)+d*w
    out[i,j,k]=d
@wp.kernel
def volk(a:wp.array3d(dtype=float),h:float,c:float,s:wp.array(dtype=float)):
    i,j,k=wp.tid(); wp.atomic_add(s,i,wp.clamp(0.5-(a[i,j,k]-c)/h,0.0,1.0))
_r=np.random.default_rng(5); NC=21
# per side: beads (place along the ligament 0=edge 1=half, final radius, pinch frame, drift mm/frame) - uneven on purpose
BD=[[(.07,.58,97,(0,.002,0)),(.24,.27,93,(.004,.010,.004)),(.40,.66,90,(-.004,-.012,.012)),(.61,.36,86,(.006,.014,-.006)),(.80,.50,81,(-.010,-.006,.016))],
    [(.10,.50,95,(0,-.002,0)),(.33,.70,91,(.002,.014,.008)),(.53,.24,88,(-.004,-.016,-.004)),(.70,.42,84,(.004,.010,.012)),(.86,.33,79,(-.012,-.010,.020))]]
NB=5*NC+8
def shape(f,hw):
    t=f-58.; C,A,R,B,K=[],[],[],[],[]
    for s,sg in enumerate((1,-1)):
        v=min(1.,max(0.,(f-62)/46)); c=np.array([-9.6-.30*t+.0016*t*t-(.5*v if s else 0),(.25 if s else -.15)*v,sg*(2.75+(4.0 if s else 3.9)*v**1.25)]); root=np.array([-1.0,(-.5 if s else .4),sg*.2]); d=root-c; L=np.linalg.norm(d); d/=L
        e=.50*math.exp(-t/42)*math.cos(2*math.pi*(t+(3 if s else 0))/(25+2*s)); e3=.10*math.exp(-t/50)*math.sin(2*math.pi*t/15+s); r0=2.74+(-.05 if s else .05)
        y=np.array([0,1.,0]); z=np.cross(d,y); z/=np.linalg.norm(z); y=np.cross(z,d); g=(1+e)**-.5; C.append(c); A.append(np.stack([d,y,z])); R.append(r0*np.array([1+e,g*(1+e3),g/(1+e3)]))
        tail=c+d*r0*(1+e)*.72; P=BD[s]; us=[p[0] for p in P]; ed=[0.]+[(a+b)/2 for a,b in zip(us,us[1:])]+[1.02]; bend=(.55 if s else -.75)*ss((f-66)/24)
        def at(u): q=root+(tail-root)*u; q=q+y*bend*math.sin(math.pi*u)+z*.25*bend*math.sin(2*math.pi*u); return q
        def on(q,r,u): m=hw(max(0.,-q[0]))+r*.45; q=q.copy(); q[2]=sg*max(abs(q[2]),m*(1-ss((u-.45)/.25))); return q
        rl=lambda u:(.95-.55*ss((f-60)/26))*(.62+.55*abs(2*u-.95)**1.5)                                         # the thread: thins as it stretches, thicker at both ends
        for n,(u0,r1,fb,dv) in enumerate(P):
            a=ss((f-fb+15)/15); lam=1-ss((f-fb+3)/9); free=max(0.,f-fb); wob=1+.16*math.exp(-free/9)*math.sin(free*.95); dr=np.array(dv)*free*np.array([1,1,sg])
            for x in np.linspace(-1,1,NC):
                e0,e1=ed[n],ed[n+1]; uu=u0+(x*(u0-e0) if x<0 else x*(e1-u0))*lam; lens=math.sqrt(max(0.,1-(abs(x)*lam)**2.2)); r=rl(uu)*(1-a)+a*r1*(.62+.38*(1-lam))*lens*wob; B.append([*(on(at(uu),r,uu)+dr),r if r>.045 else 0]); K.append(.10)
        for n in range(4):                                                                                       # satellites: the thread between two beads snaps into one or two dots
            fb=(P[n][2]+P[n+1][2])/2+1; q0=ed[n+1]; g2=ss((f-fb+2)/4); free=max(0.,f-fb)
            for k,(du,rs) in enumerate(((-.012,.17),(.022,.105))):
                r=rs*(1+.25*((n*7+k*3+s)%4-1.5)/1.5)*g2; q=on(at(q0+du),r,q0)+np.array([.004*(n-1.5),.018*(-1)**(n+k),sg*.010*(1+k)])*free; B.append([*q,r if r>.05 else 0]); K.append(.06)
    return C,A,R,B,K
def make(f,hw):
    w=ss((f-FS)/(FE-FS)); z=np.load(f"{SRC}/f{f:04d}.npz"); v,t=z["v"],z["f"]; C,A,R,B,K=shape(f,hw); B=np.array(B); lo=np.minimum(np.array(C).min(0)-4.6,(B[:,:3]-1.2).min(0)); hi=np.maximum(np.array(C).max(0)+4.6,(B[:,:3]+1.2).max(0))
    if w<1: lo=np.minimum(lo,v.min(0)-.6); hi=np.maximum(hi,v.max(0)+.6)
    n=np.ceil((hi-lo)/H).astype(int)+1; m=wp.Mesh(wp.array(v,dtype=wp.vec3,device=DEV),wp.array(t.ravel(),dtype=int,device=DEV)); a=wp.zeros(tuple(int(x) for x in n),dtype=float,device=DEV); a3=lambda q,T:wp.array(np.array(q,np.float32),dtype=T,device=DEV)
    wp.launch(sdf,a.shape,[m.id,float(w),wp.vec3(*map(float,lo)),H,a3(C,wp.vec3),a3(A,wp.mat33),a3(R,wp.vec3),a3(B,wp.vec4),a3(K,float),NB,a],device=DEV)
    def vol(c): s=wp.zeros(a.shape[0],dtype=float,device=DEV); wp.launch(volk,a.shape,[a,H,float(c),s],device=DEV); return float(s.numpy().astype(np.float64).sum())*H**3
    c0,c1=-.6,.6
    for _ in range(14):
        c=(c0+c1)/2
        if vol(c)<VT(f): c0=c
        else: c1=c
    vv,ii=wp.MarchingCubes.extract(a,c); return vv.numpy()*H+lo.astype(np.float32),ii.numpy().reshape(-1,3),c
VS=None
def VT(f): return VS+(V0-VS)*ss((f-FS)/(FE-FS))
def main():
    global VS
    from polish import vol
    os.makedirs(DST,exist_ok=True); meta=json.load(open(SRC+"/blade.json")); shutil.copy(SRC+"/blade.json",DST); hw=section(meta); a,b=map(int,(sys.argv[1] if len(sys.argv)>1 else "1-108").split("-"))
    z=np.load(f"{SRC}/f{FS:04d}.npz"); VS=vol(z["v"].astype(float),z["f"]); Ri=frame_R(lambda k,d:d).T; up=Ri@np.array([0,0,1.])
    for f in range(a,b+1):
        if f<=FS:
            z=np.load(f"{SRC}/f{f:04d}.npz"); v=z["v"].astype(float); q=ss((tm.CONTACT-1-f)/14)             # free drop: slow prolate/oblate wobble, gone when the steel arrives
            if q>0: c=(v.min(0)+v.max(0))/2; e=.055*q*math.cos(2*math.pi*(f-3)/19); p=v-c; h=p@up; pr=p-np.outer(h,up); v=c+np.outer(h*(1+e),up)+pr*(1+e)**-.5
            np.savez(f"{DST}/f{f:04d}.npz",v=v.astype(np.float32),f=z["f"]); continue
        for k in range(20):
            try:
                v,t,c=make(f,hw); V=vol(v.astype(float),t)
                if V<0: t=t[:,::-1]; V=-V
                np.savez(f"{DST}/f{f:04d}.npz",v=v.astype(np.float32),f=np.ascontiguousarray(t).astype(np.int32)); break
            except (MemoryError,RuntimeError) as x: print("retry",f,str(x)[:80],flush=True); import time; time.sleep(2)
        else: raise SystemExit(f'frame {f} failed')
        print(f,"vol",round(V,1),"iso",round(c,3),len(v),flush=True)
if __name__=="__main__": main()
