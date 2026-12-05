"""The cliff the little one falls past: one tall wall of sunrise-lit rock, with
everything that clings to rock, painted so that it joins itself top to bottom."""
import math

import cv2
import numpy as np

from .. import brush as br
from ..cel import Cel
from ..core import blur, catmull, fbm, fnoise1, hexc, mix, new_layer, over_rgba, smooth
from ..leaves import Leaf, draw_leaf, rot3
from . import nature as N
from .trees import Grade, tree

GRADE = Grade(mul=(1.04, 0.94, 0.90), shadow_tint="#2a1c5a", shadow_amt=0.34, light_tint="#ffb872", light_amt=0.36,
              sat=1.12)


def _lay(img, cel):
    H, W = img.shape[:2]
    rgba = cel.rgba()
    ax, ay = max(0, cel.x0), max(0, cel.y0)
    bx, by = min(W, cel.x0 + cel.w), min(H, cel.y0 + cel.h)
    if bx <= ax or by <= ay:
        return
    src = rgba[ay - cel.y0:by - cel.y0, ax - cel.x0:bx - cel.x0]
    img[ay:by, ax:bx] = src + img[ay:by, ax:bx] * (1 - src[..., 3:4])


def wall(W=2048, H=3600, seed=2600):
    """RGB (H,W,3): a single long drop of rock."""
    g = np.random.default_rng(seed)
    img = new_layer(H, W)
    n = fbm(H, W, 210, seed + 1, 5, cell_y=420)[..., None]
    base = hexc("#8c6c7c") + (hexc("#caa08c") - hexc("#8c6c7c")) * np.clip((n - 0.5) * 3.2, 0, 1)
    base = base + (hexc("#47355e") - base) * np.clip((0.5 - n) * 3.2, 0, 1)
    img[..., :3] = base
    img[..., 3] = 1

    x = -80.0
    i = 0
    while x < W + 80:
        w = float(g.choice([g.uniform(46, 100), g.uniform(100, 190), g.uniform(190, 300)], p=[0.38, 0.40, 0.22]))
        y = -g.uniform(40, 500)
        while y < H + 80:
            ln = g.uniform(380, 1300)
            t = np.linspace(0, 1, 44)
            yy = y + ln * t
            axis = x + w * 0.5 + g.normal(0, 30) * t + fnoise1(t * 4.0 + i, seed + i, 1.0) * w * 0.18
            half = w * (0.50 + 0.14 * fnoise1(t * 7.0, seed + i + 7, 1.0)) * np.clip(np.minimum(t * 7, (1 - t) * 7) + 0.45, 0, 1)
            left = np.stack([axis - half + fnoise1(t * 23, seed + i + 3, 1.0) * 7, yy], 1)
            right = np.stack([axis + half * 0.92 + fnoise1(t * 19, seed + i + 4, 1.0) * 7, yy + g.normal(0, 3, 44)], 1)
            ridge = np.stack([axis + half * g.uniform(-0.05, 0.4) + fnoise1(t * 11, seed + i + 9, 1.0) * 14, yy], 1)
            tone = g.random()
            lit = mix(hexc("#c2928c"), hexc("#f8c89c"), tone)
            mid = mix(hexc("#765874"), hexc("#a67c80"), tone)
            dark = mix(hexc("#3a2b56"), hexc("#625072"), tone)
            cel = Cel(float(left[:, 0].min()) - 40, y - 40, float(right[:, 0].max() - left[:, 0].min()) + 80, ln + 80, ss=1)
            x_l, x_r = float(left[:, 0].mean()), float(right[:, 0].mean())
            cel.fill_grad(np.concatenate([left, right[::-1]]), (x_l, y), (x_r, y),
                          ((0.0, dark, 1.0), (0.4, mid, 1.0), (0.72, mix(mid, lit, 0.45), 1.0), (1.0, mid, 1.0)))
            cel.fill(np.concatenate([ridge, (ridge * 0.35 + right * 0.65)[::-1]]), lit, 0.72)
            cel.ink(left, g.uniform(5, 12), hexc("#221a40"), alpha=0.88, seed=seed + i, taper=(0.1, 0.2))
            cel.stroke_var(ridge[3:-4], np.abs(fnoise1(t[3:-4] * 13, seed + i + 11, 1.0)) * g.uniform(5, 11) + 0.6,
                           hexc("#ffdcae"), 0.7)
            for k in range(int(g.integers(3, 9))):
                j = int(g.integers(1, 40))
                by_ = left[j, 1] + g.uniform(-14, 14)
                a_ = left[j, 0] + g.uniform(0, 10)
                b_ = right[j, 0] - g.uniform(0, 22)
                if b_ - a_ < 20:
                    continue
                hh = g.uniform(12, 44)
                nn = 7
                tx = np.linspace(a_, b_, nn)
                ty = by_ + g.normal(0, 6, nn) - np.linspace(0, g.uniform(-6, 18), nn)
                top_e = np.stack([tx, ty], 1)
                under = np.concatenate([top_e, (top_e + (0, hh) + g.normal(0, 7.0, (nn, 2)))[::-1]])
                cel.fill(under, dark, 0.62)
                cel.stroke_var(top_e, np.sin(np.linspace(0.2, 2.9, nn)) * g.uniform(3, 8), lit, 0.92)
                cel.ink(under[nn:], 2.6, hexc("#221a40"), alpha=0.6, seed=seed + i * 13 + k)
            for k in range(int(ln / 34)):
                px = g.uniform(left[:, 0].min(), right[:, 0].max())
                py = g.uniform(y, y + ln)
                l = g.uniform(18, 100)
                line = np.array([(px, py), (px + g.normal(0, 7), py + l * 0.5), (px + g.normal(0, 9), py + l)])
                cel.stroke_var(line, [0.5, g.uniform(1.2, 3.6), 0.4], hexc("#2c2048" if k % 4 else "#f4ccaa"), 0.62)
            _lay(img, cel)
            y += ln * g.uniform(0.62, 0.9)
        x += w * g.uniform(0.66, 0.98)
        i += 1

    # the stone's own grain: thousands of dry brush touches, each its own
    d = br.Dabs()
    for count, rx, ry, op in ((5200, (14, 60), (4, 14), (0.3, 0.7)), (9000, (4, 18), (1.6, 6), (0.35, 0.8))):
        xs, ys = g.uniform(0, W, count), g.uniform(0, H, count)
        base = img[np.clip(ys, 0, H - 1).astype(int), np.clip(xs, 0, W - 1).astype(int), :3]
        cols = np.clip(base * (1 + g.normal(0, 0.17, (count, 1))) + g.normal(0, 0.025, (count, 3)), 0, 1)
        d.add(xs, ys, g.uniform(*rx, count), g.uniform(*ry, count), cols, angle=math.pi / 2 + g.normal(0, 0.35, count),
              opacity=g.uniform(*op, count), shape=br.RAGGED, hard=0.6, bristle=0.75, tooth=0.45, g=g)
    m = 130
    d.add(g.uniform(0, W, m), g.uniform(0, H, m), g.uniform(60, 230, m), g.uniform(7, 24, m), hexc("#2c2048"),
          angle=math.pi / 2 + g.normal(0, 0.03, m), opacity=g.uniform(0.15, 0.4, m), shape=br.RAGGED, hard=0.3,
          bristle=0.8, g=g)
    d.paint(img)
    tooth = fbm(H, W, 3, seed + 6, 2)
    grain = fbm(H, W, 7, seed + 7, 3, cell_y=34)
    img[..., :3] *= (1.0 + (tooth - 0.5) * 0.13 + (grain - 0.5) * 0.16)[..., None]

    # ledges, each with its overhang shadow, and what has taken root on them
    ledges = []
    for k in range(96):
        ledges.append((g.uniform(-60, W), g.uniform(0, H), g.uniform(70, 270), seed + 700 + k))
    ledges.sort(key=lambda q: q[1])
    for k, (x0, y0, wd, sd) in enumerate(ledges):
        gg = np.random.default_rng(sd)
        nn = 15
        tx = np.linspace(x0, x0 + wd, nn)
        ty = y0 + gg.normal(0, 6.5, nn) + np.abs(np.linspace(-1, 1, nn)) ** 2 * 18
        top = np.stack([tx, ty], 1)
        depth = gg.uniform(22, 58)
        belly = top + np.stack([gg.normal(0, 7, nn), np.sin(np.linspace(0.1, 3.04, nn)) ** 0.6 * depth * gg.uniform(0.5, 1.3, nn)], 1)
        cel = Cel(x0 - 70, y0 - 70, wd + 140, 300, ss=2)
        here = img[int(np.clip(y0, 0, H - 1)), int(np.clip(x0 + wd / 2, 0, W - 1)), :3]
        cast = belly + (-22, depth * 0.9)
        cel.fill_grad(np.concatenate([top, cast[::-1]]), (x0, y0), (x0, y0 + depth * 2.0),
                      ((0.0, hexc("#241a46"), 0.55), (1.0, hexc("#241a46"), 0.0)))
        body = np.clip(here * 1.10 + 0.02, 0, 1)
        cel.fill_grad(np.concatenate([top, belly[::-1]]), (x0, y0), (x0, y0 + depth),
                      ((0.0, body, 1.0), (0.55, body * 0.82, 1.0), (1.0, body * 0.62, 0.25)))
        for j in range(0, nn - 3, 3):
            seg = top[j:j + int(gg.integers(3, 6))] - (0, 1.5)
            if len(seg) > 1:
                cel.stroke_var(seg, np.sin(np.linspace(0.15, 3.0, len(seg))) * gg.uniform(4, 10), hexc("#ffd8ac"), 0.9)
        j = int(gg.integers(0, 6))
        cel.ink(belly[j:j + int(gg.integers(5, 9))], 3.0, hexc("#2a1e46"), alpha=0.6, seed=sd)
        _lay(img, cel)
        d = br.Dabs()
        m = int(wd * 0.9)
        px = x0 + gg.beta(1.3, 1.3, m) * wd
        py = np.interp(px, tx, ty) + gg.normal(1.0, 7.5, m)
        pick = gg.choice(["#33482c", "#566a2c", "#7e8030", "#b09c3c", "#a85a2c"], m, p=[0.3, 0.28, 0.2, 0.14, 0.08])
        d.add(px, py, gg.uniform(3, 11, m), gg.uniform(2, 6, m), np.array([hexc(str(c)) for c in pick]),
              angle=gg.normal(0, 0.45, m), opacity=0.95, shape=br.RAGGED, hard=0.8, g=gg)
        # grasses hanging over the edge
        for j in range(int(gg.integers(8, 28))):
            gx = x0 + gg.random() * wd
            gy = np.interp(gx, tx, ty)
            L = gg.uniform(12, 46)
            d.add([gx + L * 0.18], [gy + L * 0.30], L * 0.55, max(1.0, L * 0.045),
                  hexc(str(gg.choice(["#d8b850", "#8c9438", "#e89848", "#526c30"]))), angle=gg.uniform(0.7, 1.35),
                  shape=br.NEEDLE, hard=0.8, seed=gg.random())
        d.paint(img)
        if gg.random() < 0.46:
            d = br.Dabs()
            for j in range(int(gg.integers(1, 4))):
                kind = str(gg.choice(["pine", "crimson", "olive", "scarlet", "orange"], p=[0.34, 0.26, 0.14, 0.14, 0.12]))
                h = gg.uniform(55, 130) * (1.1 if kind == "pine" else 0.85)
                px_ = x0 + gg.uniform(0.15, 0.85) * wd
                py_ = np.interp(px_, tx, ty)
                tree(d, kind, px_, py_ + h * 0.16, h, GRADE, gg, lx=1.0, light=0.95)
            m = int(wd * 0.28)
            px = x0 + gg.uniform(0.08, 0.92, m) * wd
            d.add(px, np.interp(px, tx, ty) + gg.normal(4, 7, m), gg.uniform(6, 17, m), gg.uniform(4, 10, m),
                  np.array([hexc(str(c)) for c in gg.choice(["#2c3e2c", "#556428", "#8a5a28", "#a43a2a"], m)]),
                  angle=gg.normal(0, 0.4, m), opacity=0.96, shape=br.RAGGED, hard=0.8, g=gg)
            d.paint(img)
    # hanging roots and vines with a few leaves left on them
    cel = Cel(0, 0, W, H, ss=1)
    for k in range(80):
        x_, y_ = g.uniform(0, W), g.uniform(0, H - 100)
        ln = g.uniform(90, 380)
        s = np.linspace(0, 1, 18)
        line = np.stack([x_ + fnoise1(s * 4, seed + 400 + k, 1.0) * 20 + g.normal(0, 30) * s, y_ + ln * s], 1)
        cel.stroke_var(line, np.linspace(g.uniform(3, 8), 0.8, 18), hexc("#33203a"), 0.92)
        cel.stroke_var(line + (2.0, 0), np.linspace(1.8, 0.4, 18), hexc("#d89478"), 0.65)
        if g.random() < 0.7:
            for j in range(int(g.integers(8, 34))):
                q = line[int(g.integers(3, 18))] + g.normal(0, 11, 2)
                leaf = Leaf(seed + k * 91 + j, kind="maple", color=str(g.choice(["crimson", "scarlet", "vermilion", "orange"])))
                draw_leaf(cel.ctx, leaf, q[0], q[1], g.uniform(8, 21),
                          rot3(g.normal(0.3, 0.6), g.normal(0, 0.6), g.uniform(0, 6.28)), light=g.uniform(0.8, 1.12), vein=False)
    _lay(img, cel)
    # broad light and shade across the whole wall
    xs = np.linspace(0, 1, W, dtype=np.float32)[None, :, None]
    big = fbm(H, W, 600, seed + 5, 3)[..., None]
    return np.clip(img[..., :3] * (0.80 + 0.32 * xs + (big - 0.5) * 0.35), 0, 1).astype(np.float32)


def motion_blur_v(img, length):
    """Vertical smear."""
    k = max(1, int(length))
    return cv2.blur(img, (1, k), borderType=cv2.BORDER_REFLECT)


def scroll(plate, offset, height=1152):
    """The window of a tall plate starting `offset` rows down (reflecting past the end)."""
    H = plate.shape[0]
    span = H - height - 2
    o = offset % (2 * span)
    if o > span:
        o = 2 * span - o
    i = int(o)
    f = o - i
    a = plate[i:i + height + 1]
    if f < 1e-3:
        return a[:-1].copy()
    return a[:-1] * (1 - f) + a[1:] * f
