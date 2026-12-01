"""Shot list. camera(v) -> position, aim point, lens, f-stop (None = no depth of field)."""
import math
import numpy as np
from mathutils import Vector, Matrix, noise

from common import *
import motion as MO

PI = math.pi
CUTS = [0.0, 3.0, 4.85, 7.25, 8.75, 9.80, 11.0, 16.0, 17.0, 19.0, 20.5, 22.12, 22.76, 24.0, 29.0, 31.5, VIDEO_LEN + 1]
# fraction of a 60 fps frame the shutter stays open: longer on the runs so the floor streaks and speed reads
SHUTTER = dict(idle=0.5, sedan_launch=0.75, sedan_front34=0.85, sedan_side=0.9, sedan_chase=0.8, sedan_impact=0.45, sedan_orbit=0.5, sedan_settle=0.55,
               truck_launch=0.6, truck_front34=0.8, truck_side=0.9, truck_passes_wreck=0.7, truck_impact=0.45, truck_orbit=0.5, debris_settle=0.55, final_orbit=0.5)
NAMES = ["idle", "sedan_launch", "sedan_front34", "sedan_side", "sedan_chase", "sedan_impact", "sedan_orbit", "sedan_settle",
         "truck_launch", "truck_front34", "truck_side", "truck_passes_wreck", "truck_impact", "truck_orbit", "debris_settle", "final_orbit"]

_TRACK = {}                      # filled by animate.py: {"truck_wheel": callable(w) -> xyz}


def register(name, fn):
    _TRACK[name] = fn


def ease(a, b, v, power=1.0):
    t = min(1.0, max(0.0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t) if power == 1.0 else t


def lerp(a, b, t):
    return np.array(a, float) * (1 - t) + np.array(b, float) * t


def rx(veh, w):
    return float(MO.root_x(veh, w))


def bp(veh, w, local):
    return np.array(MO.body_matrix(veh, float(w)) @ Vector(local))


def bump(v, a, b, ramp=0.55):
    """0 -> 1 -> 0 window with soft shoulders."""
    return ease(a - ramp, a, v) * (1.0 - ease(b, b + ramp, v))


def shot_index(v):
    for i in range(len(CUTS) - 1):
        if CUTS[i] - 1e-6 <= v < CUTS[i + 1] - 1e-6:
            return i
    return len(NAMES) - 1


def camera(v):
    i = shot_index(v)
    a, b = CUTS[i], min(CUTS[i + 1], VIDEO_LEN)
    name = NAMES[i]
    w = float(world_time(v))
    ys_ = MO.lane_y("sedan", w)
    yt_ = MO.lane_y("truck", w)
    k = ease(a, b, v)
    lin = (v - a) / (b - a)
    fstop = None
    focus = None
    hand = 0.0016
    if name == "idle":
        # low between the two noses, both faces filling the frame, creeping in
        k2 = ease(0.0, 3.0, v) * 0.7 + 0.3 * (v / 3.0)
        pos = lerp((2.50, -0.100, 0.920), (2.27, -0.095, 0.850), k2)
        aim = lerp((-0.80, -0.100, 0.900), (-0.80, -0.095, 0.905), k2)
        lens = 29.0 + 0.4 * k2
        hand = 0.0008
    elif name == "sedan_launch":
        x = rx("sedan", w - 0.05)
        pos = np.array((x - 0.55 + 0.75 * k, ys_ + 4.15 - 0.30 * k, 0.35 + 0.05 * k))
        aim = np.array((rx("sedan", w) - 1.95 + 0.95 * k, ys_, 0.62))
        lens = 27.0
        hand = 0.0022
    elif name == "sedan_front34":
        x = rx("sedan", w)
        pos = np.array((x + 5.0 - 0.7 * lin, ys_ + 2.75, 0.48))
        aim = np.array((x + 0.55, ys_ - 0.05, 0.62))
        lens = 40.0
        hand = 0.0022
    elif name == "sedan_side":
        x = rx("sedan", w)
        pos = np.array((x + 3.55 - 0.55 * lin, ys_ - 2.55 + 0.2 * lin, 0.30))
        aim = np.array((x + 0.65 - 0.5 * lin, ys_ - 0.05, 0.57))
        lens = 30.0
        hand = 0.0024
    elif name == "sedan_chase":
        x = rx("sedan", w - 0.035)
        pos = np.array((x - 5.4 + 0.3 * lin, ys_ + 1.75, 1.02))
        aim = np.array((x + 4.8, ys_ - 0.15, 0.42))
        lens = 32.0
        hand = 0.0030
    elif name == "sedan_impact":
        pos = lerp((BARRIER_S - 1.00, LANE_S + 4.15, 0.60), (BARRIER_S - 0.72, LANE_S + 3.72, 0.84), ease(9.95, 11.0, v))
        nose = rx("sedan", w) + SEDAN_NOSE
        ax = min(nose - 1.15, BARRIER_S - 1.15)
        ax = max(ax, BARRIER_S - 6.0)
        aim = np.array((ax, LANE_S, 0.72 + 0.16 * ease(10.1, 11.0, v)))
        lens = 35.0
        hand = 0.0008
    elif name == "sedan_orbit":
        C = bp("sedan", w, (1.46, -0.12, 1.20))
        t = ease(a - 0.35, b + 0.35, v)
        push = bump(v, 11.9, 12.75, 0.6)                                   # valve covers, then the intake
        phi = math.radians(-126 + 38 * t)
        R = 3.05 + 0.80 * ease(11.4, 15.7, v) - 0.30 * push
        h = 0.62 + 0.30 * t
        pos = C + np.array((R * math.cos(phi), R * math.sin(phi), h))
        aim = C + np.array((0.0, 0.0, -0.06 + 0.16 * push + 0.06 * ease(13.3, 15.4, v)))
        # as the covers drift out to the side the camera pans with them, keeping a patch of open wall beside the bay
        aim = aim - np.array((-math.sin(phi), math.cos(phi), 0.0)) * 0.40 * ease(13.6, 15.5, v)
        lens = 47.0
        fstop = 3.5
        focus = float(np.linalg.norm(pos - C)) - 0.30
        hand = 0.0006
    elif name == "sedan_settle":
        pos = lerp((BARRIER_S - 1.75, LANE_S - 4.45, 1.72), (BARRIER_S - 2.35, LANE_S - 4.25, 1.50), lin)
        aim = np.array((rx("sedan", w) * 0.45 + (BARRIER_S - 2.55) * 0.55 + 0.35, LANE_S - 0.2, 0.52))
        lens = 31.0
        hand = 0.0020
    elif name == "truck_launch":
        x0 = rx("truck", W_RUN2_START)
        y0 = MO.lane_y("truck", W_RUN2_START)
        pos = lerp((x0 - 6.35, y0 - 2.95, 0.40), (x0 - 5.75, y0 - 2.80, 0.52), lin)
        aim = np.array((rx("truck", w - 0.06) - 1.55, yt_ - 0.15, 0.80))
        lens = 31.0
        hand = 0.0022
    elif name == "truck_front34":
        x = rx("truck", w - 0.025)
        pos = np.array((x + 6.7 - 0.55 * lin, yt_ - 3.15 + 0.2 * lin, 0.56))
        aim = np.array((rx("truck", w) + 1.15, yt_, 1.06))
        lens = 35.0
        hand = 0.0022
    elif name == "truck_side":
        x = rx("truck", w)
        pos = np.array((x + 4.15 - 1.2 * lin, yt_ - 3.12, 0.40))      # stays inside the line of speed posts
        aim = np.array((x + 1.45 - 0.8 * lin, yt_, 0.95))
        lens = 27.5
        hand = 0.0024
    elif name == "truck_passes_wreck":
        # past the smashed front corner of the sedan, with the truck charging up the next lane toward the wall beside it
        pos = lerp((BARRIER_S - 0.15, LANE_S + 3.55, 1.95), (BARRIER_S - 0.45, LANE_S + 3.25, 1.75), lin)
        tx = rx("truck", w) + 0.9
        wreck = np.array((rx("sedan", w) + 0.7, LANE_S - 0.1, 0.62))
        truck_c = np.array((min(tx, BARRIER_T - 5.0), LANE_T, 1.05))
        aim = truck_c * 0.50 + wreck * 0.50
        lens = 46.0 - 19.0 * ease(a + 0.05, b - 0.05, v)
        hand = 0.0012
    elif name == "truck_impact":
        pos = lerp((BARRIER_T - 1.15, LANE_T - 4.85, 0.82), (BARRIER_T - 0.85, LANE_T - 4.45, 1.08), ease(22.95, 24.0, v))
        nose = rx("truck", w) + TRUCK_NOSE
        ax = min(nose - 1.45, BARRIER_T - 1.55)
        ax = max(ax, BARRIER_T - 8.0)
        aim = np.array((ax, LANE_T, 1.06 + 0.20 * ease(23.1, 24.0, v)))
        lens = 35.0
        hand = 0.0008
    elif name == "truck_orbit":
        C = bp("truck", w, (2.12, -0.18, 1.58))
        if "turbo" in _TRACK:
            turbo = np.array(_TRACK["turbo"](w))
        else:
            turbo = bp("truck", w, (2.0, -0.72, 1.36))
        t = ease(a - 0.35, b + 0.35, v)
        push = ease(24.55, 25.30, v) * (1.0 - ease(26.30, 26.95, v))       # one clear look at the turbo coming apart
        phi = math.radians(-129 + 40 * t)
        R = 3.75 + 0.60 * ease(26.9, 28.8, v)
        R = R * (1 - push) + (2.12 + 0.10 * ease(25.4, 26.3, v)) * push
        h = (0.55 + 0.28 * t) * (1 - push) + 0.30 * push
        centre = C * (1 - push) + turbo * push
        pos = centre + np.array((R * math.cos(phi), R * math.sin(phi), h))
        aim = centre + np.array((0.0, 0.0, (0.24 + 0.08 * ease(26.6, 28.4, v)) * (1 - push) + 0.17 * push))
        lens = 44.0 * (1 - push) + 52.0 * push
        fstop = 3.4 * (1 - push) + 2.4 * push
        focus = float(np.linalg.norm(pos - centre)) - 0.25 * (1 - push) - 0.03 * push
        hand = 0.0006 - 0.0003 * push
    elif name == "debris_settle":
        # from beside the wall, looking back into the gap the truck left as it rolled off it: parts rain down and bounce
        pos = lerp((BARRIER_T - 0.20, LANE_T - 3.75, 0.62), (BARRIER_T - 0.75, LANE_T - 3.95, 0.86), k)
        base = np.array((BARRIER_T - 2.45, LANE_T + 0.05, 0.62))
        if "truck_wheel" in _TRACK:
            # smoothed follow of the rolling wheel so it stays in frame
            acc = np.zeros(3)
            for j in range(9):
                acc += np.array(_TRACK["truck_wheel"](float(world_time(max(a, v - j * 0.055)))))
            wheel = acc / 9
            aim = base * 0.80 + wheel * 0.20
            aim[2] = 0.62
        else:
            aim = base
        lens = 29.0
        hand = 0.0018
    else:                                                        # final orbit over both wrecks
        # raised and round in front of the two crushed noses, kept just forward of the walls so their tops stay out of frame
        t = 0.65 * lin + 0.35 * ease(a - 0.2, VIDEO_LEN + 0.2, v)
        q = t * 1.12 - 0.56
        M_ = np.array((BARRIER_T - 3.78, 0.25, 0.35))
        phi = math.radians(46.5 - 19.0 * q)
        R = 4.50 * (1.0 - 0.07 * q)
        z = 4.20 + 0.34 * q
        pos = M_ + np.array((R * math.cos(phi), R * math.sin(phi), z - 0.35))
        aim = M_ + np.array((0.0, 0.0, 0.0))
        lens = 26.0
        hand = 0.0007
    pos = np.array(pos, float)
    aim = np.array(aim, float)
    # operator noise plus the thump from each impact
    n = np.array([noise.noise(Vector((v * 2.3, j * 7.7, 0.2))) + 0.35 * noise.noise(Vector((v * 7.1, j * 3.3, 1.9))) for j in range(3)])
    dist = float(np.linalg.norm(aim - pos))
    aim = aim + n * hand * dist * 2.0
    shake = 0.0
    for v0, amp in ((V_SEDAN_HIT, 0.020), (V_TRUCK_HIT, 0.030)):
        if v0 - 0.001 <= v < v0 + 0.9:
            shake = amp * math.exp(-(v - v0) / 0.17)
    if shake > 0:
        s = np.array((math.sin(v * 97.0), math.sin(v * 131.0 + 1.3), math.sin(v * 113.0 + 2.1)))
        aim = aim + s * shake * dist
        pos = pos + s[::-1] * shake * 0.22
    roll = (noise.noise(Vector((v * 1.3, 11.0, 0.5))) * 0.006) if hand > 0.0015 else 0.0
    return pos, aim, lens, fstop, focus, roll
