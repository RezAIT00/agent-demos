import sys,os,math
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));sys.path[:0]=[R+'/lib',R+'/shared']
import bpy,numpy as np,wscommon as ws,a2lib as A,a4traffic as TR,a4night as NT
night=float(sys.argv[-1]);cols=ws.fresh('xx') if 0 else None;ws.fresh();sc=bpy.context.scene;c=bpy.data.collections.new('T');sc.collection.children.link(c);o=NT.setup('xx',c);o['night']=night
C=A.linkcol('shared/traffic.blend',['TRAFFIC_IN_120','TRAFFIC_US_120_LITE','TRAFFIC_CITY_120','TRAFFIC_AFRICA_120'])
for i,k in enumerate(C):
    for j in(0,1): e=bpy.data.objects.new('e',None);e.instance_type='COLLECTION';e.instance_collection=C[k];c.objects.link(e);e.location=(i*11,j*120,0)
t=np.linspace(0,1,40);L=np.stack([50+18*np.sin(t*5),-50+t*200,0*t+.02],1);TR.road(L,c,'IN',n=22,speed=11,joined=True,ends='loop',night='xx',name='lp');[print('JOINED',o.name,len(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons)) for o in c.objects if o.name.startswith('lp') and o.type=='MESH']
sc.frame_set(100);dg=bpy.context.evaluated_depsgraph_get()
def pos(f): sc.frame_set(int(f),subframe=f-int(f));dg=bpy.context.evaluated_depsgraph_get();return np.array([list(i.matrix_world.translation) for i in dg.object_instances if i.is_instance and i.object.type=='MESH'])
a,b,d=pos(500),pos(500.5),pos(501);s1=np.linalg.norm(b-a,axis=1);s2=np.linalg.norm(d-b,axis=1);print('MOVE n',len(a),'moving',(s1>.01).sum(),'step median',np.median(s1[s1>.01]).round(3),'max',s1.max().round(2),'half steps equal',np.abs(s1-s2)[s1<2].max().round(3))
me=bpy.data.meshes.new('fl');me.from_pydata([(-99,-199,0),(299,-199,0),(299,399,0),(-99,399,0)],[],[(0,1,2,3)]);o=bpy.data.objects.new('fl',me);sc.collection.objects.link(o);m=bpy.data.materials.new('g');m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(.16,.13,.09,1);me.materials.append(m)
sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=16;sc.cycles.use_denoising=True;sc.render.resolution_x,sc.render.resolution_y=1300,620;ws.look(sc,az=230,el=28,sun=4*(1-night)+.05,sky=.12*(1-night)+.01,clouds=False);cam=ws.camera('C',(30,-48,9),(46,10,0),26);cam.data.clip_end=900;sc.camera=cam;sc.render.filepath=R+f'/countries/us/cache/trf{int(night)}.png';bpy.ops.render.render(write_still=True)
