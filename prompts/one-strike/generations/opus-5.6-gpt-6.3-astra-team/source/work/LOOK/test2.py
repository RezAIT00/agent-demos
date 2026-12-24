import sys,time,random; sys.path.insert(0,'core')
from common import *; import look, samurai
import numpy as np
a=args(); tag=a[0]; which=a[1].split(','); opts={k:float(v) for k,v in (x.split('=') for x in a[2:])}
reset(); s=bpy.context.scene; random.seed(5); rs=np.random.default_rng(5)
def nodes(n):
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; return m,nt,next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED')
def lac(n,col,edge,scale=1):
    m,nt,b=nodes(n); N=nt.nodes.new; L=nt.links.new; g=N('ShaderNodeNewGeometry'); tc=N('ShaderNodeTexCoord')
    def noise(sc,det=8,ro=.6):
        z=N('ShaderNodeTexNoise'); z.inputs['Scale'].default_value=sc*scale; z.inputs['Detail'].default_value=det; z.inputs['Roughness'].default_value=ro; L(tc.outputs['Object'],z.inputs['Vector']); return z.outputs[0]
    def rng(x,a0,b0,c,d):
        r=N('ShaderNodeMapRange'); L(x,r.inputs[0]); [setattr(r.inputs[i+1],'default_value',v) for i,v in enumerate((a0,b0,c,d))]; return r.outputs[0]
    wear=N('ShaderNodeMath'); wear.operation='ADD'; L(rng(g.outputs['Pointiness'],.505,.56,0,.6),wear.inputs[0]); L(rng(noise(24),.60,.72,0,.7),wear.inputs[1])
    mx=N('ShaderNodeMix'); mx.data_type='RGBA'; L(wear.outputs[0],mx.inputs[0]); cs=[i for i in mx.inputs if i.type=='RGBA']; cs[0].default_value=(*col,1); cs[1].default_value=(*edge,1)
    L([o for o in mx.outputs if o.type=='RGBA'][0],b.inputs['Base Color']); L(rng(noise(9),.3,.7,.12,.42),b.inputs['Roughness'])
    b.inputs['Coat Weight'].default_value=.8; L(rng(noise(60),.35,.7,.02,.16),b.inputs['Coat Roughness'])
    bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=.35; bp.inputs['Distance'].default_value=.004; L(noise(14,10,.62),bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal']); L(bp.outputs[0],b.inputs['Coat Normal']); return m
BLK=lac('blk',(.010,.010,.012),(.060,.038,.024)); RED=lac('red',(.085,.0075,.005),(.03,.02,.016))
ST,nt,b=nodes('steel'); b.inputs['Base Color'].default_value=(.56,.57,.58,1); b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=.13
WATER,nt,b=nodes('glasswater'); b.inputs['Transmission Weight'].default_value=1; b.inputs['IOR'].default_value=1.333; b.inputs['Roughness'].default_value=0
def mesh(n,V,F,m,smooth=True):
    me=bpy.data.meshes.new(n); me.from_pydata(V,[],F); me.materials.append(m); o=bpy.data.objects.new(n,me); s.collection.objects.link(o); me.polygons.foreach_set('use_smooth',[smooth]*len(me.polygons)); return o
def rain(n,box,Lr,Rr,lean=.07):
    V=[];F=[]; prof=((0,.05),(.12,.75),(.4,1),(.75,.8),(1,.05))
    P0=rs.uniform([b[0] for b in box],[b[1] for b in box],(n,3)); LL=rs.uniform(*Lr,n); RR=rs.uniform(*Rr,n)
    ca=[(math.cos(q*math.pi/3),math.sin(q*math.pi/3)) for q in range(6)]
    for (x,y,z),l,R in zip(P0,LL,RR):
        k=len(V)
        for t,rr in prof: V+= [(x+rr*R*c+lean*l*t,y+rr*R*d,z+l*t) for c,d in ca]
        F+=[(k+j*6+q,k+j*6+(q+1)%6,k+(j+1)*6+(q+1)%6,k+(j+1)*6+q) for j in range(4) for q in range(6)]
    return mesh('rain',V,F,WATER)
def floor():
    m,nt,b=nodes('water'); N=nt.nodes.new; L=nt.links.new; b.inputs['Base Color'].default_value=(.004,.0055,.006,1); b.inputs['Roughness'].default_value=.03; b.inputs['IOR'].default_value=1.33
    g=N('ShaderNodeNewGeometry'); h=None
    for sc,am in ((2.3,1.),(4.1,.6)):
        v=N('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=sc; L(g.outputs['Position'],v.inputs['Vector']); v.voronoi_dimensions='2D'
        e=N('ShaderNodeMath'); e.operation='MULTIPLY'; L(v.outputs['Distance'],e.inputs[0]); e.inputs[1].default_value=95; si=N('ShaderNodeMath'); si.operation='SINE'; L(e.outputs[0],si.inputs[0])
        d=N('ShaderNodeMath'); d.operation='MULTIPLY'; L(v.outputs['Distance'],d.inputs[0]); d.inputs[1].default_value=-6; ex=N('ShaderNodeMath'); ex.operation='EXPONENT'; L(d.outputs[0],ex.inputs[0])
        q=N('ShaderNodeMath'); q.operation='MULTIPLY'; L(si.outputs[0],q.inputs[0]); L(ex.outputs[0],q.inputs[1]); w=N('ShaderNodeMath'); w.operation='MULTIPLY_ADD'; L(q.outputs[0],w.inputs[0]); w.inputs[1].default_value=am
        if h: L(h,w.inputs[2])
        h=w.outputs[0]
    n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=7; n.inputs['Detail'].default_value=3; L(g.outputs['Position'],n.inputs['Vector']); w=N('ShaderNodeMath'); w.operation='MULTIPLY_ADD'; L(n.outputs[0],w.inputs[0]); w.inputs[1].default_value=1.6; L(h,w.inputs[2])
    bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=1; bp.inputs['Distance'].default_value=.0016; L(w.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal'])
    o=mesh('floor',[(-60,-40,0),(60,-40,0),(60,60,0),(-60,60,0)],[(0,1,2,3)],m); o['water']=1
def gate():
    dk,nt,b=nodes('dk'); b.inputs['Base Color'].default_value=(.018,.014,.011,1); b.inputs['Roughness'].default_value=.45
    B=[((-3.4,17,2.6),(.46,.46,5.2)),((3.4,17,2.6),(.46,.46,5.2)),((0,17,4.7),(8.4,.4,.42)),((0,17,5.5),(10,1.6,.4)),((-9.5,17.2,1.4),(11,.4,2.8)),((9.5,17.2,1.4),(11,.4,2.8)),((-9.5,17.2,2.95),(11.4,1.2,.25)),((9.5,17.2,2.95),(11.4,1.2,.25))]
    for l,c in B:
        bpy.ops.mesh.primitive_cube_add(size=1,location=l); o=bpy.context.object; o.scale=c; o.data.materials.append(dk)
    R=[]; xs=np.linspace(-7,7,41)   # curved roof
    for y,z in ((14.2,5.7),(15.6,6.5),(17,8),(18.4,6.5),(19.8,5.7)): R+=[(x,y,z+.9*(abs(x)/7)**3) for x in xs]
    mesh('roof',R,[(j*41+i,j*41+i+1,(j+1)*41+i+1,(j+1)*41+i) for j in range(4) for i in range(40)],dk)
    for x in (-5.6,5.6):
        for z,w,hh in ((.4,.22,.8),(.85,.5,.12),(1.45,.62,.12)):
            bpy.ops.mesh.primitive_cube_add(size=1,location=(x,6.2,z)); o=bpy.context.object; o.scale=(w,w,hh); o.data.materials.append(dk)
    em,nt,b=nodes('paper'); b.inputs['Base Color'].default_value=(.2,.12,.05,1); b.inputs['Emission Color'].default_value=(1,.30,.055,1); lw=nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.5; mr=nt.nodes.new('ShaderNodeMapRange'); nt.links.new(lw.outputs['Facing'],mr.inputs[0]); mr.inputs[3].default_value=9; mr.inputs[4].default_value=.8; nt.links.new(mr.outputs[0],b.inputs['Emission Strength'])
    for p in look.LANTERNS:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.17,location=p); o=bpy.context.object; o.scale=(1,1,1.35); o.data.materials.append(em); o.visible_shadow=False; o['lantern']=1
def bead(V,F,p,n,r,sq):
    n=Vector(n).normalized(); t=n.orthogonal().normalized(); u=n.cross(t); k=len(V); R=9;S=14
    for i in range(R):
        th=math.pi*.5*i/(R-1)
        for j in range(S):
            q=2*math.pi*j/S; d=(t*math.cos(q)+u*math.sin(q))*math.cos(th)*r*(1+.12*math.sin(2*q+p[0]*900))+n*(math.sin(th)*r*sq-r*.04); V.append(tuple(Vector(p)+d))
    for i in range(R-1):
        for j in range(S): F.append((k+i*S+j,k+i*S+(j+1)%S,k+(i+1)*S+(j+1)%S,k+(i+1)*S+j))
floor(); gate()
def macro():
    """a stack of curved lacquered lames with lacing, blade across the front"""
    V0=Vector((0,0,1.5)); BV=[];BF=[]; lace,nt,b=nodes('lace'); b.inputs['Base Color'].default_value=(.012,.013,.034,1); b.inputs['Roughness'].default_value=.45; b.inputs['Sheen Weight'].default_value=.4
    LV=[];LF=[]
    for k in range(6):
        z0=1.66-k*.047; R=.17+k*.006; nu=160; prof=[(0,0),(.0,.004),(.002,.030),(.0035,.050),(.0065,.0565),(.0045,.060),(.0005,.058)]; V=[];F=[]
        off=rs.normal(0,.0012); tilt=rs.normal(0,.008)
        for (d,h) in prof:
            for i in range(nu):
                an=-1.35+2.7*i/(nu-1); wob=.0009*math.sin(an*9+k*2.1)+.00022*math.sin(an*41+k); V.append(((R+d+off+wob)*math.sin(an),-(R+d+off+wob)*math.cos(an),z0-h+tilt*math.sin(an)*.1))
        F=[(j*nu+i,j*nu+i+1,(j+1)*nu+i+1,(j+1)*nu+i) for j in range(len(prof)-1) for i in range(nu-1)]
        o=mesh('lame',V,F,BLK); o.modifiers.new('ss','SUBSURF').render_levels=2
        for i in range(26):   # lacing
            an=-1.3+2.6*i/25+rs.normal(0,.006); c=Vector((math.sin(an),-math.cos(an),0)); t=Vector((math.cos(an),math.sin(an),0)); n0=len(LV); rr=R+off
            for h,d in ((.026,.0015),(.030,.0052),(.045,.0062),(.058,.0095),(.064,.0060)):
                for q in range(8):
                    aa=q*math.pi/4; pt=c*(rr+d+.0016*math.sin(aa))+t*(.0036*math.cos(aa)); LV.append((pt.x,pt.y,z0-h+.001*math.sin(i*3.1)))
            LF+=[(n0+j*8+q,n0+j*8+(q+1)%8,n0+(j+1)*8+(q+1)%8,n0+(j+1)*8+q) for j in range(4) for q in range(8)]
        for _ in range(230):
            an=rs.uniform(-1.3,1.3); h=rs.uniform(.004,.025); r=min(.0034,.0006+rs.exponential(.0008)); d=np.interp(h,[p[1] for p in prof[:4]],[p[0] for p in prof[:4]]); wob=.0009*math.sin(an*9+k*2.1)+.00022*math.sin(an*41+k)
            c=Vector((math.sin(an),-math.cos(an),0)); p=c*(R+d+off+wob); bead(BV,BF,(p.x,p.y,z0-h+tilt*math.sin(an)*.1),c,r,rs.uniform(.45,.7))
    mesh('lace',LV,LF,lace)
    # blade: shinogi-zukuri section swept along a gentle curve, edge down
    nu=120; sec=[(0,.0036),(.0085,.0042),(.030,.0000),(.0085,-.0042),(0,-.0036),(-.0012,0)]; V=[]
    M=Matrix.Translation((-.02,-.262,1.478))@Matrix.Rotation(math.radians(5),4,'Y')@Matrix.Rotation(math.radians(8),4,'Z')@Matrix.Rotation(math.radians(-76),4,'X')
    def pt(u,h,d): x=-.36+.72*u; return M@Vector((x,d,-h+.018*(2*u-1)**2))
    for h,d in sec: V+=[tuple(pt(i/(nu-1),h,d)) for i in range(nu)]
    mesh('blade',V,[(j*nu+i,j*nu+i+1,((j+1)%6)*nu+i+1,((j+1)%6)*nu+i) for j in range(6) for i in range(nu-1)],ST,False)
    nn=(M.to_3x3()@Vector((0,-1,-.19))).normalized()
    for _ in range(260):
        u=rs.uniform(.02,.98); h=rs.uniform(.009,.028); r=min(.0030,.0005+rs.exponential(.0007)); bead(BV,BF,pt(u,h,-.0042*(1-(h-.0085)/.0215)),nn,r,rs.uniform(.5,.75))
    mesh('beads',BV,BF,WATER)
if 'macro' in which: macro(); rain(260,((-.5,.5),(-.45,1.2),(1.2,1.9)),(.004,.02),(.0005,.0012)); rain(9000,((-5,5),(1.2,12),(0,5)),(.03,.09),(.0008,.0016))
else:
    pose='CLASH' if 'clash' in which else 'STANCE'
    for w,m in (('A',BLK),('B',RED)):
        for o in samurai.load(w,pose).all_objects:
            if o.type=='MESH':
                isw=any(k in o.name.lower() for k in ('sword','blade','katana')); o.data.materials.clear(); o.data.materials.append(ST if isw else m); print(w,o.name)
    rain(52000,((-8,8),(-4.6,13),(0,6.5)),(.04,.11),(.0008,.0016))
setup_render(s,1920,1080,64); s.cycles.sample_clamp_indirect=10
VIEW={'wide':('S10',(.5,-6.6,.55),(0,0,1.12),40,2.0,6.6,dict(c=(0,0,1.2),flashes=[])),'clash':('S08',(-.9,-3.4,1.05),(0,0,1.28),50,2.0,3.5,dict(r=1.0)),
      'macro':('S02',(-.30,-.80,1.585),(.02,-.24,1.492),105,3.5,.60,dict(c=(0,-.1,1.53),r=.36,key_az=30,silk=1.0,kick_l=1.6,warm_dir=(1,-.25,.05)))}
for v in which:
    shot,loc,tg,lens,fs,fd,ov=VIEW[v]; camera(loc,tg,lens,fs,fd); look.apply(s,shot,over={**ov,**opts}); t=time.time()
    im=s.render.image_settings; im.file_format='OPEN_EXR'; im.color_depth='16'; s.render.filepath=P('work/LOOK',f'{tag}_{v}.exr'); bpy.ops.render.render(write_still=True); print('TIME',v,round(time.time()-t,1))
