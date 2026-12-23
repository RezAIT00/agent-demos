"""In-between entries of the flight: film position 703.5 = halfway between film frame 703 and 704. Smooth over four whole frames, never across the jump behind the white-out (2043/2044)."""
import json, os, re, numpy as np
RT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")); BREAK = (2043,)                       # the scene jumps after these frames
LIMIT = ("rate", "shutter", "night", "gap", "fold", "lift", "cloud_drop", "core_scale", "core_power", "cut", "white", "sun", "sky", "exposure", "haze")      # never outside the two neighbours


def whole(): d = json.load(open(os.path.join(RT, "renders", "frames", "flight.json"))); return sorted(d["frames"] if isinstance(d, dict) else d, key=lambda e: e["f"])


def ident(p): return int(p) if float(p).is_integer() else int(round(p * 100))                 # 703 stays 703 (same noise, same grain), 703.5 = 70350


def weights(F, p):
    i = int(np.floor(p)); n = [i - 1, i, i + 1, i + 2]
    for b in BREAK:
        while n[0] <= b < i: n = [q + 1 for q in n]
        while i < b + .5 and n[-1] > b >= n[0]: n = [q - 1 for q in n]
    n = [q for q in n if 1 <= q <= len(F)]; return n, np.array([np.prod([(p - b) / (a - b) for b in n if b != a]) for a in n])


def quats(Q, w):
    Q = np.array(Q, float)
    for k in range(1, len(Q)):
        if Q[k] @ Q[k - 1] < 0: Q[k] *= -1
    q = w @ Q; return q / np.linalg.norm(q)


def at(F, p):
    """Flight entry at a film position."""
    if float(p).is_integer(): return dict(F[int(p) - 1])
    n, w = weights(F, p); E = [F[q - 1] for q in n]; a, b = F[int(p) - 1], F[int(p)]; o = {}
    for k, v in a.items():
        x = [e[k] for e in E]
        if k == "cam": c = np.array(x, float); o[k] = [*(w @ c[:, :3]), *quats(c[:, 3:7], w), float(w @ c[:, 7])]
        elif k == "wedges": c = np.array(x, float); o[k] = [[*(w @ c[:, j, :3]), *quats(c[:, j, 3:7], w)] for j in range(c.shape[1])]
        elif k in ("folds", "core_pos"): o[k] = list(np.clip(w @ np.array(x, float), np.minimum(a[k], b[k]), np.maximum(a[k], b[k])))
        elif k == "sun_az": o[k] = float(w @ np.degrees(np.unwrap(np.radians(x))))
        elif isinstance(v, (int, float)): o[k] = float(w @ np.array(x, float)); o[k] = float(np.clip(o[k], min(v, b[k]), max(v, b[k]))) if k in LIMIT else o[k]
        else: o[k] = v
    o["f"] = ident(p); return o


def chunks():
    """The stretches the film was really rendered in: every choice made for a whole stretch (light copies, lamps, frozen crowds) is made the same way again."""
    return [(int(a), int(b)) for a, b in re.findall(r"^== .* both (\d+)-(\d+) exit 0", open(os.path.join(RT, "renders", "frames", "log.txt"), encoding="utf8", errors="replace").read(), re.M)]


def plan(pos, first=()):
    """[(chunk, [positions by importance])], the chunk with the most important position first. first = positions of the match test."""
    G = {}
    for i, p in enumerate([*first, *(q for q in pos if q not in first)]): G.setdefault(next(c for c in chunks() if c[0] <= p < c[1] + 1), []).append(p)
    return list(G.items())
