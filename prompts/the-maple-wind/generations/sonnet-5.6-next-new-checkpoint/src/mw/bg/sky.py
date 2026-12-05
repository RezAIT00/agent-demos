"""Skies, clouds and stars."""
import math

import cv2
import numpy as np

from .. import brush as br
from ..core import (blur, fbm, gradient_stops, hexc, jitter_colors, mix, new_layer, over_rgba,
                    rough_edge, smooth)


def sky(h, w, stops, seed=1, mottle=0.018, strokes=900, y0=0, y1=None):
    """A wash-and-brush sky: graded vertically, then worked with long level strokes."""
    y1 = h if y1 is None else y1
    t = np.clip((np.arange(h, dtype=np.float32) - y0) / max(1, (y1 - y0)), 0, 1)
    t = t[:, None] + (fbm(h, w, 260, seed + 1, 3) - 0.5) * 0.06
    img = new_layer(h, w)
    img[..., :3] = gradient_stops(np.clip(t, 0, 1), stops)
    img[..., 3] = 1
    img[..., :3] += ((fbm(h, w, 190, seed + 2, 4) - 0.5) * mottle * 2)[..., None]
    img[..., :3] += ((fbm(h, w, 46, seed + 3, 3, cell_y=14) - 0.5) * mottle)[..., None]
    g = np.random.default_rng(seed)
    n = int(strokes * (w * h) / (2048 * 1152))
    xs = g.uniform(-100, w + 100, n)
    ys = g.uniform(0, h, n)
    base = img[np.clip(ys, 0, h - 1).astype(int), np.clip(xs, 0, w - 1).astype(int), :3]
    d = br.Dabs()
    d.add(xs, ys, g.uniform(40, 150, n), g.uniform(5, 15, n), jitter_colors(base, n, g, 0.008, 0.022, 0.03),
          angle=g.normal(0, 0.035, n), opacity=g.uniform(0.16, 0.38, n), shape=br.RAGGED, hard=0.35,
          bristle=0.75, tooth=0.2, g=g)
    d.paint(img)
    return np.clip(img, 0, 1)


def stars(img, n, seed, y_max, color=(0.95, 0.95, 1.0), bright=1.0):
    """A few last stars; returns their positions so shots can make them fade out."""
    g = np.random.default_rng(seed)
    h, w = img.shape[:2]
    xs = g.uniform(10, w - 10, n)
    ys = g.uniform(8, y_max, n) ** 1.0
    mags = g.pareto(2.4, n) * 0.5 + 0.35
    return np.stack([xs, ys, np.clip(mags, 0.3, 1.5) * bright], 1)


def draw_stars(rgb, star_list, strength, phase=0, color=(0.96, 0.97, 1.0)):
    h, w = rgb.shape[:2]
    layer = new_layer(h, w)
    d = br.Dabs()
    for i, (x, y, m) in enumerate(star_list):
        a = float(np.clip(strength * m * (1.0 - y / (h * 0.75)) * (0.85 + 0.15 * math.sin(i * 7.3 + phase * 0.9)), 0, 1))
        if a <= 0.02:
            continue
        r = 1.0 + 1.1 * m
        d.add([x], [y], r, r, color, opacity=a, hard=0.35, seed=0.5)
        if m > 0.9:
            d.add([x], [y], r * 4.0, 0.55, color, opacity=a * 0.45, shape=br.NEEDLE, hard=0.5, seed=0.2)
            d.add([x], [y], r * 4.0, 0.55, color, opacity=a * 0.45, angle=math.pi / 2, shape=br.NEEDLE,
                  hard=0.5, seed=0.2)
    d.paint(layer)
    rgb *= 1 - layer[..., 3:4]
    rgb += layer[..., :3]
    return rgb


def cumulus(w, h, cx, cy, width, height, seed, lit, mid, shade, rim=None, light=(-0.6, -0.8),
            soft=1.0, opacity=1.0):
    """A painted heap of cloud on its own layer (canvas size w x h)."""
    g = np.random.default_rng(seed)
    layer = new_layer(h, w)
    puffs = []
    n = int(26 + width / 24)
    for i in range(n):
        u = g.beta(2, 2)
        x = cx + (u - 0.5) * width
        env = math.sin(math.pi * min(max(u, 0.03), 0.97)) ** 0.7
        r = height * g.uniform(0.18, 0.42) * (0.35 + 0.65 * env)
        y = cy - env * height * g.uniform(0.0, 0.75) + g.uniform(-0.05, 0.08) * height
        puffs.append((y + r * 0.2, x, y, r))
    puffs.sort(key=lambda p: -p[2])
    puffs = puffs[::-1]
    mask = np.zeros((h, w), np.float32)
    for _, x, y, r in puffs:
        cv2.circle(mask, (int(x), int(y)), int(max(2, r)), 1.0, -1, cv2.LINE_AA)
    cv2.ellipse(mask, (int(cx), int(cy)), (int(width * 0.52), int(height * 0.12 + 2)), 0, 0, 360, 1.0, -1, cv2.LINE_AA)
    flat = np.arange(h, dtype=np.float32)[:, None]
    base_line = cy + height * 0.07 + (fbm(h, w, 90, seed + 4, 3) - 0.5) * height * 0.18
    mask *= 1 - smooth(base_line - 3, base_line + height * 0.07 + 4, flat)
    mask = rough_edge(mask, 5.0 + height * 0.02, 16 + height * 0.05, seed + 2)
    mask = cv2.GaussianBlur(mask, (0, 0), 0.8 * soft)
    col = np.empty((h, w, 3), np.float32)
    col[:] = mid
    shade_t = smooth(cy - height * 0.45, cy + height * 0.1, flat + (fbm(h, w, 60, seed + 7, 4) - 0.5) * height * 0.4)
    col = col * (1 - shade_t[..., None]) + np.asarray(shade, np.float32) * shade_t[..., None]
    layer[..., :3] = col * mask[..., None]
    layer[..., 3] = mask
    # lit crowns on every puff, brushed along the curve
    lx, ly = light
    ln = math.hypot(lx, ly)
    lx, ly = lx / ln, ly / ln
    base_ang = math.atan2(ly, lx)
    d = br.Dabs()
    for _, x, y, r in puffs:
        m = int(10 + r / 4)
        for k in range(m):
            a = base_ang + g.normal(0, 0.55)
            rr = r * g.uniform(0.45, 0.92)
            px = x + math.cos(a) * rr * 0.85
            py = y + math.sin(a) * rr * 0.85
            t = g.random()
            c = mix(mid, lit, min(1.0, 0.45 + t * 0.8))
            d.add([px], [py], r * g.uniform(0.18, 0.4), r * g.uniform(0.09, 0.18), c, angle=a + math.pi / 2,
                  opacity=g.uniform(0.35, 0.8), shape=br.RAGGED, hard=0.35, bristle=0.35, tooth=0.15, g=g)
        for k in range(int(4 + r / 10)):
            a = base_ang + math.pi + g.normal(0, 0.6)
            rr = r * g.uniform(0.3, 0.8)
            d.add([x + math.cos(a) * rr], [y + math.sin(a) * rr], r * g.uniform(0.25, 0.45), r * 0.14,
                  shade, angle=a + math.pi / 2, opacity=0.4, shape=br.RAGGED, hard=0.3, bristle=0.3, g=g)
    clip = layer[..., 3].copy()
    paint = new_layer(h, w)
    d.paint(paint)
    paint *= clip[..., None]
    over_rgba(layer, paint)
    if rim is not None:
        sh = cv2.warpAffine(clip, np.float32([[1, 0, -lx * 5], [0, 1, -ly * 5]]), (w, h))
        edge = np.clip(clip - sh, 0, 1)
        a = (cv2.GaussianBlur(edge, (0, 0), 1.2) * 0.9)[..., None]
        layer[..., :3] = layer[..., :3] * (1 - a) + np.asarray(rim, np.float32) * a * clip[..., None]
    return layer * opacity


def cirrus(img, seed, n, color, y0, y1, opacity=0.5, slant=-0.12):
    """High wind-combed streaks."""
    g = np.random.default_rng(seed)
    h, w = img.shape[:2]
    for i in range(n):
        x = g.uniform(-200, w)
        y = g.uniform(y0, y1)
        L = g.uniform(180, 720)
        m = int(g.uniform(5, 14))
        for k in range(m):
            t = np.linspace(0, 1, 40)
            ox = x + g.uniform(-60, 60)
            oy = y + g.normal(0, 12)
            xs = ox + t * L * g.uniform(0.5, 1.0)
            ys = oy + slant * (xs - ox) + np.sin(t * math.pi * g.uniform(0.5, 1.6) + g.uniform(0, 6)) * g.uniform(3, 16) \
                - (t ** 3) * g.uniform(0, 40)
            br.stroke(img, np.stack([xs, ys], 1), g.uniform(3, 20), color, opacity=opacity * g.uniform(0.25, 0.8),
                      soft=4.0, bristle=0.95, dry=0.8, seed=seed + i * 31 + k, taper=(0.35, 0.6))
    return img
