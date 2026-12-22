import bpy,sys,time,numpy as np,os
sys.path.insert(0,os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),"lead"))
import common as C; C.low_priority()
N=int(sys.argv[sys.argv.index("--")+1]); tris=int(sys.argv[sys.argv.index("--")+2])
sc=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
C.use_gpu(sc); sc.render.use_persistent_data=True; sc.cycles.samples=16; sc.render.resolution_x=1080; sc.render.resolution_y=1350; sc.render.resolution_percentage=50
rng=np.random.default_rng(0)
protos=bpy.data.collections.new("protos")
for i in range(24):
    me=bpy.data.meshes.new(f"p{i}"); nt=tris; v=rng.normal(size=(nt,3)); v/=np.linalg.norm(v,axis=1,keepdims=True); v*=5; tri=(v[:,None]+rng.normal(size=(nt,3,3))*.6).reshape(-1,3)
    me.from_pydata(tri.tolist(),[],np.arange(nt*3).reshape(-1,3).tolist()); o=bpy.data.objects.new(f"p{i:02d}",me); protos.objects.link(o)
pts=bpy.data.meshes.new("pts"); pts.vertices.add(N); P=np.concatenate([rng.uniform(-2000,2000,(N,2)),np.zeros((N,1))],1).astype("f4"); pts.vertices.foreach_set("co",P.ravel())
a=pts.attributes.new("scl","FLOAT","POINT"); a.data.foreach_set("value",rng.uniform(.5,1.5,N).astype("f4"))
a=pts.attributes.new("rot","FLOAT_VECTOR","POINT"); a.data.foreach_set("vector",(rng.uniform(0,6.28,(N,3))*[0,0,1]).astype("f4").ravel())
a=pts.attributes.new("idx","INT","POINT"); a.data.foreach_set("value",rng.integers(0,24,N).astype("i4"))
ob=bpy.data.objects.new("F",pts); sc.collection.objects.link(ob)
g=bpy.data.node_groups.new("g","GeometryNodeTree"); g.interface.new_socket("Geometry",in_out="INPUT",socket_type="NodeSocketGeometry"); g.interface.new_socket("Geometry",in_out="OUTPUT",socket_type="NodeSocketGeometry")
n=g.nodes; i=n.new("NodeGroupInput"); o=n.new("NodeGroupOutput"); m2p=n.new("GeometryNodeMeshToPoints"); iop=n.new("GeometryNodeInstanceOnPoints"); ci=n.new("GeometryNodeCollectionInfo")
ci.inputs[0].default_value=protos; ci.inputs[1].default_value=True; ci.inputs[2].default_value=True
def attr(nm,t):
    q=n.new("GeometryNodeInputNamedAttribute"); q.data_type=t; q.inputs[0].default_value=nm; return q.outputs[0]
L=g.links.new; L(i.outputs[0],m2p.inputs[0]); L(m2p.outputs[0],iop.inputs["Points"]); L(ci.outputs[0],iop.inputs["Instance"]); iop.inputs["Pick Instance"].default_value=True
L(attr("idx","INT"),iop.inputs["Instance Index"]); L(attr("rot","FLOAT_VECTOR"),iop.inputs["Rotation"]); L(attr("scl","FLOAT"),iop.inputs["Scale"]); L(iop.outputs[0],o.inputs[0])
md=ob.modifiers.new("g","NODES"); md.node_group=g
cam=bpy.data.cameras.new("c"); co=bpy.data.objects.new("c",cam); sc.collection.objects.link(co); sc.camera=co; co.location=(0,-3000,900); co.rotation_euler=(1.28,0,0); cam.clip_end=1e5
l=bpy.data.lights.new("s","SUN"); l.energy=3; lo=bpy.data.objects.new("s",l); lo.rotation_euler=(.7,.3,0); sc.collection.objects.link(lo)
sc.render.filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),"work","bench.png")
import subprocess
for k in range(3):
    t=time.time(); P[:,2]+=.5; pts.vertices.foreach_set("co",P.ravel()); pts.update_tag(); t1=time.time(); bpy.context.view_layer.update(); t2=time.time(); bpy.ops.render.render(write_still=(k==2)); t3=time.time()
    print(f"N {N} tris {tris} frame {k}: set {t1-t:.2f} depsgraph {t2-t1:.2f} render {t3-t2:.2f}",flush=True)
print(subprocess.run(["nvidia-smi","--query-gpu=memory.used","--format=csv"],capture_output=True,text=True).stdout)
import ctypes
class M(ctypes.Structure): _fields_=[("cb",ctypes.c_uint32),("pf",ctypes.c_uint32)]+[(x,ctypes.c_size_t) for x in "pw w qpp qp qnp qn pfu ppfu".split()]
m=M(); m.cb=ctypes.sizeof(m); k32=ctypes.windll.kernel32; k32.K32GetProcessMemoryInfo(ctypes.c_void_p(-1),ctypes.byref(m),m.cb); print("peak RAM GB",m.pw/1e9)
