"""Line-up still: blender -b <people.blend> --python sheet.py -- out=..png acts=stand,walk lod=0 ids=a,b frame=20 res=1600x700 per=10 view=front"""
import bpy, sys, os, math
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H)); sys.path.insert(0, os.path.join(ROOT, "lib"))
import wscommon as ws
a = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]); sc = bpy.context.scene; ws.low_priority()
lod = a.get("lod", "0"); ids = a["ids"].split(",") if a.get("ids") else sorted({c.name[4:].rsplit("_", 2)[0] for c in bpy.data.collections if c.name.startswith("PPL_")})
acts = a.get("acts", "stand").split(","); per = int(a.get("per", 10)); items = [(i, t) for i in ids for t in acts if bpy.data.collections.get(f"PPL_{i}_{t}_L{lod}")]
if a.get("phases"): items = [(i, t, p) for i, t in items for p in range(int(a["phases"])) if f"ppl_{i}_{t}_{p}_L{lod}" in bpy.data.objects]
turn = dict(front=180, back=0, side=90, quarter=215)[a.get("view", "quarter")]; dx = float(a.get("dx", 1.0)); rows = -(-len(items) // per)
for k, it in enumerate(items):
    src = bpy.data.objects[f"ppl_{it[0]}_{it[1]}_{it[2] if len(it) > 2 else 0}_L{lod}"]; o = src.copy(); sc.collection.objects.link(o)
    o.location = ((k % per - (min(per, len(items)) - 1) / 2) * dx, 0, -(k // per) * 2.3); o.rotation_euler[2] = math.radians(turn)
    me = bpy.data.meshes.new("f"); z = o.location.z; x = o.location.x; me.from_pydata([(x - dx / 2, -1, z), (x + dx / 2, -1, z), (x + dx / 2, 1, z), (x - dx / 2, 1, z)], [], [(0, 1, 2, 3)]); f = bpy.data.objects.new("f", me); sc.collection.objects.link(f)
res = tuple(int(v) for v in a.get("res", "1600x700").split("x")); ws.gpu(sc, int(a.get("spp", 32)), res); ws.look(sc, az=float(a.get("az", 215)), el=28, sun=4.5, sky=.12, clouds=False)
sc.cycles.device = 'CPU' if a.get('dev') == 'cpu' else sc.cycles.device
h = rows * 2.3 + .2; w = min(per, len(items)) * dx + .2; cam = ws.camera("S", (0, -14, h / 2 - (rows - 1) * 2.3 - .1 + 1.2), (0, 0, h / 2 - (rows - 1) * 2.3 - .1), 80)
cam.data.sensor_width = 36; cam.data.type = "ORTHO"; cam.data.ortho_scale = max(w, h * res[0] / res[1]); sc.camera = cam; sc.frame_set(int(a.get("frame", 20))); sc.render.filepath = os.path.join(ROOT, a["out"]); bpy.ops.render.render(write_still=True); print("SHEET", items)
