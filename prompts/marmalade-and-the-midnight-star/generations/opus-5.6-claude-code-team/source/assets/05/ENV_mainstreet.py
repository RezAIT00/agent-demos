"""ENV_mainstreet: 19 shops, the street, lantern strings overhead, and the places for the scenes of SH010 (chestnut stall, bench; the snowman there is PRP_snowman of 10)."""
import math

import numpy as np

import layout05 as L
from core import world as W
from env05 import Env, to_world
from inst05 import facing
from kit05 import A, B, Wobble, smooth
import floor05

ASSET_ID = "ENV_mainstreet"
DEPS = [str(p.relative_to(floor05.ROOT)).replace("\\", "/") for p in (floor05.path("street"), floor05.path("street").with_name(floor05.path("street").stem + "_mid.png"))]
THEMES = (("pink", "gold", "white"), ("teal", "gold", "white"), ("red", "gold", "green"), ("blue", "gold", "pink"), ("violet", "gold", "teal"), ("green", "gold", "red"))      # every wire has its colour, so the snow below gets clear pools
WAVE = Wobble(22)
EDGE = 4.95                                             # my street reaches this far, then 06's snow begins


def crown(x, y):
    """Height of the paving: 2 cm lower in the gutters than in the middle, and not quite even."""
    ax = np.abs(x)
    return -0.020 * (np.clip(ax, 0, 3.86) / 3.86) ** 2 - 0.014 * np.exp(-((ax - 3.86) / 0.13) ** 2) + 0.012 * np.clip((ax - 4.0) / 0.3, 0, 1) + 0.0035 * WAVE(x * 0.8, y * 0.8, 0 * x)


# where 10's people stand on the pavement in SH010, y, west and east
CROWD = {-1: (-91, -82, -70, -59, -49, -38), 1: (-87, -76, -65, -55, -42.5, -33)}


def clutter(E, doors):
    """What each shop has put outside, near its door, 4.4 to 4.9 m from the middle of the street; 1 m away from everybody and from doors. Returns the places that are kept free of snow."""
    keep = []
    for s, (dx, dy) in zip(L.SHOPS, doors):
        if s["shop"] == "clocks":                                                   # there stands the chestnut seller
            continue
        side = 1 if dx > 0 else -1
        busy = [(y, 1.05) for y in CROWD[side]] + [(y, 1.05) for x, y in doors if x * side > 0] + [(y, 1.2) for x, y, _ in L.STREET.values() if x * side > 0]
        toward = 1 if s["y"] > dy else -1
        tries = [dy + toward * d for d in np.arange(1.25, s["w"] - 1.0, 0.1)] + [dy - toward * d for d in np.arange(1.25, 3.0, 0.1)]
        y = next((y for y in tries if abs(y - s["y"]) < s["w"] / 2 - 0.55 and all(abs(y - v) > r for v, r in busy)), None)
        if y is None:
            print("[film] no room outside", s["shop"])
        else:
            E.inst.add(("outside", s["shop"]), (side * 4.63, y, 0.0), facing(-90 * side), tint=L.PAINT[s["paint"]], tint2="#EADFC6", glow="#FFB45A", lit_at=L.lit_at(side * 4.63, y))
            keep.append((side * 4.63, y, 0.80))
        y = dy - toward * 0.84                                                       # a small tree in a pot on the other side of the door
        if s["shop"] not in ("wreaths", "sweets") and s["seed"] % 3 and all(abs(y - v) > r - 0.45 for v, r in busy if abs(v - dy) > 0.01):
            E.inst.add(("pottree",), (side * 4.68, y, 0.0), facing(s["seed"] * 31.0), 0.72)
    return keep + groups(E, doors, keep)


# people of SH010 on or near the pavement (10, 22 Dec, 18:40)
PEOPLE = [(3.85, -80.2), (-3.45, -76.3), (-3.85, -63.1), (-3.35, -56.6), (3.62, -50.4), (3.0, -51.9), (-3.8, -51.9), (3.8, -43.8), (-3.2, -43.8), (-3.95, -42.3), (3.4, -36.9), (-3.7, -24.4), (-2.9, -29.0)]


def groups(E, doors, keep):
    """In groups of three and five along the shopfronts: canes beside a door, parcels, lanterns, a lit tree. 4.3 to 4.9 m from the middle; 0.8 m away from everybody."""
    r, out, n = np.random.default_rng(515), [], 0
    lamps = [(m.x, m.y) for m in W.lamp_positions()]
    for k, (s, (dx, dy)) in enumerate(zip(L.SHOPS, doors)):
        side = 1 if dx > 0 else -1
        far = lambda x, y, rad: (all(math.hypot(x - u, y - v) > 0.55 + rad for u, v in PEOPLE) and all(abs(y - v) > 0.62 + rad for v in CROWD[side]) and all(math.hypot(x - u, y - v) > 0.62 + rad for u, v in doors)
                                 and all(math.hypot(x - u, y - v) > 0.30 + rad for u, v in lamps) and all(math.hypot(x - u, y - v) > q + rad - 0.15 for u, v, q in keep + out)
                                 and all(math.hypot(x - u, y - v) > 0.95 + rad for u, v, _ in L.STREET.values()) and abs(y - s["y"]) < s["w"] / 2 - 0.25)
        bow = L.PAINT[s["bow"]]
        if k % 2 == 0:                                                            # a pair of canes frames the door
            for e in (-1, 1):
                p = (side * 4.66, dy + e * 0.80)
                if far(*p, 0.10):
                    E.inst.add(("giantcane",), (*p, 0.0), facing(-90 * side + (0 if e * side < 0 else 180)), 1.0, tint=bow)
                    out.append((*p, 0.22))
        todo = [("giftpile", k % 6), ("lanterntrio",), ("littree",), ("giftpile", (k + 3) % 6), ("lanterntrio",)]
        todo = todo[k % 5:] + todo[:k % 5]
        for y in sorted(np.arange(s["y"] - s["w"] / 2 + 0.4, s["y"] + s["w"] / 2 - 0.4, 0.12), key=lambda v: r.random()):
            if len(todo) < 4:
                break
            rad = 0.32 if todo[0][0] == "littree" else 0.48
            x = side * (4.60 if todo[0][0] == "littree" else 4.64)
            if far(x, y, rad):
                p = todo.pop(0)
                E.inst.add(p, (x, y, 0.0), facing(-90 * side + r.uniform(-9, 9)), 0.80 if p[0] == "littree" else 0.92, tint=L.PAINT[s["paint"]] if p[0] == "littree" else bow, tint2="#FFF3DE",
                           glow=L.GLOWS[("gold", "pink", "teal")[k % 3]] if p[0] == "littree" else "#FFB45A", lit_at=L.lit_at(x, y))
                out.append((x, y, rad))
                n += 1
    print(f"[film] {n} groups and {sum(q == 0.22 for *_, q in out)} canes in Main Street")
    E.placed5 = out
    return [(x, y, q + 0.12) for x, y, q in out]


def street(E, doors, keep):
    """Main Street from the gate to the square; its northern edge is the circle of the square. doors: (x, y) of the thresholds, where nobody lets the snow lie."""
    x0, x1, y0, y1 = floor05.STREET
    b, w = B(), Wobble(21)
    fine = (0.30, 0.16, 0.12)[E.q]
    xs = np.linspace(-EDGE, EDGE, int(2 * EDGE / fine) | 1)
    X, T = np.meshgrid(xs, np.linspace(0, 1, int(73 / (2 * fine))), indexing="ij")
    top = -np.sqrt(W.SQUARE_RADIUS ** 2 - X ** 2)
    Y = -94.5 + (top + 94.5) * T
    Z = crown(X, Y) * smooth(-21.6, -23.5, Y) - 0.09 * np.clip((-94.0 - Y) / 0.5, 0, 1)                                    # dips under 06's snow at the gate
    b.sheet(np.stack([X, Y, Z], 2), ("floor", "street" if E.q else "street_low"), uv=np.stack([(X - x0) / (x1 - x0), (Y - y0) / (y1 - y0)], 2).reshape(-1, 2))
    x = np.linspace(-4.75, 4.75, 60)                                                                                         # snow trodden thin over the seam, 3 cm high
    b.sheet([np.stack([x, -94.1 + o + (0.16 + 0.10 * abs(o)) * w(x * 0.9, 0 * x + o, 0 * x + 7), 0 * x + h], 1) for o, h in ((-1.1, -0.05), (-0.75, 0.012), (-0.2, 0.030), (0.45, 0.012), (0.95, -0.04))], ("snow", None))
    E.put(b, "street")
    # banks: what was shovelled off the pavement lies against the shopfronts, trodden down at every door and wherever somebody stands
    b = B()
    n = int(71.5 / (0.5, 0.2, 0.13)[E.q])
    y = np.linspace(-94.4, -22.9, n)
    calm = [(sx, sy, 1.0) for sx, sy, _ in L.STREET.values()] + [(sx, sy, 0.62) for sx, sy in doors] + keep
    for s in (-1, 1):
        k = 1 + 0 * y
        for cx, cy, r in calm:
            if cx * s > 0:
                k = np.minimum(k, 0.10 + 0.90 * smooth(r * 0.75, r * 1.5, np.abs(y - cy + 0.10 * w(y * 3, 0 * y + s, 0 * y))))
        top = (0.17 + 0.075 * w(y * 0.55, 0 * y + s, 0 * y) + 0.045 * w(y * 1.9, 0 * y + s, 0 * y + 4)) * k
        foot = 4.27 + 0.09 * w(y * 0.8, 0 * y, 0 * y + s) + 0.16 * (1 - k)
        rows = []
        for u in np.linspace(0, 1, (6, 9, 13)[E.q]):
            h = np.sin(math.pi / 2 * min(1, u * 1.35)) ** 1.25 * (1 - 0.30 * max(0, u - 0.6))
            q = foot + (5.12 - foot) * u
            rows.append(np.stack([s * q, y, top * h * (1 + 0.16 * w(q * 4, y * 2.2, 0 * y)) + 0.010 * w(q * 9, y * 9, 0 * y) * min(1, 3 * u) - 0.035 * (u == 0)], 1))
        b.sheet(rows, ("snow", None))
    # drifts in the narrow gaps between the houses
    r = np.random.default_rng(31)
    for rows_, s in ((L.WEST, -1), (L.EAST, 1)):
        for (_, _, e0, *_), (_, s1, *_) in zip(rows_, rows_[1:]):
            m, h = (e0 + s1) / 2, r.uniform(0.35, 0.75)
            u, v = np.meshgrid(np.linspace(0, 1, 9), np.linspace(-1, 1, 9), indexing="ij")
            b.sheet(np.stack([s * (4.55 + 3.0 * u), m + v * (0.34 + 0.45 * (1 - u) ** 3), h * smooth(0, 0.55, u) * (1 - 0.35 * v * v) * (1 + 0.2 * w(u * 5, v * 2 + m, 0 * u)) - 0.03], 2), ("snow", None))
    E.put(b, "banks")


def strings(E):
    """Zigzag from facade to facade: posts of the wire at 5.9 m, the lowest bulb above 4.5 m."""
    b, r = B(), np.random.default_rng(12)
    y, k = -92.0, 0
    while y < -27:
        a, c = A((-4.86, y, 5.95)), A((4.86, y + 4.4, 5.95))
        if k % 2:
            a[1], c[1] = c[1], a[1]
        t = np.linspace(0, 1, 25)
        sag = r.uniform(0.75, 1.05)
        P = a + (c - a) * t[:, None] - np.c_[0 * t, 0 * t, sag * 4 * t * (1 - t)]
        b.tube(P, 0.010, ("dark", None), 5, caps=False)
        for p in (a, c):                                                       # each end hangs on an iron arm that comes out of the facade
            sx = 1 if p[0] > 0 else -1
            b.tube([p + (sx * 1.9, 0, 0.0), p + (sx * 0.10, 0, 0.03), p + (0, 0, 0.0)], 0.020, ("iron", None), 6)
            b.tube([p + (sx * 1.3, 0, -0.40), p + (sx * 0.7, 0, -0.10), p + (sx * 0.30, 0, 0.01)], 0.013, ("iron", None), 6)
            b.ball(p + (-sx * 0.02, 0, 0.0), 0.032, ("brass", None), 8, 6)
        L_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
        for i, m in enumerate(np.arange(0.45, L_[-1] - 0.3, 0.52)):
            p = A([np.interp(m, L_, P[:, j]) for j in range(3)])
            E.inst.add(("lantern",) if i in (6, 13) else ("bulb",), p, None, 1.0 if i not in (6, 13) else 0.72, glow=L.GLOWS[THEMES[k % 6][(0, 0, 1, 0, 0, 2)[i % 6]]] if i not in (6, 13) else "#FFB45A",
                       lit_at=L.lit_at(p[0], p[1], r.uniform(-0.006, 0.006)))
        y += 4.4
        k += 1
    E.put(b, "wires")


def scenes(E):
    for what, (x, y, yaw) in L.STREET.items():
        part = {"stall": "chestnuts"}.get(what, what)
        if what != "snowman":                                                     # 10 animates PRP_snowman there and brings it along; mine (parts05.snowman) would be a second one
            E.inst.add((part,), (x, y, W.ground_z(x, y)), facing(yaw))
        E.empty(f"ATT_street_{what}", (x, y, 0.45 if what == "bench" else 0.0), yaw)
    x, y, yaw = L.STREET["stall"]
    E.empty("ATT_street_stall_seller", (x - 0.75, y, 0.03), yaw)                 # under the arcade of the clockmaker, 3.0 m of height
    E.empty("ATT_street_stall_pan", (x, y + 0.28 * -1, 1.0), yaw)


def moving(E, s, z0, show):
    """Two small scenes that Marmalade runs past in SH030: the toy train goes to and fro between its tunnels, the mouse on the music box turns. Drivers in `frame`, plain sines."""
    import goods05
    if "train" in show:
        p, q = (A(to_world(s, z0, v)) for v in show["train"])
        b, k = B(), 0.50
        with b.at((0.24 * k, 0, 0)):                                               # its middle at the origin: it turns round inside the tunnel
            goods05.train(b, E.q, k)
        ob = E.put(b, "toytrain", origin=tuple((p + q) / 2), yaw=s["yaw"])
        half, w = (q - p) / 2, "(0.031*(frame-706))"
        for i in (0, 1):
            drive(ob, "delta_location", i, f"{half[i]:.4f}*max(-1,min(1,1.25*sin{w}))")
        drive(ob, "delta_rotation_euler", 2, f"3.14159*(cos{w}<0)")                # steps where the sine is cut off, so in the dark
    if "dancer" in show:
        b = B()
        goods05.mouse_dancer(b, E.q)
        ob = E.put(b, "dancer", origin=to_world(s, z0, show["dancer"][0]), yaw=s["yaw"])
        drive(ob, "delta_rotation_euler", 2, "0.09*frame")


def drive(ob, path, index, text):
    d = ob.driver_add(path, index).driver
    d.type, d.expression = "SCRIPTED", text


def build(quality):
    E = Env(ASSET_ID, quality)
    doors, keep = [], []
    for s in L.SHOPS:
        h, z0 = E.house(s, 2)
        doors += [to_world(s, 0, p)[:2] for _, p, *_ in h.doors[:1]]
        if E.q and hasattr(h.b, "show"):
            moving(E, s, z0, h.b.show)
        if hasattr(h, "mice"):
            keep.append((*to_world(s, 0, h.mice)[:2], 0.42))
            print("[film] a door for mice at", [round(float(v), 2) for v in to_world(s, 0, h.mice)], s["shop"])
    street(E, doors, keep + clutter(E, doors))
    strings(E)
    scenes(E)
    E.lights("LGT_shop", "LGT_strings")
    return E.done()
