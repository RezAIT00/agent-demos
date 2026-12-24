import sys; sys.path[:0] = ['core', 'work/COURT']
from common import *; import look, time
V = {"wide": ((0, -9, 1.5), (0, 0, 1.5), 35, "S01"), "gate": ((-1.5, 2, 1.7), (0, 17, 4.2), 28, "S01"), "low": ((.2, -2.2, .16), (-.8, 3, .35), 35, "S05"), "floor": ((-.6, -2.4, 1.3), (0, .2, 0), 40, "S01"),
     "toro": ((-3.4, .4, 1.3), (-5.7, 2.6, 1.2), 45, "S01"), "back": ((-2, 3.5, 1.4), (-4, -18, 1.8), 30, "S09"), "side": ((3.5, 1, 1.4), (-12, 8, 1.6), 30, "S09"), "bell": ((-1.5, -.46, 1.4), (14, 3.4, 1.7), 46, "S01"), "roofs": ((0, -8.4, .4), (0, 17, 6.5), 32, "S01"), "pole": ((-6.2, 2.4, 2.2), (-9.1, 5.6, 3.6), 60, "S09"), "near": ((-2.3, -3.45, .13), (-1.2, -1.2, .02), 28, "S10"), "lamp": ((0, 12, 2.4), (0, 17, 3.2), 50, "S01"), "roof": ((-6, -3, 1.6), (1, 20, 8), 28, "S01")}
a = args(); tag = a[0]; near = "--near" in a; names = [x for x in a[1:] if not x.startswith("--")]; spp = 40
reset(); append_collection("publish/COURT.blend", "COURT"); s = setup_render(w=960, h=540, spp=spp)
if near:
    append_collection("publish/COURT.blend", "COURT_NEAR").hide_render = False
for n in names:
    loc, tg, lens, shot = V[n]
    if s.camera: bpy.data.objects.remove(s.camera)
    camera(loc, tg, lens); s.frame_set(20); look.apply(s, shot); t = time.time(); render(f"stills/COURT/{tag}_{n}.png"); print("TIME", n, round(time.time() - t, 1))
