"""tools/shoot.py with the real sky, cloud sea and sun. Same arguments, plus --no-clouds and --sun/--sky.
python tools/ws.py gpu -- blender -b countries/jp/jp.blend --python world/shoot_env.py -- --out countries/jp/stills/a.png --pos=.. --look=.."""
import sys, os, argparse, time
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(os.path.dirname(H), "lib")]
import bpy, wscommon as ws, envlib
p = argparse.ArgumentParser()
p.add_argument("--out", required=True)
for n in ("cam", "pos", "look"): p.add_argument("--" + n)
p.add_argument("--res", default="960x540")
for n, d in (("lens", 24.), ("az", 285.), ("el", 14.), ("exp", 0.), ("frame", 1.), ("spp", 48.), ("sun", 5.5), ("sky", .07), ("step", 5.)):
    p.add_argument("--" + n, type=float, default=d)
p.add_argument("--no-clouds", action="store_true"); p.add_argument("--set", default="")
a = p.parse_args(sys.argv[sys.argv.index("--") + 1:])
ws.low_priority(); sc = bpy.context.scene
ws.gpu(sc, int(a.spp), tuple(int(v) for v in a.res.split("x")))
for kv in filter(None, os.environ.get("ENV", "").split(";")): setattr(envlib, kv.split("=")[0], float(kv.split("=")[1]))
envlib.use(sc, az=a.az, el=a.el, sun=a.sun, sky=a.sky, exposure=a.exp, clouds=not a.no_clouds)
sc.cycles.volume_step_rate = a.step
for kv in filter(None, a.set.split(";")):                     # --set "WS_CLOUD_COLOR=1.2,1,.8;WS_CIRRUS_AMOUNT=.5" for look tests
    k, v = kv.split("="); v = [float(x) for x in v.split(",")]
    for nt in [m.node_tree for m in bpy.data.materials if m.node_tree] + [w.node_tree for w in bpy.data.worlds if w.node_tree]:
        n = nt.nodes.get(k)
        if n: n.outputs[0].default_value = v[0] if len(v) == 1 else (*v, 1)
sc.frame_set(int(a.frame))
sc.camera = bpy.data.objects[a.cam] if a.cam else ws.camera("SHOOT", *[[float(v) for v in s.split(",")] for s in (a.pos, a.look)], a.lens)
sc.render.filepath = a.out if os.path.isabs(a.out) else os.path.join(ws.ROOT, a.out)
t = time.time(); bpy.ops.render.render(write_still=True)
print(f"SHOT {sc.render.filepath} {time.time() - t:.1f}s", flush=True)
