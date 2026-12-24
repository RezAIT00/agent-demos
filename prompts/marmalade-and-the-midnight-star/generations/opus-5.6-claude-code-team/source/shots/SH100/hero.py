"""09. SH100, f1825-2016: ignition. The wave takes him off his feet: he hangs on to the bough with one paw like a flag, eyes shut; opens one; laughs. When it lets go he stands at the top of the world with his arms wide."""
import math

import numpy as np

from core import anim, world as W
from lib import hero_kit as hk, hero_path as hp, hero_weather, motion as mo

FLAG = {"body": (0, 0, 0), "hips": (-10, 0, 4), "torso": (-14, 0, -4), "neck": (-8, 0, 0), "head": (-16, 0, 0), "legs": (-14, 6, 0), "knees": 14, "ankles": -48, "ears": (-46, 10, 0), "tail": (-50, 0, 0), "elbow.L": 30, "arm.L": (150, 10, 0), "grip.L": 1.0}
LAUGH = {"body": (0, 0, 0), "hips": (-14, 0, -4), "torso": (-20, 0, 6), "neck": (-8, 0, 0), "head": (-20, 0, 6), "leg.L": (-24, 10, 0), "knee.L": 40, "leg.R": (10, 12, 0), "knee.R": 30, "ankles": -40, "ears": (-34, 8, 0), "tail": (-40, 0, 0), "elbow.L": 16, "arm.L": (150, 10, 0),
         "grip.L": 1.0}
WIDE = {"body": (0, 0.012, 0.012), "hips": (-6, 0, 5), "torso": (-16, 0, -6), "neck": (0, 0, 0), "head": (-10, 0, 5), "arm.L": (6, 84, 0), "elbow.L": 12, "arm.R": (6, 72, 0), "elbow.R": 26, "grips": 0.0, "ears": (8, -2, 0), "tail": (34, 0, 6)}
HOME = {"body": (0.02, 0.0, 0.0), "hips": (-3, 5, 6), "torso": (-9, 0, -8), "head": (-2, 0, 7), "arm.L": (-22, 14, 22), "elbow.L": 100, "wrist.L": (22, 0, 0), "grip.L": 0.6, "arm.R": (16, -8, 0), "elbow.R": 70, "ears": (6, 0, 0), "tail": (26, 12, 6)}


def apply(shot, scene, objs):
    a = hk.actor(shot, objs)
    F = a.F
    a.has_ground = False
    hk.hide(shot, objs, "PRP_pole")
    N = np.array(W.nest(), float)
    grip = (N[0] - 0.42, 0.06, N[2] + 0.07)                                    # the rim of the nest on the star's side
    # he faces the star (-X)
    # (the wave blows from the star, he holds the rim: head and paw stay, everything behind them streams away from it)
    blow = hk.keyed([(1790, 0.0, 1), (1831, 92.0, 6), (1852, 80.0, 12), (1863, 10.0, 10), (1867, 0.0, 5)], "soft")
    tip = np.array([blow(f) for f in F])
    k = np.clip(tip / 92.0, 0, 1)
    flap = np.sin(F * 2 * math.pi / 6.5) * 5 * k + np.sin(F * 2 * math.pi / 15.0 + 1) * 5 * k
    a.tilt[:, 0] += tip + flap
    a.tilt[:, 1] += 6 * k * np.sin(F * 2 * math.pi / 11.0)
    a.base[:, 0] += 1.12 * k
    a.base[:, 2] += 0.34 * k + 0.05 * k * np.sin(F * 2 * math.pi / 13.0)
    a.air("LR", 1826, 1866, 3)
    a.pose(a.f0, {"body": (0, 0.0, -0.01), "hips": (-2, 0, 0), "torso": (-10, 0, 0), "head": (-2, 0, 0), "arm.L": (30, 30, 0), "elbow.L": 60, "tail": (30, 0, 0), "ears": (12, -6, 0)})
    a.mood(a.f0, dict(wide=1.0, brow_up=1.0, mouth_o=0.55, mouth_open=0.6, smile=0.25, pupil_small=0.85))      # awe that is open from the side too: the small round hole of "startled" read as a black nose (03, 00)
    a.look(a.f0, (0, 0, 25.5), head=0.2)
    a.pose(1829, FLAG, move=4, style="snap", overlap=0.4)
    a.paw("L", 1828, grip, "world", move=3, style="snap")
    a.tweak(1828, {"grip.L": 1.0}, move=2, overlap=0)
    a.mood(1828, "straining", move=2)
    wave = lambda s, p, n: np.stack([n * np.sin(F * 2 * math.pi / p + s), 0.5 * n * np.sin(F * 2 * math.pi / (p * 1.3) + s), 0 * F], 1) * k[:, None]
    for i, (b, p, n) in enumerate((("leg.L", 7.0, 13), ("leg.R", 7.7, 13), ("knee.L", 6.1, 12), ("knee.R", 6.7, 12), ("tail", 6.0, 9), ("tail_tip", 5.2, 14))):
        a.add(b, wave(i, p, n))
    a.wind(1826, 1866, (9.0, 0, 1.5), gust=0.5, fade=3)
    # f1838 one eye. f1841 a blink: is that true? f1843 it is, and he laughs into the storm, more and more until f1856 (00, 20:22: while he is still large enough for us to see it)
    cam = scene.camera
    lens = (lambda f: np.asarray(anim.object_matrix(cam, f).translation, float)) if cam is not None else (lambda f: np.array((0.0, -30.0, 30.0)))
    unit = lambda v: v / max(1e-6, float(np.linalg.norm(v)))

    def star_and_us(f):
        """Between the star and the lens: he laughs at the light, and we see it."""
        p = a.base[a.i(f)] + (0, 0, 0.6)
        return tuple(p + 6.0 * unit(unit(np.array((0.0, 0.0, 25.5)) - p) + 1.1 * unit(lens(f) - p)))
    a.mood(1838, {"blink.L": 0.1, "blink.R": 0.95, "brow_up.L": 0.8, "squint.R": 0.5, "brow_down.R": 0.3, "mouth_o": 0.25, "wide.L": 0.2}, move=2)
    a.look(1839, star_and_us, head=0.35, move=5, blink=False)
    a.blink(1841, down=2, up=2)
    a.mood(1844, dict(wide=0.6, brow_up=1.0, smile=0.9, mouth_open=0.6, pupil_big=0.5), move=2.5)
    a.look(1843, star_and_us, head=0.8, move=4, blink=False)
    a.mood(1850, dict(smile=1.0, brow_up=0.8, wide=0.3, mouth_open=0.8, pupil_big=0.6), move=5)
    a.mood(1857, dict(smile=1.0, brow_up=0.9, wide=0.2, mouth_open=0.95, pupil_big=0.6), move=6)
    a.pose(1848, mo.plus(LAUGH, {}), move=6, style="soft", keep=("grip.L",))
    a.pose(1857, mo.plus(LAUGH, {"torso": (-8, 0, 0), "head": (-6, 0, 0), "leg.R": (14, 6, 0), "leg.L": (-10, 6, 0)}), move=8, style="soft", keep=("grip.L",))
    a.add("torso", lambda f: (0, -32 * float(mo.smooth((f - 1843) / 6) * (1 - mo.smooth((f - 1860) / 8))), 0))      # the chest opens, so that the free arm can go up
    a.laugh(1844, 1856, every=6, size=0.8)
    a.laugh(1856, 1872, every=6, size=1.3)
    # and the line of the body laughs with him when he is small: the free paw throws the lantern up, the tail stands up in a hook
    a.paw("R", 1838, (0.62, 0.62, -0.10), "chest", move=6, style="soft")          # away from his mouth
    a.paw("R", 1849, (0.50, -0.82, -0.34), "chest", move=7, style="pop")            # up in the picture: he still lies in the wind
    a.paw("R", 1861, (0.60, -0.25, 0.75), "chest", move=9, style="soft")            # and up again when he hangs upright
    up = np.radians((40, 62, 84, 100, 112, 120))
    a.pull("tail", 1846, 1868, lambda f, j: a.base[a.i(f)] + 12.0 * np.array((math.cos(up[min(j, 5)]), 0.0, math.sin(up[min(j, 5)]))), blend=7, firm=0.4)
    # it lets go of him
    for s in "LR":
        a._rooted(s)
        a._land(s, 1866 + (2 if s == "R" else 0), a.spot(s, 1868), -90 + mo.SIDE[s] * 10, move=8, lift=0.03, peel=20, strike=2)
    a.paw("L", 1867, (0, 0, 0), "free", move=5)
    a.pose(1870, {"body": (0, 0, -0.06), "hips": (18, 0, 0), "torso": (14, 0, 0), "head": (-10, 0, 0), "arms": (10, 40, 0), "elbows": 40, "tail": (20, 0, 4)}, move=5, style="soft")
    # out to the world: he turns to the valley (hero_path f1866-1880) and opens
    for f, s in ((1874, "R"), (1880, "L"), (1886, "R"), (1889, "L")):
        a.step(s, f, (0.0, 0.0), move=5, lift=0.03)
    a.look(1872, (6, -60, 2), head=0.5, move=8)
    a.pose(1884, WIDE, move=9, style="pop")
    a.mood(1882, dict(smile=1.0, mouth_open=0.7, brow_up=0.8, wide=0.3, pupil_big=0.5), move=6)
    a.laugh(1888, 1904, every=8, size=0.6)
    # f1896 the light has reached the square: they all shout. He hears it
    a.tweak(1901, {"ears": (16, -8, 0), "head": (6, 0, 4)}, move=5)
    a.look(1899, (3, -13, 0.5), head=0.5, move=8)
    a.pose(1926, HOME, move=16, style="soft")
    a.mood(1922, "content", move=12, style="soft")
    a.look(1934, (0, -300, 40), head=0.45, move=16)
    hk.lantern_paw(a, objs, swing=1.4, damp=0.2)
    a.paw("R", 1829, (0.30, 0.86, 0.10), "chest", move=4, style="snap")
    a.paw("R", 1872, hk.CARRY, "chest", move=7)
    a.paw("R", 1884, (0.92, 0.12, 0.26), "chest", move=9, style="pop")
    a.paw("R", 1926, hk.CARRY, "chest", move=16, style="soft")
    a.breathe([(a.f0, 8, 0.1), (1830, 20, 0.2), (1843, 40, 1.0), (1884, 26, 1.8), (1930, 14, 1.2)])
    a.alive(energy=0.6, blinks=True, shift=0.4, first=1905)
    a.finish()
    hero_weather.fur_weather(a)
    hk.cue(1828, "wind_hit", N, 1.0)
    hk.cue(1829, "cloth_flap", N, 0.8, until=1864)
    hk.cue(1844, "cat_laugh", N, 0.7, until=1872)
    hk.cue(1866, "land", N, 0.4)
    hk.cue(1884, "breath_awe", N, 0.4)
    hk.breath(a, (1886, 1912, 1946), 0.4)
