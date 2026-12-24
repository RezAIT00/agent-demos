"""The nest beside the star and the two boughs that carry it (numpy only; built by PRP_greattree.py). The floor stays exactly level at S.NEST, 0.45 m wide and free up to the brim; everything new lies outside."""
import math

import numpy as np

import shape06 as S

A = np.array
TAU = 2 * math.pi
C = S.NEST
BRIM = 0.205                                                                     # the woven rim ends this far above the floor


def boughs():
    """[(points (n, 3), radii)]: they leave the leader under the star and end under the nest. Both pass north of perch 14, where somebody stands."""
    out = []
    for i, (y0, y) in enumerate(((0.05, -0.18), (0.24, 0.24))):
        k, t = A([(0.0, 0.0, 23.55), (0.22, y0 * 0.5, 23.60), (0.45, y0, 23.73), (0.72, (y0 + y) / 2, 24.02), (1.0, y, 24.32), (1.25, y * 0.95, 24.44), (1.48, y * 0.8, 24.47)]), np.linspace(0, 6, 49)
        P = np.stack([np.interp(t, range(7), k[:, j]) for j in range(3)], 1)
        for _ in range(6):
            P[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        s = np.linspace(0, 1, 49)
        P[:, 1] += 0.018 * np.sin(s * 11 + i * 2) * np.sin(math.pi * s)                # grown, not bent out of pipe
        P[:, 2] += 0.014 * np.sin(s * 14 + 1 + i) * np.sin(math.pi * s)
        r = np.interp(t, [0, 4, 6], [0.060, 0.047, 0.032]) * (1 + 0.10 * np.sin(s * 37 + i) + 0.22 * np.exp(-((s - 0.31) / 0.022) ** 2) + 0.20 * np.exp(-((s - 0.62) / 0.02) ** 2))
        out.append((P, r))
    return out


def twigs(n):
    """[(points (6, 3), radii)]: the weave. Bent sticks that run round the nest, some with an end that stands out; below them a loose skirt that hides the floor."""
    rng = np.random.default_rng(101)
    out = []
    for i in range(n):
        low = i % 4 == 3
        a, span = rng.uniform(0, TAU), rng.uniform(0.55, 1.35) * rng.choice([-1, 1])
        z0 = rng.uniform(-0.13, 0.0) if low else rng.uniform(-0.05, BRIM - 0.02)
        r0 = 0.475 + 0.075 * (1 - abs(z0 - 0.07) / 0.2) * rng.random() - (0.10 if low else 0.0) * rng.random()
        t = np.linspace(0, 1, 7)
        rr = r0 + 0.020 * np.sin(t * 7 + rng.uniform(0, 6))
        z = z0 + rng.uniform(-0.05, 0.05) * (t - 0.5) * 2 + 0.012 * np.sin(t * 9 + rng.uniform(0, 6))
        if rng.random() < 0.45:                                                    # the end that was too stiff
            rr = rr + rng.uniform(0.05, 0.17) * np.maximum(0, t - 0.62) / 0.38
            z = z + rng.uniform(-0.04, 0.10) * np.maximum(0, t - 0.62) / 0.38
        z = np.minimum(z, BRIM)
        rr = np.where(z > -0.045, np.maximum(rr, 0.472), rr)
        th = a + span * t
        out.append((np.stack([C[0] + rr * np.cos(th), C[1] + rr * np.sin(th), C[2] + z], 1), rng.uniform(0.007, 0.017) * np.array([0.8, 1, 1, 1, 0.95, 0.8, 0.45])))
    return out


def sprays():
    """Fir twigs woven into the outside of the nest and growing on both boughs (fields as in tree06.sprays)."""
    rng = np.random.default_rng(102)
    q = dict(base=[], yaw=[], pitch=[], roll=[], size=[], snow=[])

    def add(p, yaw, pitch, size, snow):
        for k, v in zip(q, (p, yaw, pitch, rng.uniform(-0.5, 0.5), size, snow)):
            q[k].append(v)
    for i in range(34):                                                            # outside, hanging and pointing away: from below the nest is a tuft of green, not a lump
        a = i * TAU / 34 + rng.uniform(-0.08, 0.08)
        z = rng.uniform(-0.10, 0.10)
        add(C + (0.50 * math.cos(a), 0.50 * math.sin(a), z), a + rng.uniform(-0.8, 0.8), rng.uniform(-0.75, 0.10), rng.uniform(0.22, 0.40), rng.random() < 0.35)
    for i in range(46):                                                            # small ones, stuck between the sticks
        a = i * TAU / 46 + rng.uniform(-0.06, 0.06)
        add(C + (0.49 * math.cos(a), 0.49 * math.sin(a), rng.uniform(-0.10, 0.12)), a + rng.uniform(-1.1, 1.1), rng.uniform(-0.7, 0.05), rng.uniform(0.13, 0.22), rng.random() < 0.25)
    for i in range(22):
        a = rng.uniform(0, TAU)
        add(C + (0.30 * math.cos(a), 0.30 * math.sin(a), -0.11), a + rng.uniform(-0.6, 0.6), rng.uniform(-0.95, -0.35), rng.uniform(0.28, 0.46), False)
    for P, r in boughs():
        d = np.gradient(P, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        for k in range(5, 47):
            for _ in range(2):
                s = rng.choice([-1, 1])
                yaw = math.atan2(d[k, 1], d[k, 0]) + s * rng.uniform(0.45, 1.15)
                add(P[k], yaw, math.asin(np.clip(d[k, 2], -1, 1)) * 0.6 + rng.uniform(-0.45, 0.25), rng.uniform(0.26, 0.44) * (1.0 - 0.25 * k / 48), rng.random() < 0.40)
    out = {k: A(v) for k, v in q.items()}
    out["snow"] = out["snow"].astype(bool)
    import tree06 as T
    d = np.stack([np.cos(out["pitch"]) * np.cos(out["yaw"]), np.cos(out["pitch"]) * np.sin(out["yaw"]), np.sin(out["pitch"])], 1) * out["size"][:, None]
    X = [out["base"] + d * f for f in (0.0, 0.5, 1.0)]
    gap = lambda C, m: np.min([T.capsule_gap(p, C) for p in X], 0) > m + 0.10 * out["size"]
    tuft = np.hypot(X[0][:, 0] - C[0], X[0][:, 1] - C[1]) < 0.55                    # at the nest: nothing higher than its brim, which hides him from the chest down anyway
    ok = gap(T.climbers(), 0.03) & gap(T.bodies(), 0.0) & np.where(tuft & (X[0][:, 2] > C[2] - 0.2), np.max([p[:, 2] for p in X], 0) < C[2] + BRIM - 0.03, gap(T.lanes(), 0.0))
    return {k: v[ok] for k, v in out.items()}


def snow():
    """Balls (x, y, z, radius, height, depth) for snow06.lumps: broken cushions on the brim, thicker to the west, and a little on the backs of the boughs."""
    rng = np.random.default_rng(103)
    B = []
    for a in np.arange(0, TAU, 0.105):
        k = 0.5 + 0.5 * math.sin(2.3 * a + 1.0) + 0.35 * math.sin(5.1 * a)      # short cushions with gaps, not one slab
        if k > 0.62 and rng.random() < 0.8:
            B.append((C[0] + 0.515 * math.cos(a), C[1] + 0.515 * math.sin(a), C[2] + BRIM - 0.022, rng.uniform(0.026, 0.050), rng.uniform(0.018, 0.042), 0.015))
    for P, r in boughs():
        for k in range(8, 46):
            if math.sin(k * 0.55) + rng.uniform(-0.5, 0.5) > -0.1:
                B.append((*(P[k] + (0, 0, r[k] * 0.72)), rng.uniform(0.030, 0.048), rng.uniform(0.022, 0.034), 0.015))
    return A(B)
