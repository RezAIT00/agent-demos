"""Test render with the shared look.
python tools/ws.py gpu -- blender -b countries/jp/jp.blend --python tools/shoot.py -- --out countries/jp/stills/a.png
   [--cam NAME | --pos=x,y,z --look=x,y,z --lens 24]  (use the = form, coordinates can start with a minus) [--frame 200] [--res 960x540] [--spp 48] [--az 285 --el 14 --exp 0] [--keep-look]
"""
import sys, os, argparse, time
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib"))
import bpy
import wscommon as ws
p = argparse.ArgumentParser()
p.add_argument("--out", required=True)
for n in ("cam", "pos", "look"):
    p.add_argument("--" + n)
p.add_argument("--res", default="960x540")
for n, d in (("lens", 24.), ("az", 285.), ("el", 14.), ("exp", 0.), ("frame", 1.), ("spp", 48.)):
    p.add_argument("--" + n, type=float, default=d)
p.add_argument("--keep-look", action="store_true")
a = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
ws.low_priority()
sc = bpy.context.scene
ws.gpu(sc, int(a.spp), tuple(int(v) for v in a.res.split("x")))
if not a.keep_look:
    ws.look(sc, az=a.az, el=a.el, exposure=a.exp)
sc.frame_set(int(a.frame))
sc.camera = bpy.data.objects[a.cam] if a.cam else ws.camera("SHOOT", *[[float(v) for v in s.split(",")] for s in (a.pos, a.look)], a.lens)
sc.render.filepath = a.out if os.path.isabs(a.out) else os.path.join(ws.ROOT, a.out)
t = time.time()
bpy.ops.render.render(write_still=True)
print(f"SHOT {sc.render.filepath} {time.time() - t:.1f}s", flush=True)
