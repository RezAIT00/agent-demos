"""Fergus, fox, 1.35 m. One long S from nose to tail: slim, narrow muzzle, half-closed eyes that know, a tail as big as he is, a navy scarf that blows."""
import math

import numpy as np

import critter as c
import critter_geo as g
import wardrobe as w
from critter_geo import A, smoothstep

ASSET_ID, HEIGHT = "CHR_fergus", 1.35
BIG = 1.15                                                               # the head, against the 0.225 of the skeleton
FUR, LIGHT, DARK = "#DE5A18", "#FFF8EE", "#3A1A1C"
SCARF, COAT, SNOW, SUN = "#7A34C0", "#0A929C", "#FBFAF8", "#FFB81F"
PROPS = {"species": "fox", "legs": 0.365, "head": 0.225, "neck": 0.060, "head_w": 0.112, "head_d": 0.108, "torso_w": 0.076, "torso_d": 0.070, "shoulder": 0.082, "hip": 0.048, "arm": 0.340, "arm_drop": 58,
         "hand": 0.088, "foot": 0.180, "ankle": 0.045, "ear": 0.175, "ear_x": 0.066, "ear_spread": 20, "eye_x": 0.048, "eye_h": 0.52, "eye_r": 0.0335, "tail": 0.86, "tail_lift": -26, "tail_curl": 21,
         "scarf": 0.42}


def adjust(L):
    for i, d in enumerate((0.0, -0.012, -0.034, -0.040, -0.040)):              # the front end of the scarf hangs clear of the hips
        v = c.Vector((0, d * HEIGHT, 0))
        if i:
            a = f"scarf_a_{i:02d}"
            L[a] = (L[a][0] + last, L[a][1] + v)
        last = v


def build(quality):
    h = HEIGHT
    U = lambda *v: A(*v) * h
    cr = c.Critter(ASSET_ID, quality, h, PROPS, bend=dict(spine=(-0.030 * h, -0.026 * h, 0.004 * h, 0.028 * h, 0.022 * h), head=-0.012 * h, tail_yaw=-22), adjust=adjust, grow=BIG)
    L, sp = cr.L, c.spine(cr)
    y = lambda b, t=0.0: float(cr.at(b, t)[1]) / h

    # ---- a slim body with a chest that is carried in front
    body = cr.clay()
    body.tube("torso", [U(0, y("hips"), 0.365), U(0, y("spine_01"), 0.45), U(0, y("spine_02"), 0.535), U(0, y("chest"), 0.62), U(0, y("neck"), 0.695)], A(0.070, 0.062, 0.062, 0.074, 0.046) * h, sp, 0, "coat")
    body.ell("ribs", U(0, y("chest") - 0.018, 0.610), U(0.084, 0.076, 0.078), "chest", 0.05 * h, "coat")
    body.ell("seat", U(0, y("hips") + 0.012, 0.360), U(0.074, 0.070, 0.058), "hips", 0.04 * h, "coat")
    body.tube("neck", [cr.at("neck"), cr.at("head", 0.2)], A(0.046, 0.044) * h, cr.line("neck", "head"), 0.04 * h, "coat")
    c.arms(cr, body, (0.036, 0.030, 0.028, 0.030), "arm", 0.030)
    c.legs(cr, body, (0.062, 0.046, 0.034, 0.030), "legs", 0.030)

    def tint(V, N, tags, C):
        z = V[:, 2] / h
        k = smoothstep(0.21, 0.13, z) * (tags == "legs")                    # dark stockings
        C = C + (c.lin(DARK) - C) * k[:, None]
        m = (tags == "coat") * smoothstep(0.45, 0.72, -N[:, 1]) * smoothstep(0.040, 0.026, np.abs(V[:, 0]) / h) * smoothstep(0.42, 0.46, z)
        return C + (c.lin(LIGHT) - C) * m[:, None]
    cr.solid(body, {"coat": ("fur", FUR), "arm": ("cloth", COAT), "legs": ("fur", FUR)}, tint=tint)

    # ---- tailcoat: short in front, long behind, cut away over the hips
    def region(X):
        q = X / h
        a = np.abs(np.arctan2(X[:, 0], -(X[:, 1] - 0.0 * h)))
        low = np.interp(a, [0, 0.9, 1.7, 2.4, 3.14], [0.455, 0.435, 0.375, 0.300, 0.290])
        gap = np.interp(q[:, 2], [0.38, 0.50, 0.545, 0.64, 0.70], [0.055, 0.016, 0.012, 0.036, 0.055])
        front = np.where(q[:, 1] < y("chest"), gap * h - np.abs(X[:, 0]), -h)
        return np.maximum.reduce([low * h - X[:, 2], X[:, 2] - 0.700 * h, front])
    B = body.pick(["coat", "arm"])
    B.tube("tails", [U(0, y("hips") + 0.020, 0.40), U(0, y("hips") + 0.052, 0.28)], A(0.074, 0.070) * h, "hips", 0.05 * h, "coat")
    up, T = c.lift_arms(cr, B)
    cr.garment(up, region, 0.008, ("cloth", COAT), hem=0.003, hem_w=0.008, k=0.006, weights=c.skirt_weights(cr, up, 0.35, 0.36 * h, 0.27 * h), uv_r=0.08 * h, lower=T)
    for z in (0.535, 0.490):
        for x in (1, -1):
            c.button(cr, B, x * 0.030 * h, z * h, 0.0085 * h, "#D9B45A", "metal", ["coat"], 0.010 * h)
    for s, x in (("L", 1), ("R", -1)):                                       # cuffs
        a, b = cr.at(f"forearm.{s}", 0.72), cr.at(f"forearm.{s}", 1.0)
        cr.rod([a, b], A(0.036, 0.044) * h, A(0.036, 0.044) * h, ("cloth", SNOW), f"forearm.{s}", bulge=0.25)
    c.hand(cr, DARK, fat=1.05, pads="#5A3A30")
    c.foot(cr, DARK, wide=0.20, high=0.80, toes=3)

    # ---- the tail: a second character
    def bands(t):
        k = smoothstep(0.665, 0.70, t + 0.018 * np.sin(np.arange(len(t)) * 2.4))
        return c.mixc(FUR, LIGHT, k)
    c.tail(cr, A(0.022, 0.046, 0.086, 0.112, 0.104, 0.066, 0.012) * h, FUR, bands=bands, seg=int(1.4 * cr.lod["seg"]))

    # ---- head: a wedge. From here on h and U are measures of the head
    hc, tall, h = A(L["head_centre"]), h, h * BIG
    head = cr.clay()
    head.ell("skull", hc + U(0, 0.014, 0.010), U(0.104, 0.100, 0.094), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"cheek{x}", hc + U(x * 0.066, -0.014, -0.036), U(0.056, 0.056, 0.044), "head", 0.040 * h, "head")
        head.tube(f"ruff{x}", [hc + U(x * 0.070, 0.004, -0.030), hc + U(x * 0.142, 0.026, -0.058)], A(0.044, 0.004) * h, "head", 0.030 * h, "head")
    head.tube("muzzle", [hc + U(0, -0.055, -0.022), hc + U(0, -0.130, -0.038), hc + U(0, -0.202, -0.046)], A(0.056, 0.036, 0.0225) * h, "head", 0.040 * h, "head")
    head.tube("jawline", [hc + U(0, -0.050, -0.058), hc + U(0, -0.160, -0.068)], A(0.036, 0.018) * h, "jaw", 0.016 * h, "head")
    mz = hc[2] - 0.0605 * h
    H = c.Head(cr, head, hc + U(0, -0.055, -0.042), mz, 0.046 * h, curl=0.24, jaw=0.95, chin=(0.6, 1.6))
    H.mouth_shapes(cheeks=0.45, puffs=0.6)
    H.mouth_inside(teeth="#FBF6EA", teeth_h=0.26, teeth_w=0.70, tongue_w=0.32, tip=0.75, tongue_h=0.09)
    H.eyes(iris="#FF9C12", lid=c.shade(FUR, 0.88), size=0.88, pupil=0.42, slit=0.74, gaze_light=2.0, yaw=14, glint=0.16, sleepy=0.14, rim_w=1.4)
    H.brows(DARK, high=1.50, wide=1.10, thick=0.16, arch=0.28, inner=-0.72, tilt=0.0)
    H.nose(hc[2] - 0.036 * h, U(0.0185, 0.015, 0.014), "#1A1010", tri=0.4, out=0.5)
    H.whiskers("#2A1A14", 0.075 * h, mz + 0.020 * h, x=0.55, thick=0.0013)

    def htint(P, N):
        q = (P - hc) / h
        ax = np.abs(q[:, 0])
        low = smoothstep(0.004, -0.022, q[:, 2] + 0.020 - 0.42 * np.maximum(ax - 0.030, 0) + 0.10 * np.minimum(q[:, 1] + 0.10, 0)) * smoothstep(0.075, 0.03, q[:, 1])
        return c.mixc(FUR, LIGHT, low)
    H.finish(htint, "fur", FUR, lips="#3A1A14")
    e0, e1, e2 = A(L["ear_01.L"][0]), A(L["ear_01.L"][1]), A(L["ear_02.L"][1])
    c.ear(cr, [e0 - 0.20 * (e2 - e0), e1, e2], lambda t: 0.054 * h * np.interp(t, [0, 0.20, 0.45, 0.75, 1], [0.92, 1.0, 0.80, 0.40, 0.04]), cr.line("ear_01.L", "ear_02.L"), FUR, "#F2D8C2", cup=0.45,
          thick=0.009 * h, face=(0.35, -1, 0.05), tips=DARK, both=True, margin=0.82)
    w.scarf(cr, body, SCARF, stripe=SUN, ring=0.030, fat=0.034, z=0.004, tilt=14, wide=0.034, thin=0.35, wraps=2)

    chin = A(hc[0] + 0.052 * h, hc[1] - 0.050 * h, hc[2] - 0.092 * h)          # the tail end of the violin, under the left side of the jaw
    cr.attach("ATT_PRP_violin", "head", chin, violin_turn())
    h = tall
    p = cr.at("hand.R", 1.0) + A(L["palm.R"]) * 0.028 * h
    cr.attach("ATT_PRP_bow", "hand.R", p, grip_turn(L, "R"))
    return cr.finish()


def violin_turn():
    """Neck (+Z of the prop) forward and to his left, a little down; strings (-Y of the prop) up."""
    z = c.Vector((0.55, -0.80, -0.10)).normalized()
    y = -(c.Vector((-0.30, 0.0, 1.0)) - z * c.Vector((-0.30, 0.0, 1.0)).dot(z)).normalized()
    x = y.cross(z)
    return tuple(math.degrees(v) for v in c.Matrix((x, y, z)).transposed().to_euler("XYZ"))


def grip_turn(L, s):
    """A stick across the closed palm: +Z of the prop comes out on the thumb side, -Y looks along the fingers."""
    d = (L[f"hand.{s}"][1] - L[f"hand.{s}"][0]).normalized()
    z = c.Vector((0, -1, 0))
    z = (z - d * z.dot(d)).normalized()
    y = -d
    x = y.cross(z)
    return tuple(math.degrees(v) for v in c.Matrix((x, y, z)).transposed().to_euler("XYZ"))
