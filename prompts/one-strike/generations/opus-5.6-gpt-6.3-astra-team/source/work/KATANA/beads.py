"""Hero beads on the near (-X) flat of KATANA_A for S07. Everything is keyframed in the katana frame."""
import bpy, math, numpy as np
from mathutils import Vector, Matrix
R0,YS,ZT,LK=3.94,.0155,.7145,.037; ZY=ZT-LK
def surf(z,d,side=-1,facet=0):
    """point + frame on the lower flat: z along the blade, d = distance from the edge (m)"""
    def p(z,d):
        q=(z-.0045)/(ZY-.0045); w=.0310-.0095*q-.0005*q*q; T=.0075-.0025*q; hs=w*.335; f=min(max(d/(w-hs),0),1); x=T/2*f+.00009*4*f*(1-f); y=-w+d
        th=z/R0; rho=R0-y; return Vector((side*x,YS+R0-rho*math.cos(th),rho*math.sin(th)))
    a=p(z,d); tz=(p(z+1e-4,d)-a).normalized(); td=(p(z,d+1e-4)-a).normalized(); n=tz.cross(td); n=n if n.x*side>0 else -n; return a,tz,td,n
def bead_mesh(name,r,rng,ang=62,tail=0.,nr=14,ns=40,wob=.10):
    """cap of radius r (footprint); local X = travel direction, Z = off the steel"""
    ca=math.radians(ang); R=1/math.sin(ca); zc=-R*math.cos(ca); V=[];F=[]; k=[rng.normal(0,wob/(j+1)) for j in range(2,6)]; ph=[rng.uniform(0,6.28) for _ in k]
    for i in range(nr+1):
        a=ca*(1-i/nr)
        for j in range(ns):
            t=2*math.pi*j/ns; out=1+sum(c*math.cos((m+2)*t+p) for m,(c,p) in enumerate(zip(k,ph)))*(1-i/nr)**.7
            x=R*math.sin(a)*math.cos(t)*out; y=R*math.sin(a)*math.sin(t)*out; h=zc+R*math.cos(a)
            if tail>0 and x<0: s=1+tail*(-x); x*=s; y*=1-.45*min(1,-x/(1+tail)); h*=1-.5*min(1,(-x/(1+tail)))
            elif tail>0: h*=1+.10*x
            V.append((x*r,y*r,h*r-1.5e-5))
    for i in range(nr):
        for j in range(ns): b=(j+1)%ns; F.append((i*ns+j,i*ns+b,(i+1)*ns+b,(i+1)*ns+j))
    me=bpy.data.meshes.new(name); me.from_pydata(V,[],F); me.polygons.foreach_set('use_smooth',[True]*len(F)); me.update(); return me
def water():
    m=bpy.data.materials.get('S07_WATER')
    if m: return m
    m=bpy.data.materials.new('S07_WATER'); m['wet']='none'; m.use_nodes=True; t=m.node_tree; t.nodes.clear(); N=t.nodes.new
    o=N('ShaderNodeOutputMaterial'); g=N('ShaderNodeBsdfGlass'); g.inputs['IOR'].default_value=1.333; g.inputs['Roughness'].default_value=0; tr=N('ShaderNodeBsdfTransparent'); lp=N('ShaderNodeLightPath'); mx=N('ShaderNodeMixShader')
    t.links.new(lp.outputs['Is Shadow Ray'],mx.inputs[0]); t.links.new(g.outputs[0],mx.inputs[1]); t.links.new(tr.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],o.inputs[0]); return m
def build(S,parent,n,z0,z1,seed=3,count=230,movers=9,clean=None,chin=None):
    onface=lambda z,d: clean and clean[0]-.012<z<clean[1]+.012 and d>.0065        # where the mirrored face stands late in the shot
    rng=np.random.default_rng(seed); mat=water(); col=bpy.data.collections.new('S07_BEADS'); S.scene.collection.children.link(col); B=[]
    def frame(z,d,dirv=None,roll=0):
        p,tz,td,nn=surf(z,d); x=(tz*dirv[0]+td*dirv[1]).normalized() if dirv else (tz*math.cos(roll)+td*math.sin(roll)); y=nn.cross(x); return Matrix(((x.x,y.x,nn.x,p.x),(x.y,y.y,nn.y,p.y),(x.z,y.z,nn.z,p.z),(0,0,0,1)))
    # movers: stick-slip, creeping back along the blade and down to the edge
    mv=[]
    for i in range(movers):
        r=rng.uniform(.0008,.0015); z=z0+(z1-z0)*(i+rng.uniform(.15,.85))/movers; d=rng.uniform(.009,.0185); v=rng.uniform(.6,1.5)*.011/n; ph=rng.uniform(0,6.28); w=rng.uniform(.10,.19); P=[]
        for f in range(0,n+2):
            P.append((z,d)); go=max(0,math.sin(f*w+ph))**2*2.2+.10; z-=v*go*(.85+.15*math.sin(f*.3+i)); d-=v*go*(.42+.30*math.sin(f*.13+ph*2)); d=max(d,.0012)
        if not any(onface(*q) or (chin and f<30 and abs(q[0]-chin)<.010 and q[1]>.0035) for f,q in enumerate(P)): mv.append((r,P))
    for i in range(count):
        r=float(np.clip(rng.lognormal(math.log(.00040),.50),.00014,.0016)); z=rng.uniform(z0,z1); d=rng.uniform(.0009,.0200)
        if onface(z,d) or (chin and r>.0005 and abs(z-chin)<.010 and d>.0035): continue        # chin: no big drop on the far face at f11-25
        if any((z-a)**2+(d-b)**2<(r+c)**2*1.35 for c,a,b,_ in B): continue
        kill=None
        for rm,P in mv:
            for f,(a,b) in enumerate(P):
                if (z-a)**2+(d-b)**2<(rm+r*.9)**2: kill=min(f,kill) if kill is not None else f; break
        if kill is not None and kill<3: continue
        B.append((r,z,d,kill))
    for i,(r,z,d,kill) in enumerate(B):
        me=bead_mesh(f'S07_b{i}',r,rng,rng.uniform(48,72),0,nr=10 if r>.0004 else 6,ns=32 if r>.0004 else 20); me.materials.append(mat); o=bpy.data.objects.new(f'S07_b{i}',me); col.objects.link(o); o.parent=parent; o.rotation_mode='QUATERNION'
        o.matrix_local=frame(z,d,None,rng.uniform(0,6.28))
        if kill is not None:
            for f,s in ((kill-1,1.),(kill+1,.02)): o.scale=(s,)*3; o.keyframe_insert('scale',frame=f)
    for i,(r,P) in enumerate(mv):
        me=bead_mesh(f'S07_m{i}',r,rng,rng.uniform(60,74),rng.uniform(.25,.7),nr=18,ns=56,wob=.05); me.materials.append(mat); o=bpy.data.objects.new(f'S07_m{i}',me); col.objects.link(o); o.parent=parent; o.rotation_mode='QUATERNION'; pq=None
        ate=sorted(k for *_,k in B if k is not None)
        for f,(z,d) in enumerate(P):
            a=P[max(0,f-3)]; b=P[min(len(P)-1,f+3)]; dv=(b[0]-a[0],b[1]-a[1]); M=frame(z,d,dv if abs(dv[0])+abs(dv[1])>1e-9 else (-1,-.3)); q=M.to_quaternion(); 
            if pq and pq.dot(q)<0: q.negate()
            pq=q; sp=math.hypot(*dv)/6*n/.011; o.location=M.translation; o.rotation_quaternion=q; o.scale=(1+.05*sp,1-.03*sp,1-.01*sp+.015*math.sin(f*.9+i)*min(1,sp))
            for c in ('location','rotation_quaternion','scale'): o.keyframe_insert(c,frame=f)
    print('S07 beads',len(B),len(mv)); return col
