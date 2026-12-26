r"""Prints the 60 tiles / joins / contact sheets from whatever frames exist. Pure CPU, no queue needed.
python director/tiles.py tiles --out renders/tiles_r0.jpg [--src grey]      one frame per second (middle of the second), 216 px wide, 10x6, with second + world label strip
python director/tiles.py join  --out renders/joins_r0.jpg                   X-6 .. X+6 for all 7 crossings, one row each
python director/tiles.py strip --range 961-1260 --n 24 --out x.jpg [--w 300]   any range as a grid"""
import os, sys, glob, argparse
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont
ROOT = "{{FOLDER}}"
ORDER = ["window", "insideout", "seawall", "dewstring", "frozenrain", "kaleido", "eye"]
RANGE = {"window": (1, 135), "insideout": (136, 420), "seawall": (421, 690), "dewstring": (691, 960), "frozenrain": (961, 1260), "kaleido": (1261, 1470), "eye": (1471, 1800)}
def world(f): return next(w for w, (a, b) in RANGE.items() if a <= f <= b)
def index(src):
    """frame -> png path. src: 'grey', 'final' or a folder name below renders/ (renders/<src>/f_####.png)"""
    d = {}
    if "," in src:                                        # several sources: later ones win
        for x in src.split(","): d.update(index(x))
        return d
    for w in ORDER:
        base = {"grey": f"{ROOT}/worlds/{w}/grey", "final": f"{ROOT}/final/frames"}.get(src, f"{ROOT}/renders/{src}")
        for p in glob.glob(base+"/f_*.png"):
            f = int(os.path.basename(p)[2:6]); a, b = RANGE[w]
            if a <= f <= b: d[f] = p
    return d
def near(d, f, tol=6):
    w = world(f); c = [g for g in d if world(g) == w and abs(g-f) <= tol]
    return d[min(c, key=lambda g: (abs(g-f), g))] if c else None
def font(n):
    try: return ImageFont.truetype("C:/Windows/Fonts/arial.ttf", n)
    except OSError: return ImageFont.load_default()
def grid(items, cols, tw, out, strip=16):
    th = round(tw*1.25); rows = (len(items)+cols-1)//cols; im = Image.new("RGB", (cols*(tw+4)+4, rows*(th+strip+4)+4), (28, 28, 28)); dr = ImageDraw.Draw(im); ft = font(12)
    load = lambda p: Image.open(p).convert('RGB').resize((tw, th), Image.LANCZOS) if p else None
    with ThreadPoolExecutor(6) as ex: pics = list(ex.map(load, [p for _, p in items]))
    for i, (label, p) in enumerate(items):
        x, y = 4+(i % cols)*(tw+4), 4+(i//cols)*(th+strip+4); dr.text((x+2, y+1), label, fill=(230, 230, 230), font=ft)
        if p: im.paste(pics[i], (x, y+strip))
        else: dr.rectangle((x, y+strip, x+tw-1, y+strip+th-1), fill=(70, 0, 0)); dr.text((x+8, y+strip+th//2), "MISSING", fill=(255, 120, 120), font=ft)
    os.makedirs(os.path.dirname(out), exist_ok=True); im.save(out, quality=92); print("SAVED", out, im.size, "missing", sum(p is None for _, p in items))
if __name__ == "__main__":
    a = argparse.ArgumentParser(); a.add_argument("mode"); a.add_argument("--src", default="grey"); a.add_argument("--out"); a.add_argument("--range", dest="rng"); a.add_argument("--n", type=int, default=24); a.add_argument("--w", type=int, default=216); a.add_argument("--cols", type=int, default=10); a.add_argument("--world")
    o = a.parse_args(); d = index(o.src); out = o.out if os.path.isabs(o.out) else f"{ROOT}/{o.out}"
    if o.mode == "tiles":
        grid([("%ds  f%d %s" % (s, s*30+16, world(s*30+16)), near(d, s*30+16)) for s in range(60)], 10, o.w, out)
    elif o.mode == "join":
        it = []
        for X in (136, 421, 691, 961, 1261, 1471, 1801):
            for f in range(X-6, X+7): g = (f-1) % 1800+1; it.append(("f%d %s" % (g, world(g)), near(d, g, 1)))
        grid(it, 13, o.w, out)
    else:
        lo, hi = map(int, o.rng.split("-")); grid([("%.1fs f%d" % ((f-1)/30, f), near(d, f)) for f in [round(lo+(hi-lo)*i/max(1, o.n-1)) for i in range(o.n)]], o.cols, o.w, out)
