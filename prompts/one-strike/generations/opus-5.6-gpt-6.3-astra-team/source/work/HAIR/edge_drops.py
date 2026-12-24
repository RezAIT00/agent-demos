"""Drops that swell on edges / hair tips, let go and fall. One mesh, baked per frame on the shot clock (pure function of the frame).
edge_drops.make(S, points, mm=(1.6,3.2), release=(-.04,.30), name=..)      points = world positions
edge_drops.edge(S, [objects], n) lowest points along edges, edge_drops.tips(S, mane_drops_object, n) hair tips"""
import bpy, numpy as np, struct, os, zlib
from common import P
from hairlib import water_mat
def world(o):
    dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); m=e.to_mesh(); v=np.empty(len(m.vertices)*3,'f4'); m.vertices.foreach_get('co',v); e.to_mesh_clear(); M=np.array(e.matrix_world); return v.reshape(-1,3)@M[:3,:3].T+M[:3,3]
def edge(S,objs,n,axis=1):
    out=[]
    for o in objs:
        v=world(o); b=((v[:,axis]-v[:,axis].min())/np.ptp(v[:,axis])*n).astype(int)
        for k in range(n):
            q=v[b==k]
            if len(q): out.append(q[np.argmin(q[:,2])])
    return np.array(out)
def tips(S,o,n,seed=1):
    v=world(o); k=len(v)//42; c=v.reshape(k,-1,3).mean(1); r=np.random.default_rng(seed); z=c[:,2]; ok=np.where(z<np.percentile(z,55))[0]; return c[r.choice(ok,min(n,len(ok)),False)]
def make(S,pts,mm=(1.6,3.2),release=(-.04,.30),name='EDGE_drops',seed=3):
    import bmesh
    pts=np.asarray(pts,'f8'); n=len(pts); r=np.random.default_rng(seed); R=r.uniform(*mm,n)/2000; rel=r.uniform(*release,n)
    b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=3,radius=1); v=np.array([x.co for x in b.verts]); f=np.array([[x.index for x in q.verts] for q in b.faces]); b.free(); nv=len(v); up=np.clip(v[:,2],0,1)
    def at(fr):
        t=S.time(fr)[0]; g=np.clip(1-(rel-t)/.25,.12,1)            # every drop lets go once, no loop: nothing ever jumps back to its edge
        s=R*(.25+.75*g**(1/3)); fall=np.maximum(0,t-rel); z=-.5*9.81*fall**2
        neck=np.where(fall>0,np.exp(-fall/.012),1.)*g                            # tail snaps back after release
        w=1+.10*np.exp(-fall/.06)*np.sin(fall*260)*(fall>0)
        q=v[None]*s[:,None,None]; q[...,:2]*=(1-.62*up[None]**1.4*neck[:,None])[...,None]/np.sqrt(w)[:,None,None]; q[...,2]*=(1+.9*up[None]*neck[:,None])*w[:,None]
        return (q+pts[:,None]+np.stack([0*z,0*z,z-s*.9],1)[:,None]).reshape(-1,3)
    F=(f[None]+np.arange(n)[:,None,None]*nv).reshape(-1,3); me=bpy.data.meshes.new(name); me.from_pydata(at(1).tolist(),[],F.tolist()); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool)); me.materials.append(water_mat())
    o=bpy.data.objects.new(name,me); S.scene.collection.objects.link(o); out=P('cache','hair'); os.makedirs(out,exist_ok=True); fn=os.path.join(out,f'{S.id}_{name}_{os.getpid()}.pc2')
    with open(fn,'wb') as h:
        h.write(struct.pack('<12siiffi',b'POINTCACHE2\0',1,n*nv,0.,1.,S.n+2)); [h.write(at(k).astype('<f4').tobytes()) for k in range(S.n+2)]
    m=o.modifiers.new('cache','MESH_CACHE'); m.cache_format='PC2'; m.filepath=fn; m.frame_start=0; m.interpolation='LINEAR'; print('DRIPS',name,n); return o
