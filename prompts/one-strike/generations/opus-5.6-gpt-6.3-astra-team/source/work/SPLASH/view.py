"""quick look: view.py -- meshdir out.png frames scale spp [cam]"""
import sys,os;sys.path.insert(0,'core');from common import *
import numpy as np
d,out,fr,sc,spp=args()[:5];fr=[int(x) for x in fr.split(',')]
s=reset();setup_render(s,int(1920*float(sc)),int(1080*float(sc)),int(spp),bounces=14);s.cycles.transmission_bounces=14;s.cycles.transparent_max_bounces=16
def mat(n,**k):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
    for a,v in k.items():b.inputs[a.replace('_',' ')].default_value=v
    return m
wat=mat('W',Base_Color=(1,1,1,1),Roughness=0,IOR=1.333,Transmission_Weight=1)
st=mat('S',Base_Color=(.03,.033,.036,1),Roughness=.35);ft=mat('F',Base_Color=(.05,.04,.03,1),Roughness=.5)
bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,-.03));bpy.context.object.data.materials.append(st)
hx,hy=.32,.22  # world: pool half sizes after rotation
c0=Vector((-.28,-.12,0))
v=[];f=[]
for i,(x0,y0,x1,y1) in enumerate([(-40,-40,40,-.12-hy+.004),(-40,-.12+hy-.004,40,40),(-40,-.12-hy+.004,-.28-hx+.004,-.12+hy-.004),(-.28+hx-.004,-.12-hy+.004,40,-.12+hy-.004)]):
    b=len(v);v+=[(x0,y0,0),(x1,y0,0),(x1,y1,0),(x0,y1,0)];f.append((b,b+1,b+2,b+3))
me=bpy.data.meshes.new('pl');me.from_pydata(v,[],f);o=bpy.data.objects.new('pl',me);s.collection.objects.link(o);me.materials.append(wat)
def cube(lo,hi,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=[(a+b)/2 for a,b in zip(lo,hi)]);o=bpy.context.object;o.scale=[b-a for a,b in zip(lo,hi)];o.data.materials.append(m);return o
cube((-.40,-.165,-.025),(-.14,-.075,.0),ft);cube((-.38,-.155,0),(-.2,-.085,.04),ft);cube((-.38,-.16,.03),(-.30,-.08,.5),ft)
w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND');bg.inputs[0].default_value=(.008,.013,.022,1)
def L(loc,t,sz,p,c,cam=True):
    o=area('L',loc,t,sz,p,c);o.visible_camera=False;return o
L((-2,9,5.5),(-.28,-.12,.15),1.5,3500,(.6,.77,1));L((-4,1.5,1.2),(-.28,-.12,.15),.8,160,(.6,.77,1));L((2.5,2.5,1.0),(-.28,-.12,.15),.6,70,(.6,.77,1))
lamp=mat('lamp',Base_Color=(1,.4,.1,1),Emission_Color=(1,.38,.1,1),Emission_Strength=22.)
r=np.random.default_rng(1)
for x,y,z in [(-9.5,9,1.6),(-7,10,2.4),(-5.2,11,1.2),(-12,8,2.2),(-3.4,12,2.6),(-8.2,13,3.2)]:
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.13,location=(x,y,z));bpy.context.object.data.materials.append(lamp)
cm=camera((.55,-.92,.06),(-.28,-.10,.15),45,4.5,1.15)
for k in fr:
    p=f'{d}/m{k:03d}.ply'
    if not os.path.exists(p): print('MISSING',p);continue
    bpy.ops.wm.ply_import(filepath=os.path.abspath(p));o=bpy.context.selected_objects[0];o.data.materials.clear();o.data.materials.append(wat);o.data.shade_smooth()
    o.rotation_euler=(0,0,math.pi/2);o.location=c0
    if k==fr[0]:
        n=o.data.polygons[int(np.argmax([0]))].normal
        import bmesh
        a=np.empty(len(o.data.polygons)*3,np.float32);o.data.polygons.foreach_get('center',a);a=a.reshape(-1,3);nn=np.empty_like(a).ravel();o.data.polygons.foreach_get('normal',nn);nn=nn.reshape(-1,3);flat=(abs(a[:,2])<.002)&(abs(a[:,0])>.19);print('POOL TOP NORMAL z',nn[flat,2].mean(),'n',flat.sum())
    render(out.replace('.png',f'_{k:03d}.png'));bpy.data.objects.remove(o)
