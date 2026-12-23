"""Distance of every pixel out of the pipeline's layers, for flicker.py. blender -b --factory-startup --python flight/exr_dist.py -- src=renders/pv8 frames=1232-1261 [out=folder] [raw=1]
-> <src>/dist/dist_1232.npy (metres, 0 = nothing hit). raw=1 also writes a plain picture of the main layer (only for tests without the sky layer)."""
import sys, os, numpy as np, OpenImageIO as oiio
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); a = dict(x.split("=", 1) for x in sys.argv[sys.argv.index("--") + 1:]); p, q = map(int, a["frames"].split("-")); S = os.path.join(R, a["src"]); OUT = os.path.join(R, a.get("out", a["src"] + "/dist")); os.makedirs(OUT, exist_ok=True); k = 0
for f in range(p, q + 1):
    i = oiio.ImageInput.open(os.path.join(S, f"main_{f:04d}.exr")); D, j = {}, 0
    if not i: print("NO FILE", f); continue
    while i.seek_subimage(j, 0):
        s = i.spec()
        for c, n in enumerate(s.channelnames):
            if n.endswith(("Combined.R", "Combined.G", "Combined.B", "Combined.A", "Mist.Z")): D[n.rsplit(".", 1)[-1] if "Combined" in n else "D"] = np.asarray(i.read_image(j, 0, c, c + 1, oiio.FLOAT)).reshape(s.height, s.width)
        j += 1
    if a.get("w"): g = max(1, D["A"].shape[1] // int(a["w"])); D = {n: v[g // 2::g, g // 2::g] for n, v in D.items()}      # w=640: every g-th pixel, small files
    al = D["A"]; m = np.where(al > .5, np.clip((D["D"] - (1 - al)) / np.maximum(al, 1e-3), 0, 1) * 8000., 0); np.save(os.path.join(OUT, f"dist_{f:04d}.npy"), m.astype(np.float32)); k += 1
    if a.get("raw"):
        x = np.stack([D[c] for c in "RGB"], -1); x = np.clip(x * 1.6, 0, None); x = (x / (1 + x)) ** (1 / 2.2) + (1 - al)[..., None] * .4; o = oiio.ImageOutput.create("a.png"); o.open(os.path.join(S, f"film_{f:04d}.png"), oiio.ImageSpec(x.shape[1], x.shape[0], 3, oiio.UINT8)); o.write_image(np.clip(x, 0, 1).astype(np.float32)); o.close()
print("DIST", k, "frames")
