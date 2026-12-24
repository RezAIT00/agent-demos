"""09. SH150B, f3073-3216, natural scale: at home. A big soft shape behind the glass comes closer, leans in, one enormous eye looks at the little valley (f3130). Then he looks past the globe, at us (f3153). Wink on f3169."""
import math

import numpy as np

from core import allow, anim, world as W
from lib import hero_kit as hk, hero_path as hp, motion as mo

G = np.array(W.GLOBE_CENTRE, float)
LEAN = 0.155
STOOL = 0.07          # he stands on something 7 cm high, far below the picture: without it eyes and wink sink out of the frame


def apply(shot, scene, objs):
    a = hk.actor(shot, objs)
    a.base[:, 2] += STOOL
    floor = W.SILL_FLOOR_Z + STOOL
    a.ground = lambda x, y: np.full(np.shape(x), floor) if np.ndim(x) else floor
    F = a.F
    cam = scene.camera
    lens = (lambda f: tuple(anim.object_matrix(cam, f).translation)) if cam is not None else (lambda f: (0, -0.7, 0.25))
    for s in "LR":
        a.contacts[s] = []
    a.walk(shot.first, 3124, None, "walk", cycle=24, start="moving", end="stand", arms=0.6)
    # out of the picture until about f3086 (gate A), then the face looms in first: he comes bent forward, already looking at the globe
    a.pose(a.f0, {"body": (0, 0.03, -0.15), "hips": (10, 0, 0), "torso": (16, 0, -6), "neck": (0, 0, 0), "head": (-16, 0, -8), "tail": (22, 0, 5), "ears": (8, -4, 0)})
    a.pose(3114, {"body": (0, 0.02, -0.06), "hips": (4, 0, 0), "torso": (8, 0, 2), "head": (-8, 0, 6), "tail": (22, 0, 5), "ears": (6, -4, 0)}, move=14, style="soft")
    a.mood(a.f0, dict(smile=0.3, brow_up=0.3, pupil_big=0.5))
    a.look(a.f0, tuple(G + (0, -0.30, -0.06)), head=0.45)                                                # a little nearer to us than the globe, or the eyes cross
    a.tweak(3105, {"ear.L": (12, -8, 0), "ear.R": (4, 6, 0)}, move=6)
    a.face(3104, wide=0.3, brow_up=0.6, move=6)
    # paws on the edge of the sill, nose almost on the glass
    edge = 0.345
    a.paw("L", 3121, (0.03 + 0.372, edge - 0.01, 0.030), "world", move=8, style="pop", swivel=30)
    a.paw("R", 3125, (0.03 - 0.325, edge - 0.01, 0.030), "world", move=8, style="pop", swivel=20)
    a.tweak(3125, {"grips": 0.35, "wrists": (-30, 0, 0)}, move=5)
    a.pose(3130, {"body": (0, 0.045, 0.010), "hips": (8, 0, 0), "torso": (12, 0, 3), "neck": (0, 0, 0), "head": (-10, 0, -5), "tail": (30, 10, 8), "ears": (12, -6, 0), "wrists": (-30, 0, 0), "grips": 0.35}, move=9, style="soft")
    a.mood(3130, dict(wide=0.9, brow_up=1.0, mouth_o=0.45, pupil_big=0.9), move=7, style="soft")
    # the eyes follow the little train round, very small. The point lies a little nearer to us and lower than the globe: so near the eyes would cross, and the lids would sit on the iris
    a.look(3134, lambda f: tuple(G + (0.05 * math.cos((f - 3134) / 9.0), -0.30, -0.15)), head=0.05, move=5, blink=False)
    a.face(3141, smile=0.10, mouth_o=0.40, brow_sad=0.55, wide=1.0, move=8, style="soft")                       # amazed: lids off the iris, their inner ends up. More smile or more brow_sad lowers the upper lid and he glowers
    # f3153 somebody is watching. You
    a.tweak(3151, {"ear.R": (10, -8, 0)}, move=2, style="snap", overlap=0)
    a.look(3153, lens, head=0.45, move=7, blink=True)
    # he leans out from behind the glass, to his left (right in the picture): one eye past the globe, the other one still huge inside it
    a.pose(3161, {"body": (LEAN, 0.030, 0.018), "hips": (4, 0, 6), "torso": (4, 0, -6), "neck": (0, 0, 0), "head": (-4, 0, -10), "tail": (30, -12, 8), "ears": (8, 0, 0), "wrists": (-30, 0, 0), "grips": 0.35}, move=8, style="soft")
    a.paw("L", 3158, (0.585, edge + 0.02, 0.030), "world", move=7, style="soft", swivel=20)                 # the paw makes room for the head
    a.mood(3160, dict(wide=0.2, brow_up=0.6, smile=0.35, pupil_big=0.6), move=6, style="soft")
    # f3169 our secret. Wind-up f3163-3166: chin up, the other way, both eyes open wide; then the corner of the mouth goes first, the cheek rises a little and the lid comes down to meet it
    a.tweak(3165, {"head": (-8, 0, -5), "ear.L": (12, 4, 0), "ear.R": (10, 0, 0)}, move=4, style="soft", overlap=0.2)
    a.face(3165, {"wide.L": 0.75, "wide.R": 0.45, "brow_up.L": 1.0, "brow_up.R": 0.85, "smile": 0.25, "pupil_big": 0.8}, move=4, style="soft")
    a.face(3167, {"smile.L": 0.55, "smile.R": 0.35}, move=3)
    # the wink is its dark line, a happy arc. Only the smile lifts the cheek (no squint, no puff: in fur that is a slab over the eye), the upper lid comes down to it, and 6 % stay open so that the edge of the lid shows
    a.face(3169, {"blink.L": 0.94, "wide.L": 0.0, "brow_up.L": 0.6, "brow_up.R": 1.0, "wide.R": 0.2}, move=3, style="soft")
    a.tweak(3170, {"head": (-2, 0, -14), "ear.L": (-16, 18, 0), "ear.R": (4, 0, 0)}, move=5, style="pop", overlap=0.3)
    a.mood(3182, dict(smile=0.9, squint=0.10, brow_up=0.55, brow_sad=0.25, pupil_big=0.85), move=7, style="soft")
    a.tweak(3183, {"head": (-3, 0, -7), "ear.L": (6, 0, 0)}, move=9, style="soft")
    a.breathe([(a.f0, 14, 1.0), (3130, 8, 0.3), (3156, 12, 0.8), (3185, 12, 1.4)])
    a.alive(energy=0.4, blinks=False, shift=0.3)
    for f in (3104, 3123, 3198):
        a.blink(f)
    a.finish()
    allow.add("foot_below", shot.first, shot.last, "he stands on the floor of the room, 0.8 m under the windowsill", who="CHR_marmalade")
    hk.steps(a, "footstep_wood", 0.25)
    hk.cue(3121, "paw_on_wood", (0.24, edge, 0), 0.3)
    hk.cue(3125, "paw_on_wood", (-0.16, edge, 0), 0.3)
    hk.cue(3130, "breath_awe", (0, 0.4, 0.1), 0.4)
    hk.cue(3169, "wink", (0, 0.4, 0.1), 0.5)
    hk.cue(3180, "purr", (0, 0.4, 0.1), 0.4, until=3216)
