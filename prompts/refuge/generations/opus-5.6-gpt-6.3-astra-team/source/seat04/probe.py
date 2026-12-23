import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
rc.reset()
ng=bpy.data.node_groups.new("x","GeometryNodeTree"); ng.is_modifier=True
g=G(None,tree=ng); g.sock("Geometry","OUTPUT","NodeSocketGeometry"); g.sock("Geometry","INPUT","NodeSocketGeometry"); g.sock("Growth"); g.sock("Hose",kind="NodeSocketObject"); g.sock("N",kind="NodeSocketInt")
o=bpy.data.objects.new("o",bpy.data.meshes.new("o")); bpy.context.scene.collection.objects.link(o)
md=o.modifiers.new("a","NODES"); md.node_group=ng
print([p.identifier for p in md.bl_rna.properties])
print([ (i.identifier,i.name) for i in ng.interface.items_tree])
for a in ("properties","inputs"):
    if hasattr(md,a):
        q=getattr(md,a); print(a,type(q),[x for x in dir(q) if not x.startswith("__")])
        for b in ("inputs",):
            if hasattr(q,b):
                r=getattr(q,b); print(b,type(r),dir(r)[-20:])
                for x in r.bl_rna.properties: print("  ",x.identifier,x.type)
                for i in ng.interface.items_tree:
                    if i.in_out=="INPUT" and hasattr(r,i.identifier):
                        k=getattr(r,i.identifier); print("   sock",i.name,i.identifier,type(k),[p.identifier for p in k.bl_rna.properties])
                        try: print("     path",k.path_from_id())
                        except Exception as e: print("     nopath",e)
