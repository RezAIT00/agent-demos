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

"""Measure retained decal and enamel area on the actual geometry after ageing.
Two normal close-ups and two linear emission masks, all in the same GPU turn.
"""
import runpy, json, argparse, numpy as np
from mathutils import Matrix, Vector
from read_coverage import coverage
p=argparse.ArgumentParser()
p.add_argument('--candidate',action='store_true')
p.add_argument('--label',default='director')
p.add_argument('--dry',action='store_true')
args=p.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
sys.argv=['look.py','--','--real','--inspect','--frames','179','380','--label',args.label]
if args.candidate: sys.argv+=['--candidate']
if args.dry: sys.argv+=['--dry']
data=runpy.run_path(str(HERE/'look.py'))
s=data['s']
s.frame_set(380)
# Coverage check. Use each object's actual material in the same world position.
# Pure emission inside an object silhouette, black elsewhere. Green stores the
# geometric footprint and red the surviving paint. No denoise / view transform.
s.world=None
s.render.film_transparent=True
s.render.use_motion_blur=False
s.render.use_compositing=False
s.cycles.use_denoising=False
s.cycles.samples=16
s.cycles.use_adaptive_sampling=False
for ob in s.objects:
    if ob.type not in ('EMPTY','CAMERA'): ob.hide_render=True
cam=rc.look_at_camera(s,(0,0,0),.5,name="S7_mask")
cam.data.type='ORTHO'
cam.data.dof.use_dof=False
results={}
for obname,layer,key in [('SHOULDER_REFUGE','Stencil retained','lettering'),('SHOULDER_Safety_stripe','Paint loss','enamel')]:
    o=bpy.data.objects[obname]
    o.hide_render=False
    m=o.data.materials[0]
    tree=m.node_tree
    out=next(n for n in tree.nodes if n.type=='OUTPUT_MATERIAL')
    mask=next(n for n in tree.nodes if n.label==layer).outputs[0]
    if key=='enamel':
        inv=tree.nodes.new("ShaderNodeMath")
        inv.operation='SUBTRACT'
        inv.inputs[0].default_value=1.0
        tree.links.new(mask,inv.inputs[1])
        mask=inv.outputs[0]
    rgb=tree.nodes.new("ShaderNodeCombineXYZ")
    rgb.inputs[1].default_value=1
    tree.links.new(mask,rgb.inputs[0])
    e=tree.nodes.new("ShaderNodeEmission")
    tree.links.new(rgb.outputs[0],e.inputs[0])
    tree.links.new(e.outputs[0],out.inputs['Surface'])
    mid=sum((Vector(c) for c in o.bound_box),Vector())/8
    axis=o.matrix_world.to_quaternion().to_matrix().to_4x4()
    axis.translation=o.matrix_world@mid
    cam.matrix_world=axis@Matrix.Translation((0,-1,0))@Matrix.Rotation(1.5707963268,4,'X')
    cam.data.ortho_scale=.493 if key=='enamel' else .342
    s.frame_set(380)
    bpy.context.view_layer.update()
    age=m.node_tree.nodes['S7_ageing'].outputs[0].default_value
    print('S7 audit',obname,m.name,round(age,3),flush=True)
    assert age==1.0
    if not args.dry:
        # Use the saved, scene-linear pass. Blender doesn't expose Render Result
        # pixel arrays in every headless mode, whereas an EXR is always direct.
        path=str(HERE/'tests'/f'{args.label}_{key}.exr')
        s.render.image_settings.file_format='OPEN_EXR'
        s.render.image_settings.color_depth='16'
        s.render.filepath=path
        bpy.ops.render.render(write_still=True)
        im=bpy.data.images.load(path,check_existing=False)
        s.render.image_settings.file_format='PNG'
        s.render.image_settings.color_depth='8'
        s.view_settings.view_transform='Standard'
        s.view_settings.look='None'
        im.save_render(str(HERE/'tests'/f'{args.label}_{key}.png'),scene=s)
        results[key]=coverage(im,key)
        print('S7 retained',key,results[key],flush=True)
        assert .75<results[key]['solid_fraction']<=1
    o.hide_render=True
if not args.dry:
    (HERE/'tests'/f'{args.label}_coverage.json').write_text(json.dumps(results,indent=2))
