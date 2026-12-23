"""contact sheet of a folder of GLBs. -- folder out.png [part k of n]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from a5 import *
a = sys.argv[sys.argv.index("--")+1:]; folder, out = a[0], a[1]; ws.fresh(); sc = bpy.context.scene
bpy.context.preferences.filepaths.use_scripts_auto_execute = False
fs = sorted(f for f in os.listdir(folder) if f.endswith(".glb")); only = a[2].split(",") if len(a) > 2 else None
if only: fs = [f for f in fs if f[:7] in only]
C, row = 4, 0; x = y = 0
g = simple("g", (.3, .25, .18), .9)
for i, f in enumerate(fs):
    before = set(bpy.data.objects); acts0 = set(bpy.data.actions)
    try: bpy.ops.import_scene.gltf(filepath=os.path.join(folder, f))
    except Exception as e: print("FAIL", f, str(e)[:100]); continue
    new = [o for o in bpy.data.objects if o not in before]; bpy.context.window.scene = sc
    for o in new:
        if o.name not in sc.objects: sc.collection.objects.link(o)
    sc.frame_set(5)
    dg = bpy.context.evaluated_depsgraph_get(); lo, hi = np.full(3, 1e9), np.full(3, -1e9); nt = 0
    for o in new:
        if o.type != "MESH": continue
        e = o.evaluated_get(dg); me = e.to_mesh(); n = len(me.vertices)
        if not n: continue
        v = np.empty(n*3); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3) @ np.array(e.matrix_world)[:3, :3].T + np.array(e.matrix_world)[:3, 3]
        lo, hi = np.minimum(lo, np.percentile(v, .2, axis=0)), np.maximum(hi, np.percentile(v, 99.8, axis=0)); nt += tris(o.data)
    acts = [x.name for x in bpy.data.actions if x not in acts0]
    arm = [o for o in new if o.type == "ARMATURE"]
    s = 3.2 / max(hi - lo); r = bpy.data.objects.new("root%d" % i, None); sc.collection.objects.link(r)
    for o in new:
        if o.parent is None: o.parent = r
    cx, cy = (i % C) * 4.2, -(i // C) * 4.2; r.scale = (s,)*3; r.location = (cx - s*(lo+hi)[0]/2, cy - s*(lo+hi)[1]/2, -s*lo[2])
    print("MODEL", i, f, "tris", nt, "size", np.round(hi-lo, 2), "bones", [len(q.data.bones) for q in arm], "acts", len(acts), [x[:30] for x in acts][:22], flush=True)
    for x in list(bpy.data.actions): 
        if False: bpy.data.actions.remove(x)
R = (len(fs)+C-1)//C
mesh("gr", [(-60, -90, 0), (90, -90, 0), (90, 60, 0), (-60, 60, 0)], [(0, 1, 2, 3)], sc.collection, [g])
ws.gpu(sc, 24, (1600, 400*R)); ws.look(sc, az=230, el=38, sky=.2, clouds=False)
cx, cy = (C-1)*2.1, -(R-1)*2.1; cam = ws.camera("SHEETCAM", (cx, cy-28, 26), (cx, cy, .6), 50); sc.collection.objects.link(cam) if cam.name not in sc.objects else None; cam.data.type = "ORTHO"; cam.data.ortho_scale = 4.4*C
sc.render.filepath = P(out); sc.camera = cam; print("CAM", sc.camera, bpy.context.scene, sc, [s.name for s in bpy.data.scenes]); bpy.ops.render.render(write_still=True, scene=sc.name)
