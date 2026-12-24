"""09. Flat shaded sketches of the figure through the shot's camera, drawn on the processor: for judging poses while the graphics card is busy. Not a render: no fur, no light, no pupils that live in a shader.
  python assets/09/tools/sketch.py SH020 604-624 --cols 7 --w 270 [--crop 0.3,0.2,1,1] [--name x]      -> review/09/wip/x.jpg
--quality hero: the fine mesh. --hero file.py: another version of hero.py, for trying things out."""
import argparse, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parents[3]


def frames(t):
    out = []
    for p in t.split(","):
        r, _, s = p.partition(":")
        a, _, b = r.partition("-")
        out += list(range(int(a), int(b or a) + 1, int(s or 1)))
    return out


def draw(job):
    sid, f, w, crop = job
    z = np.load(ROOT / f"build/09_sketch/{sid}_{f}.npz")
    k = 2
    W, H = int(w * k / (crop[2] - crop[0])), int(w * k / (crop[2] - crop[0]) * 804 / 1920)
    im = Image.new("RGB", (W, H), (70, 78, 96))
    dr = ImageDraw.Draw(im)
    o = np.argsort(-z["d"])
    T = z["t"][o] * (W, H)
    for t, c in zip(T.reshape(-1, 6).tolist(), z["c"][o].tolist()):
        dr.polygon(t, fill=tuple(c))
    im = im.crop([int(v) for v in (crop[0] * W, crop[1] * H, crop[2] * W, crop[3] * H)])
    im = im.resize((im.width // k, im.height // k), Image.LANCZOS)
    ImageDraw.Draw(im).text((4, 3), f"{sid} f{f}", fill=(255, 255, 255))
    return im


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("shot"); ap.add_argument("frames"); ap.add_argument("--cols", type=int, default=6); ap.add_argument("--w", type=int, default=310); ap.add_argument("--crop", default="0,0,1,1"); ap.add_argument("--name"); ap.add_argument("--also", default=""); ap.add_argument("--quality", default="proxy"); ap.add_argument("--hero", default="")
    a = ap.parse_args()
    F, crop = frames(a.frames), [float(v) for v in a.crop.split(",")]
    (ROOT / "build/09_sketch").mkdir(parents=True, exist_ok=True); (ROOT / "review/09/wip").mkdir(parents=True, exist_ok=True)
    r = subprocess.run([sys.executable, "tools/bl.py", "assets/09/tools/_bl_sketch.py", "--label", "09-sketch", "--", a.shot, ",".join(map(str, F)), a.also or "-", a.quality, a.hero or "-", a.name or a.shot], cwd=ROOT, capture_output=True, text=True, encoding="utf8", errors="replace")
    if "sketched" not in r.stdout:
        sys.exit(r.stdout[-1500:] + r.stderr[-800:])
    with ProcessPoolExecutor(6) as ex:
        I = list(ex.map(draw, [(a.name or a.shot, f, a.w, crop) for f in F]))
    w, h = I[0].size
    n = min(a.cols, len(I))
    S = Image.new("RGB", (n * (w + 4), -(-len(I) // n) * (h + 4)), (20, 20, 26))
    for i, im in enumerate(I):
        S.paste(im, (i % n * (w + 4), i // n * (h + 4)))
    p = ROOT / "review/09/wip" / f"{a.name or a.shot + '_sketch'}.jpg"
    S.save(p, quality=88)
    for f in F:
        (ROOT / f"build/09_sketch/{a.name or a.shot}_{f}.npz").unlink()
    print("->", p)
