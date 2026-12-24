"""Small ornaments, parcels and bows for the Great Tree. Every shape is about 1 in radius round the origin, hangs from (0, 0, 1) and looks along +X; skirt06.trinkets() says where they hang.
Material slots of a shape: 0 the coloured glass (set per object), 1 brass, 2 a pale second glass, 3 black for eyes."""
import math

import numpy as np

import kit06 as K
from core import meshkit as mk
from lib import mat_lib

A = np.array
TAU = 2 * math.pi

LOOKS = dict(teal=dict(color="#17A0A8", pattern="plain", rough=0.04), powder=dict(color="#6FA8DC", pattern="snow", color2="#F2F6FF", rough=0.05), mint=dict(color="#58C9A4", pattern="plain", rough=0.05),
             plum=dict(color="#9A3FB0", pattern="stripes", color2="#C9B4F2", rough=0.05), silver=dict(color="#C3D2EA", pattern="glitter", color2="#FFFFFF", rough=0.05), violet=dict(color="#5B45B8", pattern="band", color2="#DDE6FF", rough=0.05),
             raspberry=dict(color="#C71F4E", pattern="plain", rough=0.04), gold=dict(color="#DDA032", pattern="glitter", color2="#FFF0C8", rough=0.05), emerald=dict(color="#0E8A4C", pattern="band", color2="#F2DFA0", rough=0.05),
             coral=dict(color="#F0604A", pattern="snow", color2="#FFF4EC", rough=0.05), turquoise=dict(color="#12A5A8", pattern="stripes", color2="#F2F6FF", rough=0.05), ruby=dict(color="#B3131F", pattern="stripes", color2="#F3C864", rough=0.05))
PAPERS_COOL = (("#E4ECFA", "#6F9FE0", "stripes", "#12808C"), ("#2FA7A0", "#2FA7A0", "plain", "#E9F1FF"), ("#8A5CC2", "#8A5CC2", "plain", "#BFE6E0"), ("#34B4B0", "#E6FBF8", "stars", "#C9D6F2"), ("#7FB2E0", "#F6FAFF", "flakes", "#6A3A8C"), ("#9468D0", "#E2D8FF", "dots", "#8FD6C4"), ("#7ACDB2", "#F4FFFA", "stripes", "#2F6FA8"), ("#5E92E4", "#E2EEFF", "trees", "#BFE6E0"))
PAPERS_RICH = (("#D23A5E", "#D23A5E", "plain", "#FFE7A8"), ("#2FA36B", "#2FA36B", "plain", "#F6E9EE"), ("#C8264F", "#FFD9C0", "dots", "#F1C04E"), ("#1A8A58", "#F6E6B0", "stars", "#D8304A"), ("#F0A93A", "#FFF4D8", "stripes", "#B02450"), ("#6A3AA6", "#FFD98A", "flakes", "#F2B642"), ("#E8644C", "#FFF0E2", "trees", "#1E8C8C"),
               ("#1C7FA8", "#F2F8FF", "dots", "#E85A4A"), ("#F3EDE6", "#D02C40", "stripes", "#1A8A58"))


def lathe(rz, seg):
    """(V, F) of a profile [(radius, z)] from bottom to top, turned round Z; both ends closed by a point."""
    rz = A(rz, float)
    a = np.arange(seg) / seg * TAU
    V = np.stack([rz[:, :1] * np.cos(a), rz[:, :1] * np.sin(a), np.repeat(rz[:, 1:], seg, 1)], -1).reshape(-1, 3)
    n = len(V)
    F = K.grid_faces(seg, len(rz), True)
    i = np.arange(seg)
    V = np.concatenate([V, [[0, 0, rz[0, 1]], [0, 0, rz[-1, 1]]]])
    return V, np.concatenate([F, np.stack([(i + 1) % seg, i, np.full(seg, n), np.full(seg, n)], 1), np.stack([n - seg + i, n - seg + (i + 1) % seg, np.full(seg, n + 1), np.full(seg, n + 1)], 1)])


def smooth(rz, n):
    """A denser, rounder profile (Catmull-Rom)."""
    P = A(rz, float)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    t = np.linspace(0, len(P) - 1 - 1e-9, n)
    i, f = t.astype(int), (t % 1)[:, None]
    a, b, c, d = Q[i], Q[i + 1], Q[i + 2], Q[i + 3]
    out = 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3)
    out[:, 0] = np.maximum(out[:, 0], 0.0)
    return out


def shapes(quality):
    """{shape: Bag}"""
    q = {"proxy": 0, "mid": 1, "hero": 2}[quality]
    seg, k = (12, 24, 44)[q], (6, 14, 28)[q]
    def e(c, r, m=0, n=1.0):
        n *= min(1.0, 0.30 + 0.70 * float(np.max(r)))                              # small parts need fewer corners
        return K.ball(c, r, max(8, int(seg * n)), max(5, int(k * n))), m

    out = {}

    def make(name, *parts, cap=0.92):
        b = K.Bag()
        for (V, F), m in parts:
            b.add(V, F, m)
        if cap is not None:                                                       # crimped cap and ring
            b.add(*lathe([(0.23, cap - 0.03), (0.23, cap + 0.09), (0.10, cap + 0.12)], max(8, seg // 2)), 1)
            t = np.linspace(0, TAU, 12)
            b.add(*K.tube(np.stack([0 * t, 0.085 * np.sin(t), cap + 0.19 - 0.085 * np.cos(t)], 1), 0.022, 5), 1)
        out[name] = b
    make("ball", e((0, 0, 0), 1.0))
    make("bell", (lathe(smooth([(0.90, -0.80), (1.00, -0.76), (0.88, -0.60), (0.68, -0.30), (0.60, 0.15), (0.54, 0.50), (0.36, 0.78), (0.10, 0.90)], k + 8), seg), 0), (lathe([(0.86, -0.78), (0.86, -0.70), (0.5, -0.2)], seg), 2),
         e((0, 0, -0.86), 0.24, 1, 0.6), (K.tube(np.stack([0.925 * np.cos(np.linspace(0, TAU, seg + 1)), 0.925 * np.sin(np.linspace(0, TAU, seg + 1)), np.full(seg + 1, -0.72)], 1), 0.055, 6, cap=False), 1))
    make("drop", (lathe(smooth([(0.02, -1.55), (0.07, -1.25), (0.22, -0.95), (0.52, -0.55), (0.72, -0.10), (0.66, 0.35), (0.42, 0.68), (0.16, 0.88)], k + 10), seg), 0), e((0, 0, -1.55), 0.10, 1, 0.5))
    make("onion", (lathe(smooth([(0.10, -0.98), (0.20, -0.86), (0.52, -0.70), (0.92, -0.30), (0.98, 0.02), (0.80, 0.34), (0.46, 0.55), (0.40, 0.66), (0.26, 0.84), (0.14, 0.92)], k + 10), seg), 0),
         (K.tube(np.stack([0.985 * np.cos(np.linspace(0, TAU, seg + 1)), 0.985 * np.sin(np.linspace(0, TAU, seg + 1)), np.full(seg + 1, -0.10)], 1), 0.045, 6, cap=False), 1))
    a = np.arange(10) / 10 * TAU
    r = np.where(np.arange(10) % 2, 0.50, 1.10)
    ringp = np.stack([0 * a, r * np.sin(a), r * np.cos(a)], 1)
    V = np.concatenate([ringp * (0, 0.985, 0.985) + (0.06, 0, 0), ringp * (0, 0.985, 0.985) - (0.06, 0, 0), [[0.40, 0, 0], [-0.40, 0, 0]]])
    i, j = np.arange(10), (np.arange(10) + 1) % 10
    F = np.concatenate([np.stack([j, i, np.full(10, 20), np.full(10, 20)], 1), np.stack([i + 10, j + 10, np.full(10, 21), np.full(10, 21)], 1), np.stack([i, j, j + 10, i + 10], 1)])
    b = K.Bag().add(V, F, 0, smooth=False)
    b.add(*K.ball((0.30, 0, 0), (0.16, 0.20, 0.20), 12, 8), 1)
    t = np.linspace(0, TAU, 12)
    b.add(*K.tube(np.stack([0 * t, 0.09 * np.sin(t), 1.15 - 0.09 * np.cos(t)], 1), 0.024, 5), 1)
    out["star"] = b
    fan = []                                                                      # a wrapped sweet: a ball between two pleated fans
    for sg in (-1, 1):
        n = 2 * (8, 12, 18)[q]
        th = np.arange(n) / n * TAU
        w = np.where(np.arange(n) % 2, 0.10, -0.06)
        X = [np.stack([np.cos(th) * rr, np.full(n, sg * y) + sg * w * f, np.sin(th) * rr], 1) for rr, y, f in ((0.13, 0.60, 0.2), (0.34, 0.92, 0.7), (0.62, 1.22, 1.0))]
        fan.append(((np.concatenate(X), K.grid_faces(n, 3, True)), 2))
    make("sweet", e((0, 0, 0), (0.66, 0.70, 0.66)), *fan, *[((K.tube(np.stack([0.17 * np.cos(np.linspace(0, TAU, 14)), np.full(14, sg * 0.60), 0.17 * np.sin(np.linspace(0, TAU, 14))], 1), 0.045, 5, cap=False)), 1) for sg in (-1, 1)], cap=0.62)
    eye = lambda x, y, z, s=0.075: [e((x, y * sg, z), s, 3, 0.4) for sg in (-1, 1)]
    make("bird", e((0, 0, -0.10), (0.86, 0.62, 0.62)), e((0.56, 0, 0.40), (0.42, 0.40, 0.40)), (K.tube(A([(0.90, 0, 0.38), (1.02, 0, 0.36), (1.20, 0, 0.33)]), [0.12, 0.09, 0.01], 8), 1), e((0.20, 0, -0.26), (0.64, 0.50, 0.46), 2),
         (K.tube(A([(-0.60, 0, 0.02), (-1.00, 0, 0.22), (-1.42, 0, 0.50)]), [0.24, 0.20, 0.26], 8, squash=0.30), 0), *[e((-0.10, sg * 0.56, -0.02), (0.52, 0.14, 0.30)) for sg in (-1, 1)], *eye(0.84, 0.24, 0.50), cap=0.70)
    make("bunny", e((-0.10, 0, -0.42), (0.62, 0.56, 0.58)), e((0.16, 0, 0.30), (0.44, 0.44, 0.40)), *[e((0.02, sg * 0.20, 0.86), (0.12, 0.15, 0.44)) for sg in (-1, 1)], *[e((0.10, sg * 0.20, 0.86), (0.07, 0.08, 0.32), 2, 0.6) for sg in (-1, 1)],
         e((-0.68, 0, -0.52), 0.20, 2, 0.6), *[e((0.40, sg * 0.28, -0.86), (0.34, 0.17, 0.14)) for sg in (-1, 1)], e((0.32, 0, -0.38), (0.26, 0.38, 0.42), 2), e((0.60, 0, 0.26), 0.07, 1, 0.4), *eye(0.52, 0.19, 0.40), cap=1.18)
    make("bear", e((0, 0, -0.45), (0.56, 0.62, 0.60)), e((0.06, 0, 0.34), (0.50, 0.54, 0.48)), *[e((0.02, sg * 0.42, 0.74), (0.13, 0.20, 0.20)) for sg in (-1, 1)], e((0.50, 0, 0.24), (0.18, 0.22, 0.17), 2, 0.7), e((0.66, 0, 0.32), 0.08, 3, 0.4),
         e((0.30, 0, -0.42), (0.34, 0.42, 0.44), 2), *[e((0.22, sg * 0.64, -0.24), (0.20, 0.18, 0.36)) for sg in (-1, 1)], *[e((0.36, sg * 0.36, -0.94), (0.30, 0.22, 0.20)) for sg in (-1, 1)], *eye(0.51, 0.19, 0.46), cap=0.80)
    make("fish", e((0.10, 0, 0), (0.92, 0.36, 0.60)), (K.tube(A([(-0.70, 0, 0), (-1.00, 0, 0.02), (-1.38, 0, 0.0)]), [0.12, 0.34, 0.58], 10, squash=0.22), 2), (K.tube(A([(0.30, 0, 0.44), (-0.02, 0, 0.74), (-0.40, 0, 0.86)]), [0.26, 0.20, 0.05], 8, squash=0.28), 2),
         *[e((0.14, sg * 0.36, -0.12), (0.30, 0.07, 0.16), 2, 0.7) for sg in (-1, 1)], *eye(0.66, 0.24, 0.16, 0.10), e((1.00, 0, -0.06), (0.08, 0.14, 0.10), 1, 0.5), cap=0.80)
    t = np.linspace(0, math.pi * 1.10, 18)
    line = np.concatenate([np.stack([0 * t[:9], np.full(9, -0.36), np.linspace(-1.50, 0.45, 9)], 1), np.stack([0 * t[1:], -0.36 * np.cos(t[1:]), 0.45 + 0.36 * np.sin(t[1:])], 1)])
    b = K.Bag().add(*K.tube(line, 0.145, (8, 14, 24)[q]), 0)
    b.add(*K.ball((0, -0.36, 0.02), (0.13, 0.36, 0.20), 12, 8), 1)
    b.add(*K.ball((0, -0.36, 0.02), (0.22, 0.10, 0.12), 10, 6), 1)
    out["cane"] = b
    return out


def bow(size=1.0, n=26):
    """(V, F): a big soft bow that looks along +X, made of strips of ribbon: two loops, two tails, a knot. Knot at the origin, 1.0 wide."""
    b, t = K.Bag(), np.linspace(0, 1, n)

    def strip(C, W):
        """C (n, 3) middle line, W (n, 3) half width; a little arched across."""
        nrm = np.cross(np.gradient(C, axis=0), W)
        nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
        X = np.stack([C + W * f + nrm * 0.10 * (1 - f * f) * np.linalg.norm(W, axis=1, keepdims=True) for f in (-1, -0.5, 0, 0.5, 1)], 1)
        b.add(X.reshape(-1, 3), K.grid_faces(5, len(C)))
    for sg in (-1, 1):
        th = TAU * t
        y, x = 0.25 * (1 - np.cos(th)), 0.115 * np.sin(th)                          # out in front, back behind
        C = np.stack([x + 0.03, sg * y, 0.10 * np.sin(math.pi * y / 0.5) + 0.10 * y], 1)
        w = 0.050 + 0.110 * np.sin(math.pi * np.clip(y / 0.58, 0, 1)) ** 0.8
        strip(C, np.stack([0 * t, 0 * t, w], 1))
        y2, z2 = 0.05 + 0.24 * t + 0.03 * np.sin(5 * t + sg), -0.62 * t ** 1.15
        C = np.stack([0.04 + 0.05 * np.sin(6.0 * t + sg), sg * y2, z2], 1)
        w = 0.030 + 0.062 * np.clip(t * 2.2, 0, 1)
        strip(C, np.stack([0 * t + 0.01, w * 0.93, w * 0.36 * sg], 1))
    b.add(*K.ball((0.05, 0, 0), (0.075, 0.072, 0.085), 14, 8))
    return b.verts() * size, np.concatenate(b.Q)


def parcel(size, quality):
    """Bag of one wrapped box round the origin: slot 0 paper, slot 1 ribbon. Rounded edges, a cross of ribbon, a bow of six loops on top."""
    x, y, z = (0.5 * s for s in size)
    b, r = K.Bag(), 0.018
    n = (2, 3, 5)[("proxy", "mid", "hero").index(quality)]
    a = np.linspace(0, math.pi / 2, n)
    out = np.concatenate([np.stack([sx * (x - r) + r * np.cos(a + k * math.pi / 2), sy * (y - r) + r * np.sin(a + k * math.pi / 2)], 1) for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1)))])
    m = len(out)
    rows = [(r * (math.cos(q) - 1), -z + r - r * math.sin(q)) for q in a[::-1]] + [(r * (math.cos(q) - 1), z - r + r * math.sin(q)) for q in a]
    V = np.concatenate([np.column_stack([out * (1 + d / A([x, y])), np.full(m, h)]) for d, h in rows] + [[[0, 0, -z], [0, 0, z]]])
    i = np.arange(m)
    k = m * (len(rows) - 1)
    b.add(V, np.concatenate([K.grid_faces(m, len(rows), True), np.stack([(i + 1) % m, i, np.full(m, k + m), np.full(m, k + m)], 1), np.stack([k + i, k + (i + 1) % m, np.full(m, k + m + 1), np.full(m, k + m + 1)], 1)]), 0)
    w, h = 0.035 + 0.045 * min(size), 0.006
    for ax in (0, 1):
        s = (x, y)[ax] + h
        P = A([(-s, -z), (-s, z + h), (s, z + h), (s, -z)])
        P = np.concatenate([np.linspace(p, q, 5) for p, q in zip(P, P[1:])])
        C = np.stack([P[:, 0], 0 * P[:, 0], P[:, 1]], 1)
        W = np.zeros_like(C)
        W[:, 1] = 0.5 * w
        X = np.stack([C - W, C, C + W], 1).reshape(-1, 3)
        b.add(X if ax == 0 else X[:, [1, 0, 2]] * (-1, 1, 1), K.grid_faces(3, len(C)), 1, smooth=False)
    L = 0.10 + 0.22 * min(size[0], size[1])
    t = np.linspace(0, 1, (7, 10, 16)[("proxy", "mid", "hero").index(quality)])
    for j in range(6):
        c, s = math.cos(j * TAU / 6 + 0.4), math.sin(j * TAU / 6 + 0.4)
        q, up = L * 0.5 * (1 - np.cos(TAU * t)), 0.36 * L * np.sin(TAU * t)
        up = np.where(t < 0.5, 1.25 * up, 0.12 * up) + 0.42 * q
        C = np.stack([q * c, q * s, z + 0.012 + up], 1)
        ww = 0.5 * w * (0.45 + 0.75 * np.sin(math.pi * np.clip(q / L * 0.8, 0, 1)))[:, None] * A([-s, c, 0])
        b.add(np.stack([C - ww, C, C + ww], 1).reshape(-1, 3), K.grid_faces(3, len(C)), 1)
    b.add(*K.ball((0, 0, z + 0.03), (0.45 * w, 0.45 * w, 0.03), 10, 6), 1)
    return b


def velvet(name, hexc):
    """Deep in the folds, bright along the edges, as velvet is."""
    m, g = K.new_material(name, f"{hexc}2")
    if g is None:
        return m
    v = g.coords("world")
    nap = g.noise(v, 7.0, 3.0, 0.6)
    b = g.hsv(hexc, 0.5, 1.08, 0.62)
    c = g.mix(g.facing(None, 0.55), g.hsv(hexc, 0.5, 0.95, 1.05), g.mix(nap, b, hexc))
    p = g.principled(Base_Color=c, Roughness=0.72, Specular_IOR_Level=0.25, Sheen_Weight=1.0, Sheen_Roughness=0.35, Sheen_Tint=g.hsv(hexc, 0.5, 0.55, 1.9), Normal=g.bump(nap * 0.004 + g.noise(v, 260.0, 2.0) * 0.0006, 0.5, 1.0))
    g.output(p.outputs[0])
    return m


def glass(look):
    return mat_lib.get("candy_stripe", coords="object", pitch=0.55) if look == "cane" else mat_lib.get("ornament_glass", glow=0.34, **LOOKS[look])


def paper(i, cool):
    P = PAPERS_COOL if cool else PAPERS_RICH
    c, c2, pat, rib = P[i % len(P)]
    return mat_lib.get("paper_gift", color=c, color2=c2, pattern=pat, cell=(0.10, 0.19, 0.075, 0.14)[i % 4], foil=0.35), mat_lib.get("ribbon_satin", color=rib)
