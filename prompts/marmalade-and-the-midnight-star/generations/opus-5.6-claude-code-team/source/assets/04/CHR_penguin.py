"""The skating trio, 0.70 m: one egg, three attitudes. A bossy (red), B dreamy (green), C chaotic (gold). Each wears a sleeveless jumper in the colour of the bow tie,
or they are three plain navy shapes from the side and from behind (00, 22 Dec). The bow lies on the white collar, so it stays readable; the white belly looks out below the hem."""
import math

import numpy as np

import critter as c
import critter_geo as g
import wardrobe as w
from critter_geo import A, smoothstep

HEIGHT = 0.70
COAT, LIGHT, BEAK, WOOL = "#2A3C94", "#FBFAF6", "#FF9A24", "#FBFAF6"
BASE = {"species": "penguin", "legs": 0.090, "head": 0.360, "torso_w": 0.225, "torso_d": 0.205, "shoulder": 0.165, "arm": 0.250, "arm_drop": 66, "hand": 0.105, "foot": 0.235, "ankle": 0.045, "hip": 0.092,
        "eye_x": 0.070, "eye_h": 0.52, "eye_r": 0.050, "ear": 0.03, "tail": 0.10}
# the jumper: height of the hem at the side, how much the hem rises in front (degrees), how thick the collar is. A: neat and level; B: long and soft; C: too short, it rides up
JUMPER = {"A": dict(hem=0.235, rise=4, collar=0.024), "B": dict(hem=0.215, rise=5, collar=0.028), "C": dict(hem=0.262, rise=7, collar=0.022)}
V = {"A": dict(bow="#E0244E", wide=1.10, chest=-0.035, head=(0.186, 0.176, 0.158), top=-0.012, props={"shoulder": 0.178, "eye_x": 0.068}),
     "B": dict(bow="#1FC79A", wide=0.90, chest=0.0, head=(0.158, 0.158, 0.196), top=0.010, props={"shoulder": 0.150, "eye_x": 0.066, "eye_h": 0.47, "arm_drop": 72}),
     "C": dict(bow="#FFB81F", wide=1.03, chest=0.0, head=(0.178, 0.168, 0.176), top=0.0, props={"eye_x": 0.076, "eye_r": 0.056, "arm_drop": 48, "eye_h": 0.55})}


def build(quality, asset_id):
    k = asset_id[-1]
    v, h = V[k], HEIGHT
    U = lambda *q: A(*q) * h
    cr = c.Critter(asset_id, quality, h, {**BASE, **v["props"]}, bend=dict(spine=(0.0, 0.5 * v["chest"] * h, v["chest"] * h, v["chest"] * h, 0.3 * v["chest"] * h), head=0.0))
    L, sp, f = cr.L, c.spine(cr), v["wide"]
    j = JUMPER[k]
    cr.pattern, cr.seams = ("nordic", v["bow"], WOOL, WOOL), False        # knitted in the round: a side seam looked like a black crack above the flipper

    # ---- the egg
    body = cr.clay()
    ch = v["chest"]
    body.tube("egg", [U(0, 0.008, 0.235), U(0, 0.3 * ch, 0.36), U(0, 0.7 * ch, 0.50), U(0, 0.2 * ch, 0.64)], A(0.212 * f, 0.238 * f, 0.200 * f, 0.146 * (0.5 + 0.5 * f)) * h, sp, 0, "egg", squash=((0, 1, 0), 0.93))
    if k == "A":
        body.ell("chest", U(0, -0.055, 0.475), U(0.190, 0.155, 0.130), "chest", 0.08 * h, "egg")
    if k == "C":
        body.ell("belly", U(0, -0.030, 0.275), U(0.236, 0.210, 0.165), {"hips": 0.5, "spine_01": 0.5}, 0.08 * h, "egg")
    body.tube("tailroot", [U(0, 0.14, 0.13), U(0, 0.265, 0.075)], A(0.060, 0.012) * h, {"hips": 0.5, "tail_01": 0.5}, 0.05 * h, "egg", squash=((0, 0, 1), 0.55))
    c.legs(cr, body, (0.080, 0.060), "leg", 0.03)
    body.floor(0.010 * h, 0.01 * h)

    def tint(P, N, tags, C):
        q = P / h
        a = np.abs(np.arctan2(q[:, 0], -q[:, 1]))
        lim = np.interp(q[:, 2], [0.0, 0.12, 0.35, 0.60, 0.70], [0.85, 1.02, 1.02, 0.78, 0.62])
        C = c.mixc(COAT, LIGHT, smoothstep(lim + 0.05, lim - 0.05, a))
        yolk = np.exp(-((q[:, 2] - 0.60) / 0.05) ** 2) * smoothstep(lim + 0.05, lim - 0.05, a)
        return C + (c.lin("#F6C870") - C) * (0.55 * yolk)[:, None]
    cr.solid(body, {"egg": ("fur", COAT), "leg": ("skin", BEAK)}, tint=lambda P, N, t, C: np.where((t == "leg")[:, None], C, tint(P, N, t, C)))
    # ---- the jumper. No armholes: the flippers are pieces of their own and come out through the wool
    # The shoulders are white, so that the bow stands on white; near the hem the wool is plain, or the slanted edge would cut the pattern into scraps
    egg, slope = body.pick(["egg"]), math.tan(math.radians(j["rise"]))
    plain = c.shade(v["bow"], 0.90)

    def wool(P, N):
        z = P[:, 2:] / h
        return np.where(z > 0.552, c.lin(WOOL), np.where(z < 0.295, c.lin(plain), c.lin(v["bow"])))
    cr.garment(egg, lambda X: np.maximum((j["hem"] * h - slope * X[:, 1]) - X[:, 2], X[:, 2] - 0.612 * h), 0.012, ("knit", v["bow"]), k=0.006, tint=wool)
    w.hoop(cr, egg, U(0, 0, j["hem"]), WOOL, 0.021 * h, 0.013 * h, 0.005 * h, tilt=-j["rise"], ribs=30)
    w.hoop(cr, egg, U(0, 0.2 * ch, 0.616), WOOL, j["collar"] * h, 0.016 * h, 0.006 * h, ribs=22)
    c.flippers(cr, COAT, c.mixc(COAT, LIGHT, 0.55), radii=(0.040, 0.060, 0.064, 0.054, 0.024))
    c.foot(cr, BEAK, kind="skin", wide=0.36, high=0.45, toes=3, toe_r=0.34)

    # ---- the head: the top of the egg, each one drawn differently
    hc = A(L["head_centre"]) + U(0, 0, v["top"])
    r = v["head"]
    head = cr.clay()
    head.ell("skull", hc, U(*r), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"cheek{x}", hc + U(x * 0.074, -0.066, -0.062), U(0.088, 0.086, 0.080), "head", 0.06 * h, "head")
    if k == "A":                                                          # square jaw, flat top
        head.ell("jawbox", hc + U(0, -0.020, -0.080), U(0.176, 0.160, 0.085), "head", 0.06 * h, "head")
    y0 = -float(head.trace(hc + U(0, 0, -0.028), A([[0, -1, 0]]), h)[0]) / h
    size = {"A": (0.060, 0.080, 0.036), "B": (0.044, 0.062, 0.030), "C": (0.054, 0.092, 0.033)}[k]
    head.tube("beak_up", [hc + U(0, y0 + 0.030, -0.018), hc + U(0, y0 - size[1] * 0.45, -0.024), hc + U(0, y0 - size[1], -0.040)], A(size[0] * 0.80, size[0] * 0.62, 0.012) * h, "head", 0.004 * h, "beak",
              squash=((0, 0, 1), 0.68))
    head.tube("beak_low", [hc + U(0, y0 + 0.020, -0.052), hc + U(0, y0 - size[1] * 0.72, -0.050)], A(size[0] * 0.66, 0.013) * h, "jaw", 0.006 * h, "beak", squash=((0, 0, 1), 0.60))
    mz = hc[2] - 0.0435 * h
    H = c.Head(cr, head, hc + U(0, -0.05, -0.030), mz, size[0] * 0.92 * h, curl=0.26, jaw=0.95, beak="beak")
    H.mouth_shapes(cheeks=0.35, smile=0.65, puffs=0.7)
    H.mouth_inside(tongue_w=0.42)
    lids = {"A": {"open": ((40, 45, 34), (-34, -43, -37))}, "B": {"open": ((43, 46, 28), (-37, -46, -40))}, "C": {"open": ((53, 60, 47), (-41, -50, -44))}}[k]
    H.eyes(iris={"A": "#9A5A22", "B": "#2E93E0", "C": "#E09A1E"}[k], lid=LIGHT if k != "A" else "#E9E4DA", size={"A": 0.90, "B": 0.96, "C": 0.84}[k], pupil={"A": 0.50, "B": 0.60, "C": 0.38}[k],
           gaze_light=2.4, yaw=10, glint=0.17, rim_w=1.2, lids=lids)
    H.brows(COAT, high={"A": 1.56, "B": 1.66, "C": 1.70}[k], wide=0.85, thick={"A": 0.21, "B": 0.10, "C": 0.13}[k], arch={"A": 0.24, "B": 0.28, "C": 0.32}[k], inner=-0.80, tilt={"A": -0.50, "B": -0.46, "C": -0.24}[k])

    def htint(P, N):
        q = (P - hc) / h
        ax = np.abs(q[:, 0])
        d = np.minimum(np.linalg.norm(np.stack([(ax - 0.070) / 0.086, (q[:, 2] - 0.006) / 0.108], 1), axis=1), np.linalg.norm(np.stack([ax / 0.135, (q[:, 2] + 0.110) / 0.105], 1), axis=1))
        m = smoothstep(1.06, 0.94, d) * (q[:, 1] < 0.02)                      # a white heart
        C = c.mixc(COAT, LIGHT, m)
        blush = m * np.exp(-(((ax - 0.118) / 0.030) ** 2 + ((q[:, 2] + 0.060) / 0.022) ** 2)) * (q[:, 1] < 0) * {"A": 0.30, "B": 0.75, "C": 0.45}[k]
        return C + (c.lin("#F58E86") - C) * blush[:, None]
    H.finish(htint, "fur", COAT, beak=("skin", BEAK))

    # ---- what grows on top
    top = lambda x, y: hc + g.unit(A(x, y, 1.0)) * float(head.trace(hc, g.unit(A([[x, y, 1.0]])), h)[0])
    W = {"hat_01": 0.6, "head": 0.4}
    if k == "A":                                                          # combed flat and swept into a proud wave
        for i, x in enumerate((-0.10, 0.0, 0.10)):
            p = top(x, -0.35)
            w.feather(cr, [top(x, 0.55) - U(0, 0, 0.02), top(x, 0.0) + U(0, 0, 0.018), p + U(x * 0.05 + 0.020, -0.052, 0.074), p + U(x * 0.1 + 0.105, -0.110, 0.078)], 0.062 * h, 0.040 * h, COAT, W, up=(0, 0, 1))
    if k == "B":                                                          # one long curl
        p = top(0.0, 0.0)
        w.feather(cr, [p - U(0, 0, 0.02), p + U(0.004, 0.030, 0.060), p + U(0.030, 0.050, 0.125), p + U(0.085, 0.030, 0.140), p + U(0.095, 0.0, 0.095)], 0.020 * h, 0.016 * h, COAT, {"hat_01": 0.3, "hat_02": 0.7})
    if k == "C":                                                          # nobody has ever combed this
        for x, y, ln, lx, ly in ((-0.42, 0.05, 0.12, -0.9, 0.1), (-0.20, -0.10, 0.16, -0.35, -0.3), (0.02, 0.0, 0.19, 0.05, 0.15), (0.24, -0.05, 0.15, 0.55, -0.2), (0.45, 0.10, 0.11, 1.0, 0.2), (0.05, 0.35, 0.14, 0.1, 0.9),
                                 (-0.25, 0.35, 0.12, -0.6, 0.8)):
            p = top(x, y)
            d = g.unit(A(lx, ly, 1.0))
            w.feather(cr, [p - d * 0.03 * h, p + d * ln * 0.55 * h, p + (d + A(0.25 * lx, 0.2 * ly, -0.15)) * ln * h], 0.027 * h, 0.020 * h, COAT, W)
    w.bow_tie(cr, body, 0.605 * h, 0.105 * h, v["bow"], tilt={"A": 0, "B": 5, "C": -24}[k], off=0.030 * h)
    return cr.finish()
