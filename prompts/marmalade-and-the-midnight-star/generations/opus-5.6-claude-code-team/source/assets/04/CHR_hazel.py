"""Hazel, rabbit baker, 1.15 m plus ears. A pear on long feet, one ear up and one that never stays up, a floury apron, sleeves rolled high, two big front teeth."""
import math

import numpy as np

import critter as c
import critter_geo as g
import wardrobe as w
from critter_geo import A, smoothstep

ASSET_ID, HEIGHT = "CHR_hazel", 1.15
BIG = 1.15                                                               # the head, against the 0.335 of the skeleton: beside Marmalade it was too small
FUR, LIGHT, TAN, PINK = "#F6E6D2", "#FFFBF4", "#B98878", "#FF9FAC"
DRESS, APRON, TEAL = "#F0508C", "#FBFAF8", "#0A9CA6"
PROPS = {"species": "rabbit", "legs": 0.215, "head": 0.335, "head_w": 0.150, "head_d": 0.142, "torso_w": 0.150, "torso_d": 0.135, "shoulder": 0.078, "hip": 0.082, "arm": 0.315, "arm_drop": 50,
         "hand": 0.112, "foot": 0.285, "ankle": 0.050, "ear": 0.46, "ear_x": 0.058, "ear_spread": 9, "eye_x": 0.071, "eye_h": 0.52, "eye_r": 0.057, "tail": 0.09}


def adjust(L):
    h = HEIGHT
    e, m = L["ear_01.R"]                                                 # the right ear stands for a third and then falls over to the side
    ln = 0.23 * h * BIG
    m = e + c.Vector((-0.30, 0.10, 0.95)).normalized() * ln * 0.88
    L["ear_01.R"] = (e, m)
    L["ear_02.R"] = (m, m + c.Vector((-0.72, -0.30, -0.62)).normalized() * ln * 1.12)


def build(quality):
    h = HEIGHT
    U = lambda *v: A(*v) * h
    cr = c.Critter(ASSET_ID, quality, h, PROPS, bend=dict(spine=(0.012 * h, 0.004 * h, -0.004 * h, -0.004 * h, 0.0), head=-0.012 * h), adjust=adjust, grow=BIG)
    cr.pattern = ("dots", DRESS, APRON, APRON)
    L, sp = cr.L, c.spine(cr)

    # ---- pear with a full skirt
    body = cr.clay()
    body.tube("torso", [U(0, 0.010, 0.27), U(0, 0.002, 0.38), U(0, -0.002, 0.50), U(0, -0.002, 0.605), U(0, -0.002, 0.655)], A(0.150, 0.136, 0.100, 0.080, 0.056) * h, sp, 0, "dress")
    body.ell("seat", U(0, 0.022, 0.265), U(0.182, 0.170, 0.125), "hips", 0.07 * h, "dress")
    body.tube("skirt", [U(0, 0.014, 0.250), U(0, 0.014, 0.155)], A(0.172, 0.196) * h, c.SkirtBones(cr, 0.5, 0.255, 0.10), 0.06 * h, "dress")
    body.parts.append(g.Part("hem", lambda X: X[:, 2] - 0.112 * h + 0.006 * h * np.sin(7 * np.arctan2(X[:, 0], -X[:, 1])), None, 0.012 * h, "hem", True))
    c.arms(cr, body, (0.046, 0.052, 0.054), "dress", 0.045, to=0.60)                   # sleeves rolled above the elbow
    skw = c.skirt_weights(cr, body, 0.55, 0.255 * h, 0.10 * h)
    V, Q = cr.solid(body, {"dress": ("cloth", DRESS)})
    limbs = cr.clay()
    c.arms(cr, limbs, (0.030, 0.031, 0.036, 0.031), "arm", 0.02)
    c.legs(cr, limbs, (0.070, 0.050, 0.036), "arm", 0.02, start=0.25)
    cr.solid(limbs, {"arm": ("fur", FUR)})
    for s, x in (("L", 1), ("R", -1)):                                    # the rolls themselves
        a, b = cr.at(f"upper_arm.{s}"), cr.at(f"forearm.{s}")
        d = g.unit(b - a)
        up = g.unit(np.cross(d, A(0, 1, 0)))
        sd = np.cross(up, d)
        t = np.linspace(0, 2 * math.pi, 3 * cr.lod["seg"], endpoint=False)
        o = np.cos(t)[:, None] * up + np.sin(t)[:, None] * sd
        P = a + (b - a) * 1.02 + o * 0.050 * h
        cr.hem(P, o, 0.020 * h, 0.012 * h, ("cloth", APRON), {f"upper_arm.{s}": 0.5, f"forearm.{s}": 0.5}, side=d)

    # ---- apron: bib, waist and skirt in one, tied at the back
    ang = lambda X: np.abs(np.arctan2(X[:, 0], -(X[:, 1] - 0.005 * h)))

    def edge(X):
        z = X[:, 2] / h
        half = np.interp(z, [0.10, 0.20, 0.32, 0.395, 0.42, 0.56, 0.62], np.radians([66, 72, 78, 84, 52, 40, 36]))
        return (ang(X) - half) * 0.13 * h
    region = lambda X: np.maximum.reduce([edge(X), 0.145 * h - X[:, 2] + 0.05 * h * (ang(X) / 1.4) ** 2, X[:, 2] - 0.585 * h])
    cr.garment(body, region, 0.009, ("cloth", APRON), hem=0.003, hem_w=0.010, weights=skw_mix(cr, body, skw), tint=flour)
    waist = U(0, 0, 0.402)
    w.hoop(cr, body, waist, APRON, 0.013 * h, 0.007 * h, 0.010 * h, kind="cloth")
    for s in (1, -1):                                                     # a big bow
        by = waist[1] + body.trace(waist, A([[0, 1, 0]]), 0.6 * h)[0] + 0.012 * h
        lp = [A(0, by, waist[2]), A(s * 0.050 * h, by + 0.030 * h, waist[2] + 0.030 * h), A(s * 0.100 * h, by + 0.022 * h, waist[2] + 0.004 * h), A(s * 0.050 * h, by + 0.020 * h, waist[2] - 0.022 * h),
              A(0, by, waist[2])]
        cr.rod(g.curve(lp, 15), 0.018 * h, 0.006 * h, ("cloth", APRON), {"spine_01": 1.0}, up=(0, 1, 0), power=3)
        cr.rod(g.curve([A(0, by, waist[2]), A(s * 0.030 * h, by + 0.028 * h, waist[2] - 0.06 * h), A(s * 0.050 * h, by + 0.040 * h, waist[2] - 0.13 * h)], 9), 0.017 * h, 0.005 * h, ("cloth", APRON),
               {"spine_01": 0.4, "hips": 0.6}, up=(0, 1, 0), power=3)
        o = U(0, 0, 0.50)                                                 # shoulder straps, laid on the dress, crossed at the back
        way = g.curve([U(s * 0.052, -0.110, 0.565), U(s * 0.060, -0.080, 0.625), U(s * 0.058, 0.0, 0.690), U(s * 0.045, 0.075, 0.625), U(-s * 0.010, 0.095, 0.520), U(-s * 0.045, 0.110, 0.410)], 21)
        D = g.unit(way - o)
        P = o + D * (body.trace(o, D, 0.6 * h) + 0.004 * h)[:, None]
        cr.hem(P, D, 0.012 * h, 0.005 * h, ("cloth", APRON), body.weights(P, ["dress"]), closed=False, seg=10)
    c.hand(cr, FUR, fat=1.05, pads=PINK)
    c.foot(cr, FUR, wide=0.165, high=0.85, toes=3, toe_r=0.42)
    cr.ball(cr.at("tail_01") + U(0, 0.075, -0.010), U(0.050, 0.046, 0.050), ("fur", LIGHT), {"tail_01": 0.6, "hips": 0.4})

    # ---- head: wide cheeks, a short face, buck teeth. From here on h and U are measures of the head
    hc, tall, h = A(L["head_centre"]), h, h * BIG
    head = cr.clay()
    head.ell("skull", hc + U(0, 0.010, 0.018), U(0.140, 0.136, 0.150), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"cheek{x}", hc + U(x * 0.078, -0.048, -0.068), U(0.080, 0.078, 0.066), "head", 0.05 * h, "head")
        head.ell(f"pad{x}", hc + U(x * 0.026, -0.132, -0.058), U(0.038, 0.034, 0.030), "head", 0.022 * h, "head")
    head.ell("chin", hc + U(0, -0.112, -0.098), U(0.036, 0.036, 0.026), "jaw", 0.030 * h, "head")
    mz = hc[2] - 0.084 * h
    H = c.Head(cr, head, hc + U(0, -0.02, -0.035), mz, 0.040 * h, curl=0.36, jaw=1.35)
    H.mouth_shapes(cheeks=0.6, puffs=0.8)
    H.mouth_inside(teeth="#FFFBF0", teeth_h=0.72, teeth_w=0.40)
    H.eyes(iris="#B0641C", lid=c.shade(FUR, 0.94), size=0.93, pupil=0.55, gaze_light=2.4, yaw=12, glint=0.17, lash=0.55, rim_w=1.15, lids={"open": ((44, 52, 36), (-32, -42, -37))})
    H.brows(c.shade(TAN, 0.80), high=1.55, wide=0.72, thick=0.11, arch=0.30, inner=-0.62, tilt=-0.38, move=0.5)      # raised brows went through the band of the cap
    H.nose(hc[2] - 0.040 * h, U(0.0175, 0.012, 0.0125), PINK, tri=0.6)
    H.whiskers("#FFFFFF", 0.13 * h, mz + 0.022 * h, x=1.25)

    def tint(P, N):
        q = (P - hc) / h
        ax = np.abs(q[:, 0])
        m = smoothstep(0.100, 0.066, np.linalg.norm((q - A(0, -0.135, -0.070)) / A(1.15, 1.2, 0.9), axis=1))
        t = smoothstep(0.02, 0.09, q[:, 1]) * 0.42 + 0.55 * np.exp(-(((q[:, 0] - 0.078) / 0.05) ** 2 + ((q[:, 2] - 0.03) / 0.065) ** 2)) * (q[:, 1] < 0)      # a tan patch round one eye
        blush = np.exp(-(((ax - 0.104) / 0.032) ** 2 + ((q[:, 2] + 0.062) / 0.022) ** 2)) * (q[:, 1] < 0)
        C = c.mixc(FUR, TAN, np.clip(t, 0, 1))
        C = C + (c.lin(LIGHT) - C) * m[:, None]
        return C + (c.lin("#F29A8E") - C) * (0.45 * blush)[:, None]
    H.finish(tint, "fur", FUR, lips="#9A5A50")
    prof = lambda t: 0.050 * h * np.interp(t, [0, 0.12, 0.35, 0.62, 0.85, 0.95, 1.0], [0.62, 0.78, 1.0, 0.98, 0.66, 0.40, 0.12])
    for s, outer in (("L", FUR), ("R", TAN)):
        a, b, d = A(L[f"ear_01.{s}"][0]), A(L[f"ear_01.{s}"][1]), A(L[f"ear_02.{s}"][1])
        P = [a - (b - a) * 0.12, a + (b - a) * 0.45, b, b + (d - b) * 0.5 + (U(0, 0, 0.012) if s == "R" else 0), d]
        c.ear(cr, P, prof, cr.line(f"ear_01.{s}", f"ear_02.{s}", blend=0.5), outer, PINK, cup=0.45, thick=0.010 * h, face=(0.25 if s == "L" else -0.35, -1, 0.15), rows=2 * cr.lod["seg"])
    # ---- a small white cap between the ears
    top = hc + U(0, 0.010, 0.140)
    cr.ball(top + U(0, 0, 0.012), U(0.064, 0.070, 0.040), ("cloth", APRON), w.SIT, shape=lambda v: v * (1 + 0.05 * np.sin(9 * np.arctan2(v[:, 1], v[:, 0])))[:, None], seg=2 * cr.lod["seg"])
    ph = np.linspace(0, 2 * math.pi, 3 * cr.lod["seg"], endpoint=False)
    D = np.stack([np.sin(ph), -np.cos(ph), 0 * ph], 1)
    cr.hem(top + D * U(0.063, 0.069, 0) + U(0, 0, 0.010), D, 0.014 * h, 0.008 * h, ("cloth", TEAL), w.SIT, side=(0, 0, 1))

    h = tall
    p = cr.at("hand.L", 0.9) + A(L["palm.L"]) * 0.040 * h
    cr.attach("ATT_PRP_tray", "hand.L", p, frame_on_palm(L, "L"))
    p = cr.at("hand.R", 1.0) + A(L["palm.R"]) * 0.040 * h
    cr.attach("ATT_PRP_gingerstar", "hand.R", p, frame_on_palm(L, "R"))
    return cr.finish()


def frame_on_palm(L, s):
    """Turn (degrees) that puts a prop's Z axis along the palm's normal, front (-Y) towards the finger tips."""
    z = c.Vector(L[f"palm.{s}"]).normalized()
    y = -(L[f"hand.{s}"][1] - L[f"hand.{s}"][0]).normalized()
    x = y.cross(z).normalized()
    y = z.cross(x)
    e = c.Matrix((x, y, z)).transposed().to_euler("XYZ")
    return tuple(math.degrees(v) for v in e)


def skw_mix(cr, body, skw):
    return skw


def flour(V, N):
    """White cloth with smudges of flour and a little brown sugar."""
    n = np.sin(V[:, 0] * 41 + 1.3) * np.sin(V[:, 2] * 37 + 0.4) + 0.5 * np.sin(V[:, 0] * 90 + V[:, 2] * 70)
    return c.mixc(APRON, "#E2D2B8", 0.35 * smoothstep(0.5, 1.2, n))
