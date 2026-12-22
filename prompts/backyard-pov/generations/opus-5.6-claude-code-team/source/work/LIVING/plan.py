"""LIVING: every number others need. Pure python, no bpy. `import sys; sys.path.insert(0, ROOT + "/work/LIVING"); import plan`
Chair-local frame: L = lateral (+ = his right), F = forward (the way he faces), z up from the floor. world = chair(L, F)."""
import os, sys, math
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, os.path.join(ROOT, "core")); import layout as LY
CH = LY.CHAIR; _a = math.radians(CH["face_deg"])
def chair(L, F): return (CH["x"] + L * math.cos(_a) - F * math.sin(_a), CH["y"] + L * math.sin(_a) + F * math.cos(_a))
def chair_inv(x, y): dx, dy = x - CH["x"], y - CH["y"]; return (dx * math.cos(_a) + dy * math.sin(_a), -dx * math.sin(_a) + dy * math.cos(_a))
ARM = dict(inner=0.272, outer=0.425, front=0.325, back=-0.42, z_front=0.622, z_back=0.600, edge_r=0.038, crown=0.008, give=0.014)
SEAT = dict(half_w=0.268, front=0.345, back=-0.25, crown_unloaded=0.452, loaded_min=0.385, loaded_front=0.418, bottom=0.290)
RAIL = dict(front=0.315, z0=0.13, z1=0.29)          # upholstered front rail under the cushion; legs 0.13 high, front pair at F=0.265, L=+-0.36
BACK = dict(front_at_seat=-0.25, front_at_top=-0.42, rear=-0.66, top=0.985)
def ss(a, b, x): t = max(0., min(1., (x - a) / (b - a))); return t * t * (3 - 2 * t)
def arm_top(L, F):
    """nominal arm surface height, unpressed, at |L| between inner and outer"""
    m = (ARM["inner"] + ARM["outer"]) / 2; h = (ARM["outer"] - ARM["inner"]) / 2; r = ARM["edge_r"]; d = min(abs(abs(L) - m), h)
    z = ARM["z_back"] + (ARM["z_front"] - ARM["z_back"]) * max(0, min(1, (F + 0.42) / 0.745)); z -= ARM["crown"] * (d / h) ** 2
    e = max(0., d - (h - r)); return z - (r - math.sqrt(max(0., r * r - e * e)))
def seat_top(L, F, load=1.0):
    """load 1 = he sits, 0 = fresh cushion. Rests at about 0.35 after a few minutes empty."""
    u = SEAT["crown_unloaded"] - 0.020 * (abs(L) / .268) ** 4 - 0.022 * ss(.20, .345, F)
    d = 0.060 * math.exp(-((F + .10) / .15) ** 2 - (L / .19) ** 2) + 0.030 * math.exp(-((F - .15) / .16) ** 2) * math.exp(-((abs(L) - .09) / .085) ** 2)
    return u - load * d
# --- everything else, world coordinates. rot = degrees CCW
RUG = dict(x=-1.98, y=-2.62, w=1.60, d=2.30, rot=2.2, top=0.012)                 # w along x, d along y. far right corner (-1.13,-1.50) curls up ~4 cm
TABLE = dict(x=-2.06, y=-2.68, w=0.50, d=1.00, rot=-3.0, top=0.42, shelf=0.155)  # long side parallel to the sofa so the walking lane stays free
SOFA = dict(x=-3.115, y=-2.62, w=0.90, d=2.00, rot=1.0, seat=0.43, arm=0.62)
TVU = dict(x=-3.375, y=-0.93, w=0.40, d=1.10, rot=0.6, top=0.46)
TV = dict(x=-3.36, y=-0.90, w=0.90, h=0.52, face_deg=-22.0)                       # screen normal = +X turned 22 deg toward the armchair, so it mirrors the window
SHELF = dict(x=-1.32, y=-5.50, w=0.80, d=0.29, h=1.80)                            # against the far wall, left of the hall
LAMP = dict(x=-2.44, y=-4.88, h=1.52)
SIDE = dict(x=-2.50, y=-4.05, r=0.20, top=0.50)
def lane_dist(x, y):
    b = 9
    for (ax, ay), (bx, by) in zip(LY.WALK_LANE_IN, LY.WALK_LANE_IN[1:]):
        t = max(0, min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))); b = min(b, math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)))
    return b
def corners(o): a = math.radians(o.get("rot", 0)); return [(o["x"] + u * o["w"] / 2 * math.cos(a) - v * o["d"] / 2 * math.sin(a), o["y"] + u * o["w"] / 2 * math.sin(a) + v * o["d"] / 2 * math.cos(a)) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
if __name__ == "__main__":
    for n in ("RUG", "TABLE", "SOFA", "TVU", "SHELF"): c = corners(globals()[n]); print(n, [(round(x, 3), round(y, 3)) for x, y in c], "nearest corner to lane line %.2f" % min(lane_dist(*p) for p in c))
    for L in (-1, 1):
        for F in (.325, .15, -.3): print("arm", L, F, [round(v, 3) for v in chair(L * .3485, F)], round(arm_top(L * .3485, F), 3))
    print("seat front", chair(0, .345), "rail", chair(0, .315), "seat loaded", seat_top(.09, -.1), seat_top(.09, .15), seat_top(0, -.1, 0))
