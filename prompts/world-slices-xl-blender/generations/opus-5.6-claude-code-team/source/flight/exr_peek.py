"""Read only: linear values of the land layer (before any grading) and the graded value at pixels of film frames.
blender -b --factory-startup --python flight/exr_peek.py -- 1310-1316"""
import sys, os, numpy as np
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(R); sys.path.insert(0, R + "/world")
import OpenImageIO as oi
a, b = map(int, sys.argv[sys.argv.index("--") + 1].split("-"))
for f in range(a, b + 1):
    for l in ("main", "sky"):
        p = f"renders/frames/{l}_{f:04d}.exr"
        if not os.path.exists(p): print("PEEK", f, l, "none"); continue
        i = oi.ImageInput.open(p); s = i.spec(); 
        if f == a: print("PEEK channels", l, s.width, s.height, s.channelnames)
        x = i.read_image(0, 0, 0, s.nchannels, "float").reshape(s.height, s.width, -1); i.close(); L = x[..., :3].max(-1)
        q = np.percentile(L, (50, 90, 99, 99.9, 100)); ys, xs = np.where(L > 4); print("PEEK", f, l, "max of rgb at 50/90/99/99.9/100 %:", *[round(float(v), 2) for v in q], "| pixels over 1:", int((L > 1).sum()), "over 4:", len(ys), "over 20:", int((L > 20).sum()))
        if len(ys):
            k = np.argsort(-L[ys, xs])[:: max(1, len(ys) // 5)][:5]; print("     ", [(int(xs[j]), int(ys[j]), [round(float(v), 2) for v in x[ys[j], xs[j]][:4]]) for j in k])
