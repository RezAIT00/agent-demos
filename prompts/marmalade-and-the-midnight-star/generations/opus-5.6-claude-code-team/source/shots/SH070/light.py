"""02 (08 until 22 Dec, 20:06). SH070 light. Blue night, and the lantern alone on two faces, from below: muzzle nearly white, fur orange, a thin blue edge at the dark side. Levels are brightness on white (lib/dp_light.py)."""
import bpy
import numpy as np

from lib import dark_act as D, dp_light as L, hero_path as hp, stage

import pip_eye                                                     # beside this file (04, 23 Dec): his close-up f1354 to 1390


def apply(shot, scene, objs):
    # 03: his pupil is a flat disc and mirrors a lamp as a whole: f1403 to 1405 the flame for his eyes lies over one of them as a brown haze. Matt, like the pupils of all the others; the catchlights are other materials and stay
    next(n for n in bpy.data.materials["CHR_marmalade_pupil"].node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Roughness"].default_value = 0.9
    a, b = shot.first, shot.last
    r = L.Rig(shot, scene, objs)
    r.base(moon=1.0, star=0, tree=0, windows=0, lamps=0, moon_from=(150, 48))
    D.night(r, 1.1)
    D.spare(r)                                                     # the violet lamps not on him: they lay like stains on the white of his eye and beside his muzzle (00, f1409)
    F = np.arange(a, b + 1)
    down = D.keys(F, (1390, 0.0), (1402, 1.0), (1418, 1.0), (1428, 0.0))          # he bends over the flame: more of it on his face, or orange turns brown
    D.lantern(r, 8.8, but=["CHR_pip"])                             # a hand from his hat it burnt a pink patch into the blue wool (10); his own flame below lights him
    D.person(r, "CHR_marmalade", hp.track("head", a, b, 5), flame=0.65 * (1 + 0.35 * down), low=0.30 * (1 + 0.2 * down), left=0.3, right=0.7, top=D.keys(F, (1408, 0.8), (1432, 0.25)), front=0.06 + 0.04 * down)      # at the end he looks up: the lamp from above would paint his forehead grey
    D.scarf(r, hp.track("head", a, b, 5), 0.36)                    # a hand from the flame it was flat coral (f1345), as in SH060
    # the flame in both pupils while he bends over it: found in colours, build/tmp02/eyecol.jpg. Nearer or lower than this his cheek fur hides it from one eye
    D.eye_flame(r, (0.40, -13.85, 0.66), (0.085, -14.262, 0.842), 110 * D.keys(F, (1398, 0.0), (1404, 1.0), (1413, 1.0), (1419, 0.0)), size=(0.11, 0.24))
    pip = np.array([stage.SQUARE_SPOTS["CHR_pip"] + (0.36,)] * shot.length, float)
    D.person(r, "CHR_pip", pip, flame=0.52, low=0.18, left=0.6, right=0.3, top=0.6, front=0.05)
    pip_eye.glow()                                                 # the lantern's glow lay as a brown veil over his black pupils
    pip_eye.tear()                                                 # the tear was a brown spot
