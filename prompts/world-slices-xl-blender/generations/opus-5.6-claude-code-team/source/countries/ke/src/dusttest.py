"""quick look at new herd dust in the finished file: blender -b ke.blend --python dusttest.py -- WxH spp frames(comma) variant ...
variant = name | name:col=r,g,b;g=..;low=d,h,w;tall=d,h,w     'old' = what the file has. film camera and film sun, processor only -> stills/dust_<name>_<frame>.png"""
import sys, os, re, json, math, time; R = r"{{FOLDER}}"; sys.path[:0] = [R + "/countries/ke/src", R + "/world", R + "/lib"]; sys.path.append(R + "/shared")
import bpy, numpy as np, wscommon as ws, envlib; from mathutils import Quaternion, Vector
from kit import *; import importlib, fx, base as B
G = B.load_geo("ke"); Z = lambda x, y: np.asarray(G.height(np.asarray(x, float), np.asarray(y, float)))
exec(re.search(r"at, L = loop_course\(.*?\]\)", open(R + "/countries/ke/build.py", encoding="utf8").read()).group(0)); zf = lambda x, y: np.maximum(Z(x, y), G.WZ) + .05
dry = lambda x, y: (Z(x, y) - G.WZ - .1)/.8
hl = np.stack([*at(np.linspace(8, 330, 60)).T, np.zeros(60)], 1); hl[:, 2] = zf(hl[:, 0], hl[:, 1])
a = sys.argv[sys.argv.index("--")+1:]; wh, spp, fr = a[0], int(a[1]), [int(v) for v in a[2].split(",")]; ws.low_priority(); sc = bpy.context.scene; ws.gpu(sc, spp, tuple(int(v) for v in wh.split("x"))); c = sc.cycles; c.device = "CPU"; sc.render.threads_mode = "FIXED"; sc.render.threads = 6; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_use_gpu = False; c.transparent_max_bounces = 24; sc.render.use_persistent_data = True
for q in bpy.data.collections:
    if q.library is None and q.name == "ke_FAR": q.hide_render = True
old = [o for o in bpy.data.objects if o.name.startswith("ke_dust_herd")]; NEAR_ = bpy.data.collections["ke_NEAR"]; V = {"old": old}
print("OLD", [(o.name, len(o.data.polygons)) for o in old])
for s in a[3:]:
    n, _, kv = s.partition(":")
    if n == "old": continue
    kw = {k: (tuple(float(x) for x in v.split(",")) if "," in v else float(v)) for k, v in (q.split("=") for q in kv.split(";") if q)}; V[n] = fx.herd_dust(f"t{n}_a", NEAR_, hl[:27], zf, lambda x, y: camdist("ke", x, y), dry, **kw) + fx.herd_dust(f"t{n}_b", NEAR_, hl[36:], zf, lambda x, y: camdist("ke", x, y), dry, seed=3, **kw); print("NEW", n, kw, [len(o.data.polygons) for o in V[n]], "top", [round(max(v.co.z for v in o.data.vertices) - min(v.co.z for v in o.data.vertices), 1) for o in V[n]], flush=True)
FL = json.load(open(R + "/flight/flight_scene.json"))
for f in fr:
    e = FL[f-1]; w = e["wedges"][7]; q_ = Quaternion(w[3:7]); qi = q_.inverted(); cc = e["cam"]; cam = ws.camera("SHOOT", (0, 0, 0), (0, 1, 0), cc[7]); M = (qi @ Quaternion(cc[3:7])).to_matrix().to_4x4(); M.translation = qi @ (Vector(cc[:3]) - Vector(w[:3])); cam.matrix_world = M; sc.camera = cam
    envlib.use(sc, az=(e["sun_az"] + math.degrees(2*math.atan2(q_.z, q_.w))) % 360, el=e["sun_el"], sun=5.5, sky=.07, exposure=0., clouds=False); sc.frame_set(f)
    for n, obs in V.items():
        if n == "old" and "old" not in a[3:]: continue
        for m, ob in V.items():
            for o in ob: o.hide_render = m != n
        t = time.time(); sc.render.filepath = f"{R}/countries/ke/stills/dust_{n}_{f}.png"; bpy.ops.render.render(write_still=True); print(f"DUST {n} f{f} {time.time()-t:.0f}s", flush=True)
