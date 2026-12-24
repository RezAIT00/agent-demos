"""The hero drop: slides down the fang, swells at the tip and hangs, trembling. One mesh, vertices baked per frame (shape = pure function of time)."""
import bpy, numpy as np, struct, os
from common import P
from hairlib import water_mat, world_drop_mat
F0,F1=10,40      # slide starts / reaches the tip
def ease(x): x=np.clip(x,0,1); return x*x*(3-2*x)
def pendant(vol,stretch=1.):
    """profile r(h), h=0 at the fang tip going down (units m); returns function unit sphere v -> offset (axis = down)"""
    R=(3*vol/(4*np.pi))**(1/3); return R
def shape(v,f,path,d,view,R1=.0032):
    """v (n,3) unit sphere, z up. path (k,3) base->tip on the front surface; d = (n,) arc length"""
    L=d[-1]; u=ease((f-F0)/(F1-F0))**1.25; hang=ease((f-F1+3)/12); s=L*(.12+.88*u)
    at=lambda s: np.array([np.interp(s,d,path[:,i]) for i in range(3)])
    c=at(s); t=at(min(L,s+.001))-at(max(0,s-.001)); t/=np.linalg.norm(t); down=np.array([0,0,-1.]); ax=t*(1-hang)+down*hang; ax/=np.linalg.norm(ax)
    x=np.cross(ax,view); x/=np.linalg.norm(x); y=np.cross(ax,x); R=R1*(.60+.10*u+.18*hang+.16*ease((f-F1)/26))
    h=-v[:,2]                                  # +1 = front (lower) end
    # sliding bead: teardrop, thin tail up, flattened to the surface
    k=np.where(h<0,1-.62*np.abs(h)**1.4,1.0); bead=(x[None]*(v[:,:1]*k[:,None])*.80+y[None]*(v[:,1:2]*k[:,None])*.62+ax[None]*(np.where(h<0,h*1.9,h*.95))[:,None])*R
    # pendant: neck round the fang tip, belly below; trembles
    e=np.maximum(0,f-F1); wob=.11*np.exp(-e/13)*np.sin(e*.55)+.012*np.sin(e*.9+1)*min(1,e/6); st=1+wob; kk=np.where(h<0,1-.66*np.abs(h)**1.7,1.0)
    pend=(x[None]*(v[:,:1]*kk[:,None])/np.sqrt(st)+y[None]*(v[:,1:2]*kk[:,None])/np.sqrt(st)+ax[None]*((np.where(h<0,h*1.55,h*1.04)+.62*hang)*st)[:,None])*R
    sway=x*.10*R*np.exp(-e/20)*np.sin(e*.35)*hang
    return c[None]+bead*(1-hang)+pend*hang+sway[None]*np.clip(h+.6,0,1)[:,None]
def make(S,path,strength=1.15,mix=.9,R1=.0034):
    import bmesh
    path=np.array([list(p) for p in path]); seg=np.linalg.norm(np.diff(path,axis=0),axis=1); d=np.r_[0,np.cumsum(seg)]
    cam=np.array(S.cam.matrix_world.translation); view=cam-path[-1]; view/=np.linalg.norm(view)
    b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=5,radius=1); v=np.array([q.co for q in b.verts]); me=bpy.data.meshes.new('HAIR_tuskdrop'); bmesh.ops.reverse_faces(b,faces=b.faces[:]); b.to_mesh(me); b.free()   # shape() mirrors the sphere: turn the faces so normals point out
    me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); front=view*.0012
    off=lambda f: shape(v,f,path,d,view,R1)+front*(1-ease((f-F1+3)/12))
    me.vertices.foreach_set('co',off(1).astype('f4').ravel()); me.materials.append(world_drop_mat(-view,strength=strength)); o=bpy.data.objects.new('TUSKDROP',me); S.scene.collection.objects.link(o)
    mv=me.materials[0].node_tree.nodes['world_mix'].outputs[0]
    for f,v_ in ((F1-6,0.),(F1+8,mix)): mv.default_value=v_; mv.keyframe_insert('default_value',frame=f)
    out=P('cache','hair'); os.makedirs(out,exist_ok=True); fn=os.path.join(out,f'tuskdrop_{os.getpid()}.pc2'); n=S.n+2
    with open(fn,'wb') as h:
        h.write(struct.pack('<12siiffi',b'POINTCACHE2\0',1,len(v),0.,1.,n)); [h.write(off(f).astype('<f4').tobytes()) for f in range(n)]
    m=o.modifiers.new('cache','MESH_CACHE'); m.cache_format='PC2'; m.filepath=fn; m.frame_start=0; m.interpolation='LINEAR'; print('TUSKDROP',path[-1].round(4),'len mm',round(d[-1]*1000,1)); return o
