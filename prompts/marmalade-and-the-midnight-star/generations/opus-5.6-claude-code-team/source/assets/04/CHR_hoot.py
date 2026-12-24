"""Professor Hoot, owl, 0.90 m. Nearly all head and chest, brows like horns, half-moon spectacles, a tailcoat that reaches the ground."""
import math

import numpy as np

import critter as c
import critter_geo as g
import wardrobe as w
from CHR_fergus import grip_turn
from critter_geo import A, smoothstep

ASSET_ID, HEIGHT = "CHR_hoot", 0.90
FUR, LIGHT, DARK, COAT, BEAK = "#A86C3A", "#F8E6C4", "#5E3826", "#2F48C0", "#FFAA2C"
PROPS = {"species": "owl", "legs": 0.120, "head": 0.430, "head_w": 0.255, "head_d": 0.205, "torso_w": 0.200, "torso_d": 0.180, "shoulder": 0.160, "hip": 0.078, "arm": 0.300, "arm_drop": 44, "hand": 0.125,
         "foot": 0.200, "ankle": 0.050, "ear": 0.215, "ear_x": 0.180, "ear_spread": 50, "eye_x": 0.095, "eye_h": 0.52, "eye_r": 0.080, "tail": 0.14, "tail_lift": -50}


def build(quality):
    h = HEIGHT
    U = lambda *v: A(*v) * h
    cr = c.Critter(ASSET_ID, quality, h, PROPS, bend=dict(spine=(0.012 * h, 0.0, -0.016 * h, -0.018 * h, 0.0), head=0.0))
    L, sp = cr.L, c.spine(cr)

    # ---- a proud chest on two thin legs
    body = cr.clay()
    body.tube("torso", [U(0, 0.022, 0.215), U(0, 0.0, 0.32), U(0, -0.018, 0.43), U(0, -0.004, 0.545)], A(0.128, 0.176, 0.202, 0.158) * h, sp, 0, "chest", squash=((0, 1, 0), 0.90))
    body.ell("breast", U(0, -0.070, 0.410), U(0.166, 0.138, 0.130), "chest", 0.08 * h, "chest")
    c.arms(cr, body, (0.066, 0.058, 0.060, 0.066), "sleeve", 0.032)
    c.legs(cr, body, (0.070, 0.058, 0.036), "chest", 0.04)
    n_ = lambda V: np.sin(V[:, 0] / h * 62) * np.sin(V[:, 2] / h * 48 + 1.6 * np.sin(V[:, 0] / h * 31))

    def tint(V, N, tags, C):                                                 # a cream front with rows of little brown marks
        k = smoothstep(0.35, 0.75, n_(V)) * (tags == "chest") * 0.65
        C = C + (c.lin(FUR) - C) * k[:, None]
        low = smoothstep(0.25, 0.17, V[:, 2] / h) * (tags == "chest")             # feather breeches
        return C + (c.lin(FUR) - C) * low[:, None]
    cr.solid(body, {"chest": ("fur", LIGHT), "sleeve": ("cloth", COAT)}, tint=tint)

    # ---- tailcoat
    B = body.pick(["chest", "sleeve"])
    B.tube("tails", [U(0, 0.080, 0.36), U(0, 0.150, 0.16), U(0, 0.190, 0.05)], A(0.165, 0.128, 0.092) * h, "hips", 0.03 * h, "chest", squash=((0, 1, 0), 0.55))

    def region(X):
        q = X / h
        a = np.abs(np.arctan2(X[:, 0], -X[:, 1]))
        low = np.interp(a, [0, 0.75, 1.25, 1.85, 2.3, 3.14], [0.335, 0.325, 0.270, 0.120, 0.045, 0.035])
        gap = np.interp(q[:, 2], [0.30, 0.36, 0.42, 0.52, 0.60], [0.120, 0.080, 0.066, 0.086, 0.110])
        front = np.where(q[:, 1] < 0, gap * h - np.abs(X[:, 0]), -h)
        slit = np.where((q[:, 1] > 0) & (q[:, 2] < 0.25), np.interp(q[:, 2], [0.03, 0.25], [0.030, 0.003]) * h - np.abs(X[:, 0]), -h)
        return np.maximum.reduce([low * h - X[:, 2], X[:, 2] - 0.585 * h, front, slit])
    up, T = c.lift_arms(cr, B)
    cr.garment(up, region, 0.010, ("cloth", COAT), hem=0.004, hem_w=0.010, k=0.006, weights=c.skirt_weights(cr, up, 0.18, 0.20 * h, 0.03 * h), uv_r=0.18 * h, lower=T)
    for z in (0.415, 0.360):
        for x in (1, -1):
            c.button(cr, B, x * (0.098 if z > 0.4 else 0.112) * h, z * h, 0.012 * h, "#D9B45A", "metal", ["chest"], 0.013 * h)
    for s in "LR":                                                           # white cuffs
        a, b = cr.at(f"forearm.{s}", 0.80), cr.at(f"forearm.{s}", 1.04)
        cr.rod([a, b], A(0.064, 0.070) * h, A(0.064, 0.070) * h, ("cloth", "#FBFAF8"), f"forearm.{s}", bulge=0.2)
    y = -float(body.trace(U(0, 0, 0.505), A([[0, -1, 0]]), h)[0])           # a burgundy cravat
    cr.ball(A(0, y - 0.004 * h, 0.535 * h), U(0.044, 0.030, 0.034), ("cloth", "#C81C50"), "chest")
    P = [A(0, -float(body.trace(U(0, 0, z), A([[0, -1, 0]]), h)[0]) - 0.012 * h, z * h) for z in (0.530, 0.500, 0.465, 0.430, 0.405)]
    cr.rod(g.curve(P, 11), np.interp(np.linspace(0, 1, 11), [0, 0.4, 0.8, 1], [0.022, 0.050, 0.058, 0.030]) * h, 0.012 * h, ("cloth", "#DB1F55"), body.weights, up=(0, -1, 0), power=2.6)
    c.hand(cr, FUR, fat=1.12, pads=LIGHT)
    c.foot(cr, BEAK, kind="skin", wide=0.27, high=0.62, toes=3, toe_r=0.40)
    w.feather(cr, [U(0, 0.10, 0.17), U(0, 0.165, 0.10), U(0, 0.205, 0.045)], 0.085 * h, 0.022 * h, DARK, {"tail_01": 0.6, "hips": 0.4}, up=(0, 1, 0))

    # ---- head: a wide drum with two round discs for a face
    hc = A(L["head_centre"])
    head = cr.clay()
    head.ell("skull", hc + U(0, 0.008, 0.006), U(0.250, 0.200, 0.205), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"disc{x}", hc + U(x * 0.098, -0.110, -0.010), U(0.128, 0.092, 0.128), "head", 0.05 * h, "head")
    head.ell("crown", hc + U(0, 0.0, 0.120), U(0.205, 0.150, 0.075), "head", 0.07 * h, "head")
    y0 = -float(head.trace(hc + U(0, 0, -0.06), A([[0, -1, 0]]), h)[0]) / h
    head.tube("beak_up", [hc + U(0, y0 + 0.030, -0.030), hc + U(0, y0 - 0.034, -0.062), hc + U(0, y0 - 0.042, -0.108)], A(0.036, 0.033, 0.010) * h, "head", 0.004 * h, "beak")
    head.tube("beak_low", [hc + U(0, y0 + 0.020, -0.098), hc + U(0, y0 - 0.018, -0.106)], A(0.028, 0.014) * h, "jaw", 0.005 * h, "beak")
    mz = hc[2] - 0.0905 * h
    H = c.Head(cr, head, hc + U(0, -0.06, -0.060), mz, 0.031 * h, curl=-0.10, jaw=1.15, beak="beak")
    H.mouth_shapes(cheeks=0.5, smile=0.7, puffs=1.6)
    H.mouth_inside(tongue_w=0.40)
    H.eyes(iris="#FF9C12", lid=c.shade(FUR, 1.05), size=0.94, pupil=0.44, gaze_light=1.9, yaw=8, glint=0.16, rim_w=1.2, lids={"open": ((30, 45, 43), (-37, -47, -41))})
    H.brows(DARK, high=1.34, wide=1.45, thick=0.32, arch=0.10, inner=-0.98, tilt=0.50, taper=(0.50, 1.0, 0.70), move=1.15)

    def htint(P, N):
        q = (P - hc) / h
        ax = np.abs(q[:, 0])
        d = np.hypot(ax - 0.098, q[:, 2] + 0.006)
        face = smoothstep(0.128, 0.118, d) * (q[:, 1] < -0.02)
        ring = np.exp(-((d - 0.132) / 0.012) ** 2) * (q[:, 1] < -0.02)
        rays = 0.16 * (0.5 + 0.5 * np.sin(np.arctan2(q[:, 2] + 0.006, ax - 0.098) * 26)) * smoothstep(0.075, 0.12, d)
        C = c.mixc(FUR, LIGHT, face * (1 - rays))
        C = C + (c.lin(DARK) - C) * (0.85 * ring)[:, None]
        chin = smoothstep(-0.085, -0.120, q[:, 2]) * smoothstep(0.11, 0.05, ax) * (q[:, 1] < -0.05)
        return C + (c.lin(LIGHT) - C) * chin[:, None]
    H.finish(htint, "fur", FUR, beak=("horn", BEAK))
    # the horns: brows go on past the head
    e0, e1, e2 = A(L["ear_01.L"][0]), A(L["ear_01.L"][1]), A(L["ear_02.L"][1])
    ln = cr.line("ear_01.L", "ear_02.L", blend=0.5)
    for dx, dy, ln_, wd in ((0.0, -0.030, 1.0, 0.050), (0.020, 0.010, 0.78, 0.044), (-0.030, 0.030, 0.70, 0.040)):
        P = g.curve([e0 - (e1 - e0) * 0.75 + U(dx, dy, 0), e0 + U(dx, dy, 0), e0 + (e1 - e0) * ln_ + U(dx, dy, 0.010), e0 + (e2 - e0) * ln_ + U(dx, dy, 0.045 * ln_)], 11)
        r = np.interp(np.linspace(0, 1, 11), [0, 0.35, 0.75, 1], [0.70, 1.0, 0.55, 0.05]) * wd * h
        cr.rod(P, r, r * 0.6, ("fur", DARK if dx == 0 else FUR), ln, up=(0, -1, 0), both=True, seg=max(8, cr.lod["seg"] // 2))

    # ---- half-moon spectacles, low on the beak
    E, er = H.E, H.er
    gold, n = ("metal", "#D8AE4E"), 15
    c0 = E + A(0.02, -1.30, -0.50) * er
    a = np.linspace(math.pi, 2 * math.pi, n)
    arc = c0 + np.stack([np.cos(a), 0.10 * np.abs(np.cos(a)) ** 2, np.sin(a) * 0.92], 1) * 0.86 * er
    th = 0.0050 * h
    cr.rod(arc, th, th, gold, "head", both=True, seg=8)
    cr.rod([arc[0], arc[-1]], th, th, gold, "head", both=True, seg=8)
    cr.rod(g.curve([arc[0], A(0, arc[0][1] - 0.010 * h, arc[0][2] + 0.016 * h), arc[0] * A(-1, 1, 1)], 9), th, th, gold, "head", seg=8)
    side = hc + U(0.246, 0.02, 0.0)
    cr.rod(g.curve([arc[-1], arc[-1] + A(0.5, 0.5, 0.15) * er, side], 9), th, th, gold, "head", both=True, seg=8)

    p = cr.at("hand.R", 1.0) + A(L["palm.R"]) * 0.036 * h
    cr.attach("ATT_PRP_baton", "hand.R", p, grip_turn(L, "R"))
    return cr.finish()
