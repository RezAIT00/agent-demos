"""Where everything is. Metres, Z up. Contract section 5 as code. Works in Blender and in plain Python (needs numpy).

06-LANDSCAPE replaces the default ground, perches and garland by writing data files; nobody has to edit this module:
    assets/06/ground.npz     x0, y0, step (floats), z (2-D float array, z[iy, ix])
    assets/06/perches.json   {"perches": [{"pos": [x,y,z], "normal": [x,y,z], "kind": "branch"}, ... 14],
                              "nest": [x,y,z], "candy_cane": [x,y,z], "snowdrift": [x,y,z]}
    assets/06/garland.json   {"points": [[x,y,z], ...]}   from the top of the tree to the ground, evenly spaced or not
"""
import json
import math
from collections import namedtuple
from functools import lru_cache
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent

# ------------------------------------------------------------------ time
FPS = 24
FRAMES = 3360
BEAT = 16
BAR = 48


READ = set()          # which of 06's data files this process has used; the tools note them, so that only what stands on the ground is rebuilt when it changes


def beat(bar, beat=1):
    """Frame of a beat. beat(1) = 1, beat(3) = 97, beat(3, 2) = 113. Beats may be fractional."""
    return int(round(BAR * (bar - 1) + BEAT * (beat - 1) + 1))


def seconds(frame):
    return (frame - 1) / FPS


def bar_beat(frame):
    """(bar, beat) of a frame, beat as a float from 1.0 to 3.99."""
    f = frame - 1
    return int(f // BAR) + 1, (f % BAR) / BEAT + 1


# ------------------------------------------------------------------ places
TREE = (0.0, 0.0, 0.0)
TREE_HEIGHT = 24.0
TREE_RADIUS = 8.0
STAR = (0.0, 0.0, 25.5)
STAR_SIZE = 1.6
SQUARE = (0.0, 0.0, 0.0)
SQUARE_RADIUS = 22.0
DANCE_RING = (9.0, 17.0)
STREET_X = (-4.0, 4.0)
STREET_Y = (-94.0, -22.0)
BAKERY = (-12.0, -27.0, 0.0)
BAKERY_SEAT = (-12.0, -27.0, 7.5)
CLOCKTOWER = (0.0, 34.0, 0.0)
GATE = (0.0, -95.0, 0.0)
LAKE = (0.0, -135.0, -0.6)
LAKE_RADIUS = 34.0
ICE_Z = -0.6
RAIL_CENTRE = (0.0, -60.0)
RAIL_AXES = (125.0, 120.0)
VIADUCT_Z = 6.0
RAIL_Z = 1.0
CLOUD_Z = (150.0, 165.0)
MOUNTAIN_RING = (350.0, 600.0)
MARMALADE_MARK = (0.0, -14.5, 0.0)

# The windowsill half of SH150 (f3073-3216) is its own file, SH150B: natural scale, origin = where the snow globe
# stands, sill top at Z = 0, the room lies towards +Y, the window behind the camera towards -Y.
GLOBE_RADIUS = 0.155
GLOBE_BASE = 0.065
GLOBE_CENTRE = (0.0, 0.0, GLOBE_BASE + 0.145)
GLOBE_VILLAGE_POINT = (0.0, -60.0, 30.0)
GLOBE_SCALE = 0.001
SILL_FLOOR_Z = -0.80


# ------------------------------------------------------------------ street lamps
Lamp = namedtuple("Lamp", "id n x y z side")
LAMP_YS = tuple(range(-88, -27, 6))
TAPPED_LAMPS = ((641, "PRP_lamp_07"), (689, "PRP_lamp_08"), (737, "PRP_lamp_09"), (785, "PRP_lamp_10"))


def lamp_positions():
    """22 lamps. 01-11 stand on the west side (x = -3.2) from south to north, 12-22 on the east side. SH030's taps are 07 to 10."""
    out = []
    for k, (side, x) in enumerate((("west", -3.2), ("east", 3.2))):
        for i, y in enumerate(LAMP_YS):
            n = k * len(LAMP_YS) + i + 1
            out.append(Lamp(f"PRP_lamp_{n:02d}", n, x, float(y), float(ground_z(x, y)), side))
    return out


# ------------------------------------------------------------------ ground
def _smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


@lru_cache(None)
def _ground_data():
    p = ROOT / "assets" / "06" / "ground.npz"
    READ.add("assets/06/ground.npz")
    if not p.exists():
        return None
    d = np.load(p)
    return float(d["x0"]), float(d["y0"]), float(d["step"]), np.asarray(d["z"], dtype=np.float64)


def _default_ground(x, y):
    # hills that start outside the village and the lake
    r_vil = np.hypot(x / 50.0, (y + 32.0) / 72.0)
    r_lake = np.hypot(x, y - LAKE[1]) / (LAKE_RADIUS + 6.0)
    away = _smooth(1.0, 2.6, np.minimum(r_vil, r_lake))
    dist = np.hypot(x, y + 60.0)
    hills = (1.8 * np.sin(x * 0.031 + 1.3) * np.cos(y * 0.027 - 0.4) + 1.1 * np.sin(x * 0.071 - y * 0.053) + 1.4
             + 26.0 * _smooth(170.0, 420.0, dist) + 5.0 * _smooth(140.0, 260.0, dist))
    z = away * hills
    # the railway bed: level with the sleepers, and a valley under the viaduct
    ang = np.arctan2((y - RAIL_CENTRE[1]) / RAIL_AXES[1], x / RAIL_AXES[0])
    rr = np.hypot(x / RAIL_AXES[0], (y - RAIL_CENTRE[1]) / RAIL_AXES[1])
    near = 1 - _smooth(4.0, 22.0, np.abs(rr - 1.0) * 122.0)
    south = _smooth(0.55, 0.80, -np.sin(ang))
    bed = 0.6 * (1 - south) - 0.6 * south
    z = z * (1 - near) + bed * near
    # the lake basin; the path from the gate (y = -95) runs down to the ice (y = -101)
    lake = np.hypot(x, y - LAKE[1])
    shore = _smooth(LAKE_RADIUS, LAKE_RADIUS + 8.0, lake)
    z = np.where(lake <= LAKE_RADIUS, ICE_Z, ICE_Z * (1 - shore) + z * shore)
    # village, street and square are exactly flat
    flat = (r_vil <= 1.0) & (y >= -95.0)
    return np.where(flat, 0.0, z)


def ground_z(x, y):
    """Height of the surface a foot touches: snow, cobbles or ice. Takes numbers or numpy arrays."""
    scalar = np.ndim(x) == 0 and np.ndim(y) == 0
    x, y = np.asarray(x, float), np.asarray(y, float)
    d = _ground_data()
    if d is None:
        z = _default_ground(x, y)
    else:
        x0, y0, step, g = d
        fx, fy = np.clip((x - x0) / step, 0, g.shape[1] - 1.001), np.clip((y - y0) / step, 0, g.shape[0] - 1.001)
        ix, iy = fx.astype(int), fy.astype(int)
        tx, ty = fx - ix, fy - iy
        z = (g[iy, ix] * (1 - tx) + g[iy, ix + 1] * tx) * (1 - ty) + (g[iy + 1, ix] * (1 - tx) + g[iy + 1, ix + 1] * tx) * ty
        on_ice = np.hypot(x, y - LAKE[1]) <= LAKE_RADIUS
        flat = (np.hypot(x, y) <= SQUARE_RADIUS) | ((x >= STREET_X[0]) & (x <= STREET_X[1]) & (y >= STREET_Y[0]) & (y <= STREET_Y[1]))
        z = np.where(on_ice, ICE_Z, np.where(flat, 0.0, z))
    return float(z) if scalar else z


def on_ice(x, y):
    return math.hypot(x - LAKE[0], y - LAKE[1]) <= LAKE_RADIUS


# ------------------------------------------------------------------ railway
@lru_cache(None)
def _rail_table():
    a = np.linspace(-math.pi / 2, 1.5 * math.pi, 7201)      # starts at the south point, runs east first
    x = RAIL_CENTRE[0] + RAIL_AXES[0] * np.cos(a)
    y = RAIL_CENTRE[1] + RAIL_AXES[1] * np.sin(a)
    s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(y)))])
    # 6 m on the viaduct (|x| < 60 on the south side), then a 75 m smooth grade down to 1 m
    total = s[-1]
    s60 = float(np.interp(60.0, x[:1800], s[:1800]))
    ds = np.minimum(s, total - s)
    z = VIADUCT_Z + (RAIL_Z - VIADUCT_Z) * _smooth(s60, s60 + 75.0, ds)
    return s, np.stack([x, y, z], 1), total


def rail_length():
    return float(_rail_table()[2])


def rail_at(metres):
    """Top of the rail after `metres` along the track from the south point (0, -180, 6), first heading east (+X)."""
    s, p, total = _rail_table()
    m = metres % total
    return tuple(float(np.interp(m, s, p[:, i])) for i in range(3))


def rail_point(u):
    """Point on the rail for u from 0 to 1, once round. Equal steps of u are equal distances."""
    return rail_at(u * rail_length())


def rail_heading(metres):
    """(yaw, pitch) in radians for something that faces -Y when unrotated and drives in the direction of growing metres."""
    a, b = np.array(rail_at(metres - 0.5)), np.array(rail_at(metres + 0.5))
    d = b - a
    return math.atan2(d[0], -d[1]), math.atan2(d[2], math.hypot(d[0], d[1]))


# ------------------------------------------------------------------ the Great Tree
Perch = namedtuple("Perch", "n pos normal kind")


def tree_radius(z):
    """Outer radius of the boughs at height z (default shape)."""
    return float(np.interp(z, [0.0, 1.6, 24.0], [6.5, TREE_RADIUS, 0.35]))


@lru_cache(None)
def _tree_data():
    p = ROOT / "assets" / "06" / "perches.json"
    READ.add("assets/06/perches.json")
    return json.loads(p.read_text("utf-8")) if p.exists() else None


def _spiral(z0, z1, n, step, start):
    """n points climbing the cone from z0 to z1 with about `step` metres between them."""
    pts, a = [], start
    for i in range(n):
        z = z0 + (z1 - z0) * i / (n - 1)
        r = max(0.55, tree_radius(z) - 0.35)
        if i:
            pr = pts[-1]
            dz, dr = z - pr[2], r - math.hypot(pr[0], pr[1])
            side = math.sqrt(max(0.05, step * step - dz * dz - dr * dr))
            a += min(1.1, side / max(r, 0.6))
        pts.append((r * math.sin(a), -r * math.cos(a), z))
    return pts


def perches():
    """14 places to climb, from the ground to the star. Perch(n, pos, normal, kind); n starts at 1. Perch 10 gives way in SH080."""
    d = _tree_data()
    if d and d.get("perches"):
        return [Perch(i + 1, tuple(p["pos"]), tuple(p.get("normal", (0, 0, 1))), p.get("kind", "branch")) for i, p in enumerate(d["perches"])]
    pts = _spiral(1.55, 23.6, 14, 2.05, -0.5)
    return [Perch(i + 1, p, (0.0, 0.0, 1.0), "snowy" if i == 9 else ("ornament" if i % 3 == 2 else "branch")) for i, p in enumerate(pts)]


def nest():
    """Where Marmalade stands at the top, about one metre from the star. East of it: from the village (south) nothing covers the star, and in
    SH090 he and the star stand side by side in front of the moon."""
    d = _tree_data()
    return tuple(d["nest"]) if d and d.get("nest") else (1.35, 0.0, 24.55)


def candy_cane():
    """The hook of the candy cane he catches on f1601, 1.2 m below perch 10."""
    d = _tree_data()
    if d and d.get("candy_cane"):
        return tuple(d["candy_cane"])
    x, y, z = perches()[9].pos
    return (x * 1.06, y * 1.06, z - 1.2)


@lru_cache(None)
def _garland_table():
    p = ROOT / "assets" / "06" / "garland.json"
    READ.add("assets/06/garland.json")
    if p.exists():
        pts = np.array(json.loads(p.read_text("utf-8"))["points"], float)
    else:
        t = np.linspace(0, 1, 1200)
        z = 23.2 * (1 - t) ** 0.92 + 0.9 * t
        r = np.array([tree_radius(q) for q in z]) + 0.55
        r += 1.6 * _smooth(0.9, 1.0, t)                      # the end kicks outwards, a small ski jump
        a = math.pi * 0.35 - 2 * math.pi * 2.6 * t                 # 2.6 turns: 85 m in 4.4 s is fast enough to be fun and still readable
        pts = np.stack([r * np.sin(a), -r * np.cos(a), z + 0.5 * _smooth(0.95, 1.0, t)], 1)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    return s, pts


def garland_length():
    return float(_garland_table()[0][-1])


def garland_point(u):
    """Top of the garland for u from 0 (treetop) to 1 (end of the slide). Equal steps of u are equal distances."""
    s, p = _garland_table()
    m = min(max(u, 0.0), 1.0) * s[-1]
    return tuple(float(np.interp(m, s, p[:, i])) for i in range(3))


def snowdrift():
    """Where he lands on f2161."""
    d = _tree_data()
    if d and d.get("snowdrift"):
        return tuple(d["snowdrift"])
    e, b = np.array(garland_point(1.0)), np.array(garland_point(0.985))
    v = (e - b)[:2]
    v = v / np.linalg.norm(v)
    q = e[:2] + v * 7.5
    return (float(q[0]), float(q[1]), float(ground_z(q[0], q[1])))


# ------------------------------------------------------------------ small geometry helpers
def yaw_to(a, b):
    """Rotation about Z (radians) that turns a -Y-facing character at a towards b."""
    return math.atan2(b[0] - a[0], -(b[1] - a[1]))


def on_ground(x, y, dz=0.0):
    return (x, y, ground_z(x, y) + dz)
