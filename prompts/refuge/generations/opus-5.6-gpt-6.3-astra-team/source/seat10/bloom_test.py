"""One headless Blender invocation per queued short turn. Paired beauty with / without bloom."""
import bpy,sys,os,time,ctypes
from pathlib import Path
here=Path(__file__).resolve().parent
sys.dont_write_bytecode=True
sys.path[:0]=[str(here),str(here.parent/'seat05')]
import render,light
from types import SimpleNamespace
from dataclasses import dataclass
start=time.monotonic()
s=bpy.context.scene
dest=here/'tests/bloom'
topic=sys.argv[-1]
opt=SimpleNamespace(preview=False,no_preview_mb=False,animated_seed=False)
w,h=(1920,1080) if topic=='water' else (960,540)
render.configure(s,opt,w,h)
light.bloom(s,strength=.105)
t=s.compositing_node_group
n=t.nodes.new('CompositorNodeOutputFile')
n.format.media_type='IMAGE'
n.format.file_format='PNG'
n.format.color_mode='RGB'
n.format.color_depth='8'
n.format.compression=10
n.file_name='base'
n.save_as_render=True
a=n.file_output_items.new('RGBA','off')
a.save_as_render=True
rl=next(nd for nd in t.nodes if nd.type=='R_LAYERS')
t.links.new(rl.outputs['Image'],n.inputs[0])
if topic=='water':jobs=[(50,'normal',64,4,0),(50,'clamp',64,2,10)]
elif topic=='macro':jobs=[(f,'open',64,2,10) for f in range(1,13)]
else:jobs=[(f,'bird',48,4,0) for f in range(600,612)]
print('LAMPS',[(o.name,o.hide_render) for o in s.objects if o.name.startswith(('WATER_','SUN_rim'))])
done=0
for f,name,ns,ind,direct in jobs:
    root=dest/(name+'_%04d'%f)
    root.mkdir(parents=True,exist_ok=True)
    on=root/'glow.png'
    if render.good(on,w,h) and any(p.name!='glow.png' and render.good(p,w,h) for p in root.glob('*.png')):continue
    if done and time.monotonic()-start>24:break
    ta=time.monotonic()
    s.frame_set(f)
    s.cycles.samples=ns
    s.cycles.sample_clamp_direct=direct
    s.cycles.sample_clamp_indirect=ind
    s.render.filepath=str(on)
    n.directory=str(root)+os.sep
    if '--dry' in sys.argv:break
    bpy.ops.render.render(write_still=True)
    print('PAIR',name,f,ns,ind,direct,'sec',round(time.monotonic()-ta,3),list(p.name for p in root.glob('*.png')),flush=True)
    assert render.good(on,w,h)
    assert any(p.name!='glow.png' and render.good(p,w,h) for p in root.glob('*.png')),list(root.rglob('*'))
    done+=1
print('Samples',done,'wall',time.monotonic()-start)
