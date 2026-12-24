"""08. Draw a camera move before rendering it: top view, side view, speed, acceleration, turn rate, lens, focus.
    python assets/08/tools/plot.py SH010 [SH020 ...]          -> review/08/plot_SH010.png
Imports shots/<id>/camera.py and calls its move(), without Blender. Also prints the numbers a DP asks for."""
import importlib.util
import sys
import types
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
for n in ("bpy", "mathutils"):                                    # camera.py may import them; move() does not need them
    if n not in sys.modules:
        sys.modules[n] = types.ModuleType(n)
sys.modules["mathutils"].Matrix = sys.modules["mathutils"].Vector = sys.modules["mathutils"].Euler = object
sys.modules["mathutils"].Quaternion = object
from core import shots, world as W                                # noqa: E402

font = ImageFont.load_default(15)


def load(sid):
    p = ROOT / "shots" / sid / "camera.py"
    sp = importlib.util.spec_from_file_location(f"cam_{sid}", p)
    m = importlib.util.module_from_spec(sp)
    sp.loader.exec_module(m)
    return m.move()


def graph(d, box, xs, series, title, marks=()):
    x0, y0, x1, y1 = box
    d.rectangle(box, outline="#56607a")
    lo, hi = min(0, min(float(np.min(v)) for _, v, _ in series)), max(float(np.max(v)) for _, v, _ in series)
    hi = hi if hi > lo else lo + 1
    X = lambda f: x0 + (f - xs[0]) / (xs[-1] - xs[0]) * (x1 - x0)
    Y = lambda v: y1 - (v - lo) / (hi - lo) * (y1 - y0 - 18)
    for f in range((xs[0] // 48) * 48 + 1, xs[-1] + 1, 48):
        if f >= xs[0]:
            d.line((X(f), y0, X(f), y1), fill="#2c3550")
            d.text((X(f) + 2, y1 - 17), str(f), fill="#7d8ab0", font=font)
    for f in marks:
        d.line((X(f), y0, X(f), y1), fill="#7a3b3b")
    for name, v, c in series:
        d.line([(X(f), Y(q)) for f, q in zip(xs, v)], fill=c, width=2)
    d.text((x0 + 6, y0 + 3), f"{title}   {lo:.2f} to {hi:.2f}   " + " ".join(n for n, _, _ in series if n), fill="#e8ecff", font=font)


def plan(d, box, m, a, b, title, every=24):
    """A view of the path: axes a (right) and b (up)."""
    x0, y0, x1, y1 = box
    d.rectangle(box, outline="#56607a")
    P = m.pos[:, (a, b)]
    lo, hi = P.min(0) - 2, P.max(0) + 2
    s = min((x1 - x0 - 20) / (hi[0] - lo[0]), (y1 - y0 - 30) / (hi[1] - lo[1]))
    T = lambda p: (x0 + 10 + (p[0] - lo[0]) * s, y1 - 10 - (p[1] - lo[1]) * s)
    d.line([T(p) for p in P], fill="#ffd36b", width=2)
    for i in range(0, len(P), every):
        q = P[i] + m.fwd[i][[a, b]] * 26 / s
        d.line((*T(P[i]), *T(q)), fill="#38e0c0", width=2)
        d.text(T(P[i]), str(m.first + i), fill="#e8ecff", font=font)
    d.text((x0 + 6, y0 + 3), title, fill="#e8ecff", font=font)


def draw(sid):
    m = load(sid)
    f = np.arange(m.first, m.last + 1)
    v, a, t = m.motion()
    j = np.gradient(a) * 24
    im = Image.new("RGB", (1900, 1260), "#121a30")
    d = ImageDraw.Draw(im)
    plan(d, (10, 10, 620, 620), m, 0, 1, f"{sid} from above (x right, y up)")
    plan(d, (10, 640, 620, 1250), m, 1, 2, "from the side (y right, z up)")
    k = [("speed m/s", [("", v, "#ffd36b")]), ("acceleration m/s2", [("", a, "#ff8a5a")]), ("turn deg/s", [("", t, "#38e0c0")]), ("lens mm / roll deg", [("lens", m.lens, "#8fb4ff"), ("roll", m.roll, "#ff8fb8")]),
         ("height above ground m", [("", m.pos[:, 2] - W.ground_z(m.pos[:, 0], m.pos[:, 1]), "#c9d8ec")]), ("focus m (log10 + 2)", [("", np.log10(m.focus) + 2, "#b79cff")])]
    h = 1240 // len(k)
    for i, (title, s) in enumerate(k):
        graph(d, (640, 10 + i * h, 1890, 4 + (i + 1) * h), f, s, title)
    out = ROOT / "review" / "08" / f"plot_{sid}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out)
    print(f"{sid}: speed {v.min():.2f}-{v.max():.1f} m/s, acceleration max {a.max():.1f} m/s2 at f{f[a.argmax()]}, turn max {t.max():.0f} deg/s at f{f[t.argmax()]}, lowest {k[4][1][0][1].min():.2f} m above ground at f{f[k[4][1][0][1].argmin()]} -> {out}")


if __name__ == "__main__":
    for s in sys.argv[1:] or [s.id for s in shots.SHOTS]:
        draw(s)
