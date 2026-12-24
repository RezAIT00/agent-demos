import sys,os; sys.path[:0]=['core','work/KATANA']
from common import *
import numpy as np, mats
LT='lite' in args(); mats.LT=LT
reset(); R0=3.94; YS=.0155; rng=np.random.default_rng(4)
def bend(p):
    """local (x, y from spine line [- = edge], z along) -> world"""
    p=np.asarray(p,float); th=p[...,2]/R0; rho=R0-p[...,1]
    return np.stack([p[...,0],YS+R0-rho*np.cos(th),rho*np.sin(th)],-1)
def mk(name,V,F,mat,col,uv=None,N=None,attrs={},smooth=True):
    V=np.asarray(V,np.float32); F=np.asarray(F,np.int32); me=bpy.data.meshes.new(name); n,k=F.shape
    me.vertices.add(len(V)); me.vertices.foreach_set('co',V.ravel()); me.loops.add(n*k); me.loops.foreach_set('vertex_index',F.ravel())
    me.polygons.add(n); me.polygons.foreach_set('loop_start',np.arange(0,n*k,k,dtype=np.int32)); me.update(calc_edges=True)
    if uv is not None: u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',np.asarray(uv,np.float32)[F.ravel()].ravel())
    for a,v in attrs.items(): me.attributes.new(a,'FLOAT','POINT').data.foreach_set('value',np.asarray(v,np.float32))
    if smooth: me.polygons.foreach_set('use_smooth',np.ones(n,bool))
    me.validate()
    if N is not None: me.normals_split_custom_set_from_vertices(np.asarray(N,np.float32))
    me.materials.append(mat); o=bpy.data.objects.new(name,me); col.objects.link(o); return o
def gridF(n,m,closed=False,flip=False,base=0):
    i,j=np.meshgrid(np.arange(n-1),np.arange(m if closed else m-1),indexing='ij'); j2=(j+1)%m
    f=np.stack([i*m+j,i*m+j2,(i+1)*m+j2,(i+1)*m+j],-1).reshape(-1,4); return (f[:,::-1] if flip else f)+base
def nrm(a): return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-12)
def gnormal(P): return nrm(np.cross(np.gradient(P,axis=1),np.gradient(P,axis=0)))
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
# ---------------------------------------------------------------- blade
ZT,LK=.7145,.037; ZY=ZT-LK
def dims(z):
    q=np.clip((z-.0045)/(ZY-.0045),0,1); w=.0310-.0095*q-.0005*q*q+.0; T=.0075-.0025*q; return w,T
def blade(sw,col,mat):
    bohi=sw=='B'; r=3e-5
    zs=np.linspace(.0045,ZY,180 if LT else 1000); nicks=[]
    for c,dp,wd in nicks: zs=np.concatenate([zs,np.linspace(c-2*wd,c+2*wd,18 if LT else 70)])
    zs=np.unique(zs); qk=1-(1-np.linspace(0,1,40 if LT else 170))**1.7; zk=ZY+LK*qk*.9985
    objs=[]
    for part,z in (('body',zs),('kissaki',zk)):
        w,T=dims(z); hs=w*.335
        if part=='kissaki':
            q=(z-ZY)/LK; w0,T0,h0=w[0],T[0],hs[0]; w=w0*(1-q**2.15); hs=np.minimum(h0*(1-q**1.9),w*.8); T=T0*np.clip(1-q**2.3,0,1)**.8+1e-5
            slope=np.gradient(w,z); cb=1/np.sqrt(1+slope**2)
        else: cb=np.ones_like(z)
        nick=np.zeros_like(z)
        for c,dp,wd in nicks: x=(z-c)/wd; nick+=dp*np.clip(1-x*x,0,1)**.6*(1+.25*np.sin(9*x+c*900))
        Tm=T*.80; mh=np.minimum(.0012,hs*.4)
        for side in (1,-1):
            al=np.arctan2(T/2,w-hs); cols=[];grp=[]
            for f in np.linspace(0,1,6): ph=f*(np.pi/2-al); cols.append((r*np.sin(ph),-w+r-r*np.cos(ph))); grp.append(0)
            x0,y0=cols[-1]; u=np.linspace(0,1,9 if LT else 30)**1.5; kb=.00009 if part=='body' else .00020
            e=np.minimum(.00012,.1*(w-hs))/(w-hs)
            for f in u[1:]*1.0:
                f2=f*(1-e); cols.append((x0+(T/2-x0)*f2+kb*4*f2*(1-f2)*np.minimum(1,w/.02),y0+(-hs-y0)*f2)); grp.append(1)
            # burnished upper flat, optional groove
            e2=np.minimum(.00012,.1*hs)/np.maximum(hs-mh,1e-6)
            for f in np.linspace(0,1,(18 if LT else 40) if bohi else (4 if LT else 9)):
                f2=e2+(1-2*e2)*f; x=T/2+(Tm/2-T/2)*f2; y=-hs+(hs-mh)*f2
                if bohi and part=='body':
                    c=(f2-.52)/.30; end=np.clip((ZY-.006-z)/.009,0,1); cc=c/np.maximum(np.sqrt(np.clip(1-(1-end)**2,0,1)),1e-3)
                    x=x-.00115*np.sqrt(np.clip(1-cc*cc,0,1))*sm(0,.02,end)
                cols.append((x,y)); grp.append(2)
            for f in np.linspace(0,1,4): f2=.05+.95*f; cols.append((Tm/2*(1-f2),-mh+mh*f2)); grp.append(3)
            X=np.stack([c[0]*np.ones_like(z) for c in cols],1); Y=np.stack([c[1]*np.ones_like(z) for c in cols],1); grp=np.array(grp)
            Z=np.repeat(z[:,None],X.shape[1],1); Y0=Y; Y=np.where(nick[:,None]>0,np.maximum(Y,(-w+nick)[:,None]),Y); Pl=np.stack([X*side,Y,Z],-1); P=bend(Pl)
            N=np.zeros_like(P)
            for g in range(4):
                k=np.where(grp==g)[0]; nn=gnormal(bend(np.stack([X*side,Y0,Z],-1))[:,k]); N[:,k]=nn*side
            N[:,5]=N[:,6]
            sgn=np.sign((N[...,0]*side).mean()); N*=sgn if sgn else 1
            d=(Y+w[:,None])*cb[:,None]; uv=np.stack([Z/.72,(0 if side>0 else .5)+np.clip(d,1e-4,.0319)/.064],-1)
            fac=np.repeat(np.array([0,0,1,1.])[grp][None],len(z),0)
            objs.append((P,N,uv,fac,np.full(X.shape,float(part=='kissaki')),side))
    V=[];NN=[];UV=[];FA=[];KI=[];F=[];b=0
    for P,N,uv,fac,ki,side in objs:
        n,m=P.shape[:2]; F.append(gridF(n,m,flip=side<0,base=b)); b+=n*m
        V.append(P.reshape(-1,3));NN.append(N.reshape(-1,3));UV.append(uv.reshape(-1,2));FA.append(fac.ravel());KI.append(ki.ravel())
    V=np.concatenate(V);NN=np.concatenate(NN);F=np.concatenate(F)
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); 
    bad=(fn*NN[F[:,0]]).sum(1)<0; print('blade flipped faces',bad.mean()); 
    if bad.mean()>.5: F=F[:,::-1]
    return mk(f'KATANA_{sw}_BLADE',V,F,mat,col,np.concatenate(UV),NN,dict(facet=np.concatenate(FA),kis=np.concatenate(KI)))
# ---------------------------------------------------------------- loft helpers
def sup(a,b,n=2.2,m=256):
    """closed superellipse, arc-length even; a = half X, b = half Y; starts at +X, goes to +Y"""
    t=np.linspace(0,2*np.pi,4001); c,s=np.cos(t),np.sin(t); p=np.stack([a*np.sign(c)*np.abs(c)**(2/n),b*np.sign(s)*np.abs(s)**(2/n)],-1)
    l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; u=np.linspace(0,l[-1],m,endpoint=False); return np.stack([np.interp(u,l,p[:,0]),np.interp(u,l,p[:,1])],-1),l[-1]
def loft(name,rings,mat,col,cap0=True,cap1=True,uv=None,attrs={},warp=None):
    P=np.asarray(rings); n,m=P.shape[:2]; V=P.reshape(-1,3); F=gridF(n,m,True)
    e=[]
    for on,k in ((cap0,0),(cap1,n-1)):
        if on: V=np.vstack([V,P[k].mean(0)]); c=len(V)-1; j=np.arange(m); tri=np.stack([k*m+(j+1)%m,k*m+j,np.full(m,c),np.full(m,c)],-1) if k==0 else np.stack([k*m+j,k*m+(j+1)%m,np.full(m,c),np.full(m,c)],-1); e.append(tri)
    if warp is not None: V=warp(V)
    o=mk(name,V,F,mat,col,attrs=attrs)
    if e:
        me=o.data; import bmesh; bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
        for tri in e:
            for t in tri:
                try: bm.faces.new([bm.verts[i] for i in t[:3]]).smooth=True
                except ValueError: pass
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    return o
def ring(a,b,z,n=2.2,m=None,cy=0.):
    m=m or (40 if LT else 128)
    p,_=sup(a,b,n,m); return np.c_[p[:,0],p[:,1]+cy,np.full(m,z)]
def raw(name,npz,mat,col,warp=None,it=1):
    d=np.load(npz); V=d['V']; V=V if warp is None else warp(V); o=mk(name,V,d['F'],mat,col); import bmesh; bm=bmesh.new(); bm.from_mesh(o.data)
    for _ in range(it): bmesh.ops.smooth_vert(bm,verts=bm.verts,factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
# ---------------------------------------------------------------- grip
def grip(sw,col,M):
    P0,per=sup(.0104,.0137,2.2,2048); seg=np.roll(P0,-1,0)-P0; Nn=nrm(np.stack([seg[:,1],-seg[:,0]],-1)); PITCH=.0192
    def on(l,z,h):
        i=(l/per%1)*2048; i0=np.floor(i).astype(int)%2048; f=(i%1)[...,None]; p=P0[i0]*(1-f)+P0[(i0+1)%2048]*f; n=nrm(Nn[i0]*(1-f)+Nn[(i0+1)%2048]*f)
        return np.stack([p[...,0]+n[...,0]*h,p[...,1]+n[...,1]*h,z*np.ones_like(h)],-1)
    zt,zb=-.0085,-.2535; loft(f'KATANA_{sw}_CORE',[ring(.0104,.0137,z) for z in (zt,zb)],M['rayflat'],col)
    # two strands of one cord, crossing on both faces, turned over at every crossing (hineri-maki)
    th0=.0011; slope=PITCH/per; ca=1/np.hypot(1,slope); m=15 if LT else 41; u=np.linspace(-1,1,m); strands=[]
    for sg in (1,-1):
        l=np.arange(0,(zt-zb)/slope,.0011 if LT else .00038)
        l2=sg*l; k=np.round(l/(per/2)); dc=l-k*per/2; x4=dc/(per/4); K_=2.1; z=zt-k*PITCH/2-PITCH/4*np.tanh(K_*x4)/np.tanh(K_); sl=np.maximum(-np.gradient(z,l),0)                       # signed distance to nearest crossing
        jit=np.interp(l,np.arange(0,l[-1]+.02,.02),rng.normal(0,.00022,len(np.arange(0,l[-1]+.02,.02))))
        top=((k.astype(int)%2)==(0 if sg>0 else 1)).astype(float); g=np.exp(-(np.abs(dc)/.0060)**2.4); w=.0050*(1-.42*g)+rng.normal(0,.00002,len(l))
        lift=np.exp(-(dc/.0050)**4)*top*.00120; roll=np.exp(-((np.abs(dc)-.0046)/.0030)**2)*np.sign(dc)*.00105*(1 if sg>0 else -1)
        pk=np.exp(-(dc/.0036)**2)*.00080
        U=u[None]; prof=np.clip(1-np.abs(U)**5,0,1)**.5; rib=.00016*np.cos(2*np.pi*(U*.5+.5)*7)**1
        pl=np.sin(2*np.pi*(l[:,None]/.0019+.5*np.sign(np.sin(np.pi*(U*.5+.5)*14))*np.abs(U)*0))*.00003
        h=(th0+g[:,None]*.0004)*prof+rib*prof+pl*prof+lift[:,None]+roll[:,None]*U*.9+pk[:,None]*(1-U*U)*top[:,None]; h=np.where(np.abs(U)>.985,np.minimum(h,lift[:,None]*.6+.0000),h)
        cl=1/np.hypot(1,sl); dl=(sl*cl*w)[:,None]*U; dz=(sg*cl*w)[:,None]*U; zp_=(z+jit)[:,None]+dz; h=np.where((zp_>-.0128)|(zp_<-.2485),np.minimum(h,.0005),h)
        Q=on((l2[:,None]+dl),(z+jit)[:,None]+dz,h); strands.append((l2,z+jit,w))
        uv=np.stack([np.repeat((u*.5+.5)[None],len(l),0),np.repeat(l[:,None],m,1)],-1)
        N=gnormal(Q); c=Q.copy(); c[...,2]=0; s=np.sign((N*c).sum(-1).mean()); mk(f'KATANA_{sw}_ITO{1 if sg>0 else 2}',Q.reshape(-1,3),gridF(len(l),m,flip=s<0),M['silk'],col,uv.reshape(-1,2))
    # ray skin: every nodule is geometry, only where the diamonds leave it open
    pts=[]; a=.00136
    for i,zz in enumerate(np.arange(zb+.002,zt-.002,a*.866)):
        ll=np.arange(0,per,a)+(i%2)*a/2; pts.append(np.stack([ll,np.full_like(ll,zz)],-1))
    pts=np.concatenate(pts); pts+=rng.normal(0,.00020,pts.shape); rad=np.clip(rng.normal(.00080,.00013,len(pts)),.00045,.0013); rad[rng.random(len(pts))<.03]*=1.45
    keep=np.ones(len(pts),bool)
    for l2,zz,w in strands:
        kk=np.arange(0,len(l2),1 if LT else 4); D=np.abs((pts[:,0][:,None]-(l2[kk]%per)[None]+per/2)%per-per/2); dz=np.abs(pts[:,1][:,None]-zz[kk][None]); keep&=~((D<(.0012 if LT else .0008))&(dz<w[kk][None]*.80)).any(1)
    keep&=np.abs((pts[:,0]+per/4)%(per/2)-per/4)<.66*per/4; pts,rad=pts[keep],rad[keep]; print('nodules',len(pts))
    nr,ns=(3,6) if LT else (5,12); ph=np.linspace(0,np.pi/2,nr); az=np.arange(ns)*2*np.pi/ns; dx=(np.sin(ph)[:,None]*np.cos(az)[None]); dy=(np.sin(ph)[:,None]*np.sin(az)[None]); hh=np.repeat(np.cos(ph)[:,None],ns,1)
    asp=rng.uniform(.88,1.12,len(pts)); L=pts[:,0][:,None,None]+rad[:,None,None]*dx*asp[:,None,None]; Zz=pts[:,1][:,None,None]+rad[:,None,None]*dy/asp[:,None,None]
    fl=np.clip(hh,0,.80)*.80; Q=on(L,Zz,rad[:,None,None]*fl-.00008); f=gridF(nr,ns,True); F=(f[None]+(np.arange(len(pts))*nr*ns)[:,None,None]).reshape(-1,4)
    mk(f'KATANA_{sw}_RAYSKIN',Q.reshape(-1,3),F[:,::-1],M['ray'],col,attrs=dict(hgt=np.repeat(hh[None],len(pts),0).ravel()))
    # peg
    zp=zt-PITCH*2.5; 
    mk(f'KATANA_{sw}_PEG',np.concatenate([on(np.cos(az)*r_*.0024,zp+np.sin(az)*r_*.0024,np.full(ns,h_)) for r_,h_ in ((1,.0001),(1,.0008),(.85,.00100),(.3,.00104))]),gridF(4,ns,True),M['wood'],col)
    # menuki: a gilt dragon coiling under the silk, one on each face
    for fi,(l0,zc) in enumerate(((0,-.088),(per/2,-.170))):
        n=420; t=np.linspace(0,1,n); cz=zc+(t-.5)*.054; cl=l0+.0032*np.sin(t*15+fi)*(1-.3*t); R_=.0019*np.clip(np.minimum(t*9,(1-t)*4.),0,1)**.6+.0002
        tz=np.gradient(cz); tl=np.gradient(cl); no=np.hypot(tz,tl); a_=np.linspace(0,np.pi,22); sc=1+.10*np.abs(np.sin(t[:,None]*210+a_[None]*4)*np.sin(t[:,None]*210-a_[None]*4))+.05*np.sin(t[:,None]*23)
        L=cl[:,None]+(tz/no)[:,None]*np.cos(a_)[None]*R_[:,None]*sc; Z_=cz[:,None]-(tl/no)[:,None]*np.cos(a_)[None]*R_[:,None]*sc; H=np.sin(a_)[None]*R_[:,None]*sc*.85
        V=[on(L,Z_,H).reshape(-1,3)]; F=[gridF(n,22)]
        for j in range(26):                                                       # flames, claws, mane
            i=int(rng.integers(20,n-20)); s=np.linspace(0,1,24); sd=rng.choice([-1,1]); ang=rng.uniform(.3,1.2); ln=rng.uniform(.003,.0055); r_=.00055*(1-s)**.7+.00008
            c_l=cl[i]+sd*(R_[i]*.6+ln*s*np.sin(ang)); c_z=cz[i]+ln*s*np.cos(ang)+.0012*np.sin(s*4); aa=np.linspace(0,np.pi,9)
            Q=on(c_l[:,None]+np.cos(aa)[None]*r_[:,None],c_z[:,None]+0*aa[None],np.sin(aa)[None]*r_[:,None]*1.4+.0002); F.append(gridF(24,9,base=sum(len(v) for v in V))); V.append(Q.reshape(-1,3))
        mk(f'KATANA_{sw}_MENUKI{fi}',np.concatenate(V),np.concatenate(F),M['gilt'],col)
    # caps
    fu=[]; 
    for z,s in ((-.0027,.985),(-.0031,1.0),(-.0046,1.0),(-.0050,.99),(-.0108,.985),(-.0113,.995),(-.0119,.985),(-.0121,.95)): fu.append(ring(.0130*s,.0160*s,z))
    loft(f'KATANA_{sw}_FUCHI',fu,M['cap'],col)
    fu=[]
    for z,s in ((-.2490,.95),(-.2493,.985),(-.2500,1.0),(-.2510,1.0),(-.2514,.985),(-.2570,.985),(-.2590,.965),(-.2606,.90),(-.2616,.78),(-.2621,.55),(-.2622,.25)): fu.append(ring(.0128*s,.0158*s,z))
    loft(f'KATANA_{sw}_KASHIRA',fu,M['cap'],col)
    for nme,z in (('RIM1',-.0116),('RIM2',-.2505)):
        a_=np.linspace(0,2*np.pi,12,endpoint=False); loft(f'KATANA_{sw}_{nme}',[ring(.0130+.00045*np.cos(b),.0160+.00045*np.cos(b),z+.00055*np.sin(b)) for b in np.r_[a_,a_[:1]]],M['gilt'],col,False,False)
    # cord carried through the end cap and knotted on each face
    for sg in (1,-1):
        t=np.linspace(0,1,60); V=[];F=[]
        for j,off in enumerate((-.0016,.0016)):
            c=np.stack([sg*(.0129+.0011*np.sin(t*np.pi)),off+(t-.5)*.013*(1 if j else -1),-.2475-.0036*np.sin(t*np.pi)],-1); a_=np.linspace(0,2*np.pi,14,endpoint=False)
            Q=np.stack([c[:,0][:,None]+np.cos(a_)[None]*.0009,c[:,1][:,None]+0*a_[None],c[:,2][:,None]+np.sin(a_)[None]*.0017],-1); F.append(gridF(60,14,True,base=60*14*j)); V.append(Q.reshape(-1,3))
        V=np.concatenate(V); mk(f'KATANA_{sw}_KNOT{sg}',V,np.concatenate(F),M['silk'],col,np.stack([np.tile(np.arange(14)/14,120),np.repeat(np.tile(t*.015,2),14)],-1))
# ---------------------------------------------------------------- collar and washers
def chaikin(p,n=3):
    for _ in range(n): q=np.roll(p,-1,0); p=np.stack([.8*p+.2*q,.2*p+.8*q],1).reshape(-1,2)
    return p
def resample(p,m):
    p=np.vstack([p,p[:1]]); l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; u=np.linspace(0,l[-1],m,endpoint=False); return np.stack([np.interp(u,l,p[:,0]),np.interp(u,l,p[:,1])],-1)
def bsec(z,g,m=None):
    m=m or (56 if LT else 160)
   
    w,T=dims(np.array(z)); hs=w*.335; Tm=T*.8; h=T/2+g; p=np.array([(.0009+g*.4,-w-g),(h,-hs-.001),(h,-hs+.001),(Tm/2+g,-.0012+g*.5),(0,g),(-Tm/2-g,-.0012+g*.5),(-h,-hs+.001),(-h,-hs-.001),(-.0009-g*.4,-w-g)]); return resample(chaikin(p),m)
def habaki(sw,col,M):
    R=[]
    for z,g in ((.0034,.0016),(.0036,.0019),(.0100,.0018),(.0200,.00155),(.0288,.0013),(.0295,.00115),(.0297,.0009),(.0296,.0001)):
        p=bsec(z,g); R.append(np.c_[p,np.full(len(p),z)+(.0012*(p[:,1]+.015)/.015 if z>.02 else 0)])
    # densify along z
    R=np.array(R); zi=np.r_[0,1,np.linspace(1,4,8 if LT else 40)[1:],5,6,7]; A=np.stack([R[int(i)]*(1-i%1)+R[min(int(i)+1,7)]*(i%1) for i in zi]); loft(f'KATANA_{sw}_HABAKI',A,M['foil'],col,False,False,warp=bend)
    for i,(z0,z1,a,b,mt) in enumerate(((.0024,.0034,.0118,.0195,'gilt'),(-.0034,-.0024,.0133,.0205,'gilt'))):
        t=np.linspace(0,2*np.pi,256,endpoint=False); Rr=[]
        for z,s in ((z0,.97),(z0+.0002,1.),(z1-.0002,1.),(z1,.97)): r_=ring(a*s,b*s,z,2.3,256); r_[:,:2]*=(1+.006*np.sign(np.sin(np.arange(256)*2*np.pi/256*64)))[:,None]; Rr.append(r_)
        loft(f'KATANA_{sw}_SEPPA{i}',Rr,M[mt],col)
# ---------------------------------------------------------------- scabbard
def saya(sw,col,M):
    m=48 if LT else 128; ZE=.742; Z0=.0036
    w0=lambda z: dims(np.minimum(z,ZY))[0]
    def out(z):
        q=(z-Z0)/(ZE-Z0); a,b=.0140-.0030*q,.0200-.0058*q; return a,b,-w0(z)/2-.0002
    def sec(z,d,n=2.25): a,b,cy=out(z); return ring(a+d,b+d,z,n,m,cy)
    z=np.r_[np.arange(.0125,.250,.00052 if LT else .00022) if sw=='A' else np.arange(.0125,.25,.003),np.arange(.25,ZE-.030,.004)]; f=(z-.0125)/.0026
    rib=np.where((z>.0135)&(z<.2465),np.abs(np.sin(np.pi*f))**.6-1,0)*.00034 if sw=='A' else 0*z
    loft(f'SAYA_{sw}_BODY',[sec(a,b+.00004*np.sin(a*70)) for a,b in zip(z,rib)],M['lac'],col,False,False,warp=bend)
    # horn mouth with a real opening shaped for the collar
    ho=[]; inn=[]
    def cav(z,g): p=bsec(.0036,g,m); k=np.argmin(np.abs(np.arctan2(p[:,1]+.0155,p[:,0]))); p=np.roll(p,-k,0); p=p if np.cross(p[1]-p[0],p[2]-p[1])>0 else np.roll(p[::-1],1,0); return np.c_[p,np.full(m,z)]
    A=[(.0127,-.0004),(.0125,.0002),(.0119,.0007),(.0100,.0010),(.0062,.0010),(.0048,.0008),(.0040,.0003),(.0037,-.0006)]
    ho=[sec(a,b) for a,b in A]; lip=cav(.0036,.0030); ho+=[ho[-1]*.6+lip*.4,cav(.0036,.0026),cav(.0040,.00225),cav(.0060,.0021),cav(.0125,.0021)]
    loft(f'SAYA_{sw}_KOIGUCHI',ho,M['horn'],col,False,False,warp=bend)
    loft(f'SAYA_{sw}_INNER',[cav(.0125,.0021),cav(.031,.0016),cav(.034,.0010),cav(.16,.0004)],M['wood'],col,False,True,warp=bend)
    zz=ZE-.030; e=[(zz,-.0004),(zz+.0002,.0003),(zz+.001,.0006),(zz+.0022,.0006),(zz+.0026,.0003),(ZE-.008,.0003),(ZE-.004,0),(ZE-.0015,-.0010),(ZE-.0004,-.0026),(ZE,-.0050),(ZE+.0001,-.0085)]
    loft(f'SAYA_{sw}_KOJIRI',[sec(a,b) for a,b in e],M['cap'],col,False,True,warp=bend)
    # kurigata: horn knob with a cord hole, gold eyelets
    zk=.088; a,b,cy=out(zk); hk=.0085
    wk=lambda V: bend(np.c_[V[:,0]+a-.0006,V[:,1]+cy,V[:,2]+zk]); raw(f'SAYA_{sw}_KURIGATA','tmp/KAT_kuri.npz',M['horn'],col,wk)
    # sageo: flat braid through the knob, wound, tied, two tails along the scabbard
    P,per=sup(.0104,.0137,2.2,512)
    def tape(name,C,Nn,w=.0046,t=.0011,l0=0.):
        C=np.asarray(C); C=C[::4] if LT else C; Nn=np.asarray(Nn); Nn=Nn[::4] if LT else Nn; T=nrm(np.gradient(C,axis=0)); Nn=nrm(Nn-(Nn*T).sum(-1,keepdims=True)*T); B=np.cross(T,Nn); ln=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]
        a_=np.linspace(0,2*np.pi,12 if LT else 28,endpoint=False); cu,cv_=np.cos(a_),np.sin(a_); X=np.sign(cu)*np.abs(cu)**.55; Y=np.sign(cv_)*np.abs(cv_)**.7
        Q=C[:,None]+B[:,None]*(X*w)[None,:,None]+Nn[:,None]*(Y*t)[None,:,None]; uv=np.stack([np.repeat((X*.5+.5)[None],len(C),0),np.repeat(ln[:,None],len(a_),1)],-1)
        o=loft(name,Q,M['sageo'],col,True,True,warp=bend)
        u=o.data.uv_layers.new(name='UVMap'); vi=np.zeros(len(o.data.loops),np.int32); o.data.loops.foreach_get('vertex_index',vi); U=np.vstack([uv.reshape(-1,2),[[.5,0],[.5,ln[-1]]]]); u.data.foreach_set('uv',U[vi].astype(np.float32).ravel()); return o
    def around(an,zv,lift):
        c,s=np.cos(an),np.sin(an); a,b,cy=out(zv); n=2.25; k=(np.abs(c/(a+lift))**n+np.abs(s/(b+lift))**n)**(-1/n); return np.stack([c*k,s*k+cy,zv],-1),nrm(np.stack([c*np.abs(c)**.3/a,s*np.abs(s)**.3/b,0*c],-1))
    t=np.linspace(0,1,900); an=-t*2*np.pi*4.0+.0; zv=.112+t*.040+.0009*np.sin(t*31); lift=.0011+.0005*np.sin(t*17)**2; C,Nn=around(an,zv,lift); tape(f'SAYA_{sw}_SAGEO_WRAP',C,Nn)
    a,b,cy=out(.09); q=np.linspace(0,1,320); u1=np.clip(q/.42,0,1); u2=np.clip((q-.42)/.16,0,1); u3=np.clip((q-.58)/.42,0,1)
    zz=.116-.046*u1-.0062*np.sin(np.pi*u2)+.046*u3; yy=.0112*(1-u2)**1.0*(1-u2*0)+0*q; yy=np.where(q<.42,.0112-.002*(1-u1),.0112*(.5+.5*np.cos(np.pi*u2))); sx=a*(1-np.abs(yy/b)**2.25)**(1/2.25)
    C=np.stack([sx+.0012+.0020*np.exp(-((q-.72)/.16)**4),cy+yy,zz],-1); tape(f'SAYA_{sw}_SAGEO_THRU',C,np.tile([1.,0,0],(320,1)),.0031,.0011)
    for j,sg in enumerate((1,-1)):                                          # knot bow + tails
        t=np.linspace(0,1,260); an=sg*(.16+.22*np.sin(t*np.pi*1.1))+.05; zv=.150-.032*np.sin(np.pi*t)*(1-.15*j); C,Nn=around(an,zv,.0031+.0016*np.sin(np.pi*t)+.0012*j); tape(f'SAYA_{sw}_SAGEO_BOW{j}',C,Nn,.0042,.0010)
        L=.205-.03*j; t=np.linspace(0,1,500); an=sg*(.10+.20*t**.7)+.06*np.sin(t*9+j*2); zv=.146+L*t; C,Nn=around(an,zv,.0014+.0024*np.exp(-t*14)+.0004*np.sin(t*21+j)); tape(f'SAYA_{sw}_SAGEO_TAIL{j}',C,Nn,.0043,.0010)
    t=np.linspace(0,1,120); C=np.stack([np.full(120,0.),(t-.5)*.021,np.full(120,.1465)],-1); a,b,cy=out(.1465); C[:,0]=a+.0064-.0092*(2*t-1)**4; C[:,1]+=cy; tape(f'SAYA_{sw}_SAGEO_KNOT',C,np.tile([1.,0,0],(120,1)),.0046,.0013)
for sw in 'AB':
    A=sw=='A'
    M=dict(steel=mats.steel(sw),gilt=mats.metal(f'KATANA_{sw}_GILT',(.60,.40,.15),(.78,.56,.25),.30,patina=(.05,.028,.012)) if A else mats.metal(f'KATANA_{sw}_GILT',(.36,.17,.085),(.55,.30,.16),.34,patina=(.03,.035,.028)),
        foil=mats.metal(f'KATANA_{sw}_FOIL',(.74,.50,.19),(.86,.63,.29),.24,scale=500,bump=5e-5,patina=(.12,.055,.02)) if A else mats.metal(f'KATANA_{sw}_FOIL',(.42,.17,.085),(.62,.31,.18),.30,bump=4e-5,patina=(.045,.02,.015)),
        iron=mats.iron(f'KATANA_{sw}_IRON') if A else mats.iron(f'KATANA_{sw}_IRON',(.045,.043,.043)),cap=mats.metal(f'KATANA_{sw}_CAP',(.018,.020,.030),(.06,.06,.075),.28,scale=1500,bump=8e-5,patina=(.012,.01,.01),pat=.2) if A else mats.iron(f'KATANA_{sw}_CAP',(.05,.036,.03)),
        silk=mats.silk(f'KATANA_{sw}_SILK',(.012,.013,.020),(.030,.032,.045)) if A else mats.silk(f'KATANA_{sw}_SILK',(.060,.008,.007),(.115,.022,.017)),ray=mats.ray(f'KATANA_{sw}_RAY'),wood=mats.wood(f'KATANA_{sw}_WOOD'),horn=mats.horn(f'KATANA_{sw}_HORN'),
        sageo=mats.silk(f'KATANA_{sw}_SAGEO',(.006,.0065,.009),(.010,.011,.014)) if A else mats.silk(f'KATANA_{sw}_SAGEO',(.145,.125,.092),(.225,.20,.15)),
        lac=mats.lacquer(f'KATANA_{sw}_LAC',(.006,.006,.007),(.014,.012,.011),(.075,.042,.026),.35) if A else mats.lacquer(f'KATANA_{sw}_LAC',(.085,.006,.005),(.045,.004,.004),(.018,.012,.010),.9))
    t=mats.NT(f'KATANA_{sw}_RAYBASE'); M['rayflat']=t.done(t.bsdf(Base_Color=(.05,.036,.024),Roughness=.6))
    c=coll(f'KATANA_{sw}'); blade(sw,c,M['steel']); raw(f'KATANA_{sw}_TSUBA',f'tmp/KAT_tsuba{"L" if LT else ""}_{sw}.npz',M['iron'],c); grip(sw,c,M); habaki(sw,c,M); saya(sw,coll(f'SAYA_{sw}'),M)
for me in bpy.data.meshes:
    if any(k in me.name for k in ('HABAKI','KOIGUCHI')): pass
for c in bpy.data.collections:
    for o in c.objects:
        if 'BLADE' in o.name: o['nolod']=1
        o['bone']='saya' if c.name.startswith('SAYA') else 'sword'
        if 'SAGEO_TAIL' in o.name: o['pivot']=(.0135,.001,.146)
print('faces',{c.name:sum(len(o.data.polygons) for o in c.objects) for c in bpy.data.collections})
print('tris',{c.name:sum(len(p.vertices)-2 for o in c.objects for p in o.data.polygons) for c in bpy.data.collections})
publish('KATANA_LITE' if LT else 'KATANA')
