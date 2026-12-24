"""09. SH010, f385-480: he stands at the end of the street, proud of the evening; a flake lands on his nose (f449) and he does not dare to breathe."""
import math

from core import anim
from lib import flight010, hero_kit as hk, hero_path as hp, motion as mo

STAND = {"body": (0.016, 0.0, -0.008), "hips": (-5, 7, 5), "torso": (-9, -5, -7), "neck": (2, 0, 0), "head": (-4, 5, 5), "arm.L": (-24, 14, 24), "elbow.L": 100, "wrist.L": (22, 0, 0), "grip.L": 0.6, "arm.R": (20, -14, 0), "elbow.R": 70,
         "ears": (5, -3, 0)}
# work: the paw goes out for the pole while the eyes already follow something small
REACH = {"body": (0.020, -0.002, -0.004), "hips": (-3, 6, 5), "torso": (-6, 6, -3), "neck": (0, 0, 0), "head": (-5, 0, 3), "shoulders": (0, 6, 0), "arm.L": (8, 40, 0), "elbow.L": 44, "wrist.L": (-8, 0, 0), "grip.L": 0.25,
         "arm.R": (16, -2, 0), "elbow.R": 64, "ears": (8, -4, 0)}


def apply(shot, scene, objs):
    a = hk.actor(shot, objs)
    a.pose(a.f0, STAND)
    a.mood(a.f0, "content")
    a.look(a.f0, (1.5, -60, 5.0), head=0.4)
    # breathes the evening in, chest out, a look up the street and to the lamps
    a.look(404, (-4.5, -30, 3.0), head=0.5, move=10)
    a.tweak(408, {"torso": (-14, -3, -8), "head": (-8, 8, 7), "body": (0.02, 0.0, 0.0)}, move=12, style="soft")
    a.face(408, smile=0.75, squint=0.25, move=8)
    a.breathe([(a.f0, 17, 1.0), (400, 14, 2.2), (424, 14, 1.0), (446, 9, 0.35), (480, 8, 0.4)])
    # f430: something small comes down
    flake = lambda f: tuple(flight010.flake(min(f, 449))[0]) if f < 449 else tuple(hp.nose(449))
    a.look(429, flake, head=0.55, move=9, blink=False)
    a.mood(432, dict(wide=0.35, brow_up=0.55, smile=0.35, mouth_open=0.12, pupil_big=0.4), move=5)
    a.pose(441, REACH, move=15, style="soft")
    a.pose(449, hk.FLAKE_STILL, move=4, style="snap", overlap=0.3)
    hk.tail_shape(a, [(a.f0, hk.TAIL["easy"], 0.3, 1), (412, hk.TAIL["wide"], 0.3, 22), (432, hk.TAIL["low"], 0.3, 18), (452, hk.TAIL["low_curl"], 0.3, 7, "pop")], lag=1.0,
                  extra=hk.tail_wave(a.F, 48, 1.0) * (1 - 0.35 * mo.smooth((a.F - 446) / 6))[:, None])       # f449 everything stops, the tail only gets smaller
    a.tweak(470, {"ear.R": (12, -10, 0)}, move=2, style="snap", overlap=0)               # an ear cannot keep still
    a.tweak(474, {"ear.R": (10, -6, 0)}, move=3, style="soft", overlap=0)
    a.mood(450, dict(wide=0.75, brow_up=0.85, mouth_o=0.35, pupil_big=0.2), move=3)
    a.add("head", lambda f: (-2.5 * math.exp(-max(0, f - 449) / 3.0) if f >= 449 else 0, 0, 0))
    a.blink(456, hold=1)
    nose = lambda f: tuple(hp.nose(449))
    a.look(458, nose, head=0.0, move=6, blink=False)
    a.mood(466, hk.WONDER, move=7, style="soft")
    hk.lantern_paw(a, objs, at=(-0.06, 0.74, -0.40))                                      # in front of the coat: beside it the tail has its clear start
    a.alive(energy=0.7, blinks=False)
    a.blink(396)
    a.blink(421)
    a.finish()
    pole = objs.get("PRP_pole")
    if pole is not None:
        x, y, z = hp.POLE_STAND
        d = math.radians(4)
        anim.place(pole, (x, y + 0.72 * math.sin(d), z + 0.72 * math.cos(d)), frame=shot.first)
        pole.rotation_euler = (d * -1, 0, 0)
    hk.breath(a, (418, 441), 0.35)
    hk.cue(449, "flake_lands", hp.nose(449), 0.5)
    hk.cue(450, "breath_held", hp.nose(449), 0.3)
    hk.cue(465, "eyes_cross", hp.nose(449), 0.3)
