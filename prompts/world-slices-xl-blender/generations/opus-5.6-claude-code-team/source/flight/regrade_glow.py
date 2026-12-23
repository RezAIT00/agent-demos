"""Grades film 2023-2037 again with the missing front half of the core's glow (flight/glow_half.py). world/grade.py is only imported, the rendered layers stay as they are.
blender -b --factory-startup -t 3 --python flight/regrade_glow.py -- frames=2023-2037 [out=flight/work/glow/png] [add=1] [part=0/2]"""
import sys, os, json, time, numpy as np
R = "{{FOLDER}}"; sys.path.insert(0, R + "/world"); os.chdir(R); A = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:])
import grade as G, OpenImageIO as oiio
F = {e["f"]: e for e in json.load(open("renders/frames/flight.json"))}; a, b = map(int, A["frames"].split("-")); i, n = map(int, A.get("part", "0/1").split("/")); add = float(A.get("add", 1)); O = A.get("out", "flight/work/glow/png"); os.makedirs(O, exist_ok=True); assert "frames_png" not in O
def half(f): q = oiio.ImageInput.open(f"flight/work/glow/half/half_{f:04d}.exr"); s = q.spec(); x = np.asarray(q.read_image(0, 0, 0, s.nchannels, oiio.FLOAT)).reshape(s.height, s.width, -1); q.close(); return x[..., :3]
for f in range(a, b + 1)[i::n]:
    t = time.time(); m, s = G.load("renders/frames", f)
    if add: h = half(f) * add; m = (np.concatenate([m[0][..., :3] + h, m[0][..., 3:]], -1).astype(np.float32), m[1], m[2], m[3], (m[4] + h).astype(np.float32))      # the glow belongs to the light group "ball"
    G.write(f"{O}/film_{f:04d}.png", G.finish(m, s, F[f], dict(G.LOOK))); print("GLOW", f, f"{time.time() - t:.1f}s", (f"half: mean {h.mean():.4f} max {h.max():.2f}" if add else "unchanged"), flush=True)
