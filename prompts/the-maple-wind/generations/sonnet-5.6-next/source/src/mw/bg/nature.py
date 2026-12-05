"""Close-range painting: bark, cedar sprays, rock, moss, grass, the sacred rope."""
import math

import cv2
import numpy as np
from scipy.spatial import cKDTree

from .. import brush as br
from ..core import (blur, catmull, fbm, fnoise1, hexc, mix, new_layer, over_rgba, poly_mask,
                    resample, rough_edge, smooth, value_noise)


def H(c):
    return hexc(c) if isinstance(c, str) else np.asarray(c, np.float32)


BARK_DAWN = dict(deep="#17131f", mid="#35293a", light="#56465a", rim="#8e8cb4", moss_d="#1d2a31",
                 moss="#2c4241", moss_l="#506c66", lichen="#7d8098")
BARK_DAY = dict(deep="#2c1a14", mid="#5e3a2a", light="#8e5e40", rim="#e8b27c", moss_d="#2c3c16",
                moss="#566a20", moss_l="#9cae40", lichen="#b8ae8c")
BARK_SUNRISE = dict(deep="#2a1624", mid="#613042", light="#9a5446", rim="#ffbc7a", moss_d="#2a3020",
                    moss="#585c22", moss_l="#b8a038", lichen="#c8a090")


def limb_field(h, w, spine, widths):
    """Per pixel: (u along the limb in px, v across -1..1, half width, inside distance)."""
    S = resample(catmull(spine, samples=40), 1.5)
    t = np.linspace(0, 1, len(S))
    hw = np.interp(t, np.linspace(0, 1, len(widths)), np.asarray(widths, np.float64)) * 0.5
    x0 = int(max(0, (S[:, 0] - hw).min() - 24))
    x1 = int(min(w, (S[:, 0] + hw).max() + 24))
    y0 = int(max(0, (S[:, 1] - hw).min() - 24))
    y1 = int(min(h, (S[:, 1] + hw).max() + 24))
    if x1 <= x0 or y1 <= y0:
        return None
    xs, ys = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
    tree = cKDTree(S)
    dist, idx = tree.query(np.stack([xs.ravel(), ys.ravel()], 1), workers=1)
    dist = dist.reshape(xs.shape).astype(np.float32)
    idx = idx.reshape(xs.shape)
    tang = np.gradient(S, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    dx = xs - S[idx, 0]
    dy = ys - S[idx, 1]
    arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(S, axis=0), axis=1))])
    # along / across coordinates (grain keeps running straight past the ends)
    u = (arc[idx] + tang[idx, 0] * dx + tang[idx, 1] * dy).astype(np.float32)
    r = hw[idx].astype(np.float32)
    v = np.clip((tang[idx, 0] * dy - tang[idx, 1] * dx) / np.maximum(r, 1), -1.4, 1.4).astype(np.float32)
    return dict(box=(x0, y0, x1, y1), u=u, v=v, r=r, d=dist, S=S, hw=hw, tang=tang, arc=arc)


def trunk(layer, spine, widths, pal, seed=1, lx=-1.0, twist=0.9, moss=0.4, rough=1.0, furrow=1.0,
          strokes=True, moss_side=None, highlight=True):
    """An old twisted trunk or branch."""
    h, w = layer.shape[:2]
    F = limb_field(h, w, spine, widths)
    if F is None:
        return None
    x0, y0, x1, y1 = F["box"]
    u, v, r, d = F["u"], F["v"], F["r"], F["d"]
    bh, bw = u.shape
    maxw = float(max(widths))
    # lumpy, broken silhouette
    ew = (fbm(bh, bw, max(6, maxw * 0.16), seed + 2, 4) - 0.5) * maxw * 0.13 * rough
    alpha = np.clip(r - d + ew + 0.5, 0, 1)
    phi = np.arcsin(np.clip(v, -1, 1))
    # furrows spiral round the cylinder
    nu = 512
    g = np.random.default_rng(seed)
    base_n = max(6, int((6 + maxw / 34.0) * furrow))
    ang = phi + twist * u / (max(maxw, 30) * 2.4) + (fbm(bh, bw, maxw * 0.3 + 8, seed + 3, 3) - 0.5) * 0.85
    coord = ang * base_n / math.pi + (fbm(bh, bw, maxw * 0.12 + 4, seed + 4, 3) - 0.5) * 2.2
    ridge = np.abs((coord % 1.0) - 0.5) * 2.0
    fine = np.abs(((coord * 2.7 + fbm(bh, bw, 11, seed + 5, 3)) % 1.0) - 0.5) * 2.0
    deep, mid, light, rim = H(pal["deep"]), H(pal["mid"]), H(pal["light"]), H(pal["rim"])
    la = -lx * -0.95  # lit side of the cylinder
    lam = np.clip(np.cos(phi - lx * 1.0), 0, 1)
    # screen-left light: v<0 is one side of the spine; orient with the tangent
    tang = F["tang"].mean(0)
    flip = 1.0 if tang[1] < 0 else -1.0
    if abs(tang[0]) > abs(tang[1]):
        flip = -1.0 if tang[0] > 0 else 1.0
    lam = np.clip(np.cos(phi - flip * lx * 1.05), 0, 1)
    tone = lam + (fbm(bh, bw, maxw * 0.3 + 6, seed + 6, 4) - 0.5) * 0.7
    col = mix(deep, mid, smooth(0.05, 0.55, tone)[..., None])
    col = mix(col, light, smooth(0.55, 0.95, tone)[..., None])
    grooves = smooth(0.72, 0.97, ridge)
    col = mix(col, deep * 0.78, (grooves * 0.85)[..., None])
    crest = smooth(0.0, 0.35, 0.35 - ridge) * smooth(0.45, 0.85, tone)
    col = mix(col, light * 1.12, (crest * 0.6)[..., None])
    col = mix(col, deep, (smooth(0.82, 1.0, fine) * 0.4)[..., None])
    col += ((fbm(bh, bw, 3.5, seed + 7, 2) - 0.5) * 0.09)[..., None]
    if highlight:
        rimmask = smooth(0.68, 0.97, flip * lx * v) * smooth(0.35, 0.75, fbm(bh, bw, 13, seed + 8, 3, cell_y=30))
        col = mix(col, rim, (rimmask * 0.8)[..., None])
    sub = layer[y0:y1, x0:x1]
    a = alpha[..., None]
    sub[..., :3] = sub[..., :3] * (1 - a) + np.clip(col, 0, 1) * a
    sub[..., 3:4] = sub[..., 3:4] * (1 - a) + a

    S, hwS, tangS, arc = F["S"], F["hw"], F["tang"], F["arc"]
    nrm = np.stack([-tangS[:, 1], tangS[:, 0]], 1)
    L = arc[-1]
    if strokes:
        n = int(L * maxw / 900 * furrow) + 8
        for i in range(n):
            s0 = g.uniform(0, 1) * L
            ln = g.uniform(0.6, 2.6) * maxw * 0.6
            ss = np.linspace(s0, min(L, s0 + ln), 24)
            if ss[-1] - ss[0] < 6:
                continue
            ph0 = g.uniform(-1.45, 1.45)
            ph = ph0 - twist * (ss - s0) / (max(maxw, 30) * 2.4) + fnoise1(ss, seed + i, 1 / 40.0) * 0.16
            keep = np.abs(ph) < 1.52
            if keep.sum() < 4:
                continue
            j = np.searchsorted(arc, ss[keep]).clip(0, len(S) - 1)
            pts = S[j] + nrm[j] * (hwS[j] * np.sin(ph[keep]))[:, None]
            litness = math.cos(ph0 - flip * lx * 1.05)
            if g.random() < 0.55:
                c = deep * g.uniform(0.7, 1.0)
                op = 0.75
            else:
                c = mix(mid, light, max(0, litness)) * g.uniform(0.95, 1.2)
                op = 0.6 * max(0.25, litness)
            br.stroke(layer, pts, g.uniform(1.4, max(2.0, maxw * 0.026)), np.clip(c, 0, 1), opacity=op,
                      soft=1.0, bristle=0.55, dry=0.3, seed=seed + i, taper=(0.3, 0.5))
    if moss > 0:
        md, mm, ml = H(pal["moss_d"]), H(pal["moss"]), H(pal["moss_l"])
        side = moss_side if moss_side is not None else flip * lx
        dab = br.Dabs()
        npatch = int(L / (maxw * 0.42 + 8) * 2.4 * moss) + 1
        for i in range(npatch):
            s0 = g.uniform(0, L)
            j = int(np.searchsorted(arc, s0).clip(0, len(S) - 1))
            ph = side * g.uniform(0.25, 1.35) if g.random() < 0.75 else g.uniform(-1.4, 1.4)
            c = S[j] + nrm[j] * hwS[j] * math.sin(ph)
            rx = hwS[j] * g.uniform(0.07, 0.24)
            ry = rx * g.uniform(1.4, 3.6)
            a0 = math.atan2(tangS[j, 1], tangS[j, 0])
            m = int(rx * ry / 5.0) + 6
            t1 = g.normal(0, 0.45, m)
            t2 = g.normal(0, 0.45, m)
            px = c[0] + math.cos(a0) * t1 * ry - math.sin(a0) * t2 * rx
            py = c[1] + math.sin(a0) * t1 * ry + math.cos(a0) * t2 * rx
            # clumps shaded below, lit above
            val = np.clip(0.45 - (py - c[1]) / (rx + 1) * 0.35 - (px - c[0]) / (rx + 1) * 0.25 * -lx + g.normal(0, 0.18, m), 0, 1)
            order = np.argsort(val)
            cols = np.where(val[:, None] < 0.45, mix(md, mm, (val / 0.45)[:, None]), mix(mm, ml, ((val - 0.45) / 0.55)[:, None]))
            sz = np.clip(hwS[j] * 0.027, 1.2, 4.6)
            ij = np.searchsorted(arc, np.clip(s0 + t1 * ry, 0, L)).clip(0, len(S) - 1)
            lat = (px - S[ij, 0]) * nrm[ij, 0] + (py - S[ij, 1]) * nrm[ij, 1]
            ok = (np.abs(lat) < hwS[ij] * 1.02)[order]
            o = order[ok]
            dab.add(px[o], py[o], g.uniform(0.7, 1.6, len(o)) * sz, g.uniform(0.6, 1.2, len(o)) * sz * 0.8, cols[o],
                    angle=g.uniform(0, 3.14, len(o)), opacity=0.93, shape=br.RAGGED, hard=0.7, tooth=0.15, g=g)
        dab.paint(layer)
        # pale lichen freckles
        n = int(L * maxw / 2600)
        s = g.uniform(0, L, n)
        j = np.searchsorted(arc, s).clip(0, len(S) - 1)
        ph = g.uniform(-1.2, 1.2, n)
        p = S[j] + nrm[j] * (hwS[j] * np.sin(ph))[:, None]
        dl = br.Dabs()
        dl.add(p[:, 0], p[:, 1], g.uniform(1.2, 4.5, n), g.uniform(1.0, 3.0, n), H(pal["lichen"]),
               angle=g.uniform(0, 3.14, n), opacity=g.uniform(0.2, 0.7, n), shape=br.RAGGED, hard=0.8, g=g)
        dl.paint(layer)
    np.clip(layer, 0, 1, out=layer)
    return F


def knot(layer, cx, cy, rx, ry, pal, seed, ang=0.0):
    g = np.random.default_rng(seed)
    deep, mid, light = H(pal["deep"]), H(pal["mid"]), H(pal["light"])
    for k in range(6):
        f = 1.0 + 0.16 * (5 - k)
        t = np.linspace(0, 2 * math.pi, 60)
        pts = np.stack([cx + np.cos(t) * rx * f * math.cos(ang) - np.sin(t) * ry * f * math.sin(ang),
                        cy + np.cos(t) * rx * f * math.sin(ang) + np.sin(t) * ry * f * math.cos(ang)], 1)
        pts += np.stack([fnoise1(t, seed + k, 3.0), fnoise1(t, seed + k + 9, 3.0)], 1) * rx * 0.06
        br.stroke(layer, pts, 2.2 + k * 0.4, mix(light, deep, 0.35 + 0.1 * k) if k % 2 else mix(mid, light, 0.5),
                  opacity=0.75, bristle=0.4, dry=0.2, seed=seed + k, taper=(0.2, 0.2))
    d = br.Dabs()
    d.add([cx], [cy], rx * 0.62, ry * 0.62, deep * 0.5, angle=ang, shape=br.RAGGED, hard=0.7, seed=0.4)
    d.paint(layer)


def foliage_pad(d, cx, cy, rx, ry, pal, g, lx=-1.0, density=1.0, depth=0.0, droop=0.0):
    """A cloud of sugi needles: clumps of short strokes curving up and out."""
    sh, mid, lit, hi = [H(c) for c in pal]
    d.add([cx], [cy + ry * 0.15], rx * 0.86, ry * 0.70, sh, shape=br.BLOB, hard=0.85, seed=g.random(), extra=5,
          depth=depth)
    n = int(rx * ry / 190.0 * density) + 7
    pts = []
    for i in range(n):
        a = g.uniform(0, 2 * math.pi)
        rr = math.sqrt(g.random())
        x = cx + math.cos(a) * rr * rx
        y = cy + math.sin(a) * rr * ry + droop * abs(math.cos(a)) * rr * ry
        pts.append((y, x, math.cos(a) * rr, math.sin(a) * rr))
    pts.sort()
    for y, x, ux, uy in pts[::-1]:
        s = g.uniform(0.7, 1.25) * min(rx, ry * 2.2) * 0.17 + 3
        val = np.clip(0.5 - uy * 0.55 + lx * ux * 0.3 + g.normal(0, 0.16), 0, 1)
        d.add([x], [y + s * 0.18], s * 1.05, s * 0.68, mix(sh, mid, val * 0.55), shape=br.BLOB, hard=0.8,
              seed=g.random(), extra=6, depth=depth)
        m = int(7 + s * 0.45)
        ang = g.uniform(-math.pi * 1.02, 0.02 * math.pi, m)
        ln = g.uniform(0.35, 0.8, m) * s
        px = x + np.cos(ang) * ln * 0.75
        py = y + np.sin(ang) * ln * 0.55
        lvl = np.clip(val + (-np.sin(ang)) * 0.35 - 0.25 + g.normal(0, 0.18, m), 0, 1)
        cols = np.where(lvl[:, None] < 0.55, mix(sh, mid, (lvl / 0.55)[:, None]), mix(mid, lit, ((lvl - 0.55) / 0.45)[:, None]))
        d.add(px, py, ln * 0.62, np.maximum(1.0, s * 0.085), cols, angle=ang + g.normal(0, 0.2, m) - 0.25 * np.cos(ang),
              shape=br.NEEDLE, hard=0.75, depth=depth, g=g)
        if val > 0.6:
            k = int(1 + s * 0.12)
            ang = g.uniform(-math.pi * 0.85, -math.pi * 0.15, k) + lx * 0.4
            d.add(x + np.cos(ang) * s * 0.7, y + np.sin(ang) * s * 0.55, s * 0.22, max(0.8, s * 0.05), hi,
                  angle=ang, shape=br.NEEDLE, hard=0.7, depth=depth, g=g)


CEDAR_DAWN = ("#10202c", "#1d3540", "#345455", "#6d8a8e")
CEDAR_DAY = ("#13281f", "#29482c", "#4e6c30", "#a7a548")
CEDAR_SUNRISE = ("#1c1c2c", "#33442e", "#6e6a30", "#eab050")


def grass_tuft(layer, x, y, length, n, pal, seed, spread=0.9, bend=0.0, width=3.0):
    g = np.random.default_rng(seed)
    for i in range(n):
        a = -math.pi / 2 + g.uniform(-spread, spread)
        L = length * g.uniform(0.45, 1.0)
        t = np.linspace(0, 1, 14)
        droop = g.uniform(0.2, 1.0) * L * 0.45
        px = x + g.normal(0, length * 0.08) + np.cos(a) * L * t + bend * L * t ** 2
        py = y + np.sin(a) * L * t + droop * t ** 2.2
        c = H(pal[int(g.integers(0, len(pal)))])
        br.stroke(layer, np.stack([px, py], 1), width * g.uniform(0.6, 1.3), c, soft=0.9, bristle=0.2, dry=0.1,
                  seed=seed + i, taper=(0.02, 0.9))


def fern(layer, x, y, ang, length, pal, seed):
    g = np.random.default_rng(seed)
    t = np.linspace(0, 1, 18)
    sx = x + np.cos(ang) * length * t
    sy = y + np.sin(ang) * length * t + length * 0.35 * t ** 2
    br.stroke(layer, np.stack([sx, sy], 1), 3.0, H(pal[0]), bristle=0.1, dry=0.0, seed=seed, taper=(0.02, 0.8))
    d = br.Dabs()
    for i in range(1, 17):
        L = length * 0.19 * (1 - t[i]) ** 0.55 + 3
        tx, ty = sx[i] - sx[i - 1], sy[i] - sy[i - 1]
        a0 = math.atan2(ty, tx)
        for s in (-1, 1):
            a = a0 + s * 1.15 + g.normal(0, 0.12)
            c = H(pal[1 + int(g.integers(0, len(pal) - 1))])
            d.add([sx[i] + math.cos(a) * L * 0.5], [sy[i] + math.sin(a) * L * 0.5], L * 0.55, L * 0.16, c, angle=a,
                  shape=br.LEAF, hard=0.8, g=g)
    d.paint(layer)


ROCK_DAWN = dict(deep="#201f30", mid="#3d3c54", light="#605e7a", top="#8a88aa", moss="#32484a", moss_l="#5c7670")
ROCK_DAY = dict(deep="#3a3038", mid="#6c5e5c", light="#9c8a7a", top="#cfba9c", moss="#58662a", moss_l="#a6aa44")


def rocks(layer, outline, pal, seed=1, facets=26, moss=0.6, lx=-1.0, crack=1.0):
    """A craggy mass: broken planes, cracks, lit ledges and moss."""
    g = np.random.default_rng(seed)
    h, w = layer.shape[:2]
    mask = poly_mask(h, w, [np.asarray(outline)])
    mask = rough_edge(mask, 7.0, 20, seed + 1)
    ys, xs = np.nonzero(mask > 0.5)
    if len(xs) == 0:
        return
    x0, x1, y0, y1 = max(0, xs.min() - 8), min(w, xs.max() + 9), max(0, ys.min() - 8), min(h, ys.max() + 9)
    sub = mask[y0:y1, x0:x1]
    bh, bw = sub.shape
    deep, mid, light, top = H(pal["deep"]), H(pal["mid"]), H(pal["light"]), H(pal["top"])
    # voronoi planes stretched vertically, wobbled
    area = float(len(xs))
    seeds = np.stack([g.uniform(x0, x1, facets * 3), g.uniform(y0, y1, facets * 3)], 1)
    inside = mask[seeds[:, 1].astype(int), seeds[:, 0].astype(int)] > 0.5
    seeds = seeds[inside][:facets] if inside.sum() > 3 else seeds[:facets]
    X, Y = np.meshgrid(np.arange(x0, x1, dtype=np.float32), np.arange(y0, y1, dtype=np.float32))
    wx = (fbm(bh, bw, 60, seed + 3, 4) - 0.5) * 60
    wy = (fbm(bh, bw, 60, seed + 4, 4) - 0.5) * 40
    tree = cKDTree(seeds * (1.0, 0.55))
    dd, idx = tree.query(np.stack([(X + wx).ravel(), (Y + wy).ravel() * 0.55], 1), k=2, workers=1)
    idx0 = idx[:, 0].reshape(bh, bw)
    edge = (dd[:, 1] - dd[:, 0]).reshape(bh, bw).astype(np.float32)
    tones = g.uniform(0, 1, len(seeds))
    grad = (Y - y0) / max(1, y1 - y0)
    tone = tones[idx0].astype(np.float32) * 0.8 + 0.25 - grad * 0.25 + (fbm(bh, bw, 26, seed + 5, 4) - 0.5) * 0.55
    col = mix(deep, mid, smooth(0.05, 0.5, tone)[..., None])
    col = mix(col, light, smooth(0.55, 0.9, tone)[..., None])
    col = mix(col, deep * 0.8, ((1 - smooth(0.0, 4.0, edge)) * 0.75 * crack)[..., None])
    # lit lips along the upper edge of each plane
    up = np.roll(idx0, 5, axis=0)
    lip = (idx0 != up).astype(np.float32)
    lip = cv2.GaussianBlur(lip, (0, 0), 1.0) * smooth(0.35, 0.65, fbm(bh, bw, 22, seed + 6, 3))
    col = mix(col, top, (np.clip(lip, 0, 1) * 0.65)[..., None])
    col += ((fbm(bh, bw, 4, seed + 7, 2) - 0.5) * 0.1)[..., None]
    a = sub[..., None]
    dst = layer[y0:y1, x0:x1]
    dst[..., :3] = dst[..., :3] * (1 - a) + np.clip(col, 0, 1) * a
    dst[..., 3:4] = dst[..., 3:4] * (1 - a) + a
    # brush drags down the faces
    n = int(area / 900)
    pick = g.integers(0, len(xs), n)
    d = br.Dabs()
    base = layer[ys[pick], xs[pick], :3]
    jit = base * (1 + g.normal(0, 0.14, (n, 1)))
    d.add(xs[pick], ys[pick], g.uniform(6, 30, n), g.uniform(2, 6, n), np.clip(jit, 0, 1),
          angle=math.pi / 2 + g.normal(0, 0.3, n), opacity=g.uniform(0.3, 0.7, n), shape=br.RAGGED, hard=0.6,
          bristle=0.7, tooth=0.25, g=g)
    d.paint(layer)
    if moss > 0:
        # moss settles on whatever faces the sky
        top_edge = np.argmax(mask > 0.5, axis=0)
        has = (mask > 0.5).any(axis=0)
        cols_x = np.nonzero(has)[0]
        dm = br.Dabs()
        md, ml = H(pal["moss"]), H(pal["moss_l"])
        n = int(len(cols_x) * moss * 1.2)
        px = g.choice(cols_x, n)
        field = fbm(1, w, 80, seed + 9, 3)[0]
        keep = field[px] > 0.42
        px = px[keep]
        py = top_edge[px] + np.abs(g.normal(0, 7, len(px))) + 2
        val = g.random(len(px))
        dm.add(px, py, g.uniform(3, 11, len(px)), g.uniform(2, 5, len(px)), mix(md, ml, (val * np.clip(1 - (py - top_edge[px]) / 16, 0, 1))[:, None]),
               angle=g.normal(0, 0.3, len(px)), shape=br.RAGGED, hard=0.7, tooth=0.2, g=g)
        # ledge moss on inner planes
        pick = g.integers(0, len(xs), int(area / 2600 * moss))
        for i in pick:
            cx, cy = xs[i], ys[i]
            m = 16
            dm.add(cx + g.normal(0, 11, m), cy + g.normal(0, 3, m), g.uniform(2, 7, m), g.uniform(1.5, 3.5, m),
                   mix(md, ml, g.random((m, 1)) ** 2), shape=br.RAGGED, hard=0.7, tooth=0.2, opacity=0.9, g=g)
        dm.paint(layer)
    np.clip(layer, 0, 1, out=layer)


def rope(layer, spine, width, seed, pal=("#8a7650", "#b8a070", "#d8c694", "#3e3226"), twist_len=1.15):
    """Twisted straw rope: overlapping strands with fibres and fray."""
    g = np.random.default_rng(seed)
    S = resample(catmull(spine, samples=40), 2.0)
    arc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(S, axis=0), axis=1))])
    L = arc[-1]
    tang = np.gradient(S, axis=0)
    tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    dark, mid, light, line = [H(c) for c in pal]
    step = width * 0.52
    s = 0.0
    k = 0
    while s < L:
        j = int(np.searchsorted(arc, s).clip(0, len(S) - 1))
        c = S[j]
        a = math.atan2(tang[j, 1], tang[j, 0])
        # one strand: a slanted lens
        t = np.linspace(-1, 1, 24)
        lens = np.sqrt(np.clip(1 - t * t, 0, 1))
        local = np.concatenate([np.stack([t * width * 0.70 * twist_len, lens * width * 0.27], 1),
                                np.stack([t[::-1] * width * 0.70 * twist_len, -lens[::-1] * width * 0.27], 1)])
        rot = a + 0.92
        R = np.array([[math.cos(rot), -math.sin(rot)], [math.sin(rot), math.cos(rot)]])
        P = local @ R.T + c
        h, w = layer.shape[:2]
        x0, y0 = np.floor(P.min(0)).astype(int) - 3
        x1, y1 = np.ceil(P.max(0)).astype(int) + 4
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(w, x1), min(h, y1)
        if x1 > x0 and y1 > y0:
            m = poly_mask(y1 - y0, x1 - x0, [P - (x0, y0)])
            sub = layer[y0:y1, x0:x1]
            grad = np.clip(((np.arange(y0, y1)[:, None] - c[1]) / width) + 0.5, 0, 1)
            col = np.where((grad < 0.45)[..., None], mix(light, mid, (grad / 0.45)[..., None]),
                           mix(mid, dark, ((grad - 0.45) / 0.55)[..., None]))
            col = np.broadcast_to(col, (y1 - y0, x1 - x0, 3))
            sub[..., :3] = sub[..., :3] * (1 - m[..., None]) + col * m[..., None]
            sub[..., 3] = sub[..., 3] * (1 - m) + m
        br.stroke(layer, np.vstack([P, P[:1]]), 1.8, line, opacity=0.85, bristle=0.1, dry=0.0, seed=seed + k, taper=(0, 0))
        for f in range(7):
            off = g.uniform(-0.2, 0.2) * width
            fl = np.stack([np.linspace(-0.55, 0.55, 8) * width * twist_len, np.full(8, off) + g.normal(0, 0.6, 8)], 1) @ R.T + c
            br.stroke(layer, fl, 1.1, light * 1.08 if g.random() < 0.5 else dark, opacity=0.7, bristle=0.0, dry=0,
                      seed=seed + k * 9 + f)
        s += step
        k += 1
    for i in range(int(L / 9)):
        j = int(g.integers(0, len(S)))
        a = math.atan2(tang[j, 1], tang[j, 0]) + g.choice([-1, 1]) * g.uniform(0.7, 1.6)
        p0 = S[j] + np.array([math.cos(a), math.sin(a)]) * width * 0.4
        p1 = p0 + np.array([math.cos(a + g.normal(0, 0.4)), math.sin(a) + 0.6]) * width * g.uniform(0.15, 0.55)
        br.stroke(layer, np.linspace(p0, p1, 6), 1.2, light if g.random() < 0.6 else mid, opacity=0.8, bristle=0, dry=0,
                  seed=seed + i)


def straw_tassel(layer, x, y, length, width, seed, pal=("#8a7650", "#bda676", "#dccb9a"), sway=0.0):
    g = np.random.default_rng(seed)
    for i in range(int(width * 1.6)):
        t = np.linspace(0, 1, 10)
        x0 = x + g.uniform(-0.3, 0.3) * width
        xx = x0 + (g.uniform(-0.5, 0.5) * width) * t + sway * length * t ** 2
        yy = y + length * g.uniform(0.65, 1.0) * t
        br.stroke(layer, np.stack([xx, yy], 1), g.uniform(1.0, 2.2), H(pal[int(g.integers(0, 3))]), opacity=0.95,
                  bristle=0, dry=0, seed=seed + i, taper=(0.02, 0.5))
    br.stroke(layer, np.array([[x - width * 0.34, y + length * 0.14], [x + width * 0.34, y + length * 0.16]]), 4.5,
              H(pal[0]), bristle=0.3, dry=0, seed=seed, taper=(0, 0))


SHIDE_SHAPE = np.array([(0.0, 0.0), (0.95, 0.0), (0.95, 1.15), (1.75, 1.15), (1.75, 2.30), (2.55, 2.30), (2.55, 3.75),
                        (1.55, 3.75), (1.55, 2.75), (0.75, 2.75), (0.75, 1.60), (0.0, 1.60)], np.float64)


def shide(cel_layer, x, y, unit, sway=0.0, paper="#d9d4c8", shade="#a9a3b2", line="#4c4256", seed=0, flip=1):
    """The zigzag paper streamer: folded, faded, a little torn.  `sway` bends it."""
    from ..cel import Cel
    g = np.random.default_rng(seed)
    P = SHIDE_SHAPE.copy()
    P += g.normal(0, 0.045, P.shape)
    P[:, 0] = (P[:, 0] - 0.5) * flip
    t = np.clip(P[:, 1] / 3.75, 0, 1)
    px = x + P[:, 0] * unit + sway * unit * 2.0 * t ** 1.6
    py = y + P[:, 1] * unit - abs(sway) * unit * 0.5 * t ** 2
    pts = np.stack([px, py], 1)
    pad = unit * 6
    cel = Cel(x - pad, y - 4, pad * 2, unit * 5.5)
    cel.fill(pts, H(paper))
    with cel.clip(pts):
        for i0, i1 in ((2, 3), (4, 5)):
            quad = np.array([pts[i0 - 1] if i0 else pts[0], pts[i0], pts[i0] + (-unit * 1.1 * flip, unit * 0.5),
                             pts[i0 - 1] + (-unit * 0.4 * flip, unit * 0.6)])
            cel.fill(quad, H(shade), 0.9)
        cel.crescent(pts, -unit * 0.22, -unit * 0.1, H(shade), 0.8)
    cel.ink(pts, max(1.0, unit * 0.09), H(line), closed=True, seed=seed, alpha=0.8)
    from ..core import over_rgba
    rgba = cel.rgba()
    h, w = cel_layer.shape[:2]
    x0, y0 = max(cel.x0, 0), max(cel.y0, 0)
    x1, y1 = min(cel.x0 + cel.w, w), min(cel.y0 + cel.h, h)
    if x1 > x0 and y1 > y0:
        over_rgba(cel_layer[y0:y1, x0:x1], rgba[y0 - cel.y0:y1 - cel.y0, x0 - cel.x0:x1 - cel.x0])


def stringy_bark(layer, spine, widths, pal, seed=1, lx=-1.0, moss=0.3, density=1.0, scale=1.0, twist=0.12,
                 moss_side=None):
    """Close-up sugi bark: long ragged fibres peeling down the trunk."""
    h, w = layer.shape[:2]
    F = limb_field(h, w, spine, widths)
    if F is None:
        return None
    x0, y0, x1, y1 = F["box"]
    u, v, r, d = F["u"], F["v"], F["r"], F["d"]
    bh, bw = u.shape
    maxw = float(max(widths))
    g = np.random.default_rng(seed)
    deep, mid, light, rim = H(pal["deep"]), H(pal["mid"]), H(pal["light"]), H(pal["rim"])
    tang = F["tang"].mean(0)
    flip = 1.0 if tang[1] < 0 else -1.0
    if abs(tang[0]) > abs(tang[1]):
        flip = -1.0 if tang[0] > 0 else 1.0
    ew = (fbm(bh, bw, 26 * scale, seed + 2, 4, cell_y=70 * scale) - 0.5) * 46 * scale
    alpha = np.clip(r - d + ew + 0.5, 0, 1)
    phi = np.arcsin(np.clip(v, -1, 1))
    lam = np.clip(np.cos(phi - flip * lx * 1.0), 0, 1)
    tone = lam + (fbm(bh, bw, 90 * scale, seed + 6, 4, cell_y=240 * scale) - 0.5) * 0.9
    col = mix(deep * 0.9, mix(deep, mid, 0.7), smooth(0.05, 0.6, tone)[..., None])
    col = mix(col, mid, smooth(0.6, 0.95, tone)[..., None])
    col += ((fbm(bh, bw, 5, seed + 7, 2, cell_y=22) - 0.5) * 0.10)[..., None]
    sub = layer[y0:y1, x0:x1]
    a = alpha[..., None]
    sub[..., :3] = sub[..., :3] * (1 - a) + np.clip(col, 0, 1) * a
    sub[..., 3:4] = sub[..., 3:4] * (1 - a) + a
    S, hwS, tangS, arc = F["S"], F["hw"], F["tang"], F["arc"]
    nrm = np.stack([-tangS[:, 1], tangS[:, 0]], 1)
    L = arc[-1]

    def path(ph0, s0, ln, wob, sd):
        ss = np.linspace(s0, min(L, s0 + ln), max(8, int(ln / 22)))
        ph = ph0 + twist * (ss - s0) / max(maxw, 1) + fnoise1(ss, sd, 1 / (110.0 * scale), 3) * wob
        ph = np.clip(ph, -1.5, 1.5)
        j = np.searchsorted(arc, ss).clip(0, len(S) - 1)
        return S[j] + nrm[j] * (hwS[j] * np.sin(ph))[:, None], j

    n = int(L * maxw / 5200.0 * density / scale ** 1.5) + 20
    order = np.argsort(g.uniform(0, 1, n))
    for i in order:
        ph0 = math.asin(g.uniform(-0.995, 0.995))
        s0 = g.uniform(-200, L)
        ln = g.uniform(110, 620) * scale
        pts, _ = path(ph0, max(0.0, s0), ln, min(0.09, 30.0 * scale / maxw * 2), seed + int(i))
        if len(pts) < 4 or np.linalg.norm(pts[-1] - pts[0]) < 30:
            continue
        lit = math.cos(ph0 - flip * lx * 1.0)
        wd = g.uniform(7, 30) * scale * (0.35 + 0.65 * math.cos(ph0) ** 0.5)
        t = np.clip(lit * 0.9 + g.normal(0, 0.22), 0, 1)
        body = mix(mix(deep, mid, min(1.0, t * 1.8)), light, max(0.0, t - 0.55) * 2.2) * g.uniform(0.86, 1.14)
        shadow_off = np.array([-lx * wd * 0.42, wd * 0.12])
        br.stroke(layer, pts + shadow_off, wd * 0.72, deep * 0.62, opacity=0.78, soft=1.4, bristle=0.35, dry=0.15,
                  seed=seed + int(i) + 1, taper=(0.12, 0.35))
        br.stroke(layer, pts, wd, np.clip(body, 0, 1), opacity=0.96, soft=1.0, bristle=0.7, dry=0.34,
                  seed=seed + int(i) + 2, tooth=0.2, taper=(0.1, 0.45))
        if lit > 0.25 and g.random() < 0.6:
            hl = mix(light, rim, max(0.0, lit - 0.6) * g.uniform(0.6, 2.0))
            br.stroke(layer, pts[1:-1] + np.array([lx * wd * 0.30, 0.0]), max(1.2, wd * 0.14), np.clip(hl, 0, 1),
                      opacity=g.uniform(0.45, 0.85), soft=0.8, bristle=0.5, dry=0.45, seed=seed + int(i) + 3,
                      taper=(0.3, 0.4))
        if g.random() < 0.05 and lit > 0.45 and wd > 14 * scale:
            # a torn end curling away
            end = pts[-1]
            curl = np.array([end, end + [lx * 10 * scale, 16 * scale], end + [lx * 26 * scale, 22 * scale],
                             end + [lx * 34 * scale, 8 * scale]])
            br.stroke(layer, catmull(curl, samples=10) + [3, 6], wd * 0.7, deep * 0.6, opacity=0.8, seed=int(i),
                      taper=(0.05, 0.7))
            br.stroke(layer, catmull(curl, samples=10), wd * 0.62, np.clip(body * 1.08, 0, 1), opacity=0.95,
                      seed=int(i) + 5, taper=(0.05, 0.75))
    # deep splits
    for i in range(int(L / (230 * scale)) + 3):
        ph0 = g.uniform(-1.25, 1.25)
        pts, _ = path(ph0, g.uniform(0, L), g.uniform(180, 520) * scale, min(0.07, 50.0 * scale / maxw), seed + 700 + i)
        if len(pts) < 4:
            continue
        br.stroke(layer, pts, g.uniform(9, 20) * scale, deep * 0.45, opacity=0.95, soft=2.0, bristle=0.4, dry=0.12,
                  seed=seed + 800 + i, taper=(0.35, 0.45))
        br.stroke(layer, pts + np.array([-lx * 9 * scale, 0]), 3.5 * scale,
                  np.clip(mix(mid, light, max(0.0, math.cos(ph0 - flip * lx))), 0, 1), opacity=0.7, seed=seed + 900 + i,
                  bristle=0.5, taper=(0.35, 0.45))
    # cold rim down the lit edge
    side = flip * lx
    for i in range(int(L / (90 * scale)) + 2):
        pts, _ = path(side * g.uniform(1.18, 1.45), g.uniform(0, L), g.uniform(60, 260) * scale, 0.05, seed + 1100 + i)
        if len(pts) >= 4:
            br.stroke(layer, pts, g.uniform(3, 9) * scale, rim, opacity=g.uniform(0.35, 0.85), soft=1.0, bristle=0.7,
                      dry=0.4, seed=seed + 1200 + i, taper=(0.3, 0.45))
    if moss > 0:
        md, mm, ml = H(pal["moss_d"]), H(pal["moss"]), H(pal["moss_l"])
        mside = moss_side if moss_side is not None else side
        dab = br.Dabs()
        for i in range(int(L / (150 * scale) * 3 * moss) + 1):
            s0 = g.uniform(0, L)
            j = int(np.searchsorted(arc, s0).clip(0, len(S) - 1))
            ph = mside * g.uniform(0.45, 1.4)
            c = S[j] + nrm[j] * hwS[j] * math.sin(ph)
            rx = g.uniform(18, 62) * scale
            ry = rx * g.uniform(1.4, 3.4)
            m = int(rx * ry / 9.0) + 14
            t1 = g.normal(0, 0.45, m)
            t2 = g.normal(0, 0.45, m)
            px = c[0] + t2 * rx
            py = c[1] + t1 * ry
            val = np.clip(0.45 - t1 * 0.3 + t2 * 0.35 * lx + g.normal(0, 0.18, m), 0, 1)
            o = np.argsort(val)
            cols = np.where(val[:, None] < 0.45, mix(md, mm, (val / 0.45)[:, None]), mix(mm, ml, ((val - 0.45) / 0.55)[:, None]))
            sz = 2.5 * scale
            ij = np.searchsorted(arc, np.clip(s0 + t1 * ry, 0, L)).clip(0, len(S) - 1)
            lat = (px - S[ij, 0]) * nrm[ij, 0] + (py - S[ij, 1]) * nrm[ij, 1]
            o = o[(np.abs(lat) < hwS[ij] * 1.0)[o]]
            dab.add(px[o], py[o], g.uniform(0.7, 1.7, len(o)) * sz, g.uniform(0.5, 1.1, len(o)) * sz * 0.8, cols[o],
                    angle=g.uniform(0, 3.14, len(o)), opacity=0.92, shape=br.RAGGED, hard=0.7, tooth=0.15, g=g)
        dab.paint(layer)
        n = int(L * maxw / 5200)
        s = g.uniform(0, L, n)
        j = np.searchsorted(arc, s).clip(0, len(S) - 1)
        p = S[j] + nrm[j] * (hwS[j] * np.sin(g.uniform(-1.2, 1.2, n)))[:, None]
        dl = br.Dabs()
        dl.add(p[:, 0], p[:, 1], g.uniform(2, 6, n) * scale, g.uniform(1.5, 4, n) * scale, H(pal["lichen"]),
               angle=g.uniform(0, 3.14, n), opacity=g.uniform(0.2, 0.65, n), shape=br.RAGGED, hard=0.8, g=g)
        dl.paint(layer)
    np.clip(layer, 0, 1, out=layer)
    return F
