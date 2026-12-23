"""Build a reproducible REFUGE render-cost fixture. No render or GPU work here."""
import os, sys, ctypes, time
if sys.platform == "win32":
    k = ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
else:
    os.nice(10)
sys.dont_write_bytecode = True
from pathlib import Path
import math, json
import bpy, bmesh
import numpy as np
from mathutils import Vector
here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent / "common"))
import refuge_common as rc

start = time.perf_counter()
rng = np.random.default_rng(239)
s = rc.reset("REFUGE fixture only")
s.render.engine = 'CYCLES'
s.render.image_settings.file_format = "PNG"
s.render.image_settings.color_mode = 'RGB'
s.render.image_settings.color_depth = '8'
s.render.image_settings.compression = 12
s.render.use_motion_blur = True
s.render.motion_blur_position = 'CENTER'
s.render.motion_blur_shutter = .42
s.render.use_persistent_data = True
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"
s.render.use_compositing = False
s.render.use_sequencer = False
s.render.use_file_extension = True
si = rc.standins()
rc.test_light(s, 2)
c = rc.collection("S10_fixture")
p = rc.placeholder_material

def put(name, me, mat=None):
    ob = bpy.data.objects.new('S10_' + name, me)
    c.objects.link(ob)
    if mat:
        me.materials.append(mat)
    return ob

def color_shader(mat):
    return next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')

def mineral(mat, color, scale, strength=.19):
    nt = mat.node_tree
    b = color_shader(mat)
    co = nt.nodes.new('ShaderNodeTexCoord')
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = 4
    nt.links.new(co.outputs['Object'], noise.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    for st, v, f in zip(ramp.color_ramp.elements, [.22, .76], [.36, 1.32]):
        st.position = v
        st.color = (*(q*f for q in color),1)
    nt.links.new(noise.outputs['Fac'], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], b.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = strength
    bump.inputs['Distance'].default_value = .12 / scale
    nt.links.new(noise.outputs['Fac'],bump.inputs['Height'])
    nt.links.new(bump.outputs[0],b.inputs['Normal'])
    return mat

def translucent(name, color, fac):
    mat = p('S10_' + name, color)
    nt = mat.node_tree
    b = color_shader(mat)
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    tr = nt.nodes.new('ShaderNodeBsdfTranslucent')
    tr.inputs[0].default_value = (*color,1)
    mix = nt.nodes.new('ShaderNodeMixShader')
    mix.inputs[0].default_value = fac
    nt.links.new(b.outputs[0],mix.inputs[1])
    nt.links.new(tr.outputs[0],mix.inputs[2])
    nt.links.new(mix.outputs[0],out.inputs[0])
    return mat

def glass(name,col,ior,rough):
    mat = p('S10_' + name,col,rough)
    bs = color_shader(mat)
    bs.inputs['Transmission Weight'].default_value = 1
    bs.inputs['IOR'].default_value = ior
    if hasattr(mat, 'use_raytrace_refraction'):
        mat.use_raytrace_refraction = True
    return mat

def grid(name, xyz, mat, smooth=True):
    # Structured quads with independent vertices. xyz shape (rows+1, cols+1, 3)
    nr, nc, _ = xyz.shape
    begin = (np.arange(nr*nc,dtype=np.int32).reshape(nr,nc)[:-1,:-1].ravel())
    loops = begin[:,None] + np.array([0,1,1+nc,nc],dtype=np.int32)
    me = bpy.data.meshes.new('S10_'+name)
    me.vertices.add(nr*nc)
    me.vertices.foreach_set('co', xyz.astype(np.float32).ravel())
    me.loops.add(loops.size)
    me.loops.foreach_set('vertex_index',loops.ravel())
    me.polygons.add(len(begin))
    me.polygons.foreach_set('loop_start',np.arange(0,loops.size,4,dtype=np.int32))
    me.polygons.foreach_set('use_smooth',np.full(len(begin),smooth,dtype=bool))
    me.update(calc_edges=True)
    return put(name,me,mat)

def solid(name,where,scale,mat,u=140,v=80):
    bm = bmesh.new()
    me = bpy.data.meshes.new('S10_'+name)
    bmesh.ops.create_uvsphere(bm, u_segments=u,v_segments=v,radius=1.)
    for vert in bm.verts:
        vert.co = tuple(q*a for q,a in zip(vert.co,scale))
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),dtype=bool))
    obj = put(name,me,mat)
    obj.location = where
    return obj

def sway(ob, vec, amp, phase=0):
    base = ob.shape_key_add(name='Basis')
    key = ob.shape_key_add(name="Breeze")
    a = np.empty(len(base.data)*3,dtype=np.float32)
    base.data.foreach_get('co',a)
    b = a.reshape(-1,3)
    b += np.asarray(vec,dtype=np.float32) * amp
    key.data.foreach_set('co',a)
    for f in [0,28,36,369,378,391,600,623,720]:
        key.value = .5+.48*math.sin(f*.17+phase)
        key.keyframe_insert('value',frame=f)

mineral(bpy.data.materials['X_white'],(.51,.47,.4),44)
mineral(bpy.data.materials['X_dark'],(.055,.058,.062),112)
ground = mineral(p('S10_ground'),(.12,.083,.056),9)
bark = mineral(p('S10_bark'),(.39,.35,.27),18)
blue = mineral(p('S10_blue'),(.04,.16,.38),125)
down = translucent('down',(.73,.31,.065),.15)
leafmat = translucent('birch',(.16,.29,.045),.32)
lens = glass('lens',(.54,.8,.92),1.47,.07)
water = glass('dew',(.92,.98,1),1.333,.038)
steel = p('S10_steel',(.37,.41,.42),.24,.79)
for ob in si.objects:
    if ob.type == 'MESH' and ob.name not in ['SI_nest','SI_ground']:
        m = ob.modifiers.new('Fillet','BEVEL')
        m.width = min(ob.dimensions)*.06
        m.segments = 4

y,x = np.mgrid[-5:13:601j,-11:11:1001j]
z = .022+.021*np.cos(x*12)*np.sin(y*6)+.009*rng.standard_normal(x.shape)+.04*np.sin(y*2+x*2)
grid('hills',np.stack([x,y,z],axis=-1),ground)
centers = [(.4,.05,.53),(.99,.78,.0),(-2.21,.17,0),(-1.85,2.2,0),(1.56,.41,0),(-2.3,-1.4,0),
           (-3.2,3.7,0),(2.52,2.65,0),(-1.43,5.13,0),(.25,4.8,0),(3.7,7.7,0),(-3.1,7.3,0),
           (-.8,9.4,0),(2.02,8.2,0),(-5.,8.,0)]
clouds = []
for j,(cx,cy,cz) in enumerate(centers):
    t,a = np.mgrid[0:1:161j,0:2*math.pi:151j]
    h = 3.1 if j == 0 else rng.uniform(4.,6.)
    rad = (.037 if j==0 else rng.uniform(.054,.15))*(1.025-t**1.55)
    rad *= 1+.05*np.sin(27*a+t*5)+.018*rng.standard_normal(a.shape)
    trunk = np.stack([cx+.12*t*t+rad*np.cos(a),cy+.08*t+rad*np.sin(a),cz+h*t-.04],axis=-1)
    tree = grid('trunk_%02d'%j,trunk,bark)
    n = 10000
    ht = rng.uniform(.2,1,n)
    off = rng.standard_normal((n,3)) * [.12,.13,.11]
    twig = rng.integers(0,46,size=n)
    angle = twig*2.39996+j
    ht = .23 + .69*twig/46
    radius = rng.uniform(.55,.97,n) * (1-ht**3)
    crowns = np.column_stack([cx+.1*ht+radius*np.cos(angle),cy+.13*ht+radius*np.sin(angle),cz+h*ht+.16*radius])
    clouds.append(crowns+off)
    for branch in range(1,46,2):
        ix = np.flatnonzero(twig==branch)[0]
        end = Vector(crowns[ix])
        root = Vector((cx+.12*ht[ix]**2,cy+.08*ht[ix],cz+h*ht[ix]-.17))
        ob = rc.tube('S10_twig', [root,root.lerp(end,.59)+Vector((.0,.04,-.03)),end], .005,bark,c)
        ob.data.bevel_resolution=1
        ob.data.resolution_u = 3
        for bp,r in zip(ob.data.splines[0].bezier_points,[1.5,.8,.21]):
            bp.radius=r
# Bent, tapered leaf with physical outline and a midrib crease
leafme = bpy.data.meshes.new("S10_leaf")
leafme.from_pydata([(0,0,0),(.017,-.014,.002),(.017,0,.006),(.017,.014,.002),
                    (.035,-.016,.002),(.035,0,.008),(.035,.016,.002),
                    (.046,-.008,.002),(.046,0,.005),(.046,.008,.002),(.06,0,-.004)],
                   [],[(0,1,2),(0,2,3),(1,4,5,2),(2,5,6,3),(4,7,8,5),(5,8,9,6),(7,10,8),(8,10,9)])
leaf = put('leaf',leafme,leafmat)
leaf.location=(0,0,-5)
coords = np.vstack(clouds)
points = bpy.data.meshes.new("S10_cloud")
points.vertices.add(len(coords))
points.vertices.foreach_set('co',coords.astype(np.float32).ravel())
points.update()
cloud = put('leaves',points)
sway(cloud, np.column_stack([np.sin(coords[:,1]*3+coords[:,2]), np.sin(coords[:,0]*6), .15*np.cos(coords[:,0]*4)]),.069,.8)
ng = bpy.data.node_groups.new('S10_GN_150k','GeometryNodeTree')
for io in ['INPUT','OUTPUT']:
    ng.interface.new_socket(name='Geometry',in_out=io,socket_type='NodeSocketGeometry')
src = ng.nodes.new('NodeGroupInput')
out = ng.nodes.new('NodeGroupOutput')
inst = ng.nodes.new('GeometryNodeInstanceOnPoints')
info = ng.nodes.new('GeometryNodeObjectInfo')
info.inputs['Object'].default_value = leaf
rv = ng.nodes.new('FunctionNodeRandomValue')
rv.data_type='FLOAT_VECTOR'
rv.inputs['Min'].default_value = (-1.38,-.99,0)
rv.inputs['Max'].default_value = (1.42,.99,6.28)
ng.links.new(src.outputs[0],inst.inputs['Points'])
ng.links.new(rv.outputs[0],inst.inputs['Rotation'])
ng.links.new(info.outputs['Geometry'],inst.inputs['Instance'])
ng.links.new(inst.outputs['Instances'],out.inputs[0])
cloud.modifiers.new('Foliage','NODES').node_group=ng
for j,sign in enumerate([-1,1]):
    for n,zpos,sc,ma in [('chest',.769,(.052,.037,.048),down),('head',.824,(.032,.029,.029),blue),('wing',.771,(.057,.016,.031),blue)]:
        ob = solid('bird_%s%d'%(n,j),(.064*sign-sign*.018*(n=='head'),-.004-.029*(n=='wing'),zpos),sc,ma,230,160)
        sway(ob,(.0004*sign,0,.001),1.0,j*1.1)
    solid('eye',(.046*sign,-.032,.832),(.005,.003,.005),lens,64,32)
for j in [-1,0,1]:
    solid('headlamp',(-.72+j*.094,-.116,1.75),(.044,.025,.044),lens,152,96)
    solid('rim',(-.72+j*.094,-.112,1.75),(.054,.015,.054),steel,152,96)
for j in range(20):
    solid('bead',(-.17+j*.002,-.041,.78-j*.002),(.002,.002,.002),water,32,16)
solid('drop',(-.17,-.019,.795),(.004,.004,.006),water,112,60)
for j in range(14):
    solid('gravel',(rng.uniform(-2.2,1.7),rng.uniform(-1.5,-.01),.039),(.073,.051,.044),ground,125,94)
light = bpy.data.lights.new('S10_warm','AREA')
light.shape = 'DISK'
light.size = 1.5
light.energy = 100
light.color = (1,.79,.58)
area = bpy.data.objects.new(light.name,light)
c.objects.link(area)
area.location = (1.45,-1.3,2.49)
area.rotation_euler = (Vector((0,0,.79))-area.location).to_track_quat('-Z','Y').to_euler()
for f in [30,31,32,33,34,35,365,376,381,389,397,587,598,605,618]:
    cam = rc.beat_camera(s,f)
    cam.data.dof.use_dof = True
    cam.data.dof.aperture_fstop = 4.5 if f<100 else 1.8 if f<450 else 3.5
    cam.data.dof.focus_distance = (Vector((-.17,-.022,.79) if f<100 else ((-.27,0,1.09) if f<450 else (0,-.022,.806)))-cam.location).length
    cam.keyframe_insert('location',frame=f)
    cam.keyframe_insert('rotation_euler',frame=f)
    for path in ['aperture_fstop','focus_distance']:
        cam.data.dof.keyframe_insert(path,frame=f)
s.frame_set(380)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
tris = 0
mesh_seen = set()
for ob in s.objects:
    if ob.type not in {'MESH','CURVE'} or ob==cloud:
        continue
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    tris += len(me.loop_triangles)
    ev.to_mesh_clear()
count = sum(1 for i in dg.object_instances if i.is_instance and i.parent and i.parent.original == cloud)
print("S10 STRESS",tris,count,"build",time.perf_counter()-start,flush=True)
assert count==150000 and 2800000<tris<3300000,(count,tris)
s['stress_tris']=tris
s['stress_instances']=count
s.render.filepath=str(here / 'tests' / 'fixture.png')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here / "tests" / "stress.blend"),compress=False)
