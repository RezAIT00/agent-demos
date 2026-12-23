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

# Uses look.py to create exactly the same geometry and lighting as the stills.
# Two renders per finish, identical camera/frame/samples. Use second pass to
# exclude first-use shader compilation and geometry upload from the comparison.
import argparse, runpy, time, json
p = argparse.ArgumentParser()
p.add_argument('--candidate',action='store_true')
p.add_argument('--real',action='store_true')
p.add_argument('--frame',type=int,default=181)
p.add_argument('--label',default='bench')
p.add_argument('--samples',type=int,default=32)
args=p.parse_args(sys.argv[sys.argv.index('--')+1:])
sys.argv=['look.py','--','--dry','--frames',str(args.frame)]
if args.candidate: sys.argv+=['--candidate']
if args.real: sys.argv+=['--real']
data=runpy.run_path(str(HERE/'look.py'))
scene=data['s']
data['production_settings'](scene,args.samples,50)
if hasattr(scene.cycles,'denoising_use_gpu'):
    scene.cycles.denoising_use_gpu=True
scene.render.use_persistent_data=True
scene.render.image_settings.compression=15
def trial(label):
    timings=[]
    for i in range(2):
        t=time.perf_counter()
        bpy.ops.render.render()
        timings.append(round(time.perf_counter()-t,5))
    print("S7 BENCH",label,"cold/warm",timings,flush=True)
    bpy.data.images['Render Result'].save_render(str(HERE/'tests'/f'{args.label}_{label}_{args.frame:03d}.png'))
    return timings
report={'frame':args.frame,'samples':args.samples,'size':'960 x 540','full':trial('full')}
# Leave the S5 fog and other seats' shaders alone. Replace just the S7
# Principled inputs by their representative flat PBR values.
for name,(col,r,metal) in data['FINISHES'].items():
    tree=data['mat'](name).node_tree
    b=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    for sock in b.inputs:
        for link in list(sock.links):
            tree.links.remove(link)
    b.inputs['Base Color'].default_value=(*col,1)
    b.inputs['Roughness'].default_value=r
    b.inputs['Metallic'].default_value=metal
bpy.context.view_layer.update()
report['plain']=trial('plain')
report['delta_s']=round(report['full'][1]-report['plain'][1],5)
report['delta_pct']=round(100*report['delta_s']/report['plain'][1],2)
print("S7 COST",report,flush=True)
(HERE/'tests'/f'{args.label}.json').write_text(json.dumps(report,indent=2))
