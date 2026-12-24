"""Colour numbers of finished pictures: a warning light, not a goal. The eye decides (contract, section 7).

  python tools/look_check.py renders/stills/SH010_f0318_08.png [more pictures]
  python tools/look_check.py --strip renders/playblast/SH010_08.mp4 [--every 6] [--first 276]       a movie or a folder with f_0001.jpg ...: a strip over time beside it, <name>_look.png, and the dull stretches as text
                                                                                       (lit pictures only: the solid look has no light, its colours say nothing)

mud     dim brown or orange, % of the picture        goal outside the dark act: under 15, standard f150: 4
black   nearly black, %                               under 10 (dark act: under 35, and blue rather than black)
bright  bright and saturated, %                       over 30, standard f150: 35, f30: 42
families  colour families that each fill 0.6 % or more  at least 4 outside the dark act
main    the largest family; brown must never be it
greysnow  bright-ish pixels without colour (snow that went grey or beige), %   under 8
"""
import os
import sys

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import numpy as np
from PIL import Image

NAMES = [("red", 345, 12), ("orange", 12, 38), ("gold", 38, 62), ("green", 62, 150), ("teal", 150, 195), ("blue", 195, 245), ("violet", 245, 295), ("pink", 295, 345)]


def measure(path):
    im = path if isinstance(path, Image.Image) else Image.open(path)
    a = np.asarray(im.convert("RGB").resize((960, 402), Image.BILINEAR), dtype=np.float32) / 255
    v, lo = a.max(-1), a.min(-1)
    d = v - lo
    s = d / np.maximum(v, 1e-5)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.maximum(d, 1e-5)
    h = np.where(v == r, ((g - b) / m) % 6, np.where(v == g, (b - r) / m + 2, (r - g) / m + 4)) * 60
    p = lambda mask: 100 * float(mask.mean())
    warm = (h < 50) | (h > 350)
    mud = warm & (v < 0.55) & (v > 0.06) & (s > 0.2)
    clear = (s > 0.33) & (v > 0.25) & ~mud
    fam = {n: p(clear & ((h >= x) & (h < y) if x < y else (h >= x) | (h < y))) for n, x, y in NAMES}
    fam["brown"] = p(mud)
    grey = (s < 0.2) & (v > 0.3) & (v < 0.75) & warm
    many = [n for n in fam if fam[n] >= 0.6 and n != "brown"]
    return dict(mud=p(mud), black=p(v < 0.13), bright=p((s > 0.45) & (v > 0.5)), families=len(many), main=max(fam, key=fam.get), greysnow=p(grey), list=" ".join(f"{n} {fam[n]:.1f}" for n in sorted(many, key=fam.get, reverse=True)))


def pictures(src, every):
    """(global frame, picture) of a movie or a folder. The first frame of a movie: from the shot in its name, else 1."""
    import re
    import subprocess
    from pathlib import Path
    src = Path(src)
    if src.is_dir():
        fs = sorted(p for p in src.iterdir() if re.fullmatch(r"f_\d{4}\.(jpg|png)", p.name))
        for p in fs[::every]:
            yield int(p.stem[2:]), Image.open(p)
        return
    sys.path[:0] = [str(Path(__file__).resolve().parents[1])]
    from core import shots
    m = re.search(r"SH\d{3}[A-Z]?", src.stem)
    first = int(sys.argv[sys.argv.index("--first") + 1]) if "--first" in sys.argv else shots.shot(m[0]).first if m else 1          # a movie of a part of a shot does not know where it begins
    r = subprocess.Popen(["ffmpeg", "-v", "error", "-threads", "4", "-filter_threads", "4", "-i", str(src), "-vf", f"select='not(mod(n,{every}))',scale=960:402", "-fps_mode", "vfr", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    n = 0
    while len(b := r.stdout.read(960 * 402 * 3)) == 960 * 402 * 3:
        yield first + n * every, Image.frombytes("RGB", (960, 402), b)
        n += 1
    r.wait()


def dull(m, dark):
    """Why a picture is dull, by the goals above; None if it is not."""
    why = [t for bad, t in ((m["mud"] > (30 if dark else 15), f"brown {m['mud']:.0f} %"), (m["black"] > (35 if dark else 10), f"black {m['black']:.0f} %"), (not dark and m["bright"] < 30, f"bright only {m['bright']:.0f} %"),
                            (not dark and m["families"] < 4, f"{m['families']} colours"), (m["greysnow"] > 8, f"grey snow {m['greysnow']:.0f} %")) if bad]
    return ", ".join(why) or None


def strip(src, every):
    """Little pictures over time, below them brown, black and bright as bars, red ticks where it is dull. Dull stretches of a second or more are printed."""
    from pathlib import Path
    from PIL import ImageDraw
    sys.path[:0] = [str(Path(__file__).resolve().parents[1])]
    act = [(1201, 1824)]                                            # the dark act, contract sections 3 and 7: other goals
    rows = [(f, measure(im), im.convert("RGB").resize((96, 40))) for f, im in pictures(src, every)]
    if not rows:
        sys.exit(f"no pictures in {src}")
    w = max(2, min(12, 1880 // len(rows)))
    W = w * len(rows)
    out = Image.new("RGB", (W + 40, 330), (24, 24, 28))
    d = ImageDraw.Draw(out)
    step = -(-96 // w)
    for i in range(0, len(rows), step):
        out.paste(rows[i][2], (20 + i * w, 18))
        d.text((22 + i * w, 4), f"f{rows[i][0]}", fill=(220, 220, 220))
    bad = []
    for i, (f, m, _) in enumerate(rows):
        x, why = 20 + i * w, dull(m, any(a <= f <= b for a, b in act))
        for y, k, c in ((130, "mud", (176, 112, 60)), (200, "black", (120, 120, 130)), (270, "bright", (240, 90, 160))):
            d.rectangle((x, y - m[k] * 0.62, x + w - 2, y), fill=c)
        if why:
            d.rectangle((x, 280, x + w - 1, 290), fill=(230, 40, 40))
            bad.append((f, why))
    for y, t, goal in ((130, "brown", 15), (200, "black", 10), (270, "bright", 30)):
        d.line((20, y - goal * 0.62, 20 + W, y - goal * 0.62), fill=(250, 250, 250))
        d.text((22, y - 60), f"{t}, goal {'over' if t == 'bright' else 'under'} {goal} %", fill=(250, 250, 250))
    d.text((22, 296), "red: outside the goals", fill=(230, 90, 90))
    p = Path(src)
    p = p.with_name(f"{p.stem}_look.png")
    out.save(p)
    print(f"{len(rows)} pictures, {100 * len(bad) / len(rows):.0f} % outside the goals. Stretches of a second or more, by what is wrong:")
    kinds = {}
    for f, why in bad:
        for t in why.split(", "):
            k = "".join(c for c in t if not c.isdigit()).replace(" %", "").strip()
            x = kinds.setdefault(k, [])
            if x and f - x[-1][1] <= every:
                x[-1][1] = f
                x[-1][2].append(int("".join(c for c in t if c.isdigit())))
            else:
                x.append([f, f, [int("".join(c for c in t if c.isdigit()))]])
    for k, x in kinds.items():
        long = [f"f{a}-{b} ({min(v)} to {max(v)})" for a, b, v in x if b - a >= 24 - every]
        if long:
            print(f"  {k}: {', '.join(long)}")
    print(f"-> {p.resolve()}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    if sys.argv[1] == "--strip":
        strip(sys.argv[2], int(sys.argv[sys.argv.index("--every") + 1]) if "--every" in sys.argv else 6)
        sys.exit()
    print(f"{'mud':>5}{'black':>7}{'bright':>8}{'fam':>5}{'grey':>6}  main     picture: families")
    for path in sys.argv[1:]:
        m = measure(path)
        print(f"{m['mud']:5.0f}{m['black']:7.0f}{m['bright']:8.0f}{m['families']:5d}{m['greysnow']:6.0f}  {m['main']:8} {os.path.basename(path)}: {m['list']}")
