"""publish/SPLASH.blend : collection SPLASH_CLASH, four standing splashes at world position (S09).  args: [frames a,b,c]"""
import sys;sys.path.insert(0,'core');from common import *
import numpy as np
import splash
reset();c=coll("SPLASH_CLASH");SRC='tmp/splash/c1'
def rd(p):
    b=open(p,'rb').read();h=b.index(b'end_header\n')+11;n=[int(l.split()[-1]) for l in b[:h].decode().splitlines() if l.startswith('element')]
    v=np.frombuffer(b,'<f4',n[0]*6,h).reshape(-1,6).copy();f=np.frombuffer(b,np.dtype([('n','u1'),('i','<i4',3)]),n[1],h+n[0]*24)['i'].copy();return v,f
mat=splash.water_material()                      # no COURT here -> plain clear glass
mat.name="SPLASH_glass"
#        name        sim frame  world centre        toe direction deg  mirror scale z-scale
W=[("A_front",36,(-.275,-.14),0,1,1.0,1.0),("B_front",28,(.325,.15),180,1,1.0,1.05),("A_rear",20,(-1.44,.20),36,-1,.85,.8),("B_rear",20,(1.40,-.19),210,1,.9,.75)]
for n,fr,(cx,cy),yaw,mir,s,sz in W:
    v,f=rd(f'{SRC}/m{fr:03d}.ply');k=(v[f,2]>.0009).any(1);f=f[k];u,i=np.unique(f,return_inverse=True);v=v[u];f=i.reshape(-1,3)
    p=v[:,:3]*[mir*s,s,s*sz];q=v[:,3:]*[mir*s,s,s*sz]
    if mir<0:f=f[:,::-1]
    a=math.radians(yaw);R=np.array([[math.cos(a),-math.sin(a),0],[math.sin(a),math.cos(a),0],[0,0,1]]);p=p@R.T+[cx,cy,0];q=q@R.T
    me=bpy.data.meshes.new('SPLASH_'+n);me.vertices.add(len(p));me.vertices.foreach_set('co',p.astype(np.float32).ravel());me.loops.add(len(f)*3);me.loops.foreach_set('vertex_index',f.astype(np.int32).ravel());me.polygons.add(len(f));me.polygons.foreach_set('loop_start',np.arange(0,len(f)*3,3,dtype=np.int32));me.update(calc_edges=True);me.shade_smooth()
    at=me.attributes.new('v0','FLOAT_VECTOR','POINT');at.data.foreach_set('vector',q.astype(np.float32).ravel());me.materials.append(mat)
    o=bpy.data.objects.new('SPLASH_'+n,me);c.objects.link(o);o['wet']='none';o['water']=1
    g=bpy.data.node_groups.new('SPLASH_creep_'+n,'GeometryNodeTree');g.interface.new_socket("Geometry",in_out='INPUT',socket_type='NodeSocketGeometry');g.interface.new_socket("Geometry",in_out='OUTPUT',socket_type='NodeSocketGeometry');N,L=g.nodes.new,g.links.new
    gi,go,sp,nv,val,vm=N("NodeGroupInput"),N("NodeGroupOutput"),N("GeometryNodeSetPosition"),N("GeometryNodeInputNamedAttribute"),N("ShaderNodeValue"),N("ShaderNodeVectorMath");val.name="SEC";val.outputs[0].default_value=0;nv.data_type='FLOAT_VECTOR';nv.inputs["Name"].default_value="v0";vm.operation='SCALE'
    L(gi.outputs[0],sp.inputs[0]);L(nv.outputs[0],vm.inputs[0]);L(val.outputs[0],vm.inputs["Scale"]);L(vm.outputs[0],sp.inputs["Offset"]);L(sp.outputs[0],go.inputs[0]);o.modifiers.new('creep','NODES').node_group=g
    print('CLASH',n,len(f),p.min(0).round(2),p.max(0).round(2))
publish('SPLASH')
