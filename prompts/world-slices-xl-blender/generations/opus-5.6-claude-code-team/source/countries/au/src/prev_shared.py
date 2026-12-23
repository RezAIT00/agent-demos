import sys, os; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
kind, out = sys.argv[-2:]; ws.fresh(); sc = bpy.context.scene
if kind == "boats":
    g = mat("sea"); g.out(g.bsdf((.02, .05, .06), .08, normal=g.bump(g.noise(g.pos(), .8, 6, .6), .25)))
    mesh("gr", [(-900, -900, 0), (900, -900, 0), (900, 900, 0), (-900, 900, 0)], [(0, 1, 2, 3)], sc.collection, [g.id])
    N = ["boat_sloop", "boat_lugger", "boat_speed", "boat_cruiser", "boat_fisher_blue", "boat_trawler", "boat_skiff", "boat_rowing_green", "boat_rowing_wood", "boat_express", "boat_superyacht"]
    for i, n in enumerate(N): inst("i" + n, libcoll("shared/boats.blend", n), sc.collection, ((i % 4)*17 - 25, (i // 4)*15 + (8 if n == "boat_superyacht" else 0), 0), (0, 0, math.radians(70)))
    ws.look(sc, az=230, el=24); sc.camera = ws.camera("CAMX", (0, -34, 13), (0, 8, 1), 30)
else:
    P0 = ["gull", "egret", "crow", "eagle", "vulture", "macaw", "cockatoo"]
    for i, n in enumerate(P0):
        c = libcoll("shared/birds.blend", "pose_" + n); obs = sorted(c.objects, key=lambda o: o.name)
        for j, k in enumerate((0, 2, 4, 6, 8, 10, 12)):
            o = bpy.data.objects.new(f"b{i}{j}", obs[k].data); sc.collection.objects.link(o); o.location = (j*1.25 - 3.75, 0, 3.6 - i*1.1); o.rotation_euler = (0, 0, math.radians(35))
    inst("fl", libcoll("shared/birds.blend", "FLOCK_GULLS"), sc.collection, (0, 60, -20)); sc.frame_set(200)
    ws.look(sc, az=230, el=30, sky=.15, clouds=False); sc.camera = ws.camera("CAMX", (0, -14, 3.2), (0, 0, .4), 45)
ws.gpu(sc, 40, (1600, 900)); sc.render.filepath = P(out); bpy.ops.render.render(write_still=True)
