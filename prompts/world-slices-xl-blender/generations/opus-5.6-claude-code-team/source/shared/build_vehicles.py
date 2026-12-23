"""Collects countries/us/assets/cars/*.blend into shared/vehicles.blend (one collection per vehicle). blender -b --python shared/build_vehicles.py -- [sheet.png]"""
import sys,os,glob,math
ROOT=r"{{FOLDER}}";sys.path[:0]=[ROOT+r"\lib",ROOT+r"\shared"]
import bpy,wscommon as ws,a4veh
ws.fresh();sc=bpy.context.scene;cs=[]
for f in sorted(glob.glob(ROOT+'/countries/us/assets/cars/*.blend')):
    n='car_'+os.path.basename(f)[:-6]
    if n=='car_minivan':   # own model since the licence check
        c=bpy.data.collections.new(n);sc.collection.children.link(c);a4veh.make(n,0,c);c.asset_mark();cs.append(c);continue
    with bpy.data.libraries.load(f) as (a,b): b.collections=[c for c in a.collections if c==n]
    c=bpy.data.collections.get(n)
    if c: sc.collection.children.link(c);c.asset_mark();cs.append(c)
ws.save('shared/vehicles.blend');print('SAVED',[c.name for c in cs])
if len(sys.argv)>sys.argv.index('--')+1:
    k=0
    for c in cs: c.hide_render=False
    for c in cs: sc.collection.children.unlink(c)
    for row in range(3):
        for i,c in enumerate(cs):
            e=bpy.data.objects.new('i',None);e.instance_type='COLLECTION';e.instance_collection=c;sc.collection.objects.link(e)
            e.location=(i*3.4,-row*9,0);e.rotation_euler=(0,0,math.radians([205,-25,90][row]))
            if row==2: e.location=((i%5)*7,-24-(i//5)*4.5,0)
    me=bpy.data.meshes.new('fl');me.from_pydata([(-90,-90,0),(90,-90,0),(90,90,0),(-90,90,0)],[],[(0,1,2,3)]);o=bpy.data.objects.new('fl',me);sc.collection.objects.link(o)
    m=bpy.data.materials.new('g');m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(.12,.115,.11,1);me.materials.append(m)
    ws.gpu(sc,48,(1920,1200));ws.look(sc,az=140,el=22,clouds=False);sc.camera=ws.camera('C',(15,-46,13),(15,-13,0),38)
    sc.render.filepath=sys.argv[-1];bpy.ops.render.render(write_still=True)
