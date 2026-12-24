"""02 (08 until 22 Dec, 20:06). SH060 light. The lamps follow the darkness by themselves (dark front f1201 to 1264), and with it the night takes over: moon blue on the snow, teal low from the left, violet in the shadows, a cold white
edge on the crowd, teal depth in the street. One flame on two faces, brighter there than on the stones (00). Until f1226 nothing here differs from 08's light. Levels are brightness on white (lib/dp_light.py)."""
import math

import bpy
import numpy as np

from lib import dark_act as D, dp, dp_light as L, hero_path as hp, stage


def apply(shot, scene, objs):
    # 03: his pupil is a flat disc and mirrors a lamp as a whole: f1250 to 1254 the small moon for his eyes (eye_flame) fills one of them. Matt, like the pupils of all the others; the catchlights are other materials and stay
    next(n for n in bpy.data.materials["CHR_marmalade_pupil"].node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Roughness"].default_value = 0.9
    a, b = shot.first, shot.last
    F = np.arange(a, b + 1)
    dark = dp.ramp(F, 1226, 1250)
    r = L.Rig(shot, scene, objs)
    r.base(moon=1.2, reach=80.0, lift=0)
    # ---- the night: we look south, so left in the picture is east (+X)
    r.sky_fill(1.0, 0.09, 0.03, 0.0, 0.05, 0.11, colours=("#7A4CFF", "#3FD8D0", "#4CC8E8", "#7A6CFF", "#A24CFF"), fade=dark)
    r.lamp("teal", "SUN", "#28D8C4", 0.34 * math.pi * dark, at=(100, -25, 22), to=(0, 0, 0), angle=22, glossy=False)                         # low over the snow
    for i, (y, colour, k) in enumerate(((-34, "#38C8D8", 0.16), (-54, "#30D0C8", 0.20), (-76, "#6C7CFF", 0.22))):                         # the street stays deep, but one sees how far it goes
        r.lamp(f"street{i}", "POINT", colour, k * 4 * math.pi ** 2 * 7.0 ** 2 * dark, at=(0, y, 6.0), size=2.0, glossy=False)
    crowd = [i for i in objs if i in stage.SQUARE_SPOTS and i != "CHR_pip"]
    if crowd:
        r.lamp("crowdedge", "AREA", "#DCE8FF", 1.3 * math.pi ** 2 * 26.0 ** 2 * dark, at=(-3.0, -35.0, 13.5), to=(0.5, -12.0, 0.8), size=3.0, only=crowd, glossy=False)
    # ---- the flame
    D.lantern(r, 4.5 * dark)
    pip = np.array([stage.SQUARE_SPOTS["CHR_pip"] + (0.36,)] * shot.length, float)
    D.person(r, "CHR_marmalade", hp.track("head", a, b, 5), flame=0.62 * dark, low=0.34 * dark, left=0.4 * dark, right=1.1 * dark, top=0.8 * dark, front=0.08 * dark)
    D.scarf(r, hp.track("head", a, b, 5), 0.36 * dark)             # it was flat pink beside the lantern (00, f1274)
    D.spare(r)                                                     # no violet on the white of his nose
    # a small cool moon in both eyes while he looks up (00): the catchlight of the model slips under his upper lid there. Only his eyes mirror it; out during the blink at f1277. More than 40 greys the pupil (build/tmp02/eyemoon.jpg)
    eyes, up = hp.track("eyes", a, b, 3), np.array((0.09, 0.34, 0.94))
    D.eye_flame(r, eyes + up * 1.6, eyes, 40 * D.keys(F, (1244, 0.0), (1250, 1.0), (1275, 1.0), (1278, 0.0)), size=(0.42, 0.42), colour="#CFE0FF")
    D.person(r, "CHR_pip", pip, flame=0.62 * dark, low=0.18 * dark, left=0.8 * dark, right=0.4 * dark, top=0.7 * dark, front=0.07 * dark)
