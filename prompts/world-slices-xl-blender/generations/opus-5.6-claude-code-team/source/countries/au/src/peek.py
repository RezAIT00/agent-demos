"""quick CPU look at single poses. blender -b --python peek.py -- out.png WxH spp camx,y,z lookx,y,z lens  file:object:x,y,z:yawdeg:scale ..."""
import sys, math; sys.path[:0] = [r"{{FOLDER}}\countries\ke\src", r"{{FOLDER}}\world"]
from a5 import *; import envlib
a = sys.argv[sys.argv.index("--")+1:]; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; sc = S.collection; ws.low_priority(); by = {}
for q in a[6:]: by.setdefault(q.split(":")[0], []).append(q.split(":"))
for f, L in by.items():
    O = append(f, (), [q[1] for q in L])[1]
    for i, q in enumerate(L):
        o = bpy.data.objects.new(f"pk{i}{q[1]}", O[q[1]].data); sc.objects.link(o); o.location = [float(v) for v in q[2].split(",")]; o.rotation_euler = (0, 0, math.radians(float(q[3]))); o.scale = [float(q[4])]*3
simple("g_floor", (.36, .17, .085), .9); mb = MB(); mb.box((0, 0, -.5), (300, 300, 1)); mb.ob("g_floor", sc, [bpy.data.materials["g_floor"]])
v3 = lambda s: [float(v) for v in s.split(",")]; ws.gpu(S, int(a[2]), tuple(int(v) for v in a[1].split("x"))); S.cycles.device = "CPU"; S.render.threads_mode = "FIXED"; S.render.threads = 8; S.cycles.denoiser = "OPENIMAGEDENOISE"
envlib.use(S, az=140, el=30, sun=5.5, sky=.07, exposure=0, clouds=False); S.camera = ws.camera("SHOOT", v3(a[3]), v3(a[4]), float(a[5])); S.render.filepath = a[0]; bpy.ops.render.render(write_still=True); print("PEEK done")
