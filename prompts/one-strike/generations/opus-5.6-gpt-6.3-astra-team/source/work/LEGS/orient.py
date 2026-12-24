import sys; sys.path[:0]=['core']
from common import *
import numpy as np
s=reset(); c=append_collection('publish/MASK.blend','MASK_B_HALF'); obs=[o for o in c.all_objects if o.type=='MESH']; e=bpy.data.objects.new('E',None); s.collection.objects.link(e)
for o in c.all_objects:
    if not o.parent: o.parent=e
    print(o.name,o.type,[round(x,3) for x in o.dimensions],len(o.data.vertices) if o.type=='MESH' else '')
setup_render(w=480,h=360,spp=24); night_studio((0,0,.05),.35)
m=bpy.data.materials.new('w'); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value=(.005,.006,.008,1); b.inputs['Roughness'].default_value=.05
bpy.ops.mesh.primitive_plane_add(size=4); bpy.context.object.data.materials.append(m)
area("K",(.5,-.5,.35),(0,0,.04),.3,3,(1,.6,.3))
camera((-.04,-.50,.075),(0,0,.055),30)
R=[(-25,0,0),(-35,30,10),(-35,-30,-10),(-40,65,15),(-40,-65,-15),(-70,0,0),(-60,40,20),(-15,80,0)]
if args(): R=json.loads(args()[0])
for i,r in enumerate(R):
    q=Euler([math.radians(x) for x in r]).to_quaternion(); M=q.to_matrix()
    lo=1e9
    for o in obs:
        co=np.empty(len(o.data.vertices)*3,'f'); o.data.vertices.foreach_get('co',co); W=np.array(M)@np.array(o.matrix_local)[:3,:3]; lo=min(lo,(co.reshape(-1,3)@W.T)[:,2].min()+(M@Vector(o.matrix_local.translation)).z)
    e.rotation_mode='QUATERNION'; e.rotation_quaternion=q; e.location=(0,0,-.03-lo); print('ORI',i,r,'centre z',round(-.03-lo,4)); render(f'stills/LEGS/ori_{i}.png')
