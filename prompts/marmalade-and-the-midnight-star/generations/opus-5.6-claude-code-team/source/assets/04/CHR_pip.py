"""Pip, mouse child, 0.45 m. The heart of the film: ears as large as the head, huge eyes, mustard mittens, a bobble hat that is too big."""
import math

import numpy as np

import critter as c
import critter_geo as g
import wardrobe as w
from critter_geo import A, smoothstep

ASSET_ID, HEIGHT = "CHR_pip", 0.45
FUR, LIGHT, PINK = "#98A0C0", "#F6EFEC", "#FF8FA6"
HAT, MITT, KNIT, SNOW, RASP, SKY = "#1F6CF0", "#FFB81F", "#FBF8F2", "#FBF8F2", "#D4186A", "#2E8FF0"
PROPS = {"species": "mouse", "head": 0.470, "head_w": 0.240, "head_d": 0.215, "ear": 0.40, "ear_x": 0.190, "ear_spread": 58, "eye_x": 0.103, "eye_r": 0.091, "eye_h": 0.445,
         "shoulder": 0.088, "arm": 0.255, "hand": 0.125, "foot": 0.185, "hip": 0.066, "tail": 0.95, "hat": 0.33, "tail_lift": -4, "tail_curl": 15}


def adjust(L):
    h = HEIGHT
    for s, x in (("L", 1), ("R", -1)):                              # ears sit on the sides, under the hat
        d = c.Vector((x * 0.022 * h, 0.030 * h, -0.045 * h))
        for b in ("ear_01", "ear_02"):
            L[f"{b}.{s}"] = tuple(v + d for v in L[f"{b}.{s}"])
    p, ln = L["hat_01"][0], 0.135 * h                               # a heavy bobble pulls the long hat over to his right
    for i, (lean, turn) in enumerate(((12, -20), (58, -28), (112, -36)), 1):
        a, b = math.radians(lean), math.radians(turn)
        q = p + c.Vector((-math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a))) * ln
        L[f"hat_{i:02d}"] = (p, q)
        p = q


def build(quality):
    h = HEIGHT
    U = lambda *v: A(*v) * h
    cr = c.Critter(ASSET_ID, quality, h, PROPS, adjust=adjust)
    cr.pattern = ("nordic", KNIT, RASP, SKY)
    L = cr.L
    sp = c.spine(cr)

    # ---- body: a big jumper on a tiny pear
    body = cr.clay()
    body.tube("torso", [U(0, 0.004, 0.185), U(0, 0, 0.30), U(0, 0, 0.42), U(0, 0, 0.51)], A(0.142, 0.138, 0.108, 0.072) * h, sp, 0, "jumper")
    body.ell("belly", U(0, -0.012, 0.245), U(0.150, 0.140, 0.120), {"hips": 0.45, "spine_01": 0.55}, 0.05 * h, "jumper")
    c.arms(cr, body, (0.050, 0.052, 0.058, 0.060), "jumper", 0.045)
    c.legs(cr, body, (0.066, 0.056, 0.050), "legs", 0.03)
    cr.solid(body, {"jumper": ("knit", KNIT), "legs": ("fur", FUR)}, retag=lambda X, t: np.where(X[:, 2] < 0.138 * h, "legs", t))
    w.hoop(cr, body.pick(["jumper"]), U(0, 0.002, 0.135), RASP, 0.020 * h, 0.012 * h, 0.004 * h, ribs=26, W=None)
    c.hand(cr, MITT, mitten=True, fat=1.12, cuff=c.shade(MITT, 0.90), kind="knit")
    c.foot(cr, FUR, wide=0.235, high=0.85, toes=3, toe_color=PINK)
    c.tail(cr, A(0.024, 0.018, 0.014, 0.011, 0.008) * h, PINK, kind="skin")

    # ---- head
    hc = A(L["head_centre"])
    head = cr.clay()
    head.ell("skull", hc + U(0, 0.008, 0.012), U(0.238, 0.212, 0.222), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"cheek{x}", hc + U(x * 0.112, -0.085, -0.110), U(0.132, 0.112, 0.098), "head", 0.10 * h, "head")
    head.ell("muzzle", hc + U(0, -0.205, -0.106), U(0.066, 0.080, 0.050), "head", 0.060 * h, "head")
    mz = hc[2] - 0.140 * h
    H = c.Head(cr, head, hc + U(0, -0.02, -0.06), mz, 0.058 * h, curl=0.28, jaw=1.25)
    H.mouth_shapes(cheeks=0.7)
    H.mouth_inside(teeth="#FFF9EC", teeth_h=0.40, teeth_w=0.30)
    H.eyes(iris="#A25E24", lids={"open": ((46, 54, 41), (-36, -46, -40))}, lid=FUR, size=0.92, socket=0.5, pupil=0.56, gaze_light=2.4, yaw=9, glint=0.17, rim_w=1.15, lash=0.13)
    H.brows(c.shade(FUR, 0.50), high=1.28, wide=0.70, thick=0.10, arch=0.24, inner=-0.62, tilt=-0.26, move=0.65)      # raised brows went through the brim of the cap
    H.nose(hc[2] - 0.092 * h, U(0.026, 0.020, 0.019), PINK)
    H.whiskers("#F4F0EC", 0.17 * h, mz + 0.028 * h, x=0.95)

    def tint(P, N):
        q = (P - hc) / h
        m = np.maximum(smoothstep(0.170, 0.085, np.linalg.norm((q - A(0, -0.21, -0.125)) / A(1.25, 1.2, 0.95), axis=1)), 0)
        ax = np.abs(q[:, 0])
        blush = np.exp(-(((ax - 0.155) / 0.050) ** 2 + ((q[:, 2] + 0.115) / 0.036) ** 2)) * (q[:, 1] < 0)
        C = c.mixc(FUR, LIGHT, m)
        return C + (c.lin("#F29A9A") - C) * (0.42 * blush)[:, None]
    cr.coat.update(face=0.034, skull=0.050, cheek=0.066, lay=0.56)               # short but soft: at 0.017 it was felt beside Marmalade (00, 22 Dec)
    H.finish(tint, "fur", FUR, lips="#8A4A50")
    for s in "L":
        e0, e2 = A(L["ear_01.L"][0]), A(L["ear_02.L"][1])
        d = e2 - e0
        c.round_ear(cr, e0 - 0.10 * d, e2, 0.200 * h, cr.line("ear_01.L", "ear_02.L"), FUR, PINK, face=(0.22, -1, 0.0))
    before = len(cr.body.V)
    w.knit_hat(cr, head, HAT, SNOW, hc[2] + 0.150 * h, tilt=-12, back=0.015, tall=1.0, band=0.034, puff=1.3, pom=SNOW, pom_r=0.078, ribs=24, wide=0.95, cone=0.50)

    w.hat_down(cr, before, head, hc[2] + 0.150 * h, hc[2] + 0.250 * h)

    for s, x in (("L", 1), ("R", -1)):                              # a tear is born on the lower lid
        E = A(L[f"eye.{s}"][0])
        er = L["eye_radius"]
        cr.attach(f"ATT_tear.{s}", "head", E + A(x * 0.10, -0.86, -0.66) * er)
    return cr.finish()
