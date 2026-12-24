"""real armour close-ups.  -- SAM view[,view] tag frames   views: loc;target;lens;fstop"""
import sys; sys.path.insert(0,'core')
from common import *
import wet,time
a=args(); sam=a[0]; tag=a[2]; frames=[int(x) for x in a[3].split(',')]; W=float(a[4]) if len(a)>4 else 1
V={'chest':((-.05,-.75,1.30),(-.62,-.02,1.12),70,5.6),'sode':((-.95,-1.1,1.45),(-.80,-.1,1.20),85,5.6),'skirt':((-.2,-1.2,.75),(-.75,0,.72),70,5.6),'full':((.4,-3.0,1.3),(-.5,0,1.0),40,4)}
for v in a[1].split(','):
    s=reset(); c=append_collection(f'publish/{sam}.blend',sam); l,t,le,fs=V[v]; sg=-1 if sam[4]=='B' else 1
    l=(l[0]*sg,l[1],l[2]); t=(t[0]*sg,t[1],t[2]); cam=camera(l,t,le,fs); s.frame_end=72; night_studio(t,.6 if v!='full' else 1.2)
    ground=bpy.ops.mesh.primitive_plane_add(size=20); g=bpy.context.object; m=bpy.data.materials.new('floor'); m.use_nodes=True; m.node_tree.nodes[0].inputs['Roughness'].default_value=.08; m.node_tree.nodes[0].inputs['Base Color'].default_value=(.01,.012,.014,1); g.data.materials.append(m)
    setup_render(s,960,540,48); t0=time.time()
    if W: wet.apply(c,camera=cam,slow=8,frames=72,tag=f'arm_{v}')
    print('APPLY',time.time()-t0)
    for f in frames: s.frame_set(f); t0=time.time(); render(f'stills/WET/{tag}_{sam}_{v}_{f:03d}.png'); print('RENDER',v,time.time()-t0)
