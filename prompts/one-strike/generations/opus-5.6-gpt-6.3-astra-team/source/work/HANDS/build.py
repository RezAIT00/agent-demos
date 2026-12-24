import sys; sys.path.insert(0,'core'); sys.path.insert(0,'work/HANDS'); from common import *
import numpy as np, armour_kit as K, mat
G=dict(np.load(P('work/HANDS/glove.npz'))); PT=dict(np.load(P('work/HANDS/parts.npz'))); reset(); np.random.seed(5)
F0,UV,REST=G['f'],G['uv'],G['rest']
def vn(v,f):
    n=np.cross(v[f[:,2]]-v[f[:,0]],v[f[:,3]]-v[f[:,1]]); a=np.zeros_like(v)
    for i in range(4): np.add.at(a,f[:,i],n)
    return a/(np.linalg.norm(a,axis=1,keepdims=True)+1e-12)
E=np.concatenate([F0[:,[i,(i+1)%4]] for i in range(4)])
def lap(x):
    s=np.zeros_like(x); c=np.zeros(len(REST)); np.add.at(s,E[:,0],x[E[:,1]]); np.add.at(s,E[:,1],x[E[:,0]]); np.add.at(c,E[:,0],1); np.add.at(c,E[:,1],1); return s/c.reshape(-1,*[1]*(x.ndim-1))
def cavity(v,f):
    n=vn(v,f); a=np.zeros(len(v)); y=v
    for i in range(10): y=lap(y); a+=((y-v)*n).sum(1)*(1 if i in (2,9) else 0)
    a=a/.0009
    for _ in range(2): a=lap(a)
    return a
def put(me,nm,x,ty='FLOAT'): a=me.attributes.new(nm,ty,'POINT'); a.data.foreach_set('value' if ty=='FLOAT' else 'vector',np.asarray(x,'f').ravel())
def rcofix(o,dz=1.6):
    a=o.data.attributes['rco']; q=np.empty(len(a.data)*3,'f'); a.data.foreach_get('vector',q); q.reshape(-1,3)[:,2]+=dz; a.data.foreach_set('vector',q)
def torus(R_,r,n=14,k=6,sq=1.):
    a=np.arange(n)/n*2*np.pi; b=np.arange(k)/k*2*np.pi; x=(R_+r*np.cos(b)[None])*np.cos(a)[:,None]; y=(R_+r*np.cos(b)[None])*np.sin(a)[:,None]*sq; z=np.repeat(r*np.sin(b)[None],n,0)
    i=np.arange(n*k).reshape(n,k); j=np.roll(i,-1,0); f=np.stack([i,j,np.roll(j,-1,1),np.roll(i,-1,1)],-1).reshape(-1,4); return np.stack([x,y,z],-1).reshape(-1,3),f
for S in args() or ['A','B']:
    c=coll(f'HANDS_{S}'); M=K.mats(S); gm=mat.glove(S); lac=K.lacquer(S,f'HANDS_lacquer_{S}',mud=False)
    for k in (('R','L','SAYA_L') if S=='A' else ('R','L')):
        mi=G[k+'_mir']; f=G[k+'_f']; flip=mi.prod()<0; bone='saya' if k=='SAYA_L' else 'sword'; keys=[j for j in range(1,9) if f'{k}_k{j}' in G]
        def tag(o): o['bone']=bone; o['hand']=k; return o
        def shape(o,vs,nm='open' if k=='R' else 'push'):
            o.shape_key_add(name='Basis')
            for j,v in enumerate(vs): kb=o.shape_key_add(name=f'{nm}{j+1}'); kb.value=0.; kb.data.foreach_set('co',np.asarray(v,'f').ravel())
        # glove
        v=G[k+'_v']; me=bpy.data.meshes.new(f'HANDS_{S}_{k}_glove'); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.astype('f').ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.astype('i').ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(len(f),dtype='i')*4); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
        off=dict(R=0.,L=.37,SAYA_L=.71)[k]+(S=='B')*1.3; put(me,'rco',REST+[off,0,0],'FLOAT_VECTOR'); put(me,'strain',G[k+'_strain']); put(me,'contact',G[k+'_contact']); put(me,'cav',cavity(v,f)); 
        for a in ('sd','su','sk'): put(me,a,G[a])
        uv=UV.reshape(-1,4,2); uv=uv[:,::-1] if flip else uv; me.uv_layers.new(name='UVMap').data.foreach_set('uv',uv.astype('f').ravel())
        me.materials.append(gm); me.validate(); o=bpy.data.objects.new(me.name,me); c.objects.link(o); tag(o); 
        if keys: shape(o,[G[f'{k}_k{j}'] for j in keys])
        if k+'_sq' in G: kb=o.shape_key_add(name='squash'); kb.value=0.; kb.data.foreach_set('co',G[k+'_sq'].astype('f').ravel())
        if keys:
            for kb in o.data.shape_keys.key_blocks[1:]: kb.slider_min=-1.5
        m=o.modifiers.new('sub','SUBSURF'); m.levels=0; m.render_levels=1; m.uv_smooth='NONE'
        # plates
        def plates(sfx):
            mb=K.MB(); rng=[]
            for q,th in (('_plate',.0016),('_tplate',.0013)):
                r0=mb.n; Pg=PT[k+sfx+q]; N=K._normals(np.concatenate([Pg[-1:],Pg,Pg[:1]]))[1:-1]; out=np.cross(Pg[:,-1]-np.roll(Pg[:,-1],1,0),Pg[:,-1]-Pg[:,0]).mean(0)
                gl=v if not sfx else G[k+sfx]; ctr=Pg.reshape(-1,3).mean(0); near=gl[np.argsort(np.linalg.norm(gl-ctr,axis=1))[:400]].mean(0)
                if (N.reshape(-1,3).mean(0)@(ctr-near))<0: Pg=Pg[::-1]; N=-N[::-1]
                n,m_=Pg.shape[:2]; d=np.linalg.norm(Pg-Pg[:,-1:],axis=2); w=K.sst(.0035,0,d)
                K.solid(mb,lac,Pg,th,N,w,rnd=.37 if q=='_plate' else .62,closed=True)
                V_=mb.v[-1]; i=np.arange(n*m_).reshape(n,m_); j_=i+n*m_; i2,j2=np.roll(i,-1,0),np.roll(j_,-1,0); e=[]
                e.append(np.stack([i[-1,:-1],i[-1,1:],i[0,1:],i[0,:-1]],-1)); e.append(np.stack([j_[-1,:-1],j_[0,:-1],j_[0,1:],j_[-1,1:]],-1)); e.append(np.array([[i[-1,-1],j_[-1,-1],j_[0,-1],i[0,-1]]])); mb.f.append(np.concatenate(e)+mb.n-len(V_)); mb.m.append(np.full(sum(len(x) for x in e),mb.mi(lac)))
                # centre boss: small chrysanthemum washer and domed rivet
                c0=Pg[:,0].mean(0); nn=K.nz(N[:,0].mean(0)); t1=K.nz(np.cross(nn,[.3,.5,.8])); t2=np.cross(nn,t1); sc=1. if q=='_plate' else .62; a=np.arange(96)/96*2*np.pi; pe=1-.07*np.abs(np.sin(a*6))
                rr=np.array([0.02,.3,.42,.46,.7,.95,1.02,1.0])*.0052*sc; hh=np.array([.0021,.0018,.0010,.0006,.0010,.0007,.0002,-.0006])*sc; X=np.cos(a)[:,None]*rr*np.where(rr>.0025*sc,pe[:,None],1); Y=np.sin(a)[:,None]*rr*np.where(rr>.0025*sc,pe[:,None],1)
                PB=c0+X[...,None]*t1+Y[...,None]*t2+hh[None,:,None]*nn; mb.grid(np.swapaxes(PB,0,1),M['gold'],wear=.3,rnd=.4,close=True)
                if q=='_tplate': rng.append((r0,mb.n,5))
            for q,r in ((0,.00125),(1,.00115),(2,.0016)): np.random.seed(q); r0=mb.n; K.cord(mb,M['cord'],PT[f'{k}{sfx}_cord{q}'],r,3,rnd=.2+q*.2); rng.append((r0,mb.n,5 if q==1 else 10)) if q<2 else None
            # mail: round rings lying flat, oval links standing between them
            mp,mn=PT[f'{k}{sfx}_mailp'],PT[f'{k}{sfx}_mailn']; tv,tf=torus(.00235,.00042); lv,lf=torus(.00165,.00036,12,5); rg=np.random.RandomState(3); rows,cols=mp.shape[:2]
            def fr(n,t): t=K.nz(t-n*(t@n)); return np.stack([t,np.cross(n,t),n],1)
            for a in range(rows):
                for b in range(cols):
                    t=mp[a,min(b+1,cols-1)]-mp[a,max(b-1,0)]; n=K.nz(mn[a,b]+rg.normal(0,.12,3)); Rt=fr(n,t); mb.add(tv@Rt.T+mp[a,b],tf,M['iron'],wear=.35,rnd=rg.rand())
                    for nb in ((a,b+1),(a+1,b)):
                        if nb[0]<rows and nb[1]<cols:
                            d=mp[nb]-mp[a,b]; L=np.linalg.norm(d)
                            if L>.0095: continue
                            side=K.nz(np.cross(mn[a,b],d)); Rt=np.stack([K.nz(d),np.cross(side,K.nz(d)),side],1); mb.add((lv*[L*.5/.00165*.62,.75,1])@Rt.T+(mp[a,b]+mp[nb])/2,lf,M['iron'],wear=.35,rnd=rg.rand())
            return mb,rng
        mb,rng=plates(''); o=tag(mb.object(f'HANDS_{S}_{k}_tekko',c)); rcofix(o); print(S,k,'tekko faces',mb.faces())
        if keys:
            V0=np.concatenate(mb.v); vs=[]
            for j in keys:
                x=V0.copy()
                for a_,b_,bn in rng:
                    R0,T0,R1,T1=G[k+'_Rm'][bn],G[k+'_T'][bn],G[f'{k}_Rm{j}'][bn],G[f'{k}_T{j}'][bn]; y=(((x[a_:b_]*mi-T0)@R0)@R1.T+T1)*mi
                    if bn==10: e=PT[k+'_cord0'][0]*.5+PT[k+'_cord0'][-1]*.5; w=K.sst(.004,.022,np.linalg.norm(x[a_:b_]-e,axis=1))[:,None]; y=x[a_:b_]*(1-w)+y*w
                    x[a_:b_]=y
                vs.append(x)
            shape(o,vs)
            for kb in o.data.shape_keys.key_blocks[1:]: kb.slider_min=-1.5
bpy.context.scene['hands_v']=1
for o_ in bpy.data.objects:                                   # never publish a hand that is not in its rest pose
    if o_.type=='MESH' and o_.data.shape_keys: assert all(kb.value==0 for kb in o_.data.shape_keys.key_blocks[1:]), 'KEYS NOT ZERO '+o_.name
publish('HANDS')
