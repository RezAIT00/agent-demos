"""07. Places for large ornaments of my own along a path on the Great Tree: free air, a bough above, seen by the lens, never before Marmalade, never within his reach.
    python assets/07/tools/hang.py build/07/lanes080.npz"""
import sys

import numpy as np

sys.path[:0] = [".", "assets/08/tools"]
import climb                                                       # noqa: E402  (08's grid of the tree)

Z = np.load(sys.argv[1])
F, cam, ang, B, small = Z["F"], Z["cam"], Z["ang"], Z["bones"], Z["small"]
g, e = climb.grid()
LO, C, look = climb.LO, climb.C, climb.look
eye = cam[:, :3, 3]
R = np.linalg.inv(cam)
fx = 0.5 / np.tan(ang / 2)
P2 = np.concatenate([B[..., :3], B[..., 3:]], 1)                                        # (frames, points, 3)
low, high = np.minimum(eye.min(0), P2.min((0, 1))) - 3, np.maximum(eye.max(0), P2.max((0, 1))) + 3
step = 0.16


def far(X, pts):
    d = np.full(len(X), 9.0)
    for q in pts:
        d = np.minimum(d, np.linalg.norm(X - q, axis=1))
    return d


def places(r, rope):
    X = np.stack(np.meshgrid(*[np.arange(a, b, step) for a, b in zip(low, high)], indexing="ij"), -1).reshape(-1, 3)
    gap = look(e, X)
    ok = (gap > r - 0.06) & (X[:, 2] > 1.6 + r)
    X, gap = X[ok], gap[ok]
    print(len(X), "places with free air")
    up = np.zeros(len(X))
    for h in np.arange(r * 1.30, r * 1.30 + rope, C):                                        # the first bough straight above
        hit = np.zeros(len(X), bool)
        for dx, dy in ((0, 0), (C, 0), (-C, 0), (0, C), (0, -C)):
            hit |= look(g, X + np.array((dx, dy, h)))
        up = np.where((up == 0) & hit, h, up)
    X, gap, up = X[up > 0], gap[up > 0], up[up > 0]
    print(len(X), "under a bough")


    keep = far(X, P2.reshape(-1, 3)[::3]) > r + 0.32
    X, gap, up = X[keep], gap[keep], up[keep]
    keep = far(X, eye) > r + 0.75
    X, gap, up = X[keep], gap[keep], up[keep]
    clash = np.zeros(len(X), int)
    for q in small:
        clash += np.linalg.norm(X - q[:3], axis=1) < r + min(q[3], 0.6) * 0.8
    keep = clash == 0
    X, gap, up = X[keep], gap[keep], up[keep]
    print(len(X), "out of his reach, away from the lens, with no small thing inside")
    S = np.zeros((len(X), len(F)))
    for i in range(len(F)):
        q = np.einsum("ij,nj->ni", R[i, :3, :3], X) + R[i, :3, 3]
        z = -q[:, 2]
        ok = z > 0.4
        zz = np.where(ok, z, 1)
        u, v, s = 0.5 + fx[i] * q[:, 0] / zz, 0.5 - fx[i] * q[:, 1] / zz * 1920 / 804, fx[i] * r / zz                      # s: radius in picture widths
        h = np.einsum("ij,nj->ni", R[i, :3, :3], P2[i]) + R[i, :3, 3]
        hz = -h[:, 2]
        hu, hv = 0.5 + fx[i] * h[:, 0] / hz, 0.5 - fx[i] * h[:, 1] / hz * 1920 / 804
        near = np.full(len(X), 9.0)
        for a, b in zip(hu, hv):
            near = np.minimum(near, np.hypot(u - a, (v - b) * 804 / 1920))
        over = near < s + 0.045                                                              # 86 pixels of air round his bones: fur, hat and coat
        front = z < hz.mean() + 0.5
        inside = ok & (u > 0.02) & (u < 0.98) & (v > 0.02) & (v < 0.98) & (z < 8)
        free = np.zeros(len(X))
        idx = np.nonzero(inside)[0]
        t = np.linspace(0.05, 1, 60)
        for dx, dy in ((0, 0), (.6, 0), (-.6, 0), (0, .6), (0, -.6)):
            T = X[idx] + r * (dx * cam[i][:3, 0] + dy * cam[i][:3, 1])
            L = eye[i] + (T - eye[i])[:, None] * t[None, :, None]
            far_ = np.linalg.norm(L - X[idx][:, None], axis=-1) > r
            free[idx] += ((look(g, L) & far_).sum(1) < 2) / 5
        size = np.clip(2 * s * 1920 / 330, 0, 1.15)
        S[:, i] = np.where(inside, size * free, 0) * np.where(over & ~front, 0.25, 1)
        S[:, i] = np.where(ok & front & over & (u > -0.3) & (u < 1.3) & (v > -0.3) & (v < 1.3), -30, S[:, i])                # never before him
    good = S.min(1) > -1
    X, up, S = X[good], up[good], S[good]
    print(len(X), "never before him; best place is good on", round(S.sum(1).max(), 1), "of", len(F), "steps")
    return X, up, S


have, out = np.zeros(len(F)), []
for r, rope, want, least, span in ((0.50, 1.1, 8, 3.2, (1441, 1680)), (0.42, 1.3, 2, 2.5, (1556, 1650)), (0.33, 1.9, 2, 2.0, (1556, 1650))):
    X, up, S = places(r, rope)
    w = (F >= span[0]) & (F <= span[1])
    for k in range(want):
        gain = ((np.minimum(have[None] + S, 1.5) - np.minimum(have, 1.5)[None]) * w).sum(1)
        for p, *_ in out:
            gain[np.linalg.norm(X - p, axis=1) < 1.5] = -1
        j = int(gain.argmax())
        if gain[j] < least:
            break
        out.append((X[j].copy(), up[j], S[j].copy(), r))
        have += S[j]
for p, h, s, r in sorted(out, key=lambda q: int(q[2].argmax())):
    n = np.nonzero(s > 0.15)[0]
    i = int(s.argmax())
    q = R[i, :3, :3] @ p + R[i, :3, 3]
    lamp = np.linalg.norm(P2 - p, axis=-1).min()
    print(f"r {r:.2f} ({p[0]:.2f}, {p[1]:.2f}, {p[2]:.2f})  bough {h:.2f} above  seen f{F[n[0]]}-{F[n[-1]]} ({len(n) * 2} frames), best f{F[i]}: {2 * fx[i] * r / -q[2] * 1920:.0f} px at {0.5 + fx[i] * q[0] / -q[2]:.2f}, {0.5 - fx[i] * q[1] / -q[2] * 1920 / 804:.2f}, {-q[2]:.1f} m; nearest he comes {lamp:.2f} m")
print("per 10 frames, how much is seen:", " ".join(f"{have[i:i + 5].mean():.1f}" for i in range(0, len(F), 5)))
