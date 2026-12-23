"""Re-render only the identification stamp in a disposable copy of master_B."""
import bpy,sys,time,os,json
from types import SimpleNamespace as NS
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
root=here.parent
assert Path(bpy.data.filepath).resolve()==here/'mine_B.blend'
sys.path[:0]=[str(root/'seat10'),str(root/'common')]
import render
sys.path.insert(0,str(root/'seat10/out/wide'))
opt=NS(preview=False,threshold=None,animated_seed=False,bloom=.105,compare_seeds=False)
s=bpy.context.scene
render.configure(s,opt,1920,1080)
s.cycles.samples=32
s.cycles.sample_clamp_direct=0
r=s.render
r.use_border=r.use_crop_to_border=True
# Preserve bloom from the intact plate. The two renders differ only in the paint depth mask.
render.beauty_pass(s,opt)
folder=here/'mine'
folder.mkdir(exist_ok=True)
ob=bpy.data.objects['SHOULDER_Mine_ID']
def point(x,z,y=0):return ob.matrix_world @ Vector((x*.001,y*.001,z*.001))
# Label-local position of the small chip overlapping the cross stroke.
centre=point(37.8,.3,.43)
print('MINE',centre,ob.matrix_world,flush=True)
tree=bpy.data.materials['M_enamel_white'].node_tree
damage=next(n for n in tree.nodes if n.label=='Armour corrosion')
depth=damage.outputs['Depth']
targets=[l.to_socket for l in depth.links]
assert targets
dist=tree.nodes.new('ShaderNodeVectorMath')
dist.operation='DISTANCE'
tree.links.new(damage.inputs['Position'].links[0].from_socket,dist.inputs[0])
dist.inputs[1].default_value=centre
mask=tree.nodes.new('ShaderNodeMapRange')
mask.interpolation_type='SMOOTHSTEP'
tree.links.new(dist.outputs['Value'],mask.inputs[0])
for i,v in enumerate([.0125,.0175,1.,0.]):mask.inputs[i+1].default_value=v
offset=tree.nodes.new('ShaderNodeMath')
offset.operation='MULTIPLY_ADD'
tree.links.new(mask.outputs[0],offset.inputs[0])
switch=offset.inputs[1]
tree.links.new(depth,offset.inputs[2])
for t in targets:tree.links.new(offset.outputs[0],t)
def proj(p):
    a=world_to_camera_view(s,s.camera,p)
    return (a.x*1920,1080*(1-a.y))
args=sys.argv[sys.argv.index('--')+1:]
frames=[int(v) for v in args[0].split(',')]
start=time.time()
limit=float(args[1]) if len(args)>1 else 45
for n,f in enumerate(frames):
    if time.strftime('%H:%M:%S')>='15:13:48' or (n and time.time()-start>limit):break
    s.frame_set(f)
    x,y=proj(centre)
    x0=max(0,min(1920-96,int(x)-48))
    y0=max(0,min(1080-80,int(y)-40))
    r.border_min_x=(x0+.08)/1920;r.border_max_x=min(1.,(x0+96+.08)/1920)
    r.border_min_y=(1080-y0-80+.08)/1080;r.border_max_y=(1080-y0+.08)/1080
    meta=dict(f=f,center=[x,y],ex=proj(point(47.8,.3,.43)),ez=proj(point(37.8,10.3,.43)),left=proj(point(-74,0)),origin=(x0,y0))
    print('REGION',meta,flush=True)
    t=time.time()
    for key,amount in [('a',0.),('b',-.24)]:
        switch.default_value=amount
        r.filepath=str(folder/f'{f:04d}{key}.png')
        bpy.ops.render.render(write_still=True)
        if not render.good(r.filepath,96,80):raise ValueError('bad region '+r.filepath)
        print('CROP',f,key,round(time.time()-t,3),flush=True)
    (folder/f'{f:04d}.json').write_text(json.dumps(meta))
print('MINE DONE',time.time()-start,flush=True)
