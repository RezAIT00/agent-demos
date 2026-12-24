import bpy
with bpy.data.libraries.load(__import__("os").path.abspath("publish/COURT.blend")) as (a,b): b.objects=["COURT_DRIPS"]
o=b.objects[0]; bpy.context.scene.collection.objects.link(o); md=o.modifiers[0]
print("PROPS",[p.identifier for p in md.bl_rna.properties if not p.identifier.startswith("show")])
print("IDS",{i.name:i.identifier for i in md.node_group.interface.items_tree})
pr=getattr(md,"properties",None); print("P",type(pr),[p.identifier for p in pr.bl_rna.properties] if pr else None)
if pr:
    ins=getattr(pr,"inputs",None); print("INS",ins,[p.identifier for p in ins.bl_rna.properties] if ins else None)
    for p in ins.bl_rna.properties if ins else []:
        x=getattr(ins,p.identifier,None); print(p.identifier,x,[q.identifier for q in x.bl_rna.properties] if hasattr(x,"bl_rna") else "")
