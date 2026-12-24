"""fast clay view with warp. python wview.py in.npz out.png "(cx,cy,cz)" radius [names]   arrays <name>_v,<name>_f"""
import sys,numpy as np,warp as wp,cv2
wp.config.quiet=True; wp.init()
@wp.kernel
def cast(m:wp.uint64,o:wp.vec3,r:wp.vec3,u:wp.vec3,d:wp.vec3,s:float,n:int,vn:wp.array(dtype=wp.vec3),ix:wp.array(dtype=wp.int32),fc:wp.array(dtype=wp.vec3),L:wp.vec3,asp:float,tn:float,out:wp.array2d(dtype=wp.vec3)):
    i,j=wp.tid(); x=(float(j)/float(n)*2.-1.)*s; y=(1.-float(i)/float(n)*2.)*s
    st=wp.rand_init(17,i*n+j); c=wp.vec3(.45,.45,.45); p=o+r*x+u*y; dd=d
    if asp>0.: p=o; dd=wp.normalize(d+(r*x+u*y*1.)/s*tn)
    q=wp.mesh_query_ray(m,p,dd,10.)
    if q.result:
        a=ix[q.face*3]; b=ix[q.face*3+1]; e=ix[q.face*3+2]; N=wp.normalize(vn[a]*q.u+vn[b]*q.v+vn[e]*(1.-q.u-q.v))
        if wp.dot(N,dd)>0.: N=-N
        h=p+dd*q.t+N*2e-5; ao=0.; lit=0.
        for k in range(16):
            w=wp.normalize(N+wp.sample_unit_sphere_surface(st)); qq=wp.mesh_query_ray(m,h,w,.05)
            if not qq.result: ao=ao+1./16.
        for k in range(4):
            w=wp.normalize(L+wp.sample_unit_sphere_surface(st)*.08); qq=wp.mesh_query_ray(m,h,w,1.)
            if not qq.result: lit=lit+wp.max(wp.dot(N,w),0.)/4.
        H=wp.normalize(L-dd); sp=wp.pow(wp.max(wp.dot(N,H),0.),40.)*.25
        c=fc[q.face]*(ao*.55+lit*.75)+wp.vec3(sp,sp,sp)*wp.min(lit*3.,1.)
    out[i,j]=c
class Scene:
    def __init__(s,parts):
        V=[];F=[];C=[];k=0; pal=dict(grip=(.12,.12,.13),grip2=(.35,.3,.2)); cols=[(.75,.55,.45),(.5,.58,.75),(.7,.7,.45),(.45,.7,.55),(.7,.45,.65)]
        for i,(n,(v,f)) in enumerate(parts.items()):
            t=np.concatenate([f[:,:3],f[:,[0,2,3]]]) if f.shape[1]==4 else f; V.append(v);F.append(t+k);C.append(np.tile(pal.get(n.split('.')[0],cols[i%5]),(len(t),1)));k+=len(v)
        v=np.concatenate(V).astype('f');f=np.concatenate(F).astype('i'); fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); vn=np.zeros_like(v)
        for i in range(3): np.add.at(vn,f[:,i],fn)
        s.v=wp.array(v,dtype=wp.vec3); s.i=wp.array(f.ravel(),dtype=wp.int32); s.m=wp.Mesh(s.v,s.i); s.vn=wp.array(vn,dtype=wp.vec3); s.fc=wp.array(np.concatenate(C).astype('f'),dtype=wp.vec3)
    def shot(s,ctr,dirn,rad,n=520,light=(-.5,.4,.8)):
        d=-np.array(dirn,float); d/=np.linalg.norm(d); up=np.array([0,0,1.]) if abs(d[2])<.95 else np.array([0,1.,0]); r=np.cross(d,up); r/=np.linalg.norm(r); u=np.cross(r,d); L=-d*.55+r*light[0]+u*light[2]; L/=np.linalg.norm(L)
        o=wp.zeros((n,n),dtype=wp.vec3); wp.launch(cast,(n,n),[s.m.id,wp.vec3(*(np.array(ctr)-d*1.)),wp.vec3(*r),wp.vec3(*u),wp.vec3(*d),float(rad),n,s.vn,s.i,s.fc,wp.vec3(*L),0.,0.],[o]); return (np.clip(o.numpy(),0,1)**(1/2.2)*255).astype('u1')[:,:,::-1]
def persp(S,loc,tgt,lens,n=960,light=None):
    d=np.array(tgt,float)-loc; d/=np.linalg.norm(d); r=np.cross(d,[0,0,1.]); r/=np.linalg.norm(r); u=np.cross(r,d); L=np.array(light if light is not None else [-.3,-.5,.9],float); L/=np.linalg.norm(L)
    o=wp.zeros((n,n),dtype=wp.vec3); wp.launch(cast,(n,n),[S.m.id,wp.vec3(*map(float,loc)),wp.vec3(*r),wp.vec3(*u),wp.vec3(*d),1.,n,S.vn,S.i,S.fc,wp.vec3(*L),1.,18./lens],[o]); im=(np.clip(o.numpy(),0,1)**(1/2.2)*255).astype('u1')[:,:,::-1]; h=int(n*9/32); return im[n//2-h:n//2+h]
VIEWS=[(-1,-.1,.1),(-.15,1,.1),(1,-.1,.1),(.1,-1,.1),(-.8,.7,.6),(-.05,.3,1)]
def sheet(parts,out,ctr,rad,views=VIEWS,cols=3,n=520):
    S=Scene(parts); I=[S.shot(ctr,v,rad,n) for v in views]; cv2.imwrite(out,np.vstack([np.hstack(I[i:i+cols]) for i in range(0,len(I),cols)]))
def load(p,keep=None):
    d=np.load(p); return {k[:-2]:(d[k],d[k[:-2]+'_f']) for k in d.files if k.endswith('_v') and (not keep or k[:-2] in keep)}
if __name__=='__main__': sheet(load(sys.argv[1],sys.argv[5].split(',') if len(sys.argv)>5 else None),sys.argv[2],eval(sys.argv[3]),float(sys.argv[4]))
