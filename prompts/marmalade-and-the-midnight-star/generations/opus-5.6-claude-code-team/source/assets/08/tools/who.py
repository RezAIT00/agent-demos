"""08. Which lamp lights this spot? Shares of every light group at places of a relight.py picture (x, y from the top left, in pixels, mean of 9x9).
    python tools/bl.py assets/08/tools/who.py -- FILE.exr 459:194 300:300"""
import sys
from pathlib import Path
import numpy as np
import OpenImageIO as oiio
src = str(Path(sys.argv[1]).resolve())
lay = {}
for i in range(oiio.ImageBuf(src).nsubimages):
    im = oiio.ImageBuf(src, i, 0)
    s, px = im.spec(), im.get_pixels(oiio.FLOAT)
    for j, c in enumerate(s.channelnames):
        base, _, k = c.rpartition(".")
        lay.setdefault((base or s.getattribute("name") or "").split(".")[-1], {})[k] = px[:, :, j]
G = {n: np.stack([d["R"], d["G"], d["B"]], 2) for n, d in lay.items() if n.startswith("Combined")}
al = np.stack(list(lay["Denoising Albedo"].values()), 2)
for p in sys.argv[2:]:
    x, y = map(int, p.split(":"))
    m = lambda a: a[y - 4:y + 5, x - 4:x + 5].mean((0, 1))
    tot = m(G["Combined"])
    rows = [(n[9:], m(a)) for n, a in G.items() if n != "Combined"]
    rows.append(("rest", tot - sum(v for _, v in rows)))
    print(f"[film] {p} total {tot.round(3)} albedo {m(al).round(2)}")
    for n, v in sorted(rows, key=lambda r: -r[1].sum())[:7]:
        print(f"[film]    {n:22} {v.round(4)}  {100 * v.sum() / tot.sum():.0f} %")
