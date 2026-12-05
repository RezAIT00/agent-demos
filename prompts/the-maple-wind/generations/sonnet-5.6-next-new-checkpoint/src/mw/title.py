"""The end card: washi paper, a title written with one brush, a red seal that
reads "autumn wind", and a smaller brushed line.  No fonts: every letter and
both characters are drawn here as pen paths of our own."""
import math

import cv2
import numpy as np

from . import brush as br
from .cel import Cel
from .config import H, W
from .core import catmull, fbm, fnoise1, hexc, new_layer, over, smooth

INK = hexc("#1d1519")
SEAL_RED = hexc("#c0301f")

# A running brush script.  x-height 1, baseline 0, ascender about 2.05.
# Each glyph: (advance, [strokes]).  In joined glyphs the first stroke enters
# at (0, .2) and leaves near the baseline on the right, so words flow in one go.
# A point given twice makes the brush turn sharply there.
G = {
    "a": (1.0, [[(0, .2), (.28, .66), (.66, .90), (.46, 1.01), (.20, .82), (.08, .42), (.17, .06), (.36, .05),
                 (.58, .42), (.73, .99), (.73, .99), (.64, .52), (.61, .14), (.73, .00), (.86, .06), (1.0, .22)]]),
    "d": (1.02, [[(0, .2), (.28, .64), (.62, .88), (.44, 1.00), (.19, .81), (.08, .41), (.17, .06), (.36, .05),
                  (.58, .40), (.78, 1.18), (.97, 2.08), (.97, 2.08), (.80, 1.30), (.63, .50), (.62, .12), (.74, .00),
                  (.88, .06), (1.02, .22)]]),
    "e": (.82, [[(0, .2), (.30, .40), (.58, .62), (.66, .86), (.52, 1.01), (.31, .94), (.16, .66), (.13, .33),
                 (.24, .06), (.46, .00), (.66, .08), (.82, .22)]]),
    "g": (.98, [[(0, .2), (.28, .66), (.64, .89), (.45, 1.01), (.20, .82), (.08, .43), (.17, .09), (.36, .09),
                 (.58, .46), (.74, 1.00), (.74, 1.00), (.62, .42), (.46, -.34), (.26, -.82), (.04, -.86),
                 (.07, -.58), (.36, -.30), (.66, -.06), (.98, .22)]]),
    "h": (1.02, [[(0, .2), (.30, .74), (.55, 1.42), (.66, 1.90), (.56, 2.09), (.41, 1.92), (.30, 1.34), (.20, .56),
                  (.14, .00), (.14, .00), (.26, .48), (.50, .90), (.72, .99), (.80, .80), (.73, .42), (.68, .14),
                  (.77, .00), (.90, .06), (1.02, .22)]]),
    "i": (.62, [[(0, .2), (.22, .62), (.40, 1.01), (.40, 1.01), (.29, .56), (.23, .17), (.33, .00), (.48, .05),
                 (.62, .22)],
                [(.52, 1.44), (.56, 1.34)]]),
    "l": (.66, [[(0, .2), (.28, .72), (.54, 1.40), (.66, 1.90), (.56, 2.09), (.41, 1.90), (.30, 1.30), (.21, .56),
                 (.22, .14), (.34, .00), (.50, .05), (.66, .22)]]),
    "n": (.98, [[(0, .2), (.18, .62), (.31, 1.01), (.31, 1.01), (.22, .52), (.12, .00), (.12, .00), (.24, .46),
                 (.48, .90), (.70, .99), (.77, .78), (.69, .40), (.65, .13), (.74, .00), (.86, .06), (.98, .22)]]),
    "o": (.90, [[(0, .2), (.26, .66), (.54, .98), (.34, .99), (.16, .73), (.09, .35), (.20, .05), (.42, .04),
                 (.60, .32), (.65, .70), (.56, .97), (.50, .86), (.60, .66), (.76, .62), (.90, .64)]]),
    "p": (.96, [[(0, .2), (.20, .62), (.37, 1.04), (.37, 1.04), (.25, .46), (.10, -.30), (-.01, -.90), (-.01, -.90),
                 (.12, -.18), (.27, .50), (.48, .90), (.70, .99), (.80, .72), (.70, .30), (.48, .04), (.28, .10),
                 (.28, .10), (.50, .00), (.72, .02), (.96, .22)]]),
    "t": (.68, [[(0, .2), (.24, .66), (.45, 1.30), (.60, 1.82), (.60, 1.82), (.46, 1.30), (.30, .64), (.24, .18),
                 (.35, .00), (.52, .05), (.68, .22)],
                [(.10, 1.22), (.42, 1.27), (.80, 1.36)]]),
    "u": (1.02, [[(0, .2), (.18, .62), (.31, 1.01), (.31, 1.01), (.21, .52), (.17, .16), (.28, .00), (.45, .08),
                  (.62, .46), (.76, 1.01), (.76, 1.01), (.66, .52), (.63, .14), (.75, .00), (.88, .06), (1.02, .22)]]),
    "w": (1.22, [[(0, .2), (.17, .62), (.29, 1.01), (.29, 1.01), (.19, .52), (.16, .16), (.26, .00), (.41, .07),
                  (.55, .44), (.64, .94), (.64, .94), (.57, .46), (.56, .14), (.66, .00), (.82, .08), (.98, .46),
                  (1.02, .96), (1.01, .76), (1.08, .62), (1.22, .62)]]),
    "y": (.98, [[(0, .2), (.18, .62), (.31, 1.01), (.31, 1.01), (.20, .50), (.18, .15), (.29, .00), (.46, .08),
                 (.62, .46), (.76, 1.01), (.76, 1.01), (.62, .40), (.46, -.36), (.25, -.82), (.04, -.86),
                 (.08, -.58), (.36, -.32), (.66, -.06), (.98, .22)]]),
    "T": (1.12, [[(.00, 1.62), (.06, 1.94), (.32, 2.10), (.66, 2.02), (1.04, 1.90), (1.42, 1.96), (1.60, 2.16)],
                 [(.88, 1.97), (.74, 1.34), (.56, .60), (.36, .12), (.14, -.02), (-.02, .08), (.02, .28),
                  (.18, .30)]]),
    "M": (1.74, [[(-.04, .22), (.04, .00), (.22, .08), (.40, .72), (.56, 1.50), (.66, 2.06), (.66, 2.06),
                  (.66, 1.36), (.70, .52), (.70, .52), (.92, 1.04), (1.18, 1.62), (1.42, 2.08), (1.42, 2.08),
                  (1.38, 1.36), (1.30, .56), (1.33, .10), (1.48, .00), (1.74, .22)]]),
    "W": (1.80, [[(-.02, 1.72), (.08, 2.02), (.27, 2.06), (.37, 1.80), (.34, 1.10), (.33, .42), (.40, .00),
                  (.40, .00), (.62, .46), (.82, 1.02), (.99, 1.52), (.99, 1.52), (.96, .92), (.96, .36), (1.02, .00),
                  (1.02, .00), (1.28, .48), (1.52, 1.20), (1.61, 1.66), (1.66, 1.92), (1.76, 2.07)]]),
    "L": (1.08, [[(.88, 1.80), (.80, 2.06), (.60, 2.06), (.48, 1.84), (.52, 1.50), (.58, 1.14), (.50, .70),
                  (.34, .26), (.14, .02), (-.02, .05), (.00, .26), (.20, .32), (.44, .16), (.68, .00), (.88, .02),
                  (1.08, .22)]]),
    ",": (.34, [[(.16, .14), (.20, .04), (.14, -.14), (.02, -.28)]]),
    ".": (.34, [[(.10, .12), (.17, .05), (.15, .02)]]),
    " ": (.66, []),
}
CAPS = "TMWL"
JOINS = "adeghilnoptuwy"
SLANT = 0.20


class Lettering:
    """A line of brush writing laid out and ready to be written."""

    def __init__(self, text, xh, cx, baseline, weight=0.17, seed=1, tracking=0.02):
        self.xh = xh
        g = np.random.default_rng(seed)
        glyphs = [(ch, G[ch]) for ch in text]
        width = sum(a for _, (a, _) in glyphs) + tracking * len(glyphs)
        x = cx - (width + SLANT) * xh / 2.0
        strokes = []          # (points in screen space, is_extra)
        run = None
        extras = []

        def flush():
            nonlocal run, extras
            if run is not None:
                strokes.append(run)
                run = None
            strokes.extend(extras)
            extras = []

        prev = " "
        for ch, (adv, lst) in glyphs:
            if ch == " ":
                flush()
                x += (adv + tracking) * xh
                prev = ch
                continue
            lift = g.normal(0, 0.016)

            def place(pts):
                P = np.array(pts, np.float64)
                return np.stack([x + (P[:, 0] + SLANT * P[:, 1]) * xh, baseline - (P[:, 1] + lift) * xh], 1)

            if ch in JOINS and prev in JOINS and run is not None:
                run = np.vstack([run, place(lst[0])[1:]])
                extras.extend(place(s) for s in lst[1:])
            elif ch in JOINS:
                if prev == " " or prev in ",.":
                    flush()
                elif run is not None:
                    flush()
                run = place(lst[0])
                extras.extend(place(s) for s in lst[1:])
            else:
                flush()
                if ch in "ML":      # these lead straight into the next letter
                    run = place(lst[0])
                else:
                    strokes.extend(place(s) for s in lst)
            x += (adv + tracking) * xh
            prev = ch if ch not in "ML" else "a"
        flush()
        self.strokes = [self._shape(s, xh, weight, g, i) for i, s in enumerate(strokes)]
        self.total = sum(s["len"] for s in self.strokes)

    def _shape(self, pts, xh, weight, g, i):
        # split at the doubled points so corners stay crisp
        parts, start = [], 0
        for k in range(1, len(pts)):
            if np.hypot(*(pts[k] - pts[k - 1])) < 1e-6:
                parts.append(pts[start:k])
                start = k
        parts.append(pts[start:])
        dense = [catmull(p, False, 16) if len(p) > 2 else np.linspace(p[0], p[-1], 16) for p in parts if len(p) > 1]
        P = np.vstack(dense)
        step = max(1.2, xh * 0.018)
        seg = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        L = float(seg[-1])
        n = max(6, int(L / step))
        s = np.linspace(0, L, n)
        Q = np.stack([np.interp(s, seg, P[:, 0]), np.interp(s, seg, P[:, 1])], 1)
        d = np.gradient(Q, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
        # a slanted brush: heavy coming down, fine going up and across
        press = np.clip(d[:, 0] * -0.35 + d[:, 1] * 0.94, 0, 1)
        press = cv2.GaussianBlur(press.astype(np.float32)[:, None], (1, 0), max(1.0, xh * 0.07 / step))[:, 0]
        width = weight * xh * (0.30 + 0.88 * press)
        width *= 1.0 + fnoise1(s, 900 + i, 1.0 / (xh * 0.9)) * 0.14
        head = np.clip(s / (xh * 0.16) + 0.55, 0, 1)
        tail = np.clip((L - s) / (xh * 0.34) + 0.14, 0, 1)
        width *= head * tail
        if L < xh * 0.9:                      # dots, commas: a firm dab
            width = np.maximum(width, weight * xh * 0.85 * np.sin(np.linspace(0.55, math.pi - 0.2, n)))
        # where the hairs part: long thin gaps running with the stroke, mostly late in it
        hairs = []
        for h in range(7):
            u = (h + 0.5) / 7.0 - 0.5 + g.normal(0, 0.035)
            dry = fnoise1(s, 1300 + 17 * i + h, 1.0 / (xh * 0.55)) + 0.55 * (s / max(L, 1.0) - 0.62) + abs(u) * 0.5
            hairs.append((u, np.clip((dry - 0.34) * 2.6, 0, 1)))
        return dict(p=Q, w=width, s=s, len=L, d=d, hairs=hairs)

    def mask(self, progress, ss=2):
        """Coverage of everything written so far (0 .. 1 of the whole line)."""
        todo = self.total * float(np.clip(progress, 0, 1))
        cel = Cel(0, 0, W, H, ss=ss)
        gaps = Cel(0, 0, W, H, ss=ss)
        tip = None
        for st in self.strokes:
            if todo <= 0:
                break
            k = int(np.searchsorted(st["s"], todo, side="right"))
            k = max(2, min(len(st["s"]), k))
            P, w = st["p"][:k], st["w"][:k]
            nrm = np.stack([-st["d"][:k, 1], st["d"][:k, 0]], 1)
            cel.fill(np.vstack([P + nrm * (w / 2)[:, None], (P - nrm * (w / 2)[:, None])[::-1]]), (0, 0, 0))
            for j in range(0, k, 2):
                cel.dot(P[j, 0], P[j, 1], w[j] * 0.47, (0, 0, 0))
            cel.dot(P[k - 1, 0], P[k - 1, 1], w[k - 1] * 0.5, (0, 0, 0))
            for u, dry in st["hairs"]:
                dk = dry[:k]
                on = np.flatnonzero(dk > 0.02)
                if not len(on):
                    continue
                for run in np.split(on, np.flatnonzero(np.diff(on) > 1) + 1):
                    if len(run) < 3:
                        continue
                    Q = P[run] + nrm[run] * (w[run] * u)[:, None]
                    wid = np.clip(w[run] * 0.10 * np.minimum(1.0, dk[run] * 1.6), 0.4, None)
                    gaps.stroke_var(Q, wid, (0, 0, 0), float(0.35 + 0.5 * dk[run].mean()))
            tip = P[k - 1] if todo < st["len"] else None
            todo -= st["len"]
        return np.clip(cel.rgba()[..., 3] - gaps.rgba()[..., 3] * 0.85, 0, 1), tip

    def draw(self, rgb, progress, textures, color=INK, bloom=True):
        if progress <= 0:
            return rgb
        a, tip = self.mask(progress)
        # the paper drinks: edges creep along its fibres
        mx, my, grain, pool = textures
        k = float(np.clip(self.xh / 100.0, 0.45, 1.0))
        if k < 1.0:
            ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
            mx, my = xs + (mx - xs) * k, ys + (my - ys) * k
        a = cv2.remap(a, mx, my, cv2.INTER_LINEAR)
        soft = cv2.GaussianBlur(a, (0, 0), max(0.8, self.xh * 0.018))
        a = np.clip(a * 0.92 + soft * 0.24, 0, 1)
        halo = cv2.GaussianBlur(a, (0, 0), max(1.6, self.xh * 0.055)) * (1 - a)
        a = a * np.clip(pool, 0.0, 1.0) + halo * 0.16
        # the tooth of the paper breaking through
        a *= np.clip(grain, 0, 1)
        col = np.zeros(rgb.shape, np.float32) + color
        rgb += (col - rgb) * np.clip(a, 0, 1)[..., None] * 0.97
        if tip is not None and bloom:
            # the wet tip of the brush
            r = self.xh * 0.11
            x0, y0 = int(max(0, tip[0] - r * 3)), int(max(0, tip[1] - r * 3))
            x1, y1 = int(min(W, tip[0] + r * 3)), int(min(H, tip[1] + r * 3))
            if x1 > x0 + 2 and y1 > y0 + 2:
                ys, xs = np.mgrid[y0:y1, x0:x1]
                d = np.hypot(xs - tip[0], ys - tip[1]) / r
                k = (np.clip(1.4 - d, 0, 1) * 0.55)[..., None]
                rgb[y0:y1, x0:x1] += (color - rgb[y0:y1, x0:x1]) * k
        return rgb


def textures(seed=8100):
    """Fibre wobble, dry-brush grain and ink pooling, fixed to the paper."""
    xs, ys = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    nx = (fbm(H, W, 7, seed, 3) - 0.5).astype(np.float32)
    ny = (fbm(H, W, 7, seed + 1, 3) - 0.5).astype(np.float32)
    mx = xs + nx * 4.2
    my = ys + ny * 4.2
    tooth = fbm(H, W, 5, seed + 2, 3).astype(np.float32)
    grain = (1.0 - np.clip((0.37 - tooth) * 1.8, 0, 0.35)).astype(np.float32)
    grain *= (0.95 + 0.10 * fbm(H, W, 3, seed + 3, 2)).astype(np.float32)
    pool = (0.80 + 0.46 * fbm(H, W, 90, seed + 4, 4)).astype(np.float32)
    return mx, my, grain, pool


def paper(seed=8000):
    """Hand-made washi: warm, uneven, with long pale fibres and a few flecks."""
    base = hexc("#f2e9d6")
    img = np.zeros((H, W, 3), np.float32) + base
    img += ((fbm(H, W, 420, seed, 4) - 0.5) * 0.085)[..., None]
    img += ((fbm(H, W, 38, seed + 1, 4) - 0.5) * 0.045)[..., None]
    img += ((fbm(H, W, 4, seed + 2, 3) - 0.5) * 0.050)[..., None]
    g = np.random.default_rng(seed + 3)
    cel = Cel(0, 0, W, H, ss=1)
    for i in range(2600):
        p = np.array((g.uniform(0, W), g.uniform(0, H)))
        a = g.uniform(0, 2 * math.pi)
        L = g.uniform(8, 60) * (2.0 if i % 60 == 0 else 1.0)
        q = p + (math.cos(a) * L, math.sin(a) * L)
        m = (p + q) / 2 + g.normal(0, L * 0.18, 2)
        light = g.random() < 0.55
        col = hexc("#fffaf0") if light else hexc("#a8906c")
        pts = catmull(np.array([p, m, q]), False, 8)
        cel.stroke_var(pts, np.linspace(1.3, 0.3, len(pts)), col, g.uniform(0.14, 0.45 if light else 0.26))
    for i in range(420):
        cel.dot(g.uniform(0, W), g.uniform(0, H), g.uniform(0.5, 2.0), hexc("#7c6448"), alpha=g.uniform(0.15, 0.5))
    over(img, cel.rgba())
    xs, ys = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    r = ((xs - W / 2) / (W * 0.62)) ** 2 + ((ys - H / 2) / (H * 0.66)) ** 2
    img -= (np.clip(r - 0.45, 0, 1) * 0.17)[..., None] * np.array((0.7, 0.9, 1.1), np.float32)
    return np.clip(img, 0, 1)


# ------------------------------------------------------------------ the seal
def _kanji():
    """Seal-carver's renderings of 秋 and 風 on a 100 x 100 square each."""
    aki = [
        # 禾
        [(34, 6), (26, 12), (12, 17)],
        [(5, 33), (46, 31)],
        [(26, 16), (26, 94)],
        [(25, 34), (17, 54), (4, 70)],
        [(29, 40), (36, 48), (44, 57)],
        # 火
        [(57, 28), (59, 38), (56, 50)],
        [(94, 24), (88, 36), (80, 46)],
        [(74, 8), (73, 36), (70, 60), (61, 78), (48, 93)],
        [(73, 47), (80, 68), (88, 82), (96, 90)],
    ]
    kaze = [
        # 几
        [(19, 9), (18, 44), (15, 70), (5, 92)],
        [(19, 11), (50, 10), (79, 9), (79, 12), (79, 46), (82, 76), (89, 90), (95, 88), (95, 74)],
        # the short stroke over the insect
        [(65, 19), (52, 25), (35, 29)],
        # 虫
        [(32, 38), (33, 62)],
        [(32, 38), (66, 37), (65, 61)],
        [(33, 59), (65, 58)],
        [(49, 29), (49, 83)],
        [(27, 85), (48, 82), (68, 77)],
        [(62, 69), (69, 79), (74, 90)],
    ]
    return aki, kaze


def seal(size, seed=8200):
    """The hanko as its own premultiplied layer: white characters cut from red."""
    S = 4
    wpx, hpx = int(size * 1.0), int(size * 1.62)
    m = np.zeros((hpx * S, wpx * S), np.uint8)
    g = np.random.default_rng(seed)
    # the face of the stone, a little worn at the corners
    pts = []
    corners = [(0.045, 0.03), (0.955, 0.025), (0.975, 0.975), (0.03, 0.965)]
    for i in range(4):
        a, b = np.array(corners[i]), np.array(corners[(i + 1) % 4])
        for t in np.linspace(0, 1, 18, endpoint=False):
            p = a + (b - a) * t + g.normal(0, 0.006, 2)
            if t < 0.05 or t > 0.95:
                p = p + (0.5 - p) * 0.035
            pts.append((p[0] * wpx * S, p[1] * hpx * S))
    cv2.fillPoly(m, [np.array(pts, np.int32)], 255, cv2.LINE_AA)
    aki, kaze = _kanji()
    mx0, my0 = 0.11 * wpx, 0.07 * hpx
    cw, ch = 0.78 * wpx, 0.40 * hpx
    for idx, strokes in enumerate((aki, kaze)):
        oy = my0 + idx * (ch + 0.065 * hpx)
        for s in strokes:
            P = np.array(s, np.float64)
            dense = catmull(P, False, 12) if len(P) > 2 else np.linspace(P[0], P[1], 12)
            X = (mx0 + dense[:, 0] / 100.0 * cw) * S
            Y = (oy + dense[:, 1] / 100.0 * ch) * S
            th = size * 0.052 * S
            n = len(X)
            for k in range(n - 1):
                t = k / max(1, n - 2)
                wid = th * (1.08 - 0.30 * t if len(P) > 2 else 1.0)
                cv2.line(m, (int(X[k]), int(Y[k])), (int(X[k + 1]), int(Y[k + 1])), 0, int(max(2, wid)), cv2.LINE_AA)
    a = cv2.resize(m, (wpx, hpx), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
    # uneven seal paste: paper shows through in patches
    patch = fbm(hpx, wpx, max(4, int(size * 0.09)), seed + 1, 4).astype(np.float32)
    fine = fbm(hpx, wpx, 3, seed + 2, 2).astype(np.float32)
    a *= np.clip(1.0 - np.clip((0.36 - patch) * 3.2, 0, 0.55) - np.clip((fine - 0.66) * 2.2, 0, 0.5), 0, 1)
    col = SEAL_RED[None, None, :] * (0.90 + 0.2 * patch)[..., None]
    a = a * 0.96
    return np.dstack([np.clip(col, 0, 1) * a[..., None], a]).astype(np.float32)


def stamp_seal(rgb, layer, cx, cy, age):
    """age: seconds since the stone touched the paper."""
    if age < 0:
        return rgb
    h, w = layer.shape[:2]
    # it lands a touch large and dark, and settles
    k = 1.0 + 0.16 * max(0.0, 1.0 - age / 0.12)
    strength = min(1.0, 0.45 + age / 0.12)
    spread = cv2.resize(layer, (int(w * k), int(h * k)), interpolation=cv2.INTER_LINEAR)
    if age < 0.5:
        bleed = cv2.GaussianBlur(spread, (0, 0), 3.0 + 6.0 * age)
        over(rgb, bleed, int(cx - bleed.shape[1] / 2), int(cy - bleed.shape[0] / 2), 0.35 * (1 - age / 0.5))
    over(rgb, spread, int(cx - spread.shape[1] / 2), int(cy - spread.shape[0] / 2), strength)
    return rgb


def bloom(rgb, x, y, age, textures_, seed=8300):
    """A drop of ink opening on damp paper, then drawn up into the first stroke."""
    if age <= 0 or age >= 1:
        return rgb
    r = 8.0 + 46.0 * (1 - (1 - age) ** 3)
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    n = (fbm(H, W, 16, seed, 4) - 0.5).astype(np.float32)
    d = np.hypot(xs - x, ys - y) + n * r * 1.5
    ring = np.clip((r - d) / (r * 0.55) + 0.15, 0, 1) * smooth(-2, 6, r - d)
    a = ring * 0.55 * (1.0 - smooth(0.35, 1.0, np.float32(age)))
    rgb += (INK - rgb) * a[..., None]
    return rgb
