"""09. Where Marmalade is on every frame of the film: place, heading, pose name and head. Plain Python and numpy, runs outside Blender too.

hero.py animates on these numbers, so whoever plans with them is always right. lib/stage.py does the same for everybody else.

    from lib import hero_path as hp
    s = hp.at(665)                  Spot(pos, yaw, pitch, roll, pose, head): pos = the point he stands, sits or slides on, yaw in radians (0 = facing -Y, + = towards +X)
    hp.head(665)                    middle of his head: aim and focus on this.   hp.eyes(665), hp.nose(449), hp.hips(665) likewise
    hp.track("head", 625, 816)      array (frames, 3) for a camera move;  sigma=8 smooths the hops out
    hp.BEATS["SH030"]               [(frame, pose, what he thinks and does)]
    hp.LANTERN["SH070"]             where the lantern is: "hand.R", "tail", ...
    hp.lantern(1409)                the flame

If assets/09/track/<shot>.json exists (written from the real performance by assets/09/tools/track.py), head, eyes, nose, hips and lantern are the baked truth to the
millimetre; before that they are estimates, good to about 10 cm. pos and yaw are exact in both cases.

Meetings with others that this file and lib/stage.py must agree on: Hazel f665 and f672, Bramble f753-769 (SH030); stage.conga(2, f) from f949 (SH040); Pip at his right hand (SH070);
stage.waltz_partner("hero", 0, f) from f2257 (SH120); stage.in_sleigh (SH130); stage.ridge() (SH140, SH150).
"""
import json
import math
from collections import namedtuple
from functools import lru_cache
from pathlib import Path

import numpy as np

from core import world as W
from lib import stage

Spot = namedtuple("Spot", "pos yaw pitch roll pose head")
HEIGHT = 1.20
EYE_Z, HEAD_Z, NOSE = 0.920, 0.945, (0.0, -0.304, 0.860)          # standing: eyes, middle of the head, tip of the nose
A = lambda v: np.array(v, float)
rad = math.radians


def _s(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


# ====================================================================================================== the beats: thought first
BEATS = {
    "SH010": [(385, "proud", "work is waiting, but look at this evening: lantern in the paw, chest out"), (430, "proud", "something small comes down"), (441, "watch", "eyes follow it down"),
              (449, "flake", "it sits on his nose; he holds perfectly still"), (456, "flake", "blink"), (465, "cross_eyed", "pupils have crossed: there it is")],
    "SH020": [(481, "cross_eyed", "delight"), (505, "tickle1", "a twitch, no, gone"), (519, "tickle2", "nose up, breath in ... gone. relief"), (535, "tickle3", "this one is real"), (553, "windup", "as far back as a cat bends"),
              (561, "sneeze", "body folds, feet leave the ground, hat flies"), (577, "snowed", "the snow of the hat drops over his face"), (588, "shake", "from nose to tail tip, f588-600"), (606, "grin", "hello")],
    "SH030": [(625, "skip", "best job in the world"), (641, "tap1", "stretch, tap"), (650, "spin", "one turn, pole level"), (665, "take", "takes Hazel's star without breaking step"), (672, "hat_tip", "hat to Hazel, over the shoulder"),
              (689, "tap2", "pirouette into the tap"), (737, "tap3", "tap without looking, chewing"), (749, "oh", "a tower of presents with feet"), (757, "limbo", "bends back under the tower"), (769, "past", "nothing spilt"),
              (785, "tap4", "jumps, taps at the last moment"), (800, "skip", "and on")],
    "SH040": [(817, "watch_skaters", "that looks easy"), (850, "stride", "three pushes like a champion"), (881, "champion", "one leg, paws on the back, eyes shut"), (897, "uh_oh", "the standing foot leaves on its own"),
              (905, "windmill", "legs run on the spot, arms windmill"), (929, "hug_scarf", "holds on to his own scarf"), (941, "seat", "sits down on air"), (949, "scoop", "stood up from behind by penguin C"), (961, "conga", "dignity, undeserved")],
    "SH050": [(1009, "stroll", "walks up beside Pip"), (1026, "stop", "stops"), (1042, "awe", "head back"), (1066, "awe2", "further"), (1137, "flicker", "ears tremble"), (1145, "awe2", "nothing. surely nothing")],
    "SH060": [(1153, "awe2", ""), (1201, "still", "it cannot be"), (1262, "lift_lantern", "as if it could help"), (1284, "lantern_low", "it cannot; everything sinks")],
    "SH070": [(1297, "still", "waits for it to come back"), (1349, "hears", "a sniff"), (1356, "look_pip", "Pip's face"), (1393, "look_flame", "so small"), (1400, "look_star", "so far"), (1406, "look_flame", "but it burns"),
              (1409, "idea", "left ear, then right ear"), (1419, "swallow", "all that way up"), (1428, "hat_down", "decided"), (1436, "resolve", "")],
    "SH080": [(1441, "run_up", ""), (1454, "hang", "perch 1"), (1585, "crack", "the bough gives"), (1601, "one_paw", "catch"), (1605, "look_down", "that is a long way"), (1609, "gulp", ""), (1612, "swing", "up"),
              (1626, "cling", "onto the firm bough"), (1674, "reach", "nearly there")],
    "SH090": [(1681, "pull_up", "the last bough"), (1696, "panting", "paws on the knees"), (1714, "show_lantern", "here"), (1736, "hesitate", "it is his only light"), (1754, "breathe_on", "go"), (1761, "give", "it leaves, his eyes go with it"),
              (1777, "hope", "in"), (1790, "nothing", "ears sink"), (1800, "forehead", "rests his forehead on the cold glass, eyes shut"), (1812, "eyes_open", "a light on his eyelids")],
    "SH100": [(1825, "blown", "a flag in a storm of light, one paw holds on"), (1852, "blown_laugh", "laughing"), (1868, "stand_top", "back on his feet, arms wide"), (1920, "stand_top", "")],
    "SH110": [(2017, "belly", "head first, eyes streaming"), (2056, "back", "rolls over onto his back, feet in the air"), (2078, "back", "sits up, looking back up at where he came from"), (2084, "surf", "turns round and stands: ha"), (2121, "tuck", "sees the end coming"), (2129, "fly", "off"), (2141, "paddle", "swims"),
              (2153, "brace", "here it comes"), (2161, "gone", "nothing but a hole"), (2170, "ear", "one ear"), (2177, "thumb", "a thumb"), (2181, "pop_up", "face full of snow, best day ever"), (2186, "piled_on", "Pip, then everybody")],
    "SH120": [(2209, "bow", "may I have this dance"), (2244, "take_paws", ""), (2257, "waltz", "bar 48 careful, 49 it works, 50 eyes shut, 51 head back, 52 only Pip")],
    "SH130": [(2497, "sleigh", "one paw on the hat, one round Pip"), (2541, "point", "there"), (2553, "wow", ""), (2589, "point", ""), (2609, "whee", "the dip: off the seat"), (2637, "point", ""), (2660, "sleigh", "")],
    "SH140": [(2689, "sit", "the star, his star"), (2745, "wrap", "lifts the scarf end round Pip"), (2785, "sit_wrapped", ""), (2893, "still", "Pip leans in: do not move"), (2925, "still", "asleep"), (2949, "slow_blink", "the slowest blink in the film")],
    "SH150": [(2977, "still", "breathing")],
    "SH150B": [(3073, "far", "a big soft shape in a warm room"), (3105, "lean_in", "comes closer"), (3130, "amazed", "one enormous eye"), (3153, "notices_us", "leans out past the globe, to his left, and looks at us"), (3169, "wink", "his left eye: our secret"), (3180, "smile", "")],
}
LANTERN = {"SH010": "hand.R", "SH020": "hand.R", "SH030": "tail", "SH040": "hand.L", "SH050": "hand.R", "SH060": "hand.R", "SH070": "hand.R", "SH080": "tail", "SH090": "hand.R", "SH100": "hand.R", "SH110": "tail", "SH120": None,
           "SH130": None, "SH140": "beside", "SH150": "beside", "SH150B": None}
POLE = {"SH010": "stuck in the snow at (0.62, -13.95), leaning a little", "SH020": "same; it topples on f563", "SH030": "hand.L (the lamps are on his left; the right paw takes the star and tips the hat), slides through the paw"}       # nowhere else
POLE_STAND = (0.62, -13.95, 0.0)

# ====================================================================================================== places, shot by shot
MARK = W.MARMALADE_MARK

# ---- SH030: from tap to tap. He is fast between the lamps and hangs in the taps.
_LANE = [(600, -2.10, -58.35), (625, -2.16, -54.70), (637, -2.43, -52.42), (641, -2.47, -52.14), (647, -2.44, -51.90), (665, -2.10, -49.17), (683, -2.40, -46.46), (689, -2.47, -46.14), (695, -2.44, -45.90),
         (713, -2.10, -43.05), (731, -2.40, -40.42), (737, -2.47, -40.13), (744, -2.36, -39.72), (753, -1.62, -38.55), (761, -0.95, -37.15), (769, -1.40, -35.98), (778, -2.25, -34.70), (785, -2.47, -34.12), (791, -2.40, -33.85),
         (816, -2.10, -30.10), (840, -2.10, -26.60)]
TAPS = tuple(f for f, _ in W.TAPPED_LAMPS)

# ---- SH040: watches, strides out like the penguins, loses it at stage.WOBBLE, is scooped into the line
_ICE = [(817, -5.60, -115.50), (850, -5.60, -115.50), (858, -5.35, -116.60), (881, -3.40, -121.90), (897, -1.95, -126.05), (905, -1.45, -127.15), (917, -1.18, -127.62), (929, -1.32, -127.80),
        (941, *stage.conga(2, 947).pos[:2])]                      # 947 = conga_clock(941)


@lru_cache(None)
def _curve(name):
    m = A({"lane": _LANE, "ice": _ICE}[name])
    k = np.stack([stage._pchip_slopes(m[:, 0], m[:, i]) for i in (1, 2)], 1)
    if name == "ice":
        k[0] = k[-1] = 0
    return m, k


def _hermite(name, f):
    m, k = _curve(name)
    if f < m[0, 0] or f > m[-1, 0]:                              # straight on, for the frames before and after the shot
        e = 0 if f < m[0, 0] else -1
        return m[e, 1:] + k[e] * (f - m[e, 0])
    i = int(np.clip(np.searchsorted(m[:, 0], f, side="right") - 1, 0, len(m) - 2))
    h = m[i + 1, 0] - m[i, 0]
    t = (f - m[i, 0]) / h
    return ((2 * t ** 3 - 3 * t ** 2 + 1) * m[i, 1:] + (t ** 3 - 2 * t ** 2 + t) * h * k[i] + (-2 * t ** 3 + 3 * t ** 2) * m[i + 1, 1:] + (t ** 3 - t ** 2) * h * k[i + 1])


def _heading(fn, f, d=1.5):
    v = fn(f + d) - fn(f - d)
    return math.atan2(v[0], -v[1]) if np.hypot(v[0], v[1]) > 1e-4 else None


def conga_clock(f):
    """He is picked up between f941 and f953: standing still at first, then as fast as the line."""
    if f >= 953:
        return f
    d = 953 - max(f, 941)
    return 953 - d + d * d / 24.0


# ---- SH080: hop by hop. kind "leap" lands on the feet, "pull" catches with the paws, hangs, and pulls himself up
Hop = namedtuple("Hop", "leave catch up to kind")          # frames: feet leave, paws or feet arrive, stands on it; perch number ("R" = the firm bough `recover`, "C" = the candy cane)
SWING = ((1601, 0.0), (1610, 0.0), (1614, -38.0), (1620, 74.0))     # degrees about the candy cane, + = towards the firm bough; he lets go on f1620
CLIMB = (Hop(1449, 1454, 1463, 1, "pull"), Hop(1467, 1473, 1473, 2, "leap"), Hop(1478, 1482, 1491, 3, "pull"), Hop(1498, 1505, 1505, 4, "leap"), Hop(1509, 1513, 1521, 5, "pull"), Hop(1525, 1531, 1531, 6, "leap"),
         Hop(1535, 1539, 1547, 7, "pull"), Hop(1557, 1563, 1563, 8, "leap"), Hop(1566, 1569, 1575, 9, "pull"), Hop(1577, 1582, 1582, 10, "leap"), Hop(1586, 1601, 1620, "C", "fall"), Hop(1620, 1626, 1626, "R", "leap"),
         Hop(1632, 1635, 1643, 11, "pull"), Hop(1647, 1653, 1653, 12, "leap"), Hop(1657, 1660, 1667, 13, "pull"), Hop(1669, 1674, 1674, 14, "leap"))
HANG = 0.93                          # wrists above the feet when he hangs from both paws
HANG1 = 1.00                         # from one paw, stretched
RUN_UP = ((7.38, -5.88), (7.05, -4.62))       # f1441 to f1449, on the ground: 0.16 m a frame, as fast as his legs can really run


@lru_cache(None)
def _tree():
    d = W._tree_data() or {}
    P = {p.n: A(p.pos) for p in W.perches()}
    P["R"] = A(d.get("recover") or P[10] + A((-0.8, -0.3, 0.1)))
    P["C"] = A(W.candy_cane())
    return P


def perch(n):
    """A place in the tree: 1-14, "R" (the firm bough after the fall), "C" (grip of the candy cane)."""
    return _tree()[n].copy()


def outward(p):
    v = A((p[0], p[1], 0.0))
    return v / max(1e-6, np.linalg.norm(v))


def _ballistic(a, b, t, top):
    """From a to b, `top` metres above the higher end at the highest point."""
    H = max(a[2], b[2]) + top
    u, d = math.sqrt(max(H - a[2], 1e-6)), math.sqrt(max(H - b[2], 1e-6))
    k = u / (u + d)
    p = a + (b - a) * t
    p[2] = H - (H - a[2]) * ((t - k) / k) ** 2 if t < k else H - (H - b[2]) * ((t - k) / (1 - k)) ** 2
    return p


def swing_angle(f):
    k = [q[0] for q in SWING]
    if f <= k[0] or f >= k[-1]:
        return SWING[0][1] if f <= k[0] else SWING[-1][1]
    i = max(j for j, q in enumerate(k) if q <= f)
    return SWING[i][1] + (SWING[i + 1][1] - SWING[i][1]) * _s((f - k[i]) / (k[i + 1] - k[i]))


def swing_way():
    """Direction on the plan in which he swings: from the cane to the firm bough."""
    v = (perch("R") - perch("C")) * (1, 1, 0)
    return v / np.linalg.norm(v)


def _on_cane(f, stretch=0.0):
    a = rad(swing_angle(f))
    C = perch("C")
    return C + (outward(C) * 0.12) * math.cos(a) + swing_way() * (HANG1 + stretch) * math.sin(a) - A((0, 0, (HANG1 + stretch) * math.cos(a)))


def _climb(f):
    """(feet or the point below the hanging body, pose)"""
    if f < CLIMB[0].leave:
        a, b = A(RUN_UP[0]), A(RUN_UP[1])
        q = a + (b - a) * (f - 1441) / 8.0
        return A((q[0], q[1], 0.0)), "run_up"
    here = A((*RUN_UP[1], 0.0))
    for h in CLIMB:
        P = perch(h.to)
        out = outward(P)
        if h.kind == "pull":
            hang = P + out * 0.20 - A((0, 0, HANG))
        elif h.kind == "fall":
            hang = P + out * 0.12 - A((0, 0, HANG1))
        if f < h.leave:
            return here, "stand"
        if h.kind == "leap" and f < h.catch:
            return _ballistic(here, P, (f - h.leave) / (h.catch - h.leave), 0.22), "leap"
        if h.kind == "pull" and f < h.up:
            if f < h.catch:
                return _ballistic(here, hang, (f - h.leave) / (h.catch - h.leave), 0.10), "jump"
            k = _s((f - h.catch - 2) / (h.up - h.catch - 2))
            p = hang + (P - hang) * k
            p += out * 0.10 * math.sin(math.pi * k)
            p[2] -= 0.05 * math.exp(-((f - h.catch - 1.5) / 1.5) ** 2)
            return p, "hang" if k < 0.5 else "pull_up"
        if h.kind == "fall" and f < h.up:
            if f < h.catch:
                t = (f - h.leave) / (h.catch - h.leave)
                p = here + (hang - here) * _s(t)
                p[2] = here[2] + (hang[2] - 0.10 - here[2]) * t ** 1.9
                return p, "fall"
            k = f - h.catch
            return _on_cane(f, 0.10 * math.exp(-k / 3.0) * math.cos(k * 0.9)), "one_paw" if f < 1611 else "swing"
        here = _on_cane(h.up) if h.kind == "fall" else P
    return here, "stand"


# ---- SH110: down the lower half of the garland, 47 m, 9.2 to 10.9 m/s
SLIDE_FIRST, TAKE_OFF, LANDING = 2017, 2129, 2161
SLIDE_V = (0.385, 0.455)                 # metres a frame at f2017 and at the kicker
FLIGHT_TOP = 3.0                         # metres above the straight line between kicker and drift in the middle of the flight


def slide_u(f):
    """garland_point(slide_u(f)) is the bottom of the garland under him."""
    n = TAKE_OFF - SLIDE_FIRST
    L = W.garland_length()
    x = min(max(f, SLIDE_FIRST - 40), TAKE_OFF) - SLIDE_FIRST
    s = lambda q: SLIDE_V[0] * q + (SLIDE_V[1] - SLIDE_V[0]) * q * q / (2 * n)
    return 1.0 - (s(n) - s(x)) / L


def _slide(f):
    L = W.garland_length()
    u = slide_u(f)
    if f <= TAKE_OFF:
        p = A(W.garland_point(u))
        d = 0.55 / L
        a, b = A(W.garland_point(max(0, u - d))), A(W.garland_point(min(1, u + d)))
        v = b - a
        yaw = math.atan2(v[0], -v[1])
        d2 = 1.3 / L
        q0, q1, q2 = (A(W.garland_point(min(1, max(0, u + k * d2)))) for k in (-1, 0, 1))
        y0, y1 = math.atan2(*(q1 - q0)[:2] * (1, -1)), math.atan2(*(q2 - q1)[:2] * (1, -1))
        turn = math.remainder(y1 - y0, 2 * math.pi) / 1.3
        speed = 24 * (SLIDE_V[0] + (SLIDE_V[1] - SLIDE_V[0]) * (f - SLIDE_FIRST) / (TAKE_OFF - SLIDE_FIRST))
        return p, yaw, math.atan2(v[2], math.hypot(v[0], v[1])), max(-0.6, min(0.6, 0.55 * turn * speed ** 2 / 9.81))
    e, b = A(W.garland_point(1.0)), A(W.snowdrift())
    t = min(1.0, (f - TAKE_OFF) / (LANDING - TAKE_OFF))
    p = e + (b - e) * t
    p[2] += 4 * FLIGHT_TOP * t * (1 - t)
    yaw = math.atan2(b[0] - e[0], -(b[1] - e[1]))
    vz = (b[2] - e[2]) + 4 * FLIGHT_TOP * (1 - 2 * t)
    return p, yaw, math.atan2(vz, math.hypot(*(b - e)[:2])) if t < 1 else 0.0, 0.0


# ---- SH120
WALTZ_FROM = 2257                        # the first bar line after the bow; until f2250 he bows at stage.HERO_BOW, in between nobody may be looking
BOW_YAW = rad(35)                        # Pip stands in front of him, towards the camera's side

# ---- SH130, SH140: he sits. The point given is the seat
SEAT = (0.22, 0.42, 0.56)                # in the sleigh's own space (left, back, up)

# ---- SH150B, at home behind the windowsill
HOME = dict(x=(1.16, 0.03, 3077, 3121), y=(1.00, 0.60, 3086, 3126), yaw=(-48.0, 0.0, 3090, 3117))      # from, to, first frame, last frame. Gate A: he waits outside the picture on the right and looms in from f3086


def _home(f):
    """(x, y, yaw in degrees) in the room: he comes in from the side, turned the way he goes, and turns to the globe while he arrives."""
    return [a + (b - a) * _s((f - f0) / (f1 - f0)) for a, b, f0, f1 in (HOME[k] for k in ("x", "y", "yaw"))]


# head seen from pos: (left, forward, up) in metres, by pose
_HEAD = {"proud": (0, 0.0, 0.96), "windup": (0, -0.20, 0.88), "sneeze": (0, 0.30, 0.66), "awe": (0, -0.05, 0.93), "awe2": (0, -0.09, 0.91), "limbo": (0, -0.26, 0.78), "hang": (0, -0.05, 0.86), "pull_up": (0, 0.12, 0.90),
         "jump": (0, 0.05, 0.93), "fall": (0, 0.0, 0.88), "one_paw": (0.10, 0.0, 0.86), "swing": (0.10, 0.0, 0.86), "leap": (0, 0.10, 0.90), "panting": (0, 0.22, 0.74), "breathe_on": (0, 0.14, 0.90), "forehead": (0, 0.20, 0.92),
         "blown": (0, -0.72, 0.62), "blown_laugh": (0, -0.72, 0.62), "belly": (0, 0.55, 0.26), "back": (0, -0.55, 0.30), "surf": (0, 0.02, 0.82), "tuck": (0, 0.10, 0.70), "fly": (0, 0.30, 0.85), "paddle": (0, 0.45, 0.62),
         "brace": (0, 0.1, 0.8), "gone": (0, 0, -0.10), "ear": (0, 0, -0.10), "thumb": (0, 0, -0.08), "pop_up": (0, 0, 0.42), "piled_on": (0, 0, 0.44), "bow": (0, 0.36, 0.62), "sleigh": (0, 0.02, 0.71), "point": (0, 0, 0.73), "wow": (0, 0, 0.72),
         "whee": (0, 0, 0.84), "sit": (0, 0.0, 0.71), "wrap": (0.08, 0.04, 0.69), "sit_wrapped": (0, 0.0, 0.70), "far": (0, 0, 0.945), "lean_in": (0, 0.12, 0.96), "amazed": (0, 0.16, 0.98), "notices_us": (0.05, 0.14, 0.99),
         "wink": (0.05, 0.14, 0.99), "smile": (0.05, 0.12, 0.98), "still": (0, -0.03, 0.93), "sink": (0, 0.02, 0.90), "hat_down": (0, 0.03, 0.92), "seat": (0, -0.1, 0.70), "hug_scarf": (0, 0.1, 0.84)}


def shot_of(f):
    from core import shots
    return shots.shot_at(int(round(min(max(f, 1), W.FRAMES)))).id


def pose(f, sid=None):
    """Name of the pose he is in, or on the way out of."""
    b = BEATS.get(sid or shot_of(f))
    if not b:
        return ""
    name = b[0][1]
    for k, n, _ in b:
        if k <= f:
            name = n
    return name


def _place(f, sid):
    """(pos, yaw, pitch, roll, pose or None)"""
    if sid in ("SH010", "SH020"):
        return A(MARK), 0.0, 0.0, 0.0, None
    if sid == "SH030":
        q = _hermite("lane", f)
        y = _heading(lambda g: _hermite("lane", g), f, 5.0)
        return A((q[0], q[1], W.ground_z(*q))), y, 0.0, 0.0, None
    if sid == "SH040":
        if f >= 941:
            c = stage.conga(2, conga_clock(f))
            return A(c.pos), c.yaw, 0.0, c.roll * _s((f - 947) / 8), None
        q = _hermite("ice", f)
        y = rad(18) if f < 850 else rad(18) if f < 900 else rad(18) + rad(108) * _s((f - 905) / 36.0)
        return A((q[0], q[1], W.ICE_Z)), y, 0.0, 0.0, None
    if sid in ("SH050", "SH060", "SH070"):
        y = MARK[1] - 1.55 * (1 - _s((f - 1003) / 24.0)) if sid == "SH050" else MARK[1]
        return A((0.0, y, 0.0)), math.pi, 0.0, 0.0, None
    if sid == "SH080":
        p, name = _climb(f)
        q = _climb(f + 6)[0] - _climb(f - 2)[0]
        inward = math.atan2(-p[0], p[1])
        way = math.atan2(q[0], -q[1]) if math.hypot(q[0], q[1]) > 0.3 else inward
        return p, inward + 0.45 * math.remainder(way - inward, 2 * math.pi), 0.0, 0.0, name if name != "stand" else pose(f, sid) if pose(f, sid) in ("crack", "cling", "reach") else "perched"
    if sid == "SH090":
        n = A(W.nest())
        k = _s((f - 1682) / 12.0)
        p = n + A((0.16, -0.20, -HANG)) * (1 - k)
        p[0] -= 0.17 * _s((f - 1700) / 12.0)
        return p, -math.pi / 2, 0.0, 0.0, None
    if sid == "SH100":
        n = A(W.nest())
        return n - A((0.17 * (1 - _s((f - 1856) / 12)), 0, 0)), -math.pi / 2 + (math.pi / 2 - 0.25) * _s((f - 1866) / 14), 0.0, 0.0, None
    if sid == "SH110":
        return (*_slide(f), None)
    if sid == "SH120":
        if f < WALTZ_FROM - 3:
            return A((*stage.HERO_BOW, 0.0)), BOW_YAW, 0.0, 0.0, None
        c = stage.waltz_partner("hero", 0, f)
        return A(c.pos), float(c.yaw), 0.0, 0.0, None
    if sid == "SH130":
        c = stage.sleigh(f)
        return A(stage.in_sleigh(SEAT, f)), c.yaw, c.pitch, c.roll, None
    if sid in ("SH140", "SH150"):
        s, _, y = stage.ridge()
        return A(s), y, 0.0, 0.0, None
    if sid == "SH150B":
        x, y, yaw = _home(f)
        return A((x, y, W.SILL_FLOOR_Z)), rad(yaw), 0.0, 0.0, None
    return None


def _to_world(p, yaw, pitch, roll, off):
    """off = (left, forward, up) in his own frame."""
    x, y, z = off[0], -off[1], off[2]
    cr, sr, cp, sp, cy, sy = math.cos(roll), math.sin(roll), math.cos(pitch), math.sin(pitch), math.cos(yaw), math.sin(yaw)
    x, z = cr * x + sr * z, -sr * x + cr * z
    y, z = cp * y + sp * z, -sp * y + cp * z
    return A((p[0] + cy * x - sy * y, p[1] + sy * x + cy * y, p[2] + z))


_STAND = (0.0, 0.0, HEAD_Z)


def at(f, shot=None):
    """Spot on a film frame (may be fractional). shot: only needed to look a few frames past a cut. None when he is not in the picture (SH160)."""
    sid = shot or shot_of(f)
    q = _place(f, sid)
    if q is None:
        return None
    p, yaw, pitch, roll, name = q
    t = _baked(sid, "head", f)
    if t is None:
        off, w = np.zeros(3), 0.0
        for k in range(-4, 5):                                   # estimated: pose offsets, eased over a few frames
            g = 5 - abs(k)
            off = off + g * A(_HEAD.get((_place(f + k, sid)[4] if sid == "SH080" else pose(f + k, sid)), _STAND))
            w += g
        t = _to_world(p, yaw, pitch, roll, off / w)
    return Spot(p, float(yaw), float(pitch), float(roll), name or pose(f, sid), t)


# ====================================================================================================== single points
@lru_cache(None)
def _file(sid):
    p = Path(__file__).resolve().parent.parent / "assets" / "09" / "track" / f"{sid}.json"
    try:
        d = json.loads(p.read_text("utf-8"))
        return {k: (A(v) if isinstance(v, list) else v) for k, v in d.items()}
    except (OSError, ValueError):
        return None


def _baked(sid, what, f):
    d = _file(sid)
    if not d or what not in d:
        return None
    v = d[what]
    k = min(max(f - d["first"], 0.0), len(v) - 1.001)
    i = int(k)
    return v[i] * (1 - (k - i)) + v[i + 1] * (k - i)


def _point(what, f, shot, off):
    sid = shot or shot_of(f)
    b = _baked(sid, what, f)
    if b is not None:
        return b
    s = at(f, sid)
    if s is None:
        return None
    return _to_world(s.head, s.yaw, 0.0, 0.0, off) if what != "hips" else s.pos + A((0, 0, 0.26))


def head(f, shot=None):
    return at(f, shot).head


def eyes(f, shot=None):
    """Between the eyes."""
    return _point("eyes", f, shot, (0, 0.20, EYE_Z - HEAD_Z))


def nose(f, shot=None):
    """Tip of the nose: the flake lands here on f449."""
    return _point("nose", f, shot, (0, -NOSE[1], NOSE[2] - HEAD_Z))


def hips(f, shot=None):
    return _point("hips", f, shot, None)


def lantern(f, shot=None):
    """The flame. Estimate: 0.3 m in front of the hips on his right."""
    sid = shot or shot_of(f)
    b = _baked(sid, "flame", f)
    if b is not None:
        return b
    s = at(f, sid)
    return None if s is None or LANTERN.get(sid) is None else _to_world(s.pos, s.yaw, s.pitch, s.roll, (0, -0.45, 0.70) if LANTERN[sid] == "tail" else (-0.26, 0.24, 0.40))


def track(what, f0, f1, sigma=0.0, shot=None):
    """Array (f1 - f0 + 1, 3) of "pos", "head", "eyes", "nose", "hips" or "lantern"; sigma: frames of smoothing, so that a camera does not hop with him."""
    sid = shot or shot_of(f0)
    fn = {"pos": lambda f: at(f, sid).pos, "head": lambda f: head(f, sid), "eyes": lambda f: eyes(f, sid), "nose": lambda f: nose(f, sid), "hips": lambda f: hips(f, sid), "lantern": lambda f: lantern(f, sid)}[what]
    r = int(math.ceil(3 * sigma))
    v = np.array([fn(f) for f in range(f0 - r, f1 + r + 1)])
    if sigma <= 0:
        return v
    w = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    w /= w.sum()
    return np.stack([np.convolve(v[:, i], w, "valid") for i in range(3)], 1)


if __name__ == "__main__":
    from core import shots
    for s in shots.SHOTS:
        if at(s.first) is None:
            continue
        P = np.array([at(f).pos for f in s.frames])
        v = np.linalg.norm(np.diff(P, axis=0), axis=1)
        print(f"{s.id}: {P[0].round(2)} -> {P[-1].round(2)}, fastest {v.max() * 24:.1f} m/s on f{s.first + int(v.argmax())}, {pose(s.first)} ... {pose(s.last)}")
