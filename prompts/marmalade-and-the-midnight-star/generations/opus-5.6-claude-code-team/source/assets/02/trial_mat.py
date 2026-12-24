"""Materials on trial by 02. Nothing in the film may use this file; what is accepted moves to lib/mat_lib.py in one batch per round.
Now: the moon (00, 22 Dec: "a flat disc with cookie holes"). Try with review/lookdev/dev/moontest.py."""
from mathutils import Vector
from lib import mat_lib

# the near side of the real moon, painted from its geography. Seas: right, up, half width, half height, how dark
SEAS = ((-0.24, 0.52, 0.34, 0.28, 0.9), (0.27, 0.46, 0.21, 0.19, 1.0), (0.50, 0.14, 0.27, 0.21, 1.0), (0.80, 0.29, 0.09, 0.14, 1.0), (0.74, -0.12, 0.13, 0.20, 0.8), (0.52, -0.27, 0.11, 0.10, 0.8),
        (-0.68, 0.24, 0.22, 0.42, 0.8), (-0.46, 0.02, 0.24, 0.18, 0.7), (-0.28, -0.32, 0.24, 0.19, 0.8), (-0.58, -0.40, 0.12, 0.12, 0.9), (0.02, 0.83, 0.34, 0.05, 0.6), (0.07, 0.22, 0.09, 0.07, 0.6))
# craters: right, up, radius on the disc, depth. Larger than the real ones, few enough to count
CRATERS = ((-0.13, -0.66, 0.085, 1.0), (-0.33, 0.17, 0.070, 1.0), (0.17, -0.20, 0.080, 0.9), (0.36, -0.58, 0.095, 0.9), (-0.62, 0.36, 0.045, 0.8),
           (-0.42, -0.66, 0.060, 0.7), (0.16, 0.68, 0.055, 0.7), (0.56, 0.52, 0.050, 0.7))
RAYS = ((-0.13, -0.66, 0.75), (-0.33, 0.17, 0.34))                                    # young craters with bright rays: right, up, reach


def moon(g, P):
    f = Vector(P.face).normalized()
    right = Vector((0, 0, 1)).cross(f).normalized()
    up = right.cross(f)
    up = up if up.z > 0 else -up
    n = g.norm(g.vsub(g.coords("generated"), (0.5, 0.5, 0.5)))
    x0, y0 = g.dot(n, tuple(right)), g.dot(n, tuple(up))
    wx, wy, _ = g.xyz(g.noise(n, 3.0, 2.0, 0.5, out="Color"))
    x, y = x0 + (wx - 0.5) * 0.05, y0 + (wy - 0.5) * 0.05                            # no crater is a perfect circle
    vx, vy, vz = g.xyz(g.noise(n, 2.6, 5.0, 0.58, out="Color"))
    sx, sy = x0 + (vx - 0.5) * 0.30, y0 + (vy - 0.5) * 0.30                          # frayed shores
    sea = 0.0
    for cx, cy, rx, ry, dark in SEAS:
        dx, dy = (sx - cx) * (1.0 / rx), (sy - cy) * (1.0 / ry)
        sea = g.max(g.step(g.sqrt(dx * dx + dy * dy), 1.18, 0.66) * dark, sea)
    deep = sea * g.step(vz, 0.42, 0.62)
    c = g.mix(g.step(g.noise(n, 9.0, 4.0, 0.55), 0.30, 0.72) * 0.35, "#FFF9EC", "#F0E6D8")
    c = g.mix(sea * 0.95, c, "#A3AECF")
    c = g.mix(deep * 0.80, c, "#7D8CB9")
    # relief: a height in radii of the moon, read by the bump, lit from the upper left
    h = (g.noise(n, 4.0, 3.0, 0.50) - 0.5) * 0.030 * (1.0 - sea * 0.8) - sea * 0.003
    for cx, cy, r, deepness in CRATERS:
        dx, dy = (x - cx) * (1.0 / r), (y - cy) * (1.0 / r)
        d = g.sqrt(dx * dx + dy * dy)
        bowl, rim = g.step(d, 1.05, 0.25), g.step(d, 0.55, 1.0) * g.step(d, 1.75, 1.0)
        h = h + (rim * 0.50 - bowl) * (r * 0.30 * deepness)
        c = g.mix(rim * 0.45, g.mix(bowl * 0.45, c, "#A9B2D0"), "#FFFCF2")
    for cx, cy, reach in RAYS:
        dx, dy = x - cx, y - cy
        d = g.sqrt(dx * dx + dy * dy)
        ray = g.step(g.noise(g.vec(dx / (d + 0.02), dy / (d + 0.02), cx), 3.5, 2.0, 0.6), 0.48, 0.68) * g.step(d, reach, 0.10)
        c = g.mix(ray * 0.50, c, "#FFFCF2")
    L = (right * -0.36 + up * 0.32 + f * 0.876).normalized()
    N = g.bump(h, 1.0, 1.0)
    day = g.step(g.dot(N, tuple(L)), 0.02, 0.86)                                     # wide and soft: only the lower right edge lies in the night
    c = g.mix(1.0, c, g.mix(day, "#7488D0", "#FFF0D6"), "MULTIPLY")
    level = P.strength * 1.60 * g.lerp(day, 0.26, 1.0)
    # a thin veil of cloud drifts across; the same cloud goes on in the glow round the moon (lib/sky.py)
    v = mat_lib.moon_veil(g, x0, y0)
    c, level = g.mix(v * 0.55, c, "#93A6DE"), level * (1.0 - v * 0.40)
    if P.control is not None:
        on = g.driven(P.control, "moon")
        level = level * on
    g.m.cycles.emission_sampling = "NONE"                                              # 08's moon lamp lights the valley
    out = g.emission(c, level)
    g.output(out if P.control is None else g.mixsh(g.step(on, 0.0, 0.04), g.transparent(), out))          # no black disc when the moon is off


def moon_veil(g, x, y):
    """0..1: long thin clouds in front of the moon. x, y in radii of the moon, right and up."""
    t = g.time(0.012)
    warp = g.noise(g.vec(x * 0.5 - t, y * 1.2, 2.0), 1.2, 3.0, 0.55) - 0.5
    n = g.noise(g.vec(x * 0.42 - t * 2.0, y * 2.1 + warp * 1.5 + x * 0.35, 7.3), 1.0, 5.0, 0.58)
    return g.step(n, 0.47, 0.72)
