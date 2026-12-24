"""09. SH110, f2017-2208: the slide. Belly, back, feet: he gets better at it all the way down, and then the garland ends. Off at f2129, swims at the top of the flight, f2161 a hole in the snow.
One ear (f2170), one thumb (f2177), the best face of the film (f2181). Then they all fall on him."""
import math

import numpy as np
from mathutils import Vector

from core import allow, anim, world as W
from lib import fur_mess, hero_kit as hk, hero_path as hp, hero_weather, motion as mo

BELLY = {"body": (0, 0, 0), "hips": (0, 0, 0), "torso": (-20, 0, 0), "neck": (-18, 0, 0), "head": (-34, 0, 0), "arm.L": (112, 52, 0), "elbow.L": 24, "arm.R": (128, 40, 0), "elbow.R": 16, "grips": 0.0, "leg.L": (-10, 14, 0), "knee.L": 40, "leg.R": (-14, 16, 0), "knee.R": 24,
         "ankles": -40, "ears": (-40, 14, 0), "tail": (30, 0, 6)}
BACK = {"body": (0, 0, 0), "hips": (10, 0, 0), "torso": (24, 0, 0), "neck": (12, 0, 0), "head": (10, 0, 8), "arm.L": (30, 90, 0), "elbow.L": 30, "arm.R": (20, 104, 0), "elbow.R": 20, "grips": 0.0, "leg.L": (70, 18, 0), "knee.L": 40, "leg.R": (56, 22, 0), "knee.R": 70, "ankles": 0,
        "ears": (-10, 30, 0), "tail": (-10, 0, 0)}
SURF = {"body": (0, 0.0, -0.075), "hips": (16, 34, 0), "torso": (16, 22, 0), "neck": (-6, 0, 0), "head": (-14, -40, 0), "arm.L": (10, 78, 0), "elbow.L": 24, "arm.R": (0, 66, 0), "elbow.R": 40, "wrists": (-20, 0, 0), "grips": 0.0, "ears": (-28, 8, 0), "tail": (30, 0, 8)}
TUCK = {"body": (0, -0.02, -0.105), "hips": (34, 0, 0), "torso": (34, 0, 0), "neck": (-8, 0, 0), "head": (-26, 0, 0), "arms": (-50, 16, 0), "elbows": 40, "ears": (-40, 12, 0), "tail": (10, 0, 0)}
FLY = {"body": (0, 0, 0), "hips": (-12, 0, 0), "torso": (-22, 0, 0), "neck": (-8, 0, 0), "head": (-16, 0, 0), "arm.L": (30, 112, 0), "elbow.L": 8, "arm.R": (30, 100, 0), "elbow.R": 14, "grips": 0.0, "leg.L": (-20, 12, 0), "knee.L": 30, "leg.R": (16, 14, 0), "knee.R": 60, "ankles": -40,
       "ears": (-20, 20, 0), "tail": (20, 0, 0)}
BRACE = {"body": (0, 0, 0), "hips": (14, 0, 0), "torso": (10, 0, 0), "neck": (0, 0, 0), "head": (-10, 0, 0), "arm.L": (108, 40, 0), "elbow.L": 20, "arm.R": (102, 46, 0), "elbow.R": 26, "wrists": (-60, 0, 0), "grips": 0.0, "leg.L": (60, 20, 0), "knee.L": 60, "leg.R": (50, 24, 0), "knee.R": 70,
         "ankles": 20, "ears": (30, -10, 0), "tail": (70, 0, -8)}
POP = {"body": (0, 0, 0), "hips": (-4, 0, 6), "torso": (-14, 0, -8), "neck": (0, 0, 0), "head": (-6, 0, 10), "arm.L": (16, 86, 0), "elbow.L": 60, "wrist.L": (-20, 0, 0), "arm.R": (30, 104, 0), "elbow.R": 24, "grip.R": 1.0, "thumb.R": 1.0, "grip.L": 0.0, "ears": (10, 6, 0), "tail": (0, 0, 0)}
TOP = 0.85
PILED = {"body": (0, 0, -0.02), "hips": (6, 0, -4), "torso": (10, 0, 6), "neck": (6, 0, 0), "head": (6, 0, -10), "arm.L": (44, 58, 0), "elbow.L": 58, "arm.R": (44, 56, 0), "elbow.R": 64, "grips": 0.3, "ears": (-16, 30, 0), "tail": (0, 0, 0)}


def apply(shot, scene, objs):
    a = hk.actor(shot, objs, energy=0.8)
    a.head_yields()                                                            # where a paw holds on, the head squeezes past the arm
    F = a.F
    a.has_ground = False
    hk.hide(shot, objs, "PRP_pole")
    S = [hp.at(f, "SH110") for f in F]
    pitch, roll = np.degrees([s.pitch for s in S]), np.degrees([s.roll for s in S])
    base, yaw = a.base.copy(), a.yaw.copy()
    # ------------------------------------------------ how he lies on the garland: a tilt round the point he slides on, and how high his feet are off it
    # belly, head first -> rolls round his own length onto his back (f2051-2059) -> sits up and looks back up at where he came from (f2076-2081) -> turns round, stands, surfs (f2081-2087)
    pit = hk.keyed([(1980, 84.0, 1), (2050, 84.0, 1), (2062, 78.0, 6), (2081, 180.0, 6)], "soft")
    rol = hk.keyed([(1980, 0.0, 1), (2050, 0.0, 1), (2059, 180.0, 8)], "soft")
    trn = hk.keyed([(1980, 0.0, 1), (2080, 0.0, 1), (2087, 180.0, 6)], "soft")
    A, B, C = (np.array([fn(f) for f in F]) for fn in (pit, rol, trn))
    lift = np.interp(F, [1980, 2050, 2055, 2060, 2075, 2081, 2084, 2087, 2200], [0.15, 0.15, 0.24, 0.17, 0.17, 0.0, 0.10, 0.0, 0.0])
    shift = np.interp(F, [1980, 2075, 2082, 2200], [-0.55, -0.55, 0.0, 0.0])                                 # so that his middle stays over the point
    on = 1 - mo.smooth((F - 2129) / 3)
    r = np.radians(yaw)
    fwd = np.stack([np.sin(r), -np.cos(r), 0 * r], 1)
    a.base = a.base + fwd * shift[:, None]
    a.base[:, 2] += lift
    slope = -pitch * on                                                          # he follows the slope: nose down where it goes down
    face = np.cos(np.radians(C))                                                 # +1 while he still looks back, -1 once he has turned
    air = hk.keyed([(2126, 0.0, 1), (2134, -24.0, 6), (2146, 56.0, 11), (2153, 40.0, 6), (2160, 12.0, 7)], "soft")
    q = np.where(F >= 2126, np.array([air(f) for f in F]), 0.0) * (F < 2161) + slope * np.where(B < 90, 1.0, np.where(A < 170, 1.0, -face))
    bank = roll * on * np.where(B < 90, 0.45, np.where(A < 170, 0.45, -face * -1.0))
    a.euler = np.stack([A + q, B + np.where(B < 90, bank, -bank), yaw + C], 1)
    # ------------------------------------------------ in the drift: only what we need of him is above the snow
    D = np.array(W.snowdrift(), float)
    dr = next((o for o in scene.objects if o.name.startswith("ENV_terrain_drift")), None)          # the top of the real drift (06), 0.85 m when it is not loaded
    if dr is not None:
        z = [(dr.matrix_world @ v.co).z for v in dr.data.vertices if math.hypot(*((dr.matrix_world @ v.co).to_2d() - Vector(D[:2]))) < 0.30]
    D[2] += max(z) if dr is not None and z else TOP
    up = hk.keyed([(2160, -1.55, 1), (2170, -1.21, 4), (2177, -1.150, 5), (2181, -0.50, 4), (2187, -0.60, 3), (2200, -0.58, 8)], "pop")
    k = F >= 2161
    a.euler[k] = (180.0, 180.0, 180.0)                                           # upright, facing south (the same turn he has had since the surf, so nothing spins)
    a.base[k] = D
    a.base[k, :2] += np.interp(F[k], [2177, 2182], [1.0, 0.0])[:, None] * np.array((-0.2, 0.08))                    # he leans to his left down there: the head stays under the top of the drift
    a.base[k, 2] = D[2] + np.array([up(f) for f in F[k]])
    a.yaw[k] = 0.0                                                               # comes up facing south, to us and to everybody
    a.air("LR", a.f0, a.f1, 1)
    # surfing: both feet stand on the garland, one in front of the other
    a.air_w = {s: 1 - mo.smooth((F - 2081) / 4) * (1 - mo.smooth((F - 2127) / 3)) for s in "LR"}
    for s, x, w in (("L", 0.02, 0.14), ("R", -0.02, -0.13)):
        def foot(f, s=s, w=w):
            i = a.i(f)
            t = math.radians(-pitch[i])
            n = np.array((fwd[i, 0] * math.cos(t), fwd[i, 1] * math.cos(t), -math.sin(t)))
            q = base[i] + n * w
            return (q[0], q[1], q[2] + 0.005), a.yaw[i] + 38, math.degrees(t) if False else 0.0
        a.foot_track(s, 2082, 2130, foot, blend=3, firm=True)
    # ------------------------------------------------ poses
    a.pose(a.f0, BELLY)
    a.mood(a.f0, dict(wide=0.9, brow_up=0.9, mouth_open=0.8, smile=0.7, pupil_small=0.4))
    a.pose(2057, {"legs": (30, 20, 0), "knees": 60, "arms": (40, 80, 0), "elbows": 40, "torso": (0, 0, 0), "head": (-10, 0, 0), "ears": (0, 20, 0)}, move=5, style="snap")
    a.mood(2054, "startled", move=3)
    a.pose(2064, BACK, move=6, style="pop")
    a.mood(2064, "delighted", move=5)
    a.pose(2080, {"hips": (24, 0, 0), "torso": (22, 0, 0), "legs": (60, 10, 0), "knees": 90, "arm.L": (30, 60, 0), "arm.R": (20, 40, 0), "elbows": 40, "head": (-14, 0, 0), "ears": (-20, 10, 0)}, move=6, style="soft")
    a.mood(2079, dict(wide=0.6, brow_up=0.9, mouth_o=0.6), move=4)
    a.pose(2087, SURF, move=5, style="pop")
    a.mood(2087, "grin", move=5)
    sway = np.where((F > 2086) & (F < 2122), 1, 0) * np.sin((F - 2086) * 2 * math.pi / 13.0)
    a.add("arm.L", np.stack([0 * F, 16 * sway, 0 * F], 1))
    a.add("arm.R", np.stack([0 * F, -16 * sway, 0 * F], 1))
    a.add("torso", np.stack([0 * F, 0 * F, 6 * sway], 1))
    a.pose(2121, TUCK, move=6, style="soft")
    a.mood(2119, dict(wide=0.9, brow_up=0.8, brow_sad=0.3, mouth_o=0.4, pupil_small=0.5), move=4)
    a.pose(2131, FLY, move=5, style="snap")
    a.mood(2131, "delighted", move=4)
    a.pose(2141, mo.plus(FLY, {"torso": (-8, 0, 0), "head": (-10, 0, 0)}), move=8, style="soft")
    w = mo.smooth((F - 2134) / 4) * (1 - mo.smooth((F - 2149) / 4))
    for s, ph in (("L", 0.0), ("R", math.pi)):                                   # he swims
        t = (F - 2134) * 2 * math.pi / 10.0 + ph
        a.add(f"arm.{s}", np.stack([70 * np.sin(t), 14 * np.cos(t), 0 * F], 1) * w[:, None])
        a.add(f"leg.{s}", np.stack([-34 * np.sin(t * 1.5), 0 * F, 0 * F], 1) * w[:, None])
    a.pose(2153, BRACE, move=5, style="snap")
    a.mood(2151, "startled", move=3)
    a.mood(2158, "straining", move=3)
    a.pose(2163, {"arm.R": (40, 110, 0), "elbow.R": 10, "grip.R": 1.0, "thumb.R": 1.0, "arm.L": (10, 40, 0), "ear.L": (0, 85, 0), "ear.R": (0, 70, 0), "head": (20, 0, 0)}, move=2, style="snap", overlap=0)
    # f2170 one ear, f2177 a thumb
    a.tweak(2163, {"tail": (-40, 0, 0), "hat": (-80, 0, 0), "head": (6, 0, 14), "torso": (0, 0, 26), "shoulder.R": (0, 40)}, move=1, overlap=0)           # the hat has slipped back, he hangs a little crooked: one ear is the highest thing
    a.tweak(2182, {"hat": (-14, 8, 0), "torso": (-14, 0, -8), "shoulder.R": (0, 0)}, move=4, overlap=0)                   # the hat stays slipped (03): he has been through a lot
    a.paw("R", 2163, (0.40, 0.25, -0.05), "chest", move=1)
    # the thumb stands beside the ear, so that both belong to one buried cat, with its sleeve, or it reads as a flower pot, and before the dark blue trees between the houses: a white paw on snow is not seen (00).
    # It swings aside when his head comes up
    out = lambda f: float(np.interp(f, [2177, 2178, 2179, 2180], [0.0, 0.30, 0.9, 1.0]))
    thumb = lambda f: D + np.array((-0.09 - 0.35 * out(f), -0.06, 0.44 - 0.17 * out(f)))
    a.paw("R", 2176, lambda f: tuple(thumb(f)), "world", move=2, style=dict(mo.STYLES["snap"], over=0.2))
    a.thumb_up("R", 2168, 2182, point=(0.2, -1.0, 0.0))
    twitch = lambda f: math.radians(3 - 34 * float(hk.pulse(np.array(f), 2173, 1, 2)))
    a.pull("ear.R", 2167, 2180, lambda f, j: D + np.array((math.sin(twitch(f)), 0.0, math.cos(twitch(f)))) * 12.0, blend=1.5, firm=0.9)      # it stands upright and twitches once
    periscope(a, "R", thumb, np.interp(F, [2174, 2175, 2176, 2177, 2180, 2182], [0.0, 0.55, 0.95, 1.0, 1.0, 0.0]))      # the arm is too short for that: the sleeve grows under the snow
    a.stretch("ear.R", 2168, 2180, 2.3, blend=2)                                 # a little longer than it is: from here it has to be read as an ear
    a.pull("scarf_a", 2175, 2196, lambda f, j: D + (0.45, -0.9, -0.30), blend=2, firm=0.85)      # he shoots up, the scarf stays down on the snow: it flew over his mouth
    a.pull("scarf_b", 2175, 2196, lambda f, j: D + (-0.06, -0.55, -0.90), blend=2, firm=0.85)
    a.pose(2183, POP, move=4, style="pop", overlap=0.5)
    a.paw("R", 2184, (0, 0, 0), "free", move=2)
    a.mood(2181, dict(blink=1.0, cheek_puff=1.0, smile=0.4), move=2)
    a.mood(2184, dict(smile=1.0, grin=0.6, brow_up=1.0, wide=0.3, mouth_open=0.4), move=3)
    a.add("head", lambda f: (0, 0, 0) if f < 2182 else (0, 16 * math.sin((f - 2182) * 1.9) * math.exp(-(f - 2182) / 3.0), 0))
    # f2186 Pip on his head, then all of them
    a.pose(2189, mo.plus(PILED, {"body": (0, 0, -0.01)}), move=3, style="snap")
    a.mood(2187, dict(blink=1.0, smile=0.8, grin=0.8, brow_up=0.5), move=2)
    a.look(2189, (D[0] + 0.1, D[1] - 0.2, D[2] + 1.5), head=0.3, move=4, blink=False)
    for f, d in ((2190, 1), (2193, -1), (2197, 1), (2204, -1)):
        a.add("torso", lambda q, f=f, d=d: (0, 0, 7 * d * math.exp(-(q - f) / 3.0) if q >= f else 0))
    a.mood(2194, "delighted", move=4)
    a.laugh(2193, 2210, every=6, size=0.9)
    # eyes
    ahead = lambda f: tuple(hp.at(min(f + 26, 2161), "SH110").pos + (0, 0, 0.4))
    a.look(a.f0, ahead, head=0.15)
    cam = scene.camera
    lens = (lambda f: tuple(anim.object_matrix(cam, f).translation)) if cam is not None else (lambda f: (0, -20, 3))
    a.look(2052, lens, head=0.35, move=3, blink=False)                              # rolling over he glances at us. If he goes on looking ahead, the eyes roll out of sight and only the white is left
    a.look(2072, (0, 0, 40), head=0.1, move=6, blink=False)
    a.look(2082, ahead, head=0.3, move=5, blink=False)
    a.look(2118, tuple(np.array(W.garland_point(1.0)) + (0, -1, 0.3)), head=0.3, move=4, blink=False)
    a.look(2130, (7.5, -20, 6), head=0.2, move=5, blink=False)
    a.look(2149, tuple(D + (0, 0, 0.6)), head=0.3, move=4, blink=False)
    a.look(2180, (D[0] - 0.4, D[1] - 6, 1.3), head=0.4, move=3, blink=False)
    hk.lantern_tail(a, objs, damp=0.4, swing=0.4)
    a.breathe([(a.f0, 60, 0.6), (2160, 10, 0.0), (2183, 40, 1.6)])
    a.alive(energy=0.4, blinks=False, shift=0)
    for f in (2035, 2071, 2100):
        a.blink(f)
    a.finish()
    hero_weather.fur_weather(a)
    fur_mess.tousle(a, ((2164, 0.0), (2168, 1.0)))                               # combed when he dives in, tousled when he comes up (03)
    allow.add("foot_below", 2155, 2208, "he is in the snowdrift")
    allow.add("foot_float", 2161, 2208, "he stands in the snowdrift, his feet are 0.6 m under its top")
    hk.cue(2017, "slide_garland", None, 0.7, until=2129)
    hk.cue(2030, "cat_whoop", None, 0.6)
    hk.cue(2056, "body_roll", None, 0.5)
    hk.cue(2085, "paws_on_garland", None, 0.5)
    hk.cue(2090, "cat_laugh", None, 0.5)
    hk.cue(2121, "uh_oh", None, 0.4)
    hk.cue(2129, "kicker", None, 0.8)
    hk.cue(2131, "cat_whoop", None, 0.9)
    hk.cue(2153, "gasp_cat", None, 0.6)
    hk.cue(2161, "snow_impact", tuple(D), 1.0)
    hk.cue(2161, "land", tuple(D), 1.0)
    hk.cue(2170, "ear_pop", tuple(D), 0.4)
    hk.cue(2177, "thumb_pop", tuple(D), 0.5)
    hk.cue(2181, "snow_burst", tuple(D), 0.7)
    hk.cue(2193, "cat_laugh", tuple(D), 0.8)


def periscope(a, s, to, w):
    """The whole forearm with cuff and paw goes up to `to`(frame) by w (0 to 1 for every frame), only the sleeve above the elbow grows: that part is under the snow. a.stretch() moves the paw out of the cuff."""
    springs, L = a._springs, np.linalg.inv(a.B[f"forearm.{s}"]["L"][:3, :3])

    def both():
        springs()
        M, W = a.W[f"upper_arm.{s}"][:, :3, :3], a.W[f"hand.{s}"][:, :3, 3]
        M = M / np.linalg.norm(M, axis=1, keepdims=True)
        d = (np.array([to(f) for f in a.F]) - W) * w[:, None]
        a.bone_loc[f"forearm.{s}"] = np.einsum("ij,nj->ni", L, np.einsum("nji,nj->ni", M, d))
    a._springs = both
