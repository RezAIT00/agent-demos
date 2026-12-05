"""Mountain ridges as a background painter builds them: a toned silhouette,
spurs and gullies turned to the light, then forest brushed over it, and the
valley mist swallowing their feet."""
import math

import cv2
import numpy as np

from .. import brush as br
from ..core import (catmull, fbm, hexc, mix, new_layer, noise1, fnoise1, over_rgba, rough_edge,
                    smooth, value_noise)
from .trees import tree, Grade


def crest_line(w, points, seed, rough=14.0, scale=1 / 90.0):
    """points: [(x, y)] control line of the skyline; returns y for every column."""
    pts = np.array(points, np.float64)
    dense = catmull(pts, samples=40)
    order = np.argsort(dense[:, 0])
    x = np.arange(w, dtype=np.float64)
    y = np.interp(x, dense[order, 0], dense[order, 1])
    y += fnoise1(x, seed, scale, 5) * rough
    return y


class Ridge:
    """Paints one ridge onto an RGBA layer.

    mix_: list of (species, weight) - species cluster into groves."""

    def __init__(self, w, h, crest, grade=None, mix_=(("cedar", 0.5), ("crimson", 0.2), ("olive", 0.3)),
                 tree_h=26.0, haze="#8f93b8", fog=0.3, body=None, depth_px=260, seed=1, lx=-1.0,
                 spur_n=14, density=1.0, foot_fog=0.35, light=1.0):
        self.w, self.h = w, h
        self.crest = crest
        self.grade = grade or Grade()
        self.mix = mix_
        self.tree_h = tree_h
        self.haze = hexc(haze) if isinstance(haze, str) else np.asarray(haze, np.float32)
        self.fog, self.foot_fog = fog, foot_fog
        self.body = body
        self.depth_px = depth_px
        self.seed = seed
        self.lx = lx
        self.spur_n = spur_n
        self.density = density
        self.light = light

    def paint(self):
        w, h = self.w, self.h
        g = np.random.default_rng(self.seed)
        layer = new_layer(h, w)
        crest = self.crest[:w]
        rows = np.arange(h, dtype=np.float32)[:, None]
        mask = np.clip(rows - crest[None, :].astype(np.float32) + 0.5, 0, 1)
        body = hexc(self.body) if isinstance(self.body, str) else self.body
        if body is None:
            body = self.grade(np.array([hexc("#223a36"), hexc("#34503e"), hexc("#4a6244"), hexc("#7a8a50")], np.float32),
                              light=self.light)[0]
        body = mix(body, self.haze, self.fog)
        foot = mix(body, self.haze, self.foot_fog)
        t = np.clip((rows - crest[None, :]) / self.depth_px, 0, 1)
        col = body[None, None, :] * (1 - t[..., None]) + foot[None, None, :] * t[..., None]
        col = col + ((fbm(h, w, 70, self.seed + 1, 4) - 0.5) * 0.09 * (1 - self.fog))[..., None]
        layer[..., :3] = col * mask[..., None]
        layer[..., 3] = mask

        # spurs falling from the crest: a lit face and a shaded face
        spur = new_layer(h, w)
        xs = np.sort(g.uniform(-40, w + 40, self.spur_n))
        for i, x0 in enumerate(xs):
            xi = int(np.clip(x0, 0, w - 1))
            y0 = crest[xi]
            ln = g.uniform(0.35, 1.0) * self.depth_px
            drift = g.uniform(-0.75, 0.75) * ln
            n = 22
            s = np.linspace(0, 1, n)
            px = x0 + drift * s + fnoise1(s * 9 + i, self.seed + i, 1.0) * ln * 0.07
            py = y0 + ln * s
            for side, c in ((self.lx, mix(body, self.grade(np.array([hexc("#7f8c52")] * 4, np.float32), light=self.light)[2], 0.45 * (1 - self.fog))),
                            (-self.lx, body * np.array([0.78, 0.80, 0.92], np.float32))):
                wdt = ln * g.uniform(0.09, 0.2)
                br.stroke(spur, np.stack([px + side * wdt * 0.45, py], 1), wdt, c, opacity=0.55 * (1 - self.fog * 0.6),
                          soft=wdt * 0.35 + 1, bristle=0.5, dry=0.35, seed=self.seed + i * 3 + int(side), taper=(0.05, 0.6))
        spur *= mask[..., None]   # never outside the silhouette
        keep = layer[..., 3:4].copy()
        over_rgba(layer, spur)
        layer[..., :3] *= np.where(layer[..., 3:4] > 0, keep / np.maximum(layer[..., 3:4], 1e-6), 1.0)
        layer[..., 3:4] = keep
        np.minimum(layer, 1.0, out=layer)

        # the forest
        kinds = [k for k, _ in self.mix]
        weights = np.array([wt for _, wt in self.mix], np.float64)
        weights /= weights.sum()
        fields = [value_noise(h, w, max(30, self.tree_h * 5), self.seed + 40 + i) + np.log(wt + 1e-3) * 0.23
                  for i, wt in enumerate(weights)]
        th = self.tree_h
        items = []
        # crest trees give the skyline its teeth
        x = -th
        while x < w + th:
            xi = int(np.clip(x, 0, w - 1))
            items.append((crest[xi] + th * g.uniform(0.15, 0.55), x, th * g.uniform(0.55, 1.2), True))
            x += th * g.uniform(0.18, 0.46) / self.density
        # slope trees
        area = w * self.depth_px
        n = int(area / (th * th * 0.22) * self.density)
        rx = g.uniform(-th, w + th, n)
        ry = g.uniform(0.0, 1.0, n) ** 1.1 * self.depth_px
        for x, dy in zip(rx, ry):
            xi = int(np.clip(x, 0, w - 1))
            y = crest[xi] + dy + th * 0.3
            if y > h + th:
                continue
            items.append((y, x, th * g.uniform(0.6, 1.25) * (1 + 0.25 * dy / self.depth_px), False))
        items.sort()
        d = br.Dabs()
        crest_ref = crest
        for y, x, hh, is_crest in items:
            xi = int(np.clip(x, 0, w - 1))
            yi = int(np.clip(y - hh * 0.4, 0, h - 1))
            vals = [f[yi, xi] + g.uniform(-0.06, 0.06) for f in fields]
            kind = kinds[int(np.argmax(vals))]
            depth_t = float(np.clip((y - crest_ref[xi]) / self.depth_px, 0, 1))
            fog = self.fog + (self.foot_fog - self.fog * self.foot_fog) * depth_t ** 1.4 * 0.85
            tree(d, kind, x, y, hh * (1.1 if kind.startswith("cedar") else 0.82), self.grade, g, lx=self.lx,
                 haze=self.haze, fog=min(0.97, fog), light=self.light * (1.0 - 0.5 * depth_t))
        d.paint(layer)
        return np.clip(layer, 0, 1)


def mist_bank(w, h, y_top, thickness, seed, lit, body, opacity=1.0, lumps=1.0, soft=7.0,
              lump_h=34.0, x_scale=1.0, bottom_fade=0.55):
    """A bank of valley mist: rounded billows along the top, dissolving below.
    y_top: array or scalar of the average upper edge."""
    g = np.random.default_rng(seed)
    y_top = np.broadcast_to(np.asarray(y_top, np.float64), (w,)).copy()
    top = y_top.copy()
    xs = np.arange(w, dtype=np.float64)
    # billows: unions of circular caps
    caps = np.full(w, np.inf)
    x = -100.0
    while x < w + 100:
        r = g.uniform(30, 130) * x_scale
        hh = lump_h * g.uniform(0.25, 1.0) * lumps
        m = np.abs(xs - x) < r
        u = (xs[m] - x) / r
        yy = top[m] - hh * np.sqrt(np.clip(1 - u * u, 0, 1)) + lump_h * 0.35
        caps[m] = np.minimum(caps[m], yy)
        x += r * g.uniform(0.45, 1.0)
    caps = np.where(np.isfinite(caps), caps, top)
    caps += fnoise1(xs, seed + 3, 1 / 37.0, 4) * lump_h * 0.22
    rows = np.arange(h, dtype=np.float32)[:, None]
    d = rows - caps[None, :].astype(np.float32)
    d += (fbm(h, w, 52, seed + 5, 4, cell_y=24) - 0.5).astype(np.float32) * lump_h * 1.3
    alpha = smooth(-soft, soft, d)
    fade = 1 - smooth(thickness * bottom_fade, thickness, d)
    alpha *= fade * opacity
    t = smooth(0, thickness * 0.55, d + (fbm(h, w, 120, seed + 8, 3, cell_y=34) - 0.5) * thickness * 0.8)
    col = hexc(lit) if isinstance(lit, str) else np.asarray(lit, np.float32)
    col2 = hexc(body) if isinstance(body, str) else np.asarray(body, np.float32)
    rgb = col[None, None, :] * (1 - t[..., None]) + col2[None, None, :] * t[..., None]
    wisp = fbm(h, w, 210, seed + 11, 4, cell_y=26)
    rgb = rgb + ((wisp - 0.5) * 0.10)[..., None]
    layer = np.dstack([rgb * alpha[..., None], alpha]).astype(np.float32)
    # a few level brush drags give it the hand
    n = int(w * thickness / 5200)
    px = g.uniform(-50, w + 50, n)
    xi = np.clip(px, 0, w - 1).astype(int)
    py = caps[xi] + g.uniform(-4, thickness * 0.6, n)
    dabs = br.Dabs()
    t2 = np.clip((py - caps[xi]) / (thickness * 0.5), 0, 1)
    cols = col[None, :] * (1 - t2[:, None]) + col2[None, :] * t2[:, None] + g.normal(0, 0.022, (n, 1))
    dabs.add(px, py, g.uniform(24, 110, n), g.uniform(3, 11, n), np.clip(cols, 0, 1), angle=g.normal(0, 0.05, n),
             opacity=g.uniform(0.15, 0.45, n) * opacity * np.clip(1 - (py - caps[xi]) / thickness, 0.1, 1),
             shape=br.RAGGED, hard=0.25, bristle=0.65, tooth=0.15, g=g)
    dabs.paint(layer)
    return np.clip(layer, 0, 1)
