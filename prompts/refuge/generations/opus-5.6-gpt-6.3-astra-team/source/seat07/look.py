import os, sys
if sys.platform == 'win32':
    import ctypes
    k = ctypes.windll.kernel32
    k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
else:
    os.nice(10)
sys.dont_write_bytecode = True
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / 'common')]
import bpy
import refuge_common as rc

from wear import bake_wear
from build_materials import FINISHES
from mathutils import Vector
import math, time, argparse
parser = argparse.ArgumentParser()
parser.add_argument('--feather-stage',action='store_true')
parser.add_argument('--feathers',action='store_true')
parser.add_argument('--connector',action='store_true')
parser.add_argument('--macro', action='store_true')
parser.add_argument('--inspect', action='store_true')
parser.add_argument('--rebake', action='store_true')
parser.add_argument('--beats', action='store_true')
parser.add_argument('--candidate', action='store_true')
parser.add_argument('--real', action='store_true')
parser.add_argument('--test-light', action='store_true')
parser.add_argument('--dry', action='store_true')
parser.add_argument('--plain', action='store_true')
parser.add_argument('--label', default='test')
parser.add_argument('--frames', nargs='+', type=int, default=[1,380,56])
parser.add_argument('--percent',type=int,default=50)
parser.add_argument('--samples',type=int,default=32)
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
s=rc.reset('REFUGE / S7 review')
lib=HERE / ('tests/candidate.blend' if args.candidate else 'out/materials.blend')
with bpy.data.libraries.load(str(lib), link=False) as (src,dst):
    assert set(src.materials) == {'M_'+k for k in FINISHES}
    dst.materials=list(src.materials)
rc.fix_duplicates()
def mat(name):
    return bpy.data.materials['M_'+name]
for name in FINISHES:
    m=mat(name)
    assert m.use_fake_user or not m.users
    m.use_fake_user=True
    drv=m.node_tree.animation_data.drivers[0]
    assert drv.driver.variables[0].targets[0].id==bpy.data.objects['CTRL']
    if args.plain:
        b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
        for n in list(m.node_tree.nodes):
            if n.type not in ('BSDF_PRINCIPLED','OUTPUT_MATERIAL'):
                m.node_tree.nodes.remove(n)
        color,rough,metal=FINISHES[name]
        b.inputs['Base Color'].default_value=(*color,1)
        b.inputs['Roughness'].default_value=rough
        b.inputs['Metallic'].default_value=metal

def bevel(o,r=.004):
    if r:
        mod=o.modifiers.new("Round", "BEVEL")
        mod.width=r
        mod.segments=3
        bpy.context.view_layer.objects.active=o
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bake_wear(o)
    return o

def box(name,c,size,r=.004,rot=(0,0,0)):
    return bevel(rc.box("S7_"+name,c,size,rot,mat(name)),r)
def disc(name,c,radius,depth,segments=48,r=.001,angle=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segments,radius=radius,depth=depth,
        rotation=(math.pi/2,angle,0),location=c)
    o=bpy.context.object
    o.data.materials.append(mat(name))
    return bevel(o,r)
def typeface(name,c,letters,size):
    bpy.ops.object.text_add(location=c,rotation=(math.pi/2,0,0))
    ob=bpy.context.object
    ob.data.body=letters
    ob.data.size=size
    ob.data.offset=.0007
    ob.data.align_x='CENTER'
    ob.data.align_y='CENTER'
    ob.data.materials.append(mat(name))
    bpy.ops.object.convert(target='MESH')

def testpieces():
    # Concentrate contact surfaces and finishes in the frame.
    box("steel_dark",(-.17,.069,.81),(.84,.1,.51),.006)
    box("enamel_white",(-.30,-.005,.82),(.374,.052,.285),.009)
    box("enamel_yellow",(-.30,-.032,.85),(.372,.006,.082),.002)
    typeface("decal_black",(-.30,-.0355,.852),"REFUGE",.082)
    typeface("decal_grey",(-.30,-.0315,.773),"M I N E   1 7",.022)
    for j in range(2):
        for i in range(2):
            x,z=-.454+.307*i,.732+.194*j
            disc("steel_dark",(x,-.034,z),.018,.008)
            disc("steel_bare",(x,-.041,z),.011,.010,6,.0012,.38)
    box("rust_torn",(-.139,-.032,.785),(.073,.007,.019),.001,(0,-13,0))
    box("steel_dark",(.007,.004,.834),(.208,.039,.217),.005)
    for x,finish in [(-.035,"glass_lens"),(.049,"glass_lamp")]:
        disc("steel_bare",(x,-.026,.881),.039,.032)
        disc("rubber_black",(x,-.044,.881),.034,.01)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.030,location=(x,-.046,.881))
        o=bpy.context.object
        o.scale.y=.41
        o.data.materials.append(mat(finish))
        bpy.ops.object.shade_smooth()
    disc("connector_yellow",(-.057,-.029,.797),.039,.034,10,.002)
    disc("rubber_black",(-.057,-.049,.797),.026,.01,36)
    for i,finish in enumerate(('rubber_grey','hose_orange','chrome')):
        z=.69-.032*i
        tube=rc.tube("S7_"+finish,[(-.515,-.043,z),(-.251,-.062,z-.033),(.152,-.032,z+.045)],
            [.024,.010,.012][i],mat(finish))
    typeface('decal_pale',(-.274,-.0863,.659),"FLEX  EP / CR",.023)
    box('soil_crust',(-.3,.07,.526),(1.1,.81,.091),.012)

light=False
cam_path=HERE.parent/'seat01/out/camera.blend'
if args.real and cam_path.exists() and not args.beats:
    rc.append_collection(str(cam_path),'CAMERA')
    s.camera=bpy.data.objects['CAM_main']
    print('S7 using production camera')
if args.real:
    for source,group in [('seat06/out/robot.blend','ROBOT'),('seat02/out/cavity.blend','CAVITY')]:
        path=HERE.parent/source
        if group=='ROBOT' and not path.exists():
            path=path.with_name('robot_next.blend')
        if not path.exists():
            print('S7 missing/skipped',group)
            continue
        c=rc.append_collection(str(path),group)
        print('S7 loaded',path,len(c.all_objects),'objects')
    if args.feathers:
        from feather import apply_feather
        rc.append_collection(str(HERE.parent/'seat03/out/birds.blend'),'BIRDS')
        feather_group=None
        if args.feather_stage:
            with bpy.data.libraries.load(str(HERE/'tests/feather_candidate.blend'),link=False) as (src,dst):
                dst.node_groups=['S7_feather']
            feather_group=dst.node_groups[0]
        touched=[]
        for m in list(bpy.data.materials):
            if m.name.startswith(('S9_Underplumage','S9_Contours','S9_Wing |','S9_Crest |','S9_Tail |')):
                apply_feather(m,group=feather_group)
                apply_feather(m,group=feather_group)
                assert sum(n.name=='S7_feather' for n in m.node_tree.nodes)==1
                touched.append(m.name)
        print("S7 plumage set",touched,flush=True)
        assert len(touched)>=5
    if args.macro:
        rc.append_collection(str(HERE.parent/'seat05/out/drop.blend'),'DROP')
        with bpy.data.libraries.load(str(HERE.parent/'seat04/out/growth.blend'),link=False) as (src,dst):
            dst.objects=[name for name in src.objects if name.startswith('MOSS_')]
        for obj in dst.objects:
            if obj: s.collection.objects.link(obj)
        rc.fix_duplicates()
        print("S7 macro with DROP and",len(dst.objects),"moss objects",flush=True)
    if args.rebake:
        seen=set()
        for obj in s.objects:
            if obj.type=='MESH' and obj.data not in seen and any(m and m.name.startswith('M_') for m in obj.data.materials):
                bake_wear(obj)
                seen.add(obj.data)
        print('S7 offline rebake on local copies',len(seen))
    if not args.test_light and (HERE.parent / 'seat05/out/light.blend').exists():
        sys.path.insert(0,str(HERE.parent/'seat05'))
        import light as s5
        light_path=str(HERE.parent/'seat05/out/light.blend')
        with bpy.data.libraries.load(light_path,link=False) as (src,dst):
            dst.collections=['LIGHT']
            dst.worlds=['W_refuge']
            dst.node_groups=['S5_haze']
        s.collection.children.link(dst.collections[0])
        s.world=dst.worlds[0]
        rc.fix_duplicates()
        s5.grade(s)
        light=True
else:
    testpieces()

s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
def production_settings(s,samples,percent):
    rc.preview_setup(s,samples,percent)
    c=s.cycles
    c.adaptive_min_samples=4
    c.seed=42
    c.max_bounces,c.diffuse_bounces,c.glossy_bounces=4,1,2
    c.transmission_bounces,c.transparent_max_bounces=4,4
    c.use_light_tree=True
    c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    s.render.use_motion_blur=True
    s.render.motion_blur_shutter=.42
    s.render.motion_blur_position='CENTER'
    print('S7 production settings',c.samples,c.max_bounces,c.diffuse_bounces,c.glossy_bounces,s.render.motion_blur_shutter,flush=True)
    if hasattr(s.cycles,'denoising_use_gpu'):
        s.cycles.denoising_use_gpu=True
    s.render.use_persistent_data=True
    s.render.image_settings.compression=10
if not args.dry:
    production_settings(s,args.samples,args.percent)
for fr in args.frames:
    if not light:
        rc.test_light(s,0 if not args.real or fr<315 else (2 if fr < 450 else 3))
    if args.connector and fr==86:
        cam=rc.look_at_camera(s,(-.281,-.020,.924),.217,8,7,name="S7_connector_inspection")
    elif args.real and args.inspect:
        target,width,az,el={
            56:((-.295,.00,.93),.20,8,5),
            179:((-.65,-.071,1.655),.63,15,6),
            180:((-.441,-.223,.692),.649,-5,7),
            181:((-1.071,-.347,1.24),.624,5,8),
            379:((-.65,-.07,1.69),.62,16,23),
            380:((-1.071,-.347,1.24),.624,5,8),
            600:((.04,.191,.84),.347,6,11),
        }[fr]
        cam=rc.look_at_camera(s,target,width,az,el)
    elif args.real:
        cam=bpy.data.objects.get('CAM_main') or rc.beat_camera(s,fr)
    elif fr==56:
        cam=rc.look_at_camera(s,(-.118,-.034,.787),.245,5,7)
    else:
        cam=rc.look_at_camera(s,(-.195,-.018,.797),.744,7,11)
    s.frame_set(fr)
    bpy.context.view_layer.update()
    age=bpy.data.objects['CTRL']['ageing']
    if not args.plain:
        for name in FINISHES:
            actual=mat(name).node_tree.nodes["S7_ageing"].outputs[0].default_value
            if mat(name).users>1:
                assert abs(actual-age)<.0001,(fr,name,actual,age)
    print("S7 FRAME",fr,"age",age,"light",light,flush=True)
    if not args.dry:
        start=time.perf_counter()
        rc.render_still(s,str(HERE / 'tests' / f"{args.label}_{fr:03d}.png"))
        print("S7 TIME",fr,'seconds',round(time.perf_counter()-start,4),flush=True)
