"""Test renders of the plant packs. ... -- palms|canopy|meadow|meadow2 out.png"""
import sys, os, math
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "lib")]
import numpy as np, bpy
import wscommon as ws, a3lib as A
what, outp = sys.argv[sys.argv.index("--") + 1:][:2]
cols = ws.fresh("t")
ws.gpu(bpy.context.scene, 48, (1280, 720))
ws.look(bpy.context.scene, az=285, el=14, clouds=False)
M = cols["MAIN"]
gm, n = A.material("g"); A.out(n, n("BsdfPrincipled", Base_Color=(.10, .085, .05, 1) if what != "palms" else (.42, .34, .24, 1), Roughness=.95))
me = bpy.data.meshes.new("g"); s = 400
me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)]); me.materials.append(gm)
M.objects.link(bpy.data.objects.new("g", me))
rng = np.random.default_rng(1)
def row(c, y, dx, x0):
    for i, o in enumerate(sorted(c.objects, key=lambda o: o.name)):
        q = bpy.data.objects.new("i_" + o.name, o.data) if False else o
        o.location = (x0 + i * dx, y, 0)
if what == "palms":
    L = {}
    with bpy.data.libraries.load(os.path.join(ws.ROOT, "shared/coconut_palms.blend")) as (a, b): b.collections = a.collections
    for c in b.collections:
        M.children.link(c); L[c.name] = c
    row(L["WS_PALM_COCO"], 0, 9, -22); row(L["WS_PALM_COCO_LOD"], 40, 12, 0); row(L["WS_PALM_JUCARA"], 25, 8, -34)
    cam = ws.camera("c", (-4, -24, 1.8), (0, 0, 7.5), 24)
elif what == "palmclose":
    with bpy.data.libraries.load(os.path.join(ws.ROOT, "shared/coconut_palms.blend")) as (a, b): b.collections = ["WS_PALM_COCO"]
    M.children.link(b.collections[0]); row(b.collections[0], 0, 9, -22)
    cam = ws.camera("c", (-7, -9, 9), (-4, 0, 9.5), 28)
elif what in ("canopy", "canopyclose"):
    with bpy.data.libraries.load(os.path.join(ws.ROOT, "shared/tropical_canopy.blend")) as (a, b): b.collections = ["WS_CANOPY", "WS_TROPTREE", "WS_JUNGLE_FLOOR"]
    C = {c.name: c for c in b.collections}
    k = 900
    x, y = rng.uniform(-170, 170, k), rng.uniform(0, 340, k)
    g = np.stack(np.meshgrid(np.arange(-170, 170, 13.0), np.arange(0, 330, 13.0)), -1).reshape(-1, 2) + rng.normal(0, 2.2, (26 * 27, 2))[:len(np.arange(-170, 170, 13.0)) * len(np.arange(0, 330, 13.0))]
    z = 40 * np.clip((g[:, 1] - 60) / 200, 0, 2)
    A.scatter("sc", M, C["WS_CANOPY"], np.stack([g[:, 0], g[:, 1], z], 1), rng.uniform(0, 6.28, len(g)), rng.uniform(.8, 1.2, len(g)), rng.integers(0, 6, len(g)))
    if what == "canopy":
        cam = ws.camera("c", (0, -40, 42), (0, 90, 20), 28)
    else:
        M.children.link(C["WS_TROPTREE"]); row(C["WS_TROPTREE"], -26, 9, -24); M.children.link(C["WS_JUNGLE_FLOOR"]); row(C["WS_JUNGLE_FLOOR"], -34, 5, -8)
        cam = ws.camera("c", (-2, -52, 6), (0, 0, 6.5), 28)
else:
    with bpy.data.libraries.load(os.path.join(ws.ROOT, "shared/meadow_grass.blend")) as (a, b): b.collections = a.collections
    C = {c.name: c for c in b.collections}
    def field(nm, x0, x1, dens, sc=1.0):
        k = int(dens * (x1 - x0) * 24)
        p = np.stack([rng.uniform(x0, x1, k), rng.uniform(0, 24, k), np.zeros(k)], 1)
        A.scatter("s" + nm, M, C[nm], p, rng.uniform(0, 6.28, k), rng.uniform(.75, 1.25, k) * sc, rng.integers(0, len(C[nm].objects), k))
    if what == "meadow":
        field("WS_MEADOW_SHORT", -12, -4, 1.3); field("WS_MEADOW_TALL", -4, 2, 1.6); field("WS_LUPIN", 2, 7, .9); field("WS_MEADOW_SHORT", 2, 7, .6); field("WS_MEADOW_DRY", 7, 13, 1.5); field("WS_COTTONGRASS", -12, -8, .3)
        cam = ws.camera("c", (0, -5, 2.4), (0.5, 7, .2), 22)
if what == "canopy":
    bpy.context.scene.camera = cam
    for i, (a, b, l) in enumerate([((0, -40, 42), (0, 90, 20), 28), ((-90, 60, 75), (40, 150, 25), 28), ((-2, -52, 6), (0, 0, 6.5), 28)]):
        if i == 2:
            M.children.link(C["WS_TROPTREE"]); row(C["WS_TROPTREE"], -26, 9, -24); M.children.link(C["WS_JUNGLE_FLOOR"]); row(C["WS_JUNGLE_FLOOR"], -34, 5, -8)
        bpy.context.scene.camera = ws.camera("c", a, b, l)
        bpy.context.scene.render.filepath = os.path.join(ws.ROOT, outp.replace(".png", f"{i}.png"))
        bpy.ops.render.render(write_still=True)
    sys.exit()
bpy.context.scene.camera = cam
bpy.context.scene.render.filepath = os.path.join(ws.ROOT, outp)
bpy.ops.render.render(write_still=True)
