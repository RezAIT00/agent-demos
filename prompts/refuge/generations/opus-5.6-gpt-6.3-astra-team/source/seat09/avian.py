"""Hierarchical songbird armature. Model coordinates in mm, Blender coordinates in metres."""
import sys, os, math, random, time
from math import sin, cos, pi, tau, radians, sqrt, atan2, exp, asin
import bpy
import numpy as np
from mathutils import Vector as V, Matrix as M
sys.dont_write_bytecode=True
sys.path.insert(0,r'{{FOLDER}}/common')
import refuge_common as rc
HERE=os.path.dirname(os.path.realpath(__file__))
OUT=os.path.join(HERE,'out')
TEST=os.path.join(HERE,'tests')
X=V((1,0,0)); Y=V((0,1,0)); Z=V((0,0,1))
SIDES={'.L':1,'.R':-1}
def clamp(t):return min(1,max(0,t))
def smooth(t):
    t=clamp(t); return t*t*(3-2*t)
def mix(a,b,u):return a+(b-a)*u
def color(c):
    if isinstance(c,str):
        c=c.strip('#')
        return V(tuple(((int(c[i:i+2],16)/255+0.055)/1.055)**2.4 for i in (0,2,4)))
    return V(c)
def material(name,c,rough=.55,metal=0,sheen=0):
    mat=rc.placeholder_material('S9_'+name,color(c),rough,metal)
    mat.diffuse_color=(*color(c),1)
    bs=mat.node_tree.nodes.get('Principled BSDF')
    if sheen:bs.inputs['Sheen Weight'].default_value=sheen
    return mat
def control(owner,path,arm,prop,expression='v',idx=-1):
    f=owner.driver_add(path,idx) if idx>=0 else owner.driver_add(path)
    d=f.driver;d.type='SCRIPTED'
    v=d.variables.new();v.name='v';v.type='SINGLE_PROP'
    v.targets[0].id=arm; v.targets[0].data_path='pose.bones["root"]["'+prop+'"]'
    d.expression=expression
    return f
def save(name,stage=False):
    tmp=os.path.join(OUT,'.'+name+'.new.blend')
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=tmp,compress=True,check_existing=False)
    if not stage:os.replace(tmp,os.path.join(OUT,name+'.blend'))
    print('S9 saved',name,flush=True)
def wing_offsets(side):
    s=SIDES[side]
    # Displacements of elbow and wrist in shoulder space as wing unfolds.
    return V((8,s*11,12)), V((12,s*35,15))
def crest_root(i):return V((25-i*2.85,0,86.5-.14*(i-2)**2))
def make_rig(letter,col):
    data=bpy.data.armatures.new('S9_Songbird_'+letter)
    rig=bpy.data.objects.new('BIRD_'+letter+'_rig',data);col.objects.link(rig)
    rig.show_in_front=True;data.display_type='STICK';rig.rotation_mode='XYZ'
    bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
    def bone(name,pt,parent=None,length=7,end=None,deform=True):
        b=data.edit_bones.new(name);b.head=V(pt)*.001
        b.tail=(V(end) if end else V(pt)+Y*length)*.001
        if parent:b.parent=data.edit_bones[parent]
        b.use_deform=deform;b.roll=0;return b
    bone('root',(0,0,0),length=19,deform=False)
    bone('body',(-3,0,41),'root',15)
    bone('chest',(4,0,51),'body',14)
    bone('neck',(9,0,58),'chest',12)
    bone('head',(19,0,68),'neck',14)
    bone('beak_upper',(37,0,71),'head',6)
    bone('beak_lower',(37,0,71),'head',6)
    bone('beak_tip',(58,0,71),'head',3,deform=False)
    for i in range(6):bone('crest_'+str(i+1),crest_root(i),'head',5)
    bone('tail',(-29,0,38),'body',10)
    for side,s in SIDES.items():
        bone('wing_1'+side,(10,15*s,58),'chest',8)
        bone('wing_2'+side,(-13,22*s,45),'wing_1'+side,6)
        bone('wing_3'+side,(2,24*s,43),'wing_2'+side,7)
        bone('leg_1'+side,(2,10*s,39),'body',end=(-9,11*s,23))
        bone('leg_2'+side,(-9,11*s,23),'leg_1'+side,end=(0,11*s,2))
        bone('foot'+side,(0,11*s,2),'leg_2'+side,5)
        bone('ik_foot'+side,(0,11*s,2),length=9,deform=False)
        for j in range(4):bone('toe_'+str(j+1)+side,((-1.4 if j==0 else 1.2),11*s+([0,-1.1,0,1.1][j]*s),1.7),'foot'+side,3)
    bpy.ops.object.mode_set(mode='OBJECT')
    p=rig.pose.bones;root=p['root']
    for b in p:b.rotation_mode='XYZ'
    def prop(n,default=0,minimum=0,maximum=1,doc=''):
        root[n]=float(default)
        root.id_properties_ui(n).update(default=float(default),min=float(minimum),max=float(maximum),description=doc)
    for side in SIDES:prop('fold'+side,1,doc='Spread at 0, folded against body at 1')
    for side in SIDES:prop('flap'+side,0,-120,135,'Elevation in degrees')
    prop('wing_sweep',0,-80,100,'Positive sweeps back in degrees')
    prop('tail_fan');prop('tail_pitch',0,-95,100,'Positive lifts tail in degrees')
    prop('crest',.58);prop('beak');prop('blink');prop('breathe',.2);prop('fluff',.15)
    def rot(b,i,prop,fac):control(p[b],'rotation_euler',rig,prop,f'v*{radians(fac):.10f}',i)
    rot('tail',1,'tail_pitch',1);rot('beak_upper',1,'beak',-8);rot('beak_lower',1,'beak',23)
    for i in range(6):
        rot('crest_'+str(i+1),1,'crest',44-i*3.5 + (i%2)*1.5)
    for side,s in SIDES.items():
        rot('wing_1'+side,0,'flap'+side,s)
        rot('wing_1'+side,2,'wing_sweep',s)
        e,w=wing_offsets(side)
        for name,offset in [('wing_2',e),('wing_3',w-e)]:
            for i,amt in enumerate(offset):control(p[name+side],'location',rig,'fold'+side,f'(1-v)*{amt*.001:.8f}',i)
        ik=p['leg_2'+side].constraints.new('IK')
        ik.name='Perch | two bone IK';ik.target=rig;ik.subtarget='ik_foot'+side;ik.chain_count=2
        ik.use_stretch=False;ik.iterations=32
        cr=p['foot'+side].constraints.new('COPY_ROTATION');cr.name='Level toes'
        cr.target=rig;cr.subtarget='ik_foot'+side;cr.owner_space='POSE';cr.target_space='POSE'
    rig.select_set(False)
    return rig

class Mesh:
    """Small procedural mesh assembler. Coordinates and keyed offsets in millimetres."""
    def __init__(self):
        self.v=[];self.f=[];self.groups={};self.keys={};self.c=[];self.uv=[];self.mi=[];self.mat=0
    def vert(self,p,b=None,c=None,uv=None,keys=None):
        i=len(self.v);self.v.append(tuple(p))
        if b:
            weights=((b,1.),) if isinstance(b,str) else b
            for g,w in weights:
                if w>0:self.groups.setdefault((g,round(w,3)),[]).append(i)
        if c is not None:self.c.append((*c,1))
        if uv is not None:self.uv.append(uv)
        if keys:
            for k,delta in keys.items():self.keys.setdefault(k,{})[i]=tuple(delta)
        return i
    def face(self,*ids,flip=False):
        self.f.append(ids[::-1] if flip else ids);self.mi.append(self.mat)
    def link(self,a,b,closed=False,flip=False):
        for i in range(len(a) if closed else len(a)-1):
            j=(i+1)%len(a);self.face(a[i],a[j],b[j],b[i],flip=flip)
    def build(self,name,col,materials,rig=None,drivers=None,smooth=True):
        if not isinstance(materials,(list,tuple)):materials=[materials]
        me=bpy.data.meshes.new('S9_'+name);me.from_pydata((np.asarray(self.v)*.001).tolist(),[],self.f)
        ob=bpy.data.objects.new(name,me);col.objects.link(ob)
        for mat in materials:me.materials.append(mat)
        if len(materials)>1:me.polygons.foreach_set('material_index',np.array(self.mi,dtype=np.int32))
        if smooth:me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),dtype=np.bool_))
        if self.c:
            assert len(self.c)==len(self.v)
            a=me.color_attributes.new(name='pigment',type='FLOAT_COLOR',domain='POINT')
            a.data.foreach_set('color',np.array(self.c,dtype=np.float32).ravel())
        if self.uv:
            assert len(self.uv)==len(self.v)
            uv=me.attributes.new(name='quill',type='FLOAT_VECTOR',domain='POINT')
            uv.data.foreach_set('vector',np.array(self.uv,dtype=np.float32).ravel())
        if self.keys:
            basis=ob.shape_key_add(name='Basis',from_mix=False)
            for k,off in self.keys.items():
                key=ob.shape_key_add(name=k,from_mix=False);key.value=0.0
                pos=np.array(self.v,dtype=np.float32)
                pos[list(off.keys())]+=np.array(list(off.values()),dtype=np.float32)
                key.data.foreach_set('co',(pos*.001).ravel())
                if drivers and k in drivers:
                    prop,expr=drivers[k];control(key,'value',rig,prop,expr)
        if rig:
            ob.parent=rig
            for (g,w),idx in self.groups.items():
                vg=ob.vertex_groups.get(g) or ob.vertex_groups.new(name=g)
                vg.add(idx,w,'REPLACE')
            mod=ob.modifiers.new('Perch | skin','ARMATURE');mod.object=rig
        me.update();return ob
    def orb(self,ctr,rad,b=None,n=20,m=12,tilt=0,fn=None):
        center=V(ctr);rot=M.Rotation(radians(-tilt),3,'Y')
        for i in range(m+1):
            a=pi*(i/m-.5);row=[]
            for j in range(n if 0<i<m else 1):
                t=tau*j/n
                q=V((rad[0]*cos(t)*cos(a),rad[1]*sin(t)*cos(a),rad[2]*sin(a)))
                pos=center+rot@q
                row.append(fn(self,pos,q) if fn else self.vert(pos,b))
            if i==1:
                for j in range(n):self.face(prev[0],row[(j+1)%n],row[j])
            elif i==m:
                for j in range(n):self.face(prev[j],prev[(j+1)%n],row[0])
            elif i:self.link(prev,row,True)
            prev=row
    def tube(self,pts,r,b=None,n=6,fn=None):
        pts=[V(v) for v in pts];rt=Y.copy()
        for i,a in enumerate(pts):
            direction=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized()
            if abs(rt.dot(direction))>.98:rt=direction.orthogonal()
            up=direction.cross(rt).normalized();rt=up.cross(direction).normalized()
            rad=r[i] if isinstance(r,(list,tuple)) else r
            row=[]
            for j in range(n):
                u=tau*j/n
                p=a+rad*(rt*cos(u)+up*sin(u))
                row.append(fn(self,p,i,j) if fn else self.vert(p,b))
            if i:self.link(prev,row,True)
            else:self.face(*row,flip=True)
            prev=row
        self.face(*row)
def wing_vert(mesh,p,q,side,bone=1,**args):
    e,w=wing_offsets(side)
    shift=[V((0,0,0)),e,w][bone-1]
    return mesh.vert(p,'wing_'+str(bone)+side,keys={'Open':q-p-shift},**args)
def proxy(col,arm,letter):
    pre='BIRD_'+letter+'_'
    a=letter=='A'
    orange=material('Breast_'+letter,'DE6F20' if a else 'CAB38F')
    blue=material('Azure_'+letter,'2570AC' if a else '536A80')
    dark=material('Ink','18202A');white=material('Ivory','F5F0DF')
    pink=material('Leg','A47963')
    m=Mesh()
    def inflate(mesh,p,q):
        return mesh.vert(p,'chest',keys={'Fluff':q*.08,'Breathing':V((q.x*.03,0,q.z*.03))})
    m.orb((-3,0,44),(39,23.5,25),'chest',22,14,26,inflate)
    m.build(pre+'body',col,orange,arm,{'Fluff':('fluff','v'),'Breathing':('breathe','v')})
    m=Mesh();m.orb((22,0,71),(21,18.8,19.5),'head');m.build(pre+'head',col,blue,arm)
    m=Mesh()
    for side,s in SIDES.items():
        m.orb((24,13*s,66),(13,7,8),'head')
    m.build(pre+'cheeks',col,white,arm)
    m=Mesh()
    for side,s in SIDES.items():
        m.orb((30,17*s,75),(4.1,3,4.1),'head',16,10,0,lambda mesh,p,q: mesh.vert(p,'head',keys={'Blink':V((0,0,-q.z*.99))}))
    m.build(pre+'eyes',col,dark,arm,{'Blink':('blink','v')})
    m=Mesh()
    for n,s in [('beak_upper',1),('beak_lower',-1)]:
        for i in range(7):
            u=i/6;t=1-u*.98;row=[]
            for j in range(10):
                th=pi*j/9
                row.append(m.vert((37+21*u,6*t*cos(th),71+s*t*sin(th)*4),n))
            if i:m.link(prev,row,False,s<0)
            prev=row
        m.face(*prev)
    m.build(pre+'bill',col,dark,arm)
    m=Mesh()
    for i in range(6):
        st=crest_root(i);m.tube([st,st+V((-10,0,3)),st+V((-21-i*1.2,0,4-i*.6))],[3.1,2.5,.2],'crest_'+str(i+1))
    m.build(pre+'crown',col,blue,arm)
    m=Mesh()
    for i in range(10):
        k=(i-4.5)/4.5
        for j in range(5):
            t=j/4;row=[]
            for s in [-1,1]:
                p=V((-27-t*(70-7*k*k),k*(5+4*t)+s*3,38-t*23-k*k*2))
                row.append(m.vert(p,'tail',keys={'Fan':Y*(t*k*27)}))
            if j:m.link(prev,row)
            prev=row
    m.build(pre+'tail',col,blue,arm,{'Fan':('tail_fan','v')})
    m=Mesh()
    for side,s in SIDES.items():
        m.tube([(2,10*s,39),(-9,11*s,23)],[4,1.65],'leg_1'+side)
        m.tube([(-9,11*s,23),(0,11*s,2)],[1.45,1.1],'leg_2'+side)
        for j,dy in enumerate([0,-6,0,6]):
            dx=[-10,12,15,11][j]
            m.tube([(0,11*s,2),(.7*dx,s*(11+.7*dy),1),(dx,s*(11+dy),-3)],[1,.8,.15],'toe_'+str(j+1)+side)
    m.build(pre+'legs',col,pink,arm)
    for side,s in SIDES.items():
        m=Mesh()
        for i in range(18):
            t=i/17
            for j in range(6):
                v=j/5;row=[]
                for h in (-1,0,1):
                    p=V((12-22*(1-t)-v*(26+50*t)+h*1.5,s*(21+4*t+5*sin(pi*v)-13*v*v),62-14*t-v*(19+6*t)+h*3))
                    q=V((8+10*t-44*v+32*v*t**3+h*(3+3*t),s*(13+t*47+v*(8+52*t*t)+h*(4-3*t)),58+5*sin(pi*v)-v*7+i*.055))
                    row.append(wing_vert(m,p,q,side,1 if i<4 else 2 if i<9 else 3))
                if j:m.link(prev,row)
                prev=row
        m.build(pre+'wing'+side,col,blue,arm,{'Open':('fold'+side,'1-v')})

def film_setup(scene):
    rc.preview_setup(scene,32,50)
    c=scene.cycles;c.adaptive_min_samples=4;c.seed=42;c.max_bounces=4;c.diffuse_bounces=1;c.glossy_bounces=2
    c.transparent_max_bounces=4;c.transmission_bounces=4;c.use_light_tree=True;c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    scene.render.use_motion_blur=True;scene.render.motion_blur_shutter=.42;scene.render.use_persistent_data=True
    scene.view_settings.look='AgX - Medium High Contrast'
