"""Where does the lens see the open back and end of the snow banks of Main Street (|x| 5.12, no house behind)?   python tools/bl.py --label 05bank assets/05/tools/bankseen05.py -- SH050,SH060
Every 4th frame. Only the camera moves (scene of its own); rays run in the built scene as it stands at its middle frame. For each piece: frames, longest visible line in pixels at 1920 wide, height of 15 cm there in pixels."""
import sys
import bpy
import numpy as np
from mathutils import Vector
from core import assets

STEP = int(sys.argv[2]) if len(sys.argv) > 2 else 4            # with a second argument every frame is listed as well
LINES = dict(west_back=[(-5.10, y) for y in np.arange(-34.1, -22.9, 0.35)], west_end=[(-x, -22.93) for x in np.linspace(4.45, 5.10, 6)],
             east_back=[(5.10, y) for y in np.arange(-25.8, -22.9, 0.25)], east_end=[(x, -22.93) for x in np.linspace(4.45, 5.10, 6)])


def look(shot):
    bpy.ops.wm.open_mainfile(filepath=str(assets.ROOT / "build" / "shots" / f"{shot}.blend"), load_ui=False)
    main = bpy.context.scene
    bank = main.objects.get("ENV_mainstreet_banks")
    if bank is None or bank.hide_render:
        print(f"[film] {shot}: no banks in this shot")
        return
    V = np.empty(len(bank.data.vertices) * 3, "f")
    bank.data.vertices.foreach_get("co", V)
    V = V.reshape(-1, 3)
    pts = {}
    for n, line in LINES.items():
        pts[n] = []
        for x, y in line:
            d = np.hypot(V[:, 0] - x, V[:, 1] - y)
            near = V[d < 0.16]
            if len(near):
                pts[n].append(bank.matrix_world @ Vector((x, y, float(near[:, 2].max()) + 0.012)))
    main.frame_set((main.frame_start + main.frame_end) // 2)
    cam, sc = main.camera, bpy.data.scenes.new("only_camera")
    o = cam
    while o:
        sc.collection.objects.link(o)
        o = o.parent
    sc.camera = cam
    asp, out, dg = main.render.resolution_x / main.render.resolution_y, {n: [] for n in LINES}, main.view_layers[0].depsgraph
    for f in range(main.frame_start, main.frame_end + 1, STEP):
        sc.frame_set(f)
        c = cam.evaluated_get(sc.view_layers[0].depsgraph)
        M, k = c.matrix_world.copy(), c.data.lens / c.data.sensor_width * 2
        I, eye = M.inverted(), M.translation.copy()
        for n, P in pts.items():
            got = []
            for p in P:
                q = I @ p
                if q.z > -0.3:
                    continue
                x, y = q.x / -q.z * k, q.y / -q.z * k * asp
                if abs(x) > 1 or abs(y) > 1:
                    continue
                d = p - eye
                hit, loc, *_ = main.ray_cast(dg, eye, d.normalized(), distance=d.length - 0.10)
                if not hit:
                    got.append(((x + 1) * 960, (1 - y) * 960 / asp, 0.15 / -q.z * k * 960))
            if len(got) > 1:
                g = np.array(got)
                out[n].append((f, float(np.ptp(g[:, 0]) + np.ptp(g[:, 1])), float(g[:, 2].max()), g[:, :2].mean(0).round().astype(int).tolist()))
    for n, r in out.items():
        if r:
            big = max(r, key=lambda t: t[1] * t[2])
            print(f"[film] {shot} {n}: seen in {len(r)} of {len(range(main.frame_start, main.frame_end + 1, STEP))} looks, f{r[0][0]} to f{r[-1][0]}; largest f{big[0]}: line {big[1]:.0f} px, 15 cm = {big[2]:.1f} px, round {big[3]}")
        if r and STEP < 4:
            print(f"[film] {shot} {n} frame:line/15cm " + " ".join(f"{t[0]}:{t[1]:.0f}/{t[2]:.0f}" for t in r))
    if not any(out.values()):
        print(f"[film] {shot}: never seen (f{main.frame_start} to f{main.frame_end})")


for one in sys.argv[1].split(","):
    try:
        look(one)
    except Exception as e:
        print(f"[film] {one}: {type(e).__name__} {e}")
