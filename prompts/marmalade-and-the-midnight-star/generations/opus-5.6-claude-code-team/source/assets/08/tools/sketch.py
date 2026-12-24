"""08. Storyboard of a camera without Blender, in a second: his head with eyes and nose (they show how far his face is turned to us), body, star, moon, tree, trunk, sleigh, lamps, people, flame, horizon.
    python assets/08/tools/sketch.py SH090 1745,1761,1777 OUT.jpg [columns=4]"""
import math
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path[:0] = [".", "assets/08/tools"]
from face import angles, facing                                    # noqa: E402
from plot import load                                              # noqa: E402
from where import people                                           # noqa: E402
from core import world as W                                        # noqa: E402
from lib import hero_path as hp, stage                             # noqa: E402

MOON, MOON_R = np.array((260.0, 820.0, 330.0)), 0.054              # its half angle in the picture, read off SH090 f1777: 5.9 degrees across -> set below
FONT = ImageFont.load_default(15)
WW, HH = 640, 268
UP = np.array((0, 0, 1.0))


def picture(sid, m, f, row):
    im = Image.new("RGB", (WW, HH), "#33406b")
    d = ImageDraw.Draw(im)
    pj = lambda p: m.project(f, p)
    X = lambda q: (q[0] * WW, (1 - q[1]) * HH)
    near = lambda p: pj(p)[2] > 0.05
    ppm = lambda p: m.lens[f - m.first] / 36.0 * WW / max(0.05, pj(p)[2])              # pixels per metre there

    def line(ps, c, w=1):
        for a, b in zip(ps[:-1], ps[1:]):
            if near(a) and near(b):
                d.line((*X(pj(a)), *X(pj(b))), fill=c, width=max(1, int(w)))

    def ball(p, r, c, o=None):
        if near(p):
            x, y = X(pj(p))
            s = r * ppm(p)
            d.ellipse((x - s, y - s, x + s, y + s), fill=c, outline=o)
    c = m.pos[f - m.first]
    # horizon and ground
    hz = [c + 4000 * np.array((math.sin(a), math.cos(a), 0)) for a in np.linspace(0, 2 * math.pi, 73)]
    line([(*p[:2], c[2]) for p in hz], "#8090c0")
    for g in range(-60, 61, 4):
        line([(x, float(g), 0.0) for x in range(-20, 21, 2)], "#46568a")
        if -20 <= g <= 20:
            line([(float(g), y, 0.0) for y in range(-60, 61, 2)], "#46568a")
    ball(c + (MOON - c), 0.0515 * np.linalg.norm(MOON - c), "#c9c2a0")
    # tree: rings and trunk
    if sid not in ("SH150B",):
        far = np.hypot(*c[:2]) > 1.2 * W.tree_radius(max(0.5, min(23.5, c[2])))
        for z in np.arange(1.0, 24.0, 1.5):
            r = W.tree_radius(z)
            line([(r * math.sin(a), -r * math.cos(a), z) for a in np.linspace(0, 2 * math.pi, 40)], "#2f7a55" if far else "#285f47")
        line([(0, 0, z) for z in np.arange(0, 24.6, 0.4)], "#6b4a30", 0.35 * ppm((0, 0, min(24.0, max(0.0, c[2])))) if near((0, 0, min(24.0, max(0.0, c[2])))) else 1)
        s = [np.array(W.STAR) + (0.80 if i % 2 == 0 else 0.37) * np.array((math.sin(math.pi * i / 5), 0, math.cos(math.pi * i / 5))) for i in range(10)]
        if all(near(p) for p in s):
            d.polygon([X(pj(p)) for p in s], fill="#d9a93a", outline="#7a5a14")
    if sid == "SH030":
        for p in W.lamp_positions():
            p = np.array((p.x, p.y), float)
            line([(*p, z) for z in np.arange(0, 3.1, 0.3)], "#d0a040", 3)
        for x in W.STREET_X:
            for z in (0.0, 3.0, 6.0):
                line([(x * 1.35, y, z) for y in np.arange(-94, -21, 1.5)], "#b07040")
    if sid == "SH130":
        P = lambda *p: np.array(stage.in_sleigh(p, f))
        for ring in ([(-.55, .9, .3), (.55, .9, .3), (.55, .9, 1.35), (-.55, .9, 1.35), (-.55, .9, .3)], [(-.55, -.9, .3), (.55, -.9, .3), (.55, -.9, .75), (-.55, -.9, .75), (-.55, -.9, .3)]):
            q = [P(*p) for p in ring]
            if all(near(p) for p in q):
                d.polygon([X(pj(p)) for p in q], fill="#8d2430" if ring[0][1] > 0 else None, outline="#ff8080")
        for s in (-.55, .55):
            line([P(s, .9, .3), P(s, -.9, .3), P(s, -.9, .75), P(s, .9, 1.35)], "#ff8080", 2)
    todo = [(np.linalg.norm(np.asarray(p, float) - c), n, np.asarray(p, float), h) for n, (p, h) in people(sid, f).items() if not n.startswith("M.") and n != "star"]
    if sid == "SH130":                                             # pip_seat: on the back board f2559-2625 (hero.py), else on the bench
        q = np.array(stage.in_sleigh((-0.17, 0.90, 1.70) if 2559 <= f <= 2625 else (-0.33, 0.45, 0.95), f))
        todo.append((np.linalg.norm(q - c), "pip", q, 0.5))
        q = np.array(stage.train_point("loco", f, shot="SH130"), float).reshape(3)
        todo.append((np.linalg.norm(q - c), "train", q, 4.0))
    s = hp.at(f, sid)
    if s is not None:
        todo.append((np.linalg.norm(np.asarray(hp.head(f, sid)) - c), "M", None, 0))
    for _, n, p, h in sorted(todo, key=lambda t: -t[0]):
        if n != "M":
            ball(p, h / 2, "#8fa0b8", "#e0e8ff")
            if near(p):
                d.text(X(pj(p)), n, fill="white", font=FONT, anchor="mm")
            continue
        h0, hip = np.array(hp.head(f, sid)), np.array(hp.hips(f, sid))
        line([hip - (h0 - hip) * 0.25, h0], "#2f8a55", 0.34 * ppm(h0))
        v = facing(sid, f, f)[0][0]
        side = np.cross(v, UP)
        side /= np.linalg.norm(side)
        top = np.cross(side, v)
        ball(h0, 0.33, "#e08a35", "#7a4210")
        w = (c - h0) / np.linalg.norm(c - h0)
        for q, r, col in ((-0.13 * side + 0.05 * top, 0.075, "white"), (0.13 * side + 0.05 * top, 0.075, "white"), (-0.10 * side - 0.10 * top, 0.09, "#f4e6d0"), (0.10 * side - 0.10 * top, 0.09, "#f4e6d0"), (-0.05 * top, 0.03, "#d05060")):
            p = h0 + 0.29 * v + q
            n0 = (p - h0) / np.linalg.norm(p - h0)
            if n0 @ w > 0.12:
                ball(p, r * max(0.35, min(1.0, n0 @ w + 0.25)), col, "#402010")
                if col == "white":
                    ball(p + 0.02 * v, 0.032, "#208040")
        for k in (-1, 1):
            ball(h0 + top * 0.33 + side * 0.2 * k, 0.085, "#c06a20")
        try:
            ball(np.array(hp.lantern(f, sid)), 0.05, "#fff0a0", "#ffb000")
        except Exception:
            pass
    a = row
    d.text((6, 4), f"f{f}  {m.lens[f - m.first]:.0f}mm  {a[1]:.0f} deg  tall {a[3]:.2f}", fill="#ffffff" if a[1] <= 50 else "#ffd060" if a[1] <= 75 else "#ff7070", font=FONT)
    return im


def sheet(sid, frames, out, cols=4, m=None):
    m = m or load(sid)
    A = {int(r[0]): r for r in angles(sid, m)}
    o = Image.new("RGB", (cols * WW, -(-len(frames) // cols) * HH))
    for i, f in enumerate(frames):
        o.paste(picture(sid, m, f, A[f]), ((i % cols) * WW, (i // cols) * HH))
    o.save(out, quality=92)


if __name__ == "__main__":
    sheet(sys.argv[1], [int(x) for x in sys.argv[2].split(",")], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 3)
