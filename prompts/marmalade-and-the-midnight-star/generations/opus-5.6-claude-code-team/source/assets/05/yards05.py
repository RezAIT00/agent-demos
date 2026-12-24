"""Paths from door to door and what stands in the yards. System Python (numpy, scipy), not Blender:

    python assets/05/yards05.py            -> assets/05/paths.json  and a map renders/stills/05/_paths.png

paths.json (also read by 06, who keeps trees and bushes away):
    paths     [{"width": 1.3, "points": [[x, y], ...]}, ...]      trodden paths, metres
    lanterns  [[x, y, yaw], ...]                                 posts with a lantern beside them
    things    [[part, x, y, yaw, scale, radius, colour], ...]     fences, hedges, woodpiles, sledges ... keep trees `radius` + 0.8 m away
"""
import heapq
import json
import math
import sys
from pathlib import Path

import numpy as np

ROOT = next(p for p in Path(__file__).resolve().parents if (p / "core").is_dir())
sys.path[:0] = [str(ROOT), str(Path(__file__).resolve().parent)]
import layout05 as L  # noqa: E402
from core import world as W  # noqa: E402
from house05 import make_house, to_world  # noqa: E402

FILE = ROOT / "assets" / "05" / "paths.json"
X0, X1, Y0, Y1, STEP = -84.0, 84.0, -104.0, 58.0, 0.5
OPEN = ((-40, 34), (167, 193), (-91, -77), (76, 90), (-134, -122), (118, 130))      # openings of the low wall round the square, as in ENV_square
RING = 25.4                                                                          # the lane round the square, between the wall and the houses
rng = np.random.default_rng(2024)


def boxes(grow=0.0):
    return [(b["x"], b["y"], math.radians(b["yaw"]), b["w"] / 2 + grow, b["d"] / 2 + grow) for b in L.all_buildings()]


def box_distance(x, y, bs=None, skip=None):
    """Distance to the nearest footprint; negative inside."""
    out = np.full(np.broadcast(x, y).shape, 1e9)
    for i, (bx, by, a, hw, hd) in enumerate(bs or boxes()):
        if i == skip:
            continue
        u, v = (x - bx) * math.cos(a) + (y - by) * math.sin(a), -(x - bx) * math.sin(a) + (y - by) * math.cos(a)
        dx, dy = np.abs(u) - hw, np.abs(v) - hd
        out = np.minimum(out, np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0))
    return out


def polyline_distance(x, y, paths):
    """(distance to the nearest path in metres, half width of that path) for arrays of points."""
    x, y = np.asarray(x, float).ravel(), np.asarray(y, float).ravel()
    best, half = np.full(len(x), 1e9), np.full(len(x), 0.6)
    for p in paths:
        P = np.asarray(p["points"], float)
        a, d = P[:-1], np.diff(P, axis=0)
        near = (x > P[:, 0].min() - 9) & (x < P[:, 0].max() + 9) & (y > P[:, 1].min() - 9) & (y < P[:, 1].max() + 9)
        if not near.any():
            continue
        q = np.stack([x[near], y[near]], 1)
        t = np.clip(((q[:, None] - a) * d).sum(2) / np.maximum((d * d).sum(1), 1e-9), 0, 1)
        e = np.linalg.norm(q[:, None] - (a + d * t[..., None]), axis=2).min(1)
        i = np.flatnonzero(near)
        better = e - p["width"] / 2 < best[i] - half[i]
        best[i[better]], half[i[better]] = e[better], p["width"] / 2
    return best, half


def smooth_line_xy(P):
    from scipy.interpolate import CubicSpline
    t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    return [tuple(q) for q in CubicSpline(t, P)(np.linspace(0, t[-1], int(t[-1] / 0.6)))]


def route():
    xs, ys = np.arange(X0, X1 + 0.01, STEP), np.arange(Y0, Y1 + 0.01, STEP)
    X, Y = np.meshgrid(xs, ys, indexing="ij")
    Z = W.ground_z(X, Y)
    slope = np.hypot(*np.gradient(Z, STEP))
    D = box_distance(X, Y)
    R = np.hypot(X, Y)
    cost = 1.0 + 9.0 * np.clip(slope - 0.06, 0, 1) + 2.5 * np.clip(1.6 - D, 0, 2) + 1.2 * np.clip((R - 30) / 30, 0, 1)
    cost[np.abs(R - RING) < 0.7] *= 0.55
    for s in (-1, 1):                                                              # the lanes behind the shops
        cost[(np.abs(X - s * 14.6) < 0.8) & (Y > -91) & (Y < -36)] *= 0.55
    bad = (D < 0.85) | (R < 24.6) | ((np.abs(X) < 11.6) & (Y > -97) & (Y < -26)) | (Y < -93)
    rr = np.hypot(X / W.RAIL_AXES[0], (Y + 60) / W.RAIL_AXES[1])
    bad |= (1 - rr) * 122 < 6
    angle = np.degrees(np.arctan2(X, -Y))
    gates = []                                                                     # targets: the openings of the square, reached at the lane
    for lo, hi in OPEN:
        m = (lo + hi) / 2
        gates += [(m, RING)] if hi - lo < 30 else [(-28, RING), (25, RING)]
    bad &= ~((np.abs(R - RING) < 1.2) & (D > 0.6))                                    # the lane itself is always open
    idx = lambda x, y: (int(round((x - X0) / STEP)), int(round((y - Y0) / STEP)))
    used = np.zeros(X.shape, bool)
    n, m = X.shape

    def walk(src, targets):
        """Dijkstra from src to the nearest target cell."""
        dist, back, heap = {src: 0.0}, {}, [(0.0, src)]
        while heap:
            d, c = heapq.heappop(heap)
            if d > dist[c]:
                continue
            if targets[c] and c != src:
                p = [c]
                while p[-1] in back:
                    p.append(back[p[-1]])
                return p[::-1]
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    k = (c[0] + i, c[1] + j)
                    if (i or j) and 0 <= k[0] < n and 0 <= k[1] < m and not (bad[k] and not targets[k]):
                        e = d + math.hypot(i, j) * STEP * cost[k] * (0.45 if used[k] else 1.0)
                        if e < dist.get(k, 1e18):
                            dist[k], back[k] = e, c
                            heapq.heappush(heap, (e, k))
        return None

    def smooth_line(cells, ends):
        P = np.array([(xs[i], ys[j]) for i, j in cells], float)
        P = np.array(([ends[0]] if ends[0] is not None else []) + [tuple(q) for q in P] + ([ends[1]] if ends[1] is not None else []), float)
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        k = max(2, int(t[-1] / 0.4))
        s = np.linspace(0, t[-1], k + 1)
        P = np.stack([np.interp(s, t, P[:, 0]), np.interp(s, t, P[:, 1])], 1)
        for _ in range(14):
            P[1:-1] = 0.25 * P[:-2] + 0.5 * P[1:-1] + 0.25 * P[2:]
        return P
    # the lane round the square is there from the start
    a = np.linspace(0, 2 * math.pi, 241)
    lane = [(RING * math.sin(t) * (1 + 0.010 * math.sin(3 * t)), -RING * math.cos(t) * (1 + 0.010 * math.sin(5 * t + 1))) for t in a if not -40 < (math.degrees(t) + 180) % 360 - 180 < 33]
    out = [dict(width=1.6, points=lane)]
    for x, y in lane:
        used[idx(x, y)] = True
    out += [dict(width=1.7, points=[L.polar(g, r) for r in (RING, 24.2, 23.0, 21.6)]) for g, _ in gates if abs(g) > 60]
    for s in (-1, 1):                                                              # south end of the lanes behind the shops, round the corner to the gate and the way to the lake
        P = np.array([(s * 15.4, -88.0), (s * 15.0, -92.0), (s * 13.4, -95.2), (s * 11.0, -96.6), (s * 8.6, -97.4), (s * 6.6, -98.0)])
        out.append(dict(width=1.1, points=smooth_line_xy(P)))
        for c in out[-1]["points"][:6]:
            used[idx(*c)] = True
    # doors, nearest to the square first
    doors = []
    for s in L.HOUSES + []:
        h, z0 = make_house(s, 0)
        _, p, yaw, _ = h.doors[0]
        q = to_world(s, z0, p)
        doors.append((math.hypot(q[0], q[1]), s["id"], q, s["yaw"] + yaw))
    doors.sort()
    ends = {}
    for _, name, q, yaw in doors:
        f = math.radians(yaw)
        start = (q[0], q[1])
        foot = (q[0] + 0.9 * math.sin(f), q[1] - 0.9 * math.cos(f))
        c = idx(*foot)
        bad[c[0] - 1:c[0] + 2, c[1] - 1:c[1] + 2] = False
        p = walk(c, used)
        if p is None:
            print("no way from", name)
            continue
        far = math.hypot(*q[:2]) > 40
        out.append(dict(width=1.05 if far else 1.2, points=smooth_line(p, (start, None)), of=name))
        ends[name] = start
        for c in p:
            used[c] = True
    # shortcuts between neighbours whose way round is long
    names = list(ends)
    for i, a_ in enumerate(names):
        for b_ in names[i + 1:]:
            d = math.dist(ends[a_], ends[b_])
            if 9 < d < 24 and rng.random() < 0.55:
                t = np.zeros(X.shape, bool)
                t[idx(*ends[b_])] = True
                keep, used2 = used.copy(), used
                used = np.zeros_like(keep)
                p = walk(idx(*ends[a_]), t)
                used = used2
                if p is None:
                    continue
                P = smooth_line(p, (ends[a_], ends[b_]))
                e, _ = polyline_distance(P[:, 0], P[:, 1], out)
                if (e > 2.4).mean() > 0.45 and np.linalg.norm(np.diff(P, axis=0), axis=1).sum() < 1.7 * d:
                    out.append(dict(width=0.85, points=P))
    for p in out:
        P = np.asarray(p["points"], float)
        p["points"] = [[round(float(u), 2), round(float(v), 2)] for u, v in P[::2 if len(P) > 12 else 1]] + ([[round(float(P[-1][0]), 2), round(float(P[-1][1]), 2)]] if len(P) % 2 == 0 and len(P) > 12 else [])
    return out, {n: (q, yaw) for _, n, q, yaw in doors}


def yards(paths, doors):
    """Everything in the yards. Each thing is only put down where it touches no wall, no path and nothing else."""
    bs = boxes()
    things, taken = [], []
    lamps = [(lm.x, lm.y, 0.5) for lm in W.lamp_positions()]

    def free(x, y, r, wall=0.35, own=None, path=0.20):
        if float(box_distance(x, y, bs)) < r + wall if own is None else float(box_distance(x, y, bs, own)) < r + 0.5:
            return False
        if math.hypot(x, y) < 24.0 + r or (abs(x) < 13.2 + r and y < -24) or y < -93:
            return False
        rr = math.hypot(x / W.RAIL_AXES[0], (y + 60) / W.RAIL_AXES[1])
        if (1 - rr) * 122 < 6 + r:
            return False
        d, h = polyline_distance([x], [y], paths)
        if d[0] - h[0] < r + path:
            return False
        return all(math.hypot(x - a, y - b) > r + c for a, b, c in taken + lamps)

    def add(part, x, y, yaw, r, scale=1.0, colour=None, wall=0.35, own=None, path=0.20):
        if not free(x, y, r, wall, own, path):
            return False
        things.append([part, round(x, 3), round(y, 3), round(yaw, 1), round(scale, 3), round(r, 2), colour])
        taken.append((x, y, r))
        return True
    # posts with lanterns along the paths, alternating sides
    posts = []
    for p in paths:
        P = np.asarray(p["points"], float)
        t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        s, side = (2.2 if "of" in p else 6.0), 1
        while s < t[-1] - 1.5:
            q = np.array([np.interp(s, t, P[:, 0]), np.interp(s, t, P[:, 1])])
            q2 = np.array([np.interp(s + 0.4, t, P[:, 0]), np.interp(s + 0.4, t, P[:, 1])])
            d = (q2 - q) / max(np.linalg.norm(q2 - q), 1e-6)
            nr = np.array([d[1], -d[0]]) * side
            c = q + nr * (p["width"] / 2 + 0.42)
            if all(math.dist(c, o[:2]) > 7.5 for o in posts) and free(c[0], c[1], 0.12, 0.5, path=0.12):
                posts.append([round(float(c[0]), 3), round(float(c[1]), 3), round(math.degrees(math.atan2(-nr[0], nr[1])), 1)])       # its arm reaches over the path
                taken.append((c[0], c[1], 0.25))
                side = -side
                s += 9.5
            else:
                s += 1.0
    all_b = L.all_buildings()
    for s in L.HOUSES:
        i = next(k for k, b in enumerate(all_b) if b is s)
        a = math.radians(s["yaw"])
        ex, ey = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])          # right and back of the house
        c0 = np.array([s["x"], s["y"]])
        hw, hd = s["w"] / 2, s["d"] / 2
        at = lambda u, v: c0 + ex * u + ey * v
        kind = ("picket", "hedge", "picket", "rail", "wallet")[int(rng.integers(0, 5))]
        col = L.PAINT[("cream", "cream", s["paint"], "green")[int(rng.integers(0, 4))]]
        # against the side walls: woodpile, sledge, barrel
        side = int(rng.choice([-1, 1]))
        for sd in (side, -side):
            p = at(sd * (hw + 0.62), rng.uniform(-0.2, 0.25) * s["d"])
            yaw = s["yaw"] + 90 * sd                                                                     # looks away from the wall
            if sd == side:
                add("woodpile", *p, yaw, 0.95, 1.0, own=i)
            else:
                add(("sledge_up", "barrel", "logs")[int(rng.integers(0, 3))], *p, yaw, 0.45, 1.0, col, own=i)
        q, dy = doors[s["id"]]
        # beside the door
        f = math.radians(dy)
        fr, fo = np.array([math.cos(f), math.sin(f)]), np.array([math.sin(f), -math.cos(f)])
        for sd in (-1, 1):
            p = np.array(q[:2]) - fo * 0.55 + fr * sd * rng.uniform(1.25, 1.6)
            if rng.random() < 0.75:
                add(("pottree", "bucket", "pottree", "shovel_stand", "milk")[int(rng.integers(0, 5))], *p, dy + rng.uniform(-20, 20), 0.28, 1.0, col, own=i, path=0.02)
        # the fence: a rounded rectangle round the front garden
        gf, gs, gb = rng.uniform(2.6, 3.8), rng.uniform(1.9, 3.0), rng.uniform(-0.2, 0.6) * hd
        line = [at(-hw - gs, gb), at(-hw - gs, -hd - gf), at(hw + gs, -hd - gf), at(hw + gs, gb)]
        if rng.random() < 0.35:
            line = [at(hw + gs, hd + 2.0), at(-hw - gs, hd + 2.0)] + line + [at(hw + gs, hd + 2.0)]
        step = 1.5
        for p0, p1 in zip(line, line[1:]):
            n = max(1, round(math.dist(p0, p1) / step))
            l = math.dist(p0, p1) / n
            yaw = math.degrees(math.atan2(p1[1] - p0[1], p1[0] - p0[0]))
            for k in range(n):
                c = p0 + (p1 - p0) * (k + 0.5) / n
                r = 0.74                                                                                # neighbours of one line may touch
                ok = float(box_distance(c[0], c[1], bs)) > 0.95
                for e in (-0.5, 0, 0.5):
                    u = c + (p1 - p0) / n * e
                    d, h = polyline_distance([u[0]], [u[1]], paths)
                    ok &= d[0] - h[0] > 0.24 and math.hypot(*u) > 24.4 and not (abs(u[0]) < 13.4 and u[1] < -24) and all(math.hypot(u[0] - x, u[1] - y) > w + 0.15 for x, y, w in taken)
                if ok and rng.random() < 0.93:
                    things.append([kind, round(float(c[0]), 3), round(float(c[1]), 3), round(yaw, 1), round(l / step, 3), r, col])
            fence_end = len(things)
        taken += [(t[1], t[2], 0.55) for t in things if t[0] in ("picket", "hedge", "rail", "wallet") and (t[1], t[2], 0.55) not in taken]
        # in the garden
        for part, r, k in (("bush", 0.55, 4), ("bush", 0.55, 4), ("canes", 0.75, 2), ("birdhouse", 0.25, 2), ("sledge", 0.62, 2), ("firlet", 0.6, 3)):
            if rng.random() < (0.75 if part == "bush" else 0.42):
                for _ in range(k):
                    v = -hd - rng.uniform(0.9, gf - 0.5) if rng.random() < 0.65 else rng.uniform(-hd, hd)
                    u = rng.uniform(-hw - 1.2, hw + 1.2) if v < -hd else rng.choice([-1, 1]) * (hw + rng.uniform(0.8, gs - 0.4))
                    if add(part, *at(u, v), rng.uniform(0, 360), r, rng.uniform(0.8, 1.25), col):
                        break
    # one of each: places found by hand, near the paths that the camera sees; tried in turn until one fits
    for part, r, places in (("well", 0.95, [(-31.5, -33.0), (-29.0, -40.0), (30.0, -34.0), (28.0, -38.0), (-31.0, -50.0)]), ("laundry", 1.6, [(27.5, 28.0), (31.0, -64.0), (30.5, -78.0), (-31.0, -67.0), (33.0, 34.0)]),
                            ("doghouse", 0.8, [(-29.5, -27.0), (-28.0, -54.0), (28.5, -50.0), (29.0, -65.0)]), ("bigsledge", 1.3, [(27.0, -31.0), (29.0, -30.0), (-28.5, -80.0), (15.6, -30.5)])):
        for x, y in places:
            hit = False
            for k in range(40):
                q = (x + 0.22 * k ** 0.8 * math.cos(k * 2.4), y + 0.22 * k ** 0.8 * math.sin(k * 2.4))
                if add(part, *q, rng.uniform(0, 360) if part != "laundry" else 20, r):
                    hit = True
                    break
            if hit:
                break
        else:
            print("no place for", part)
    return posts, things


def draw(paths, posts, things, path):
    from PIL import Image, ImageDraw
    S, x0, y0, x1, y1 = 9, -90, -105, 90, 62
    im = Image.new("RGB", ((x1 - x0) * S, (y1 - y0) * S), "#33447A")
    d = ImageDraw.Draw(im)
    P = lambda x, y: ((x - x0) * S, (y1 - y) * S)
    for p in paths:
        d.line([P(*q) for q in p["points"]], fill="#C9D8F0", width=max(1, int(p["width"] * S)))
    for b in L.all_buildings():
        d.polygon([P(*c) for c in L.corners(b)], fill="#A07050")
    col = dict(picket="#FFFFFF", hedge="#1E7A40", rail="#B08040", wallet="#777777", woodpile="#FF9040", bush="#60B070", firlet="#208050")
    for t in things:
        x, y, r = *P(t[1], t[2]), t[5] * S
        if t[0] in ("picket", "hedge", "rail", "wallet"):
            a = math.radians(t[3])
            u = 0.75 * t[4] * S
            d.line([(x - u * math.cos(a), y + u * math.sin(a)), (x + u * math.cos(a), y - u * math.sin(a))], fill=col[t[0]], width=3)
        else:
            d.ellipse([x - r, y - r, x + r, y + r], fill=col.get(t[0], "#E0D040"))
    for q in posts:
        x, y = P(*q[:2])
        d.ellipse([x - 3, y - 3, x + 3, y + 3], fill="#FFB020")
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    im.save(path)


if __name__ == "__main__":
    paths, doors = route()
    posts, things = yards(paths, doors)
    FILE.write_text(json.dumps(dict(about=__doc__.split("paths.json (also")[1][:900], paths=[{k: v for k, v in p.items()} for p in paths], lanterns=posts, things=things)), "utf-8")
    length = sum(float(np.linalg.norm(np.diff(np.asarray(p["points"], float), axis=0), axis=1).sum()) for p in paths)
    from collections import Counter
    print(f"{len(paths)} paths, {length:.0f} m; {len(posts)} lanterns; {len(things)} things:", dict(Counter(t[0] for t in things)))
    draw(paths, posts, things, ROOT / "renders" / "stills" / "05" / "_paths.png")
