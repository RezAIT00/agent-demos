"""09. SH040, f817-1008: how hard can it be. Three proud pushes, one champion's glide with his eyes shut, then the ice has other plans. Penguin C scoops him up (f949) and he joins the conga
as if he had meant it. Feet ride with the body from f850 on: hero_path moves him, the legs only act."""
import math

import numpy as np

from core import anim
from lib import hero_kit as hk, hero_path as hp, motion as mo, stage

WATCH = {"body": (0.022, 0.01, -0.012), "hips": (-2, 6, 7), "torso": (-6, -4, -10), "head": (0, 4, 7), "arm.R": (-22, 14, 22), "elbow.R": 100, "wrist.R": (22, 0, 0), "grip.R": 0.6, "arm.L": (10, -14, 0), "elbow.L": 66, "tail": (22, 12, 6), "ears": (6, 0, 0)}
READY = {"body": (0.0, 0.0, -0.05), "hips": (18, 0, -4), "torso": (16, 0, 5), "head": (-20, 0, -4), "arm.R": (-34, 10, 0), "elbow.R": 54, "arm.L": (26, 10, 0), "elbow.L": 66, "tail": (10, 0, 4), "ears": (-8, 6, 0)}
PUSH = {"arm.R": (40, 8, 0), "elbow.R": 60, "arm.L": (-10, 26, 0), "elbow.L": 50, "tail": (30, 0, 6), "ears": (-10, 6, 0)}
CHAMPION = {"body": (0.03, 0.02, 0.0), "hips": (30, 0, 4), "torso": (8, -4, -2), "neck": (-5, 0, 0), "head": (-13, 6, 6), "arm.R": (4, 80, 0), "elbow.R": 14, "wrist.R": (-30, 0, 0), "arm.L": (4, 80, 0), "elbow.L": 20, "tail": (46, 0, 10),
            "ears": (-6, 6, 0)}
HUG = {"body": (0.0, -0.02, -0.055), "hips": (10, 0, 0), "torso": (16, 0, 0), "neck": (6, 0, 0), "head": (-6, 0, 4), "shoulders": (18, 20, 0), "arm.R": (46, -34, 0), "elbow.R": 128, "arm.L": (46, -34, 0), "elbow.L": 120, "grips": 0.9, "tail": (-10, 26, 14),
       "ears": (-30, 30, 0)}
SEAT = {"body": (0.0, -0.10, -0.085), "hips": (-20, 0, 0), "torso": (22, 0, 0), "neck": (4, 0, 0), "head": (-6, 0, 0), "shoulders": (8, 2, 0), "arm.R": (52, 46, 0), "elbow.R": 26, "arm.L": (52, 46, 0), "elbow.L": 26, "grips": 0.0, "tail": (60, 0, -4),
        "ears": (14, -8, 0)}
SCOOP = {"body": (0.0, 0.05, 0.02), "hips": (-16, 0, 0), "torso": (-18, 0, 0), "neck": (8, 0, 0), "head": (6, 0, 0), "arm.R": (70, 20, 0), "elbow.R": 30, "arm.L": (40, 70, 0), "elbow.L": 30, "tail": (40, 0, 6), "ears": (20, -6, 0)}
CONGA = {"body": (0.0, 0.03, -0.012), "hips": (6, 0, 0), "torso": (12, 0, 0), "neck": (-6, 0, 0), "head": (-12, 0, 0), "arm.R": (70, -4, 0), "elbow.R": 14, "arm.L": (16, 6, 0), "elbow.L": 76, "tail": (-20, 0, 2), "ears": (0, 4, 0)}


def hang(a, lan):
    """In the windmill the lantern stood out level and showed the lens its glowing floor: a torn yellow patch (00, f912). There, on the glide and in the conga it now hangs,
    leaning a little away from coat and sleeve (`lean` degrees), with a third of its own swing on top. f864-895 and from f995 on it swings as before."""
    if lan is None:
        return
    F, on = a.F, lambda f, n: mo.smooth((a.F - f) / n)
    flat = lambda v, least: v / np.maximum(np.linalg.norm(v, axis=1), least)[:, None]
    w = np.maximum(on(848, 4) * (1 - on(863, 6)), on(896, 4) * (1 - on(987, 8)))[:, None]
    whirl = (on(880, 8) - on(918, 4))[:, None]                                  # 1 in the windmill: there the belly is in the way, else only his own forearm
    lean = np.radians(22 + 18 * (on(880, 8) - on(957, 8)))[:, None]
    E = np.array([anim.evaluate(lan, "rotation_euler", f, 3) for f in F])
    T = np.stack([-E[:, 1], E[:, 0]], 1)                                        # leans towards x, y of the world
    m = np.maximum(np.linalg.norm(T, axis=1), 1e-6)[:, None]
    hips, chest, elbow, paw = (a.W[b][:, :3, 3] for b in ("hips", "chest", "forearm.L", "hand.L"))
    t = np.clip((paw[:, 2] - 0.15 - hips[:, 2]) / np.maximum(chest[:, 2] - hips[:, 2], 0.05), -1.2, 1)[:, None]      # the point of his middle at the height of the lantern
    away = (1.6 * whirl - 0.3) * flat((paw - hips - t * (chest - hips))[:, :2], 0.12) + flat((paw - elbow)[:, :2], 0.08)
    N = 0.35 * np.radians(30) * np.tanh(m / np.radians(30)) * T / m + lean * flat(away, 0.7)
    T = T + w * (mo.gauss(N, 1.0) - T)
    for i, v in ((0, T[:, 1]), (1, -T[:, 0])):
        anim.bake(lan, "rotation_euler", i, a.first, v[a.i(a.first):])


def apply(shot, scene, objs):
    a = hk.actor(shot, objs)
    a.head_yields()                                                            # where a paw holds on, the head squeezes past the arm
    cam = scene.camera
    lens = (lambda f: tuple(anim.object_matrix(cam, f).translation)) if cam is not None else (lambda f: (0.0, -132.4, 0.0))
    F = a.F
    hk.hide(shot, objs, "PRP_pole")
    # ------------------------------------------------ watching
    a.pose(a.f0, WATCH)
    a.mood(a.f0, "content")
    lead = lambda f: tuple(np.asarray(stage.conga(0, f).pos) + (0, 0, 0.5))
    a.look(a.f0, lead, head=0.55)
    a.face(826, {"brow_up.L": 0.9, "smile": 0.5, "squint.R": 0.35}, move=4)
    a.nod(834, count=2, size=9, every=8)
    a.pose(846, READY, move=7, style="heavy")
    a.mood(846, "determined", move=5)
    a.look(842, lambda f: tuple(hp.at(f + 22, "SH040").pos + (0, 0, 0.7)), head=0.5)
    # ------------------------------------------------ three pushes like a champion
    a.ride(850, 1012, 5)
    a.skate(850, 884, [(853, "R"), (863, "L"), (873, "R")], wide=0.15, back=0.22, lift=0.08, lean=9)
    a.pose(856, PUSH, move=5)
    a.pose(866, mo.mirror(PUSH), move=6)
    a.look(862, lens, head=0.75, move=7, blink=False)                           # are you watching?
    a.mood(858, {"smile": 1.0, "grin": 0.5, "brow_up.L": 1.0, "brow_up.R": 0.3, "squint.R": 0.35}, move=5)
    # f881-897 on one leg, nose up, eyes shut
    a.pose(883, CHAMPION, move=8, style="soft")
    a.foot("R", 884, (0.02, -0.30, 0.20), toe=20, heel=70, move=9)
    a.foot("L", 884, (-0.05, 0.03, 0), toe=4, heel=0, move=7)
    a.lean(884, 6, 4, move=8)
    a.mood(885, dict(blink=1.0, smile=0.85, brow_up=0.9, cheek_puff=0.15), move=4)
    # f897 the standing foot has its own idea
    a.foot("L", 899, (0.0, 0.17, 0), toe=2, heel=0, move=5, style="slam")
    a.foot("R", 900, (0.03, -0.12, 0.02), toe=10, heel=20, move=5)
    a.lean(900, -17, 0, move=5, style="snap")
    a.pose(900, {"body": (0, -0.03, -0.02), "hips": (-10, 0, 0), "torso": (-8, 0, 0), "head": (14, 0, 0), "arm.R": (40, 60, 0), "elbow.R": 40, "arm.L": (50, 70, 0), "elbow.L": 30, "grip.R": 0.0, "tail": (60, 0, -6), "ears": (18, -10, 0)}, move=4, style="snap")
    a.mood(899, "startled", move=2)
    a.look(897, lambda f: tuple(hp.at(f, "SH040").pos + 0.5 * np.array((math.sin(math.radians(a.yaw[a.i(f)])), -math.cos(math.radians(a.yaw[a.i(f)])), 0))), head=0.3, move=3, blink=False)
    # f902-928 legs run on the spot, arms windmill the other way, he tips back, forward, back
    for k, (f, v) in enumerate(((905, 13), (911, -20), (917, 16), (923, -12), (929, 3))):
        a.lean(f, v, (-6, 7, -8, 5, 0)[k], move=6, style="soft")
    per = 7.0
    amp = lambda f: float(mo.smooth((f - 901) / 4) * (1 - mo.smooth((f - 922) / 8)))
    for s, ph in (("L", 0.0), ("R", 0.5)):
        def foot(f, s=s, ph=ph):
            u = 2 * math.pi * ((f - 901) / per + ph)
            b, y = a._base_at(f)
            r = math.radians(y)
            sp = 0.035 * mo.smooth((f - 920) / 9)
            x, fw, up = mo.SIDE[s] * (a.hip_x + 0.01 + sp), 0.17 * amp(f) * math.cos(u), max(0.0, 0.10 * amp(f) * math.sin(u))
            return (b[0] + x * math.cos(r) + fw * math.sin(r), b[1] + x * math.sin(r) - fw * math.cos(r), b[2] + up), None, 25 * amp(f) * max(0, -math.cos(u))
        a.foot_track(s, 903, 930, foot, blend=3)
        w = mo.smooth((F - 900) / 3) * (1 - mo.smooth((F - 923) / 6))
        turn = 2 * math.pi * (F - 900) / 9.5 + (0 if s == "L" else 2.2)
        a.add(f"arm.{s}", np.stack([75 * np.sin(turn), 16 + 18 * np.cos(turn), 0 * F], 1) * w[:, None])
    P = lambda f, up, down: hk.pulse(F, f, up, down)
    a.add("arm.L", np.stack([-30 * P(902.5, 2.5, 2) - 20 * P(912, 3, 3),
                             34 * P(904, 2.5, 2.5) + 16 * P(923, 2, 2) + 25 * P(902.5, 2.5, 2) + 20 * P(912, 3, 3) - 22 * P(916.5, 2.5, 2), 0 * F], 1))       # round the cheek on the way up; at f903 and f912, when the paw is lowest, in front of the coat (at f903 the lantern was inside it)
    a.sway("R", lambda f: (0.2 * float(hk.pulse(np.array(f), 928, 4, 3)), 0.25 * float(hk.pulse(np.array(f), 928, 4, 3)), -0.12 * float(hk.pulse(np.array(f), 928, 4, 3))))
    a.mood(910, dict(wide=1.0, brow_up=0.9, brow_sad=0.5, frown=0.7, mouth_open=0.4, pupil_small=0.6), move=5)
    def past_cheek(right):
        """The ends of the scarf fly behind him, past his cheek: at f922 one lay across the open mouth like a red tongue (03)."""
        def at(f, j):
            P = np.asarray(a._base_at(f)[0], float) + (0, 0, 0.75)
            n = np.asarray(lens(f), float) - P
            n = n / np.linalg.norm(n)
            x = np.cross((0.0, 0.0, 1.0), n)
            return P + 12.0 * (right * x / np.linalg.norm(x) - 0.8 * n + np.array((0, 0, 0.05)))
        return at
    a.pull("scarf_a", 906, 927, past_cheek(-0.9), blend=4, firm=0.6)
    a.pull("scarf_b", 906, 927, past_cheek(-0.6), blend=4, firm=0.6)
    # f929 holds on to the only thing there is: his own scarf
    a.look(926, lens, head=0.85, move=6, blink=False)                           # his body has turned away by now, so the face comes back to us: help
    a.pose(929, HUG, move=6, style="snap")
    a.paw("R", 929, (-0.30, 0.70, -0.16), "chest", move=6, swivel=24)
    a.paw("L", 926, (0.30, 0.95, -0.24), "chest", move=4, swivel=10)            # the lantern goes round in front of the coat, not through it
    a.paw("L", 931, (-0.16, 0.80, -0.26), "chest", move=5, swivel=24)
    a.shiver(929, 939, size=1.0, fade=3)
    a.face(923, {"pupil_small": 0.35}, move=2)                                   # his head whips round f924-926: a small pupil is lost in the blur (00, as at f941)
    a.mood(929, dict(blink=0.95, brow_sad=0.9, frown=0.6, nose_scrunch=0.5), move=4)
    for s in "LR":
        a.foot(s, 933, (0.02, 0, 0), toe=-22, heel=0, move=5)
        a.foot(s, 942, (0.02, 0.22, 0.03), toe=6, heel=-30, move=5)
    # f941 sits down on air ... f949 on a penguin
    a.paw("L", 939, (0.36, 0.72, -0.22), "chest", move=4)                       # the paws leave the scarf outwards, not through the chin
    a.paw("R", 939, (0.36, 0.72, -0.16), "chest", move=4)
    a.paw("LR", 943, (0, 0, 0), "free", move=4)
    a.pose(942, SEAT, move=6, style="soft")
    a.lean(943, -12, 0, move=6)
    a.mood(941, dict(wide=1.0, brow_up=1.0, mouth_o=0.55, mouth_open=0.6, smile=0.25), move=3)      # large pupils: in the blur of the pan small ones vanish (00). Awe that is open from the side too: the small round hole of "startled" read as a black nose (03, 00)
    a.pose(949, SCOOP, move=4, style="snap")
    a.lean(950, 5, 0, move=6, style="pop")
    a.add("body", lambda f: (0, 0, 0.045 * math.sin(math.pi * min(1, max(0, (f - 946) / 9)))))
    for s in "LR":
        a.foot(s, 951, (0.0, 0.02, 0), toe=8, heel=0, move=7)
    a.mood(950, dict(wide=1.0, brow_up=1.0, mouth_o=0.6), move=3)
    # ------------------------------------------------ the conga
    a.pose(956, CONGA, move=6, style="pop")
    a.lean(958, 0, 0, move=6)

    def shoulder(f):
        c = stage.conga(1, f)
        r = float(c.yaw)
        return (c.pos[0] - 0.11 * math.cos(r) - 0.12 * math.sin(r), c.pos[1] - 0.11 * math.sin(r) + 0.12 * math.cos(r), c.pos[2] + 0.44)
    a.paw("R", 954, shoulder, "world", move=5)
    def c_and_us(f):
        """Between the penguin in front of him and the lens: who is that? But we keep his face."""
        p, u = a.base[a.i(f)] + (0, 0, 0.7), lambda v: v / max(1e-6, float(np.linalg.norm(v)))
        return tuple(p + 5.0 * u(0.8 * u(np.asarray(stage.conga(1, f).pos) + (0, 0, 0.6) - p) + u(np.asarray(lens(f), float) - p)))
    a.look(952, c_and_us, head=0.8, move=5, blink=False)                        # until then he looks at us, sitting on air. Then: who is that in front of me?
    a.mood(957, dict(wide=0.4, brow_up=0.7, smile=0.2), move=5)
    a.look(960, lens, head=0.9, move=4, blink=False)                                         # exactly as planned
    a.mood(963, {"smile": 1.0, "grin": 0.4, "brow_up.L": 1.0, "brow_up.R": 0.3, "squint.R": 0.35}, move=5)
    a.look(975, lambda f: tuple(np.asarray(stage.conga(0, f + 14).pos) + (0, 0, 0.8)), head=0.6, move=7)
    a.mood(978, "delighted", move=6)
    beat = (F - 945) / 16.0
    w = mo.smooth((F - 953) / 6)
    a.add("body", np.stack([0.010 * np.sin(math.pi * beat), 0 * F, -0.020 * np.abs(np.cos(math.pi * beat)) + 0.006], 1) * w[:, None])
    a.add("hips", np.stack([0 * F, 0 * F, 7 * np.sin(math.pi * beat)], 1) * w[:, None])
    a.add("torso", np.stack([0 * F, 0 * F, -9 * np.sin(math.pi * beat - 0.2)], 1) * w[:, None])
    a.add("arm.L", np.stack([16 * np.sin(math.pi * beat), 16 + 14 * np.sin(math.pi * beat), 0 * F], 1) * w[:, None])
    for f, s in ((961, "L"), (977, "R"), (993, "L")):
        big = 0.7 if f == 961 else 1.0                                      # the first kick is a question
        a.foot(s, f, (0.09, 0.20 * big, 0.13 * big), toe=24, heel=-34, move=5, style="snap")
        a.foot(s, f + 9, (0.0, 0.0, 0.0), toe=8, heel=0, move=6)
        x = mo.SIDE[s]
        a.tweak(f, {"hips": (-6, 0, -9 * x), "torso": (2, 0, 14 * x), "head": (-10, 0, -10 * x)}, move=5, style="snap")
        a.tweak(f + 10, {"hips": (6, 0, 0), "torso": (12, 0, 0), "head": (-12, 0, 0)}, move=7, style="soft")
    # C hangs on his tail from f984
    a.tweak(984, {"tail": (-32, 0, 0), "tail_tip": (6, 0)}, move=4, style="snap", overlap=0)
    a.add("torso", lambda f: (-10 * math.exp(-max(0, f - 985) / 3.5) if f >= 985 else 0, 0, 0))
    a.look(985, lambda f: tuple(np.asarray(stage.conga(3, f).pos) + (0, 0, 0.2)), head=0.6, move=4)
    a.mood(986, dict(wide=0.6, brow_up=0.9, mouth_o=0.4), move=3)
    a.look(995, lambda f: tuple(np.asarray(stage.conga(0, f + 14).pos) + (0, 0, 0.8)), head=0.6, move=7)
    a.mood(996, "grin", move=5)
    hk.lantern_paw(a, objs, "L", at=(0.42, 0.52, -0.50))
    a.paw("L", 846, (0.62, 0.62, -0.18), "chest", move=6)
    a.paw("L", 884, (0.93, 0.16, 0.10), "chest", move=9)
    a.paw("L", 899, (0, 0, 0), "free", move=4)
    a.paw("L", 958, (0.62, 0.35, -0.40), "chest", move=7)
    a.paw("L", 919, (0.55, 0.85, 0.00), "chest", move=5, style="soft", swivel=12)          # out of the windmill: the lantern swung back into the coat and lay on his belly at f922 (08)
    a.breathe([(a.f0, 17, 1.0), (880, 10, 0.6), (900, 60, 1.2), (930, 70, 1.0), (960, 34, 1.2)])
    a.alive(energy=0.6, blinks=False, shift=0)
    for f in (822, 839, 855, 957, 976, 1000):
        a.blink(f)
    a.finish()
    hang(a, objs.get("PRP_handlantern"))
    for f in (853, 863, 873):
        hk.cue(f, "skate_push", None, 0.5)
    hk.cue(883, "hum_proud", None, 0.4, until=896)
    hk.cue(898, "paw_slip", None, 0.7)
    hk.cue(903, "ice_scrabble", None, 0.8, until=926)
    hk.cue(906, "cat_wobble", None, 0.7, until=924)
    hk.cue(929, "cloth_grab", None, 0.5)
    hk.cue(934, "whimper", None, 0.4)
    hk.cue(949, "scoop", None, 0.7)
    for f in (961, 977, 993):
        hk.cue(f, "kick_swish", None, 0.4)
    hk.cue(984, "tail_tug", None, 0.5)
    hk.breath(a, (848, 895, 957, 999), 0.35)
