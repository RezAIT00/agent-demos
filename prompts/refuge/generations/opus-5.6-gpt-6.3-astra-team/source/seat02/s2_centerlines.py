import sys; sys.path.insert(0, r"{{FOLDER}}/common")
import refuge_common as rc, bpy, json
rc.reset(); out={}
for n,p in (("main",rc.HOSE_MAIN),("orange",rc.HOSE_ORANGE),("cable",rc.CABLE_BLACK)):
    o=rc.tube(n,p,0.0); o.data.resolution_u=64; o.data.bevel_depth=0
    dg=bpy.context.evaluated_depsgraph_get(); me=o.evaluated_get(dg).to_mesh()
    out[n]=[tuple(v.co) for v in me.vertices]
json.dump(out,open(r"{{FOLDER}}/seat02/centerlines.json","w"))
