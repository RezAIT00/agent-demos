import sys, os, math
sys.path.insert(0, r"{{FOLDER}}\lib")
import bpy, numpy as np
import wscommon as ws, wedge as wd
ws.fresh()
sc = bpy.context.scene
cols = [(.13,.3,.1),(.62,.47,.27),(.12,.16,.13),(.05,.25,.12),(.5,.2,.1),(.3,.33,.15),(.5,.17,.06),(.5,.37,.12)]
for k, cc in enumerate(ws.CODES):
    c = bpy.data.collections.new("W_" + cc)
    m = wd._stub().copy(); m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*cols[k], 1)
    def h(x, y, k=k):
        w = np.clip((ws.HALF - np.abs(np.arctan2(x, y))) * y / 60, 0, 1)
        z = 3 + 14 * w * wd.fbm(x / 160, y / 160, 6, k)
        if k == 0: z = z + w * 330 * np.clip(1 - np.hypot(x, y - 930) / 260, 0, 1) ** 1.5
        if k == 1: z = np.maximum(z, 139 - 1.21 * np.maximum(np.abs(x + 60), np.abs(y - 900)))
        if k == 4: z = z - w * 110 * wd.smooth(60, 20, np.abs(x - 40 * np.sin(y / 90)))
        return z
    wd.build_wedge(cc, h, r=wd.axis(60, 1200, 6), u=wd.axis(-1, 1, 1/100), coll=c, mats=dict(terrain=m), seed=k, face_rows=50)
    e = bpy.data.objects.new("RIG_" + cc, None); e.instance_type = "COLLECTION"; e.instance_collection = c; sc.collection.objects.link(e)
ws.gpu(sc, 32, (960, 540)); ws.look(sc, az=250, el=float(os.environ.get("EL","16")), sun=float(os.environ.get("SUN","4.2")), sky=float(os.environ.get("SKY",".32")))
s = bpy.data.lights.new("core", "POINT"); s.energy = 6e7; s.color = (1, .5, .2); s.shadow_soft_size = 45
o = bpy.data.objects.new("core", s); sc.collection.objects.link(o)
out = sys.argv[sys.argv.index("--") + 1]
for name, gap, fold, pos, look, lens, corez in [("whole", 0, 0, (0, -2700, 1250), (0, 0, -120), 32, -250), ("apart", 150, 0, (0, -2700, 1250), (0, 0, -120), 32, -250),
        ("fold50", 150, 50, (0, -900, 250), (0, 500, -250), 16, -350), ("fold90", 150, 90, (0, -500, -150), (0, 700, -620), 14, -600)]:
    if out != "all" and out != name: continue
    for cc in ws.CODES: bpy.data.objects["RIG_" + cc].matrix_world = ws.wedge_matrix(cc, gap, math.radians(fold))
    o.location = (0, 0, corez)
    sc.camera = ws.camera("C", pos, look, lens)
    sc.render.filepath = os.path.join(ws.ROOT, "world", f"stub_{name}{os.environ.get('TAG','')}.png")
    bpy.ops.render.render(write_still=True)
g = [ws.gate(c, s) for c in ws.CODES for s in ("in", "out")]
W = [(ws.wedge_matrix(ws.CODES[i // 2], ws.GAP) @ p, (ws.wedge_matrix(ws.CODES[i // 2], ws.GAP).to_3x3() @ v)) for i, (p, v) in enumerate(g)]
for i in range(8):
    a, b = W[2 * i + 1], W[(2 * i + 2) % 16]
    print("GATE", ws.CODES[i], "->", ws.CODES[(i + 1) % 8], [round(v, 1) for v in a[0]], [round(v, 1) for v in b[0]], "dir", [round(v, 2) for v in a[1]], [round(v, 2) for v in b[1]])
