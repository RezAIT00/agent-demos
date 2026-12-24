"""1-second raycast look at meshes, no Blender: ray.py out.png a.ply b.ply ... (local frame, CAM-like view)"""
import warp as wp,numpy as np,sys,cv2
wp.config.quiet=True;wp.init();wp.set_device('cuda:0')
def rd(p):
    b=open(p,'rb').read();h=b.index(b'end_header\n')+11;n=[int(l.split()[-1]) for l in b[:h].decode().splitlines() if l.startswith('element')]
    v=np.frombuffer(b,'<f4',n[0]*6,h).reshape(-1,6);f=np.frombuffer(b,np.dtype([('n','u1'),('i','<i4',3)]),n[1],h+n[0]*24)['i'];return v,f
@wp.kernel
def sh(m:wp.uint64,o:wp.vec3,fw:wp.vec3,rt:wp.vec3,up:wp.vec3,W:int,H:int,im:wp.array(dtype=wp.vec3)):
    t=wp.tid();fW=float(W);x=(float(t%W)+.5-fW*.5)/fW*1.565;y=-(float(t//W)+.5-float(H)*.5)/fW*1.565;d=wp.normalize(fw+rt*x+up*y);p=o;c=wp.vec3(0.0,0.0,0.0);T=float(1.0)
    for k in range(8):
        q=wp.mesh_query_ray(m,p,d,5.0)
        if not q.result: break
        n=wp.mesh_eval_face_normal(m,q.face)
        g=wp.abs(wp.dot(n,d));F=0.02+0.98*wp.pow(1.0-g,4.0);
        s=0.5+0.5*n[2]*wp.sign(-wp.dot(n,d)); r=d-n*(2.0*wp.dot(d,n)); hl=wp.pow(wp.max(wp.dot(r,wp.normalize(wp.vec3(0.35,0.75,0.55))),0.0),12.0)
        c+=wp.vec3(0.5,0.7,1.0)*(T*(F*s*0.8+hl*1.6*F+0.02*s));T*=(1.0-F)*0.93;p=p+d*(q.t+1e-5)
    im[t]=c
W,H=960,540;out=[]
for p in sys.argv[2:]:
    v,f=rd(p);m=wp.Mesh(wp.array(v[:,:3],dtype=wp.vec3),wp.array(f.ravel(),dtype=int));o=np.array([.205,-.53,.045]);t=np.array([.02,.02,.165]);fw=(t-o)/np.linalg.norm(t-o);rt=np.cross(fw,[0,0,1]);rt/=np.linalg.norm(rt);up=np.cross(rt,fw);im=wp.zeros(W*H,dtype=wp.vec3)
    wp.launch(sh,W*H,[m.id,wp.vec3(*o),wp.vec3(*fw),wp.vec3(*rt),wp.vec3(*up),W,H,im]);a=im.numpy().reshape(H,W,3)[...,::-1];a=(255*(1-np.exp(-2.2*a))).clip(0,255).astype(np.uint8);cv2.putText(a,p[-22:],(8,18),0,.5,(180,180,180),1);out.append(a)
c=2 if len(out)>1 else 1
while len(out)%c: out.append(np.zeros_like(out[0]))
cv2.imwrite(sys.argv[1],np.vstack([np.hstack(out[i:i+c]) for i in range(0,len(out),c)]))
