import bpy,os
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));bpy.ops.wm.read_factory_settings(use_empty=True);C=bpy.data.collections.new("LIVING");bpy.context.scene.collection.children.link(C)
for f in ("cases","rug","chair","sofa"):
    p=os.path.join(R,"work/LIVING/parts",f+".blend")
    if not os.path.exists(p):continue
    with bpy.data.libraries.load(p,link=False) as (s,d):d.collections=[c for c in s.collections if c.startswith("LIVING")]
    for c in d.collections:C.children.link(c)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(R,"work/PROPS/standin_living.blend"));print("STANDIN",len(C.all_objects))
