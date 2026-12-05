"""Hand-drawn maple and ginkgo leaves.  Every leaf is generated with its own
lobes, serrations, cup and colour, then turned in 3-D and inked flat, so no two
are alike and none of them is a particle."""
import math

import cairo
import numpy as np

from .core import hexc, mix, catmull

LEAF_COLORS = {
    "crimson": ("#b81f2a", "#8c1226", "#ef5a3a", "#5c0c1c"),
    "scarlet": ("#e03a22", "#b32320", "#ff7c34", "#781410"),
    "vermilion": ("#ee5f1e", "#c2401c", "#ffa23c", "#86260e"),
    "orange": ("#f28a1e", "#cb6418", "#ffc046", "#8e400c"),
    "amber": ("#f5ae22", "#d08416", "#ffd95c", "#94560c"),
    "gold": ("#f7c92a", "#d49c14", "#ffe974", "#9a6a0a"),
    "ginkgo": ("#f9d632", "#daae18", "#fff088", "#a07a0c"),
    "russet": ("#a8481e", "#7e2e18", "#d4782c", "#521a0e"),
}


def maple_shape(g, lobes=None):
    """(outline, veins) in unit coordinates, stalk junction at the origin, tip up."""
    lobes = lobes or (7 if g.random() < 0.6 else 5)
    if lobes == 7:
        angs = [-128, -86, -44, 0, 44, 86, 128]
        lens = [0.40, 0.68, 0.88, 1.0, 0.88, 0.68, 0.40]
    else:
        angs = [-112, -58, 0, 58, 112]
        lens = [0.56, 0.86, 1.0, 0.86, 0.56]
    skew = g.normal(0, 4.0)
    angs = [a + g.normal(0, 5.5) + skew for a in angs]
    lens = [l * g.uniform(0.86, 1.12) for l in lens]
    wid = g.uniform(0.82, 1.18)
    pts = [(0.015, -0.04)]
    veins = []
    order = list(range(lobes))
    prev_sinus = None
    for k in order:
        a = math.radians(angs[k])
        L = lens[k]
        d = np.array([math.sin(a), math.cos(a)])
        n = np.array([d[1], -d[0]])
        if k == 0:
            s0 = np.array([-0.10, -0.06])
        else:
            am = math.radians((angs[k - 1] + angs[k]) / 2)
            rs = min(lens[k - 1], L) * g.uniform(0.30, 0.44)
            s0 = np.array([math.sin(am), math.cos(am)]) * rs
        pts.append(tuple(s0))
        hw = L * 0.17 * wid
        bend = g.normal(0, 0.05)
        # up one flank in teeth, over the tip, down the other
        for side in (-1, 1):
            seq = [(0.38, 0.90), (0.52, 1.00), (0.64, 0.80), (0.76, 0.56)]
            if side > 0:
                seq = seq[::-1]
                pts.append(tuple(d * L * (1.0 + g.uniform(-0.02, 0.03)) + n * bend * L * 1.6))
            for i, (f, wf) in enumerate(seq):
                p = d * L * f + n * (side * hw * wf + bend * L * f)
                tooth = d * L * 0.055 + n * side * hw * 0.28
                notch = -d * L * 0.012 - n * side * hw * 0.10
                if side < 0:
                    pts.append(tuple(p + notch))
                    pts.append(tuple(p + tooth))
                else:
                    pts.append(tuple(p + tooth))
                    pts.append(tuple(p + notch))
        tip = d * L * 0.9 + n * bend * L * 1.4
        veins.append(np.array([(0, 0), tuple(d * L * 0.45 + n * bend * L * 0.4), tuple(tip)]))
    pts.append((0.10, -0.06))
    return np.array(pts), veins


def ginkgo_shape(g):
    spread = math.radians(g.uniform(46, 68))
    notch = g.uniform(0.06, 0.34)
    base = np.array([0.0, -0.05])
    pts = [(-0.04, -0.04)]
    n = 26
    ph = g.uniform(0, 6)
    for i in range(n + 1):
        t = -1 + 2 * i / n
        a = t * spread
        r = 0.98 + 0.04 * math.sin(i * 1.9 + ph) + g.normal(0, 0.015) - notch * math.exp(-(t * 7) ** 2)
        r *= 1.0 - 0.10 * t * t
        pts.append((math.sin(a) * r, math.cos(a) * r))
    pts.append((0.04, -0.04))
    veins = []
    for i in range(9):
        t = -0.9 + 1.8 * i / 8 + g.normal(0, 0.04)
        a = t * spread
        veins.append(np.array([(0, 0), (math.sin(a * 0.55) * 0.45, math.cos(a * 0.55) * 0.45),
                               (math.sin(a) * 0.80, math.cos(a) * 0.80)]))
    return np.array(pts), veins


class Leaf:
    __slots__ = ("kind", "pts", "veins", "cols", "cup", "stalk", "bend", "id")

    def __init__(self, seed, kind=None, color=None):
        g = np.random.default_rng(seed)
        if kind is None:
            kind = "maple" if g.random() < 0.75 else "ginkgo"
        self.kind = kind
        if color is None:
            if kind == "ginkgo":
                color = "ginkgo" if g.random() < 0.8 else "gold"
            else:
                color = str(g.choice(["crimson", "scarlet", "vermilion", "orange", "amber", "russet"],
                                     p=[0.26, 0.28, 0.18, 0.14, 0.09, 0.05]))
        pts, veins = maple_shape(g) if kind == "maple" else ginkgo_shape(g)
        self.pts = pts
        self.veins = veins
        base = [hexc(c) for c in LEAF_COLORS[color]]
        j = 1 + g.normal(0, 0.05)
        w = g.normal(0, 0.018)
        self.cols = [np.clip(c * j + (w, 0, -w), 0, 1) for c in base]
        self.cup = g.uniform(-0.28, 0.34)
        self.bend = g.normal(0, 0.14)
        self.stalk = np.array([(0, 0), (g.normal(0, 0.07), -0.22), (g.normal(0, 0.14), g.uniform(-0.62, -0.42))])
        self.id = seed


def rot3(rx, ry, rz):
    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return Rz @ Rx @ Ry


def _to_screen(P2, leaf, R, x, y, size):
    P = np.zeros((len(P2), 3))
    P[:, :2] = P2
    P[:, 2] = leaf.cup * (P2[:, 0] ** 2 + P2[:, 1] ** 2 * 0.5) + leaf.bend * P2[:, 0] * P2[:, 1]
    Q = P @ R.T
    per = 1.0 + 0.08 * Q[:, 2]
    return np.stack([x + Q[:, 0] * size * per, y - Q[:, 1] * size * per], 1)


def draw_leaf(ctx, leaf, x, y, size, R, light=1.0, tint=None, tint_amt=0.0, backlit=0.0, line=True,
              alpha=1.0, vein=True):
    """light: <1 darkens (shade side).  tint: atmosphere or glow colour."""
    nz = R[2, 2]
    face_up = nz >= 0
    c_base, c_dark, c_hi, c_line = leaf.cols
    base = c_base if face_up else mix(c_base, c_hi, 0.35)
    if abs(nz) < 0.45:
        base = mix(base, c_dark, 0.45)

    def shade(c):
        c = np.clip(c * light, 0, 1)
        if backlit > 0:
            # light through the blade: hotter and more saturated, not paler
            lum = float(c @ np.array([0.3, 0.59, 0.11]))
            sat = np.clip(lum + (c - lum) * (1 + 0.45 * backlit), 0, 1)
            glow = np.clip(c_hi * np.array([1.06, 0.98, 0.82]), 0, 1)
            c = np.clip(mix(sat * (1 + 0.16 * backlit), glow, 0.38 * backlit), 0, 1)
        if tint is not None and tint_amt > 0:
            c = mix(c, tint, tint_amt)
        return c

    def path(pts):
        ctx.move_to(pts[0, 0], pts[0, 1])
        for px, py in pts[1:]:
            ctx.line_to(px, py)
        ctx.close_path()

    if size < 5.5:
        P = _to_screen(leaf.pts[::3], leaf, R, x, y, size * 1.08)
        c = shade(base)
        ctx.set_source_rgba(c[0], c[1], c[2], alpha)
        path(P)
        ctx.fill()
        return
    P = _to_screen(leaf.pts, leaf, R, x, y, size)
    c = shade(base)
    ctx.set_source_rgba(c[0], c[1], c[2], alpha)
    path(P)
    ctx.fill()
    # one half of the blade turned from the light
    ctx.save()
    path(P)
    ctx.clip()
    half = _to_screen(np.array([(0.0, -0.3), (1.4, -0.3), (1.4, 1.5), (0.02, 1.5), (0.05, 0.55), (0.0, 0.2)]),
                      leaf, R, x, y, size)
    c = shade(mix(base, c_dark, 0.62))
    ctx.set_source_rgba(c[0], c[1], c[2], alpha * (0.9 if backlit < 0.5 else 0.45))
    path(half)
    ctx.fill()
    if size > 13:
        hi = _to_screen(np.array([(-0.9, 0.1), (-0.45, 0.62), (-0.12, 0.95), (-0.06, 0.45), (-0.3, 0.12)]),
                        leaf, R, x, y, size)
        c = shade(c_hi)
        ctx.set_source_rgba(c[0], c[1], c[2], alpha * (0.55 if backlit < 0.5 else 0.8))
        path(hi)
        ctx.fill()
    ctx.restore()
    if vein and size > 11:
        c = mix(c_line, c_dark, 0.5) if backlit > 0.4 else shade(c_line)
        ctx.set_source_rgba(c[0], c[1], c[2], alpha * 0.75)
        ctx.set_line_width(max(0.7, size * 0.022))
        for v in leaf.veins:
            q = _to_screen(v, leaf, R, x, y, size)
            ctx.move_to(q[0, 0], q[0, 1])
            ctx.curve_to(q[1, 0], q[1, 1], q[1, 0], q[1, 1], q[2, 0], q[2, 1])
            ctx.stroke()
    c = shade(c_line)
    st = _to_screen(leaf.stalk, leaf, R, x, y, size)
    ctx.set_source_rgba(c[0], c[1], c[2], alpha)
    ctx.set_line_width(max(0.8, size * 0.045))
    ctx.move_to(st[0, 0], st[0, 1])
    ctx.curve_to(st[1, 0], st[1, 1], st[1, 0], st[1, 1], st[2, 0], st[2, 1])
    ctx.stroke()
    if line and size > 15:
        ctx.set_source_rgba(c[0], c[1], c[2], alpha * 0.85)
        ctx.set_line_width(min(2.4, max(0.8, size * 0.022)))
        path(P)
        ctx.stroke()


def leaf_set(n, seed, kind=None, color=None):
    return [Leaf(seed * 100003 + i, kind=kind, color=color) for i in range(n)]


# ------------------------------------------------------------------ feather
def hawk_feather(cel, x, y, length, ang, turn=0.0, bend=0.12, tone=None, lw=2.2, seed=3):
    """The long barred hawk feather.  (x,y) is its middle; ang: direction of the
    tip (radians, screen coords); turn flips it as it tumbles."""
    t = tone or {}
    cream = hexc(t.get("cream", "#e6d3b0"))
    cream_sh = hexc(t.get("cream_sh", "#bfa583"))
    bar = hexc(t.get("bar", "#5a3a28"))
    bar_sh = hexc(t.get("bar_sh", "#3c2420"))
    tip_c = hexc(t.get("tip", "#6e4a30"))
    line = hexc(t.get("line", "#2e1c16"))
    shaft = hexc(t.get("shaft", "#f6ecd6"))
    g = np.random.default_rng(seed)
    ct = math.cos(turn)
    n = 60
    s = np.linspace(0, 1, n)
    axis = np.stack([(s - 0.5) * length, bend * length * ((s - 0.5) ** 2 - 0.08)], 1)
    w = np.interp(s, [0, 0.13, 0.2, 0.34, 0.55, 0.75, 0.88, 0.95, 1.0], [0, 0.0, 0.05, 0.09, 0.102, 0.086, 0.052, 0.026, 0]) * length
    outer = w * 0.72
    inner = w * 1.12
    # barb splits
    for pos, depth, side in ((0.42, 0.55, 1), (0.66, 0.4, -1), (0.80, 0.5, 1)):
        i = int(pos * n)
        arr = inner if side > 0 else outer
        arr[i] *= (1 - depth)
        arr[i + 1] *= (1 - depth * 0.35)
    flat = max(0.12, abs(ct))
    up = axis + np.stack([np.zeros(n), -outer * flat], 1)
    dn = axis + np.stack([np.zeros(n), inner * flat], 1)
    vane = np.vstack([up, dn[::-1]])
    R = np.array([[math.cos(ang), -math.sin(ang)], [math.sin(ang), math.cos(ang)]])

    def tr(p):
        return p @ R.T + (x, y)

    V = tr(vane)
    back = ct < 0
    cel.fill(V, cream_sh if back else cream)
    with cel.clip(V):
        lower = tr(np.vstack([axis, dn[::-1]]))
        cel.fill(lower, cream_sh, 0.85)
        # chevron bars
        for k, pos in enumerate((0.27, 0.40, 0.53, 0.66, 0.79)):
            wid = 0.044 + 0.009 * math.sin(k * 2.3)
            i0, i1 = int(pos * (n - 1)), int((pos + wid) * (n - 1))
            for side, arr, col in ((-1, outer, bar), (1, inner, bar_sh)):
                a = axis[i0:i1 + 1]
                shift = np.array([length * 0.055, 0])
                edge0 = a[0] + shift + (0, side * arr[i0] * flat * 1.4)
                edge1 = a[-1] + shift * 1.2 + (0, side * arr[i1] * flat * 1.4)
                poly = np.vstack([a, edge1[None], edge0[None]])
                cel.fill(tr(poly), col)
        i0 = int(0.91 * n)
        cel.fill(tr(np.vstack([up[i0:] + (0, -4), (dn[i0:] + (0, 4))[::-1]])), tip_c)
        # barbs
        for i in range(int(0.2 * n), n - 3, 2):
            for side, arr in ((-1, outer), (1, inner)):
                p0 = axis[i]
                p1 = axis[min(n - 1, i + 6)] + (0, side * arr[min(n - 1, i + 6)] * flat * 1.1)
                cel.stroke_var(tr(np.linspace(p0, p1, 6)), np.linspace(lw * 0.45, 0.2, 6), line, 0.28)
    cel.ink(V, lw, line, closed=True, seed=seed)
    # down at the root
    for i in range(14):
        p0 = axis[int(0.19 * n)] + (g.uniform(-0.03, 0.03) * length, 0)
        side = 1 if i % 2 else -1
        p1 = p0 + (-g.uniform(0.0, 0.07) * length, side * g.uniform(0.02, 0.075) * length * flat)
        mid = (p0 + p1) / 2 + (g.uniform(-0.01, 0.01) * length, side * 0.01 * length)
        c = catmull(np.array([p0, mid, p1]), samples=6)
        cel.stroke_var(tr(c), np.linspace(lw * 1.3, 0.2, len(c)), cream, 0.92)
    rach = catmull(axis[::6], samples=8)
    cel.stroke_var(tr(rach), np.linspace(lw * 2.1, 0.5, len(rach)), line, 0.9)
    cel.stroke_var(tr(rach), np.linspace(lw * 1.1, 0.25, len(rach)), shaft)


# ------------------------------------------------------------------ boughs
def bough_leaves(spine, widths, seed, n_clusters=38, per=(7, 16), size=(18, 40), spread=70.0,
                 colors=("crimson", "scarlet", "vermilion", "orange")):
    """Lay out a maple bough: returns (twigs, items) where each item is a dict
    with the leaf, where it hangs, its attitude and how deep it sits."""
    g = np.random.default_rng(seed)
    S = catmull(spine, samples=40)
    n = len(S)
    twigs, items = [], []
    p = np.arange(1, len(colors) + 1)[::-1].astype(np.float64)
    p /= p.sum()
    for c in range(n_clusters):
        f = g.uniform(0.06, 1.0) ** 0.85
        j = int(f * (n - 1))
        base = S[j]
        off = np.array([g.normal(0, spread * 0.62), g.normal(0, spread * 0.55) - spread * 0.15])
        tipp = base + off
        mid = base + off * 0.5 + (g.normal(0, 8), -abs(g.normal(0, 14)))
        twigs.append((np.array([base, mid, tipp]), max(1.5, np.interp(f, [0, 1], [widths * 0.22, widths * 0.08]))))
        col = str(g.choice(colors, p=p))
        depth = g.random()
        for k in range(int(g.integers(per[0], per[1]))):
            pos = tipp + g.normal(0, spread * 0.27, 2) * (1.0, 0.72)
            own = col if g.random() < 0.8 else str(g.choice(colors))
            items.append(dict(leaf=Leaf(seed * 7919 + c * 131 + k, kind="maple", color=own), pos=pos,
                              size=g.uniform(*size), rx=g.normal(0.55, 0.45), ry=g.normal(0, 0.55),
                              rz=g.normal(math.pi, 0.9), depth=depth + g.normal(0, 0.08), phase=g.uniform(0, 6.28),
                              height=float(f)))
    items.sort(key=lambda it: it["depth"])
    return twigs, items


def draw_bough(cel, spine, widths, twigs, items, light=1.0, tint=None, tint_amt=0.0, wood=(0.18, 0.1, 0.12),
               backlit=0.0, sway=None, wood_hi=None, top_light=True):
    """sway(item) -> (dx, dy, dr) lets the wind move each leaf for itself."""
    S = catmull(spine, samples=40)
    w = np.linspace(widths, widths * 0.18, len(S))
    cel.stroke_var(S, w, wood)
    if wood_hi is not None:
        cel.stroke_var(S - (0, widths * 0.2), w * 0.22, wood_hi, 0.8)
    for pts, wd in twigs:
        c = catmull(pts, samples=10)
        cel.stroke_var(c, np.linspace(wd * 1.6, wd * 0.5, len(c)), wood)
    ys = [it["pos"][1] for it in items] or [0]
    y0, y1 = min(ys), max(ys)
    for it in items:
        dx = dy = dr = 0.0
        if sway is not None:
            dx, dy, dr = sway(it)
        lt = light * (0.62 + 0.46 * min(1.0, max(0.0, it["depth"])))
        if top_light:
            lt *= 1.10 - 0.28 * (it["pos"][1] - y0) / max(1.0, y1 - y0)
        R = rot3(it["rx"] + dr * 0.8, it["ry"] + dr * 0.5, it["rz"] + dr)
        draw_leaf(cel.ctx, it["leaf"], it["pos"][0] + dx, it["pos"][1] + dy, it["size"], R, light=lt, tint=tint,
                  tint_amt=tint_amt, backlit=backlit * min(1.0, max(0.0, it["depth"])))
