"""Juniper, reindeer, 1.60 m at the shoulder. Long legs, a big soft head with long lashes, a red harness with brass bells, fairy lights wound through the antlers.
Bones: JUNIPER_RIG.md."""
import math

import numpy as np

import critter as c
import critter_geo as g
import wardrobe as w
from critter_geo import A, BoneLine, smoothstep
from quad import Quad

ASSET_ID, HEIGHT = "CHR_juniper", 1.60
FUR, LIGHT, DARK, NOSE = "#A26C52", "#FFF8EE", "#5C3A38", "#5A2E30"
RED, BRASS, HORN = "#D4185E", "#F0B63C", "#EAD6B4"
BLANKET, SNOW = "#0A7C90", "#FBFAF8"
MOVES = {"neck_02": ((0, -0.50, 1.14), (0, -0.575, 1.375)), "head": ((0, -0.575, 1.375), (0, -0.930, 1.335)), "jaw": ((0, -0.660, 1.335), (0, -0.905, 1.268)),
         "eye.L": ((0.093, -0.712, 1.432), (0.093, -0.792, 1.432)), "ear_01.L": ((0.098, -0.560, 1.475), (0.205, -0.552, 1.520)), "ear_02.L": ((0.205, -0.552, 1.520), (0.315, -0.548, 1.505)),
         "antler.L": ((0.050, -0.570, 1.520), (0.205, -0.520, 1.930)), "MCH_face": ((0, -0.72, 1.432), (0, -0.77, 1.432)), "look_target": ((0, -3.0, 1.432), (0, -2.95, 1.432))}

SPOTS = ((0.47, 0.880, 0.021), (0.53, 0.835, 0.019), (0.42, 0.825, 0.018), (0.48, 0.775, 0.022), (0.545, 0.755, 0.016), (0.41, 0.745, 0.019), (0.47, 0.695, 0.017), (0.36, 0.760, 0.016), (0.53, 0.690, 0.013),
         (-0.17, 0.900, 0.018), (-0.24, 0.870, 0.020), (-0.15, 0.835, 0.016), (-0.22, 0.800, 0.017))               # y, z, radius in shoulder heights


def build(quality):
    h = HEIGHT
    U = lambda *v: A(*v) * h
    cr = Quad(ASSET_ID, quality, h, MOVES, 0.0560, (0, -0.70, 1.40), (0.125, 0.23, 0.13))
    cr.pattern = ("flakes", BLANKET, SNOW, SNOW)
    L = cr.L
    sp = cr.line("hips", "spine_01", "spine_02", "chest", blend=0.5)
    nk = cr.line("neck_01", "neck_02", blend=0.5)

    # ---- body
    body = cr.clay()
    body.tube("torso", [U(0, 0.50, 0.815), U(0, 0.30, 0.800), U(0, 0.06, 0.775), U(0, -0.20, 0.795)], A(0.150, 0.166, 0.182, 0.185) * h, sp, 0, "body")
    body.ell("withers", U(0, -0.21, 0.910), U(0.080, 0.150, 0.075), "chest", 0.08 * h, "body")
    body.tube("neck", [U(0, -0.27, 0.860), U(0, -0.42, 1.040), U(0, -0.52, 1.210), U(0, -0.585, 1.380)], A(0.150, 0.112, 0.090, 0.084) * h, nk, 0.09 * h, "body", reach=0.12 * h)
    body.ell("mane", U(0, -0.425, 0.925), U(0.092, 0.110, 0.190), {"chest": 0.55, "neck_01": 0.45}, 0.06 * h, "body", turn=g.rot(x=-22))
    body.ell("tail", U(0, 0.690, 0.925), U(0.050, 0.075, 0.055), "tail_01", 0.05 * h, "body", turn=g.rot(x=20))
    for s, x in (("L", 1), ("R", -1)):
        body.ell(f"shoulder.{s}", U(x * 0.088, -0.255, 0.790), U(0.085, 0.120, 0.160), {f"shoulder.{s}": 0.45, "chest": 0.35, f"upper_arm.{s}": 0.20}, 0.07 * h, "body")
        body.ell(f"haunch.{s}", U(x * 0.090, 0.440, 0.770), U(0.092, 0.140, 0.170), {f"thigh.{s}": 0.65, "hips": 0.35}, 0.07 * h, "body")
        for nm, bones, radii in (("front", ("upper_arm", "forearm", "cannon_f"), (0.078, 0.070, 0.056, 0.044, 0.038, 0.036, 0.036)), ("back", ("thigh", "shin", "cannon_b"), (0.110, 0.094, 0.070, 0.048, 0.042, 0.037, 0.036))):
            ln = cr.line(*[f"{b}.{s}" for b in bones], blend=0.30)
            P = ln.points(19, 1)
            body.tube(f"{nm}.{s}", P, np.interp(np.linspace(0, 1, 19), np.linspace(0, 1, 7), radii) * h, ln, 0.045 * h, "body", reach=0.05 * h)
            e = "f" if nm == "front" else "b"
            a, t = cr.at(f"hoof_{e}.{s}"), cr.at(f"hoof_{e}.{s}", 1.0)
            body.tube(f"pastern_{e}.{s}", [a + U(0, 0, 0.022), a + (t - a) * 0.30 + U(0, 0, 0.012)], A(0.039, 0.042) * h, f"hoof_{e}.{s}", 0.02 * h, "body")
            for i in (1, -1):                                              # cloven
                body.tube(f"hoof{i}_{e}.{s}", [a + (t - a) * 0.10 + U(i * 0.021, 0, -0.012), a + (t - a) * 0.85 + U(i * 0.020, 0, -0.003)], A(0.030, 0.021) * h, f"hoof_{e}.{s}", 0.004 * h, "hoof")
    body.floor(0.0, 0.004 * h)

    def tint(V, N, tags, C):
        q = V / h
        under = smoothstep(0.35, 0.80, -N[:, 2]) * smoothstep(0.50, 0.58, q[:, 2])
        mane = smoothstep(1.35, 0.95, np.linalg.norm((q - A(0, -0.455, 0.94)) / A(0.115, 0.125, 0.225), axis=1))
        throat = smoothstep(0.25, 0.75, -N[:, 1]) * smoothstep(0.95, 1.05, q[:, 2]) * 0.8
        tail = smoothstep(0.60, 0.68, q[:, 1])
        k = np.clip(np.maximum.reduce([under * 0.8, mane, throat, tail]), 0, 1) * (tags == "body")
        C = C + (c.lin(LIGHT) - C) * k[:, None]
        sock = smoothstep(0.42, 0.14, q[:, 2]) * (tags == "body") * 0.85
        back = smoothstep(0.55, 0.95, N[:, 2]) * smoothstep(0.80, 0.90, q[:, 2]) * (q[:, 1] > -0.35) * 0.35 * (tags == "body")
        C = C + (c.lin(DARK) - C) * np.maximum(sock, back)[:, None]
        spots = np.zeros(len(q))                                              # a fawn's snowflakes on the haunch and along the flank
        for y, z, r in SPOTS:
            spots = np.maximum(spots, smoothstep(1.25, 0.60, np.hypot(q[:, 1] - y, q[:, 2] - z) / r))
        C = C + (c.lin(LIGHT) - C) * (0.85 * spots * smoothstep(0.25, 0.60, np.abs(N[:, 0])) * (tags == "body"))[:, None]
        ankle = np.exp(-((q[:, 2] - 0.085) / 0.018) ** 2) * (tags == "body") * 0.9
        return C + (c.lin(LIGHT) - C) * ankle[:, None]
    cr.solid(body, {"body": ("fur", FUR), "hoof": ("horn", "#2E211C")}, tint=tint, cell=cr.lod["cell"] * 0.95 * h)

    # ---- harness: girth, breast strap, collar
    torso = body.pick(["body"])
    leather = ("cloth", RED)
    band = lambda p, n, half: (lambda X: np.abs((X - U(*p)) @ g.unit(A(n))) - half * h)
    girth = band((0, -0.03, 0.8), (0, 1, 0.05), 0.024)
    breast = band((0, -0.03, 0.795), (0, 0.13, 0.42), 0.022)
    collar_n, collar_p = g.unit(A(0, -0.56, 0.60)), A(0, -0.355, 0.955)
    off_legs = lambda X: 0.50 * h - X[:, 2]
    fine = cr.lod["cell"] * 0.62 * h
    cr.garment(torso, lambda X: np.maximum(girth(X), off_legs(X)), 0.010, leather, hem=0.004, hem_w=0.006, k=0.004, cell=fine)
    cr.garment(torso, lambda X: np.maximum.reduce([breast(X), X[:, 1] + 0.03 * h, off_legs(X)]), 0.011, leather, hem=0.004, hem_w=0.006, k=0.004, cell=fine)
    cr.garment(torso, lambda X: np.abs((X - collar_p * h) @ collar_n) - 0.020 * h, 0.013, leather, hem=0.004, hem_w=0.006, k=0.004, cell=fine)

    # ---- a saddle blanket: snowflakes, a white border, pompoms along the edge. It ends above the traces
    mid, half, low = 0.205, 0.165, 0.838
    skin = lambda X: np.arctan2(X[:, 0], X[:, 2] - 0.80 * h)                    # angle over the back
    drop = lambda X: np.maximum(np.abs(X[:, 1] / h - mid) - half + 0.045, 0) ** 2 / 0.045 * 0.5                                # round corners
    edge = lambda X: np.maximum(np.abs(X[:, 1] / h - mid) - half, low + drop(X) - X[:, 2] / h) * h
    across = lambda V: np.stack([skin(V) * 0.185 * h, V[:, 1] - mid * h], 1)
    cr.garment(torso, edge, 0.012, ("cloth", SNOW), hem=0.004, hem_w=0.010, k=0.006, cell=fine)
    cr.garment(torso, lambda X: edge(X) + 0.026 * h, 0.0165, ("cloth", BLANKET), hem=0.003, hem_w=0.006, k=0.004, cell=fine, lay=across)
    ys = np.linspace(mid - half + 0.012, mid + half - 0.012, 8)
    for x in (1, -1):
        for i, y in enumerate(ys):
            z = low + max(abs(y - mid) - half + 0.045, 0) ** 2 / 0.045 * 0.5
            o = U(0, y, z + 0.002)
            p = o + A(x, 0, 0) * (float(torso.trace(o, A([[x, 0, 0]]), 0.6 * h)[0]) + 0.016 * h)
            W = {b: float(v) for b, v in zip(cr.bones, torso.weights(p[None])[0]) if v > 0.03}
            cr.ball(p - U(0, 0, 0.012), U(0.0165, 0.0165, 0.0165), ("fur", (RED, "#F8C63C")[i % 2]), W, seg=12)

    def bell(o, d, r, lift):
        d = g.unit(A(d))
        t = float(torso.trace(o, d[None], 0.6 * h)[0])
        p = o + d * (t + lift * h)
        W = {b: float(v) for b, v in zip(cr.bones, torso.weights(p[None])[0]) if v > 0.03}
        cr.ball(p - U(0, 0, r * 0.5), U(r, r, r), ("metal", BRASS), W, seg=16)
        cr.ball(p - U(0, 0, r * 0.75), U(r * 1.03, r * 1.03, r * 0.10), ("metal", c.shade(BRASS, 0.55)), W, seg=16)
    e1 = A(1, 0, 0)
    e2 = np.cross(collar_n, e1)
    e2 = e2 if e2[1] < 0 else -e2                                            # towards the chest
    for a in (-66, -44, -22, 0, 22, 44, 66):
        bell(collar_p * h, math.sin(math.radians(a)) * e1 + math.cos(math.radians(a)) * e2, 0.026 if a else 0.036, 0.020)
    bn = g.unit(A(0, 0.13, 0.42))
    bd = g.unit(np.cross(bn, e1))
    bd = bd if bd[1] < 0 else -bd
    for a in (-75, -50, 50, 75):
        bell(U(0, -0.20, 0.848), math.sin(math.radians(a)) * e1 + math.cos(math.radians(a)) * bd, 0.021, 0.018)

    # ---- head
    hc = A(L["head_centre"])
    head = cr.clay()
    head.ell("skull", U(0, -0.640, 1.430), U(0.118, 0.132, 0.115), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"cheek{x}", U(x * 0.058, -0.690, 1.365), U(0.070, 0.095, 0.066), "head", 0.05 * h, "head")
        head.ell(f"pad{x}", U(x * 0.034, -0.900, 1.318), U(0.050, 0.052, 0.046), "head", 0.035 * h, "head")
    head.tube("muzzle", [U(0, -0.720, 1.385), U(0, -0.820, 1.350), U(0, -0.905, 1.325)], A(0.086, 0.068, 0.066) * h, "head", 0.05 * h, "head")
    head.tube("jawline", [U(0, -0.700, 1.315), U(0, -0.880, 1.272)], A(0.044, 0.036) * h, "jaw", 0.03 * h, "head")
    mz = 1.288 * h
    H = c.Head(cr, head, U(0, -0.735, 1.352), mz, 0.052 * h, curl=0.30, jaw=0.95, chin=(0.6, 1.6))
    H.mouth_shapes(cheeks=0.5, puffs=0.6)
    H.mouth_inside(teeth="#F6EEDC", teeth_h=0.20, teeth_w=0.55, tongue_w=0.42)
    H.eyes(iris="#8E4E1E", lid=c.shade(FUR, 0.90), size=1.0, pupil=0.60, gaze_light=2.6, yaw=26, glint=0.18, lash=0.95, rim_w=1.4, sink=1.25, wrap=178, lids={"open": ((46, 54, 40), (-37, -47, -41))})
    H.brows(DARK, high=1.52, wide=1.22, thick=0.255, arch=0.32, inner=-0.84, tilt=-0.24, hug=0.25)
    H.nose(1.352 * h, U(0.045, 0.026, 0.030), NOSE, tri=0.30, out=0.25)

    def htint(P, N):
        q = P / h
        m = np.maximum(smoothstep(-0.835, -0.875, q[:, 1]) * smoothstep(1.40, 1.36, q[:, 2]), smoothstep(1.325, 1.290, q[:, 2]) * smoothstep(-0.62, -0.70, q[:, 1]))
        ring = np.exp(-((np.linalg.norm((np.stack([np.abs(q[:, 0]), q[:, 1], q[:, 2]], 1) - A(0.093, -0.76, 1.432)) / A(1, 1.3, 1), axis=1) - 0.074) / 0.016) ** 2)
        C = c.mixc(FUR, LIGHT, np.clip(m + 0.75 * ring, 0, 1))
        k = smoothstep(1.47, 1.53, q[:, 2]) * 0.45 + np.exp(-(q[:, 0] / 0.030) ** 2) * smoothstep(1.36, 1.40, q[:, 2]) * (q[:, 1] < -0.74) * 0.35
        return C + (c.lin(DARK) - C) * np.clip(k, 0, 1)[:, None]
    H.finish(htint, "fur", FUR, lips="#5A302A")
    a, b, d = cr.at("ear_01.L"), cr.at("ear_02.L"), cr.at("ear_02.L", 1.0)
    c.ear(cr, [a - (b - a) * 0.35, a, b, d], lambda t: 0.052 * h * np.interp(t, [0, 0.2, 0.5, 0.8, 1], [0.50, 0.75, 1.0, 0.66, 0.06]), cr.line("ear_01.L", "ear_02.L", blend=0.5), FUR, LIGHT, cup=0.55,
          thick=0.011 * h, face=(0.20, -1, -0.20), both=True, margin=0.80)
    w.feather(cr, [U(0, -0.60, 1.530), U(0.006, -0.665, 1.575), U(-0.012, -0.735, 1.545)], 0.034 * h, 0.022 * h, DARK, "head")            # forelock
    w.feather(cr, [U(0.02, -0.59, 1.530), U(0.040, -0.640, 1.580), U(0.045, -0.705, 1.560)], 0.026 * h, 0.018 * h, DARK, "head")

    # ---- antlers, with lights wound round them
    ant = cr.clay()
    beam = g.curve([U(0.050, -0.575, 1.500), U(0.105, -0.545, 1.620), U(0.225, -0.500, 1.735), U(0.320, -0.500, 1.850), U(0.330, -0.560, 1.965), U(0.285, -0.640, 2.040)], 25)
    ant.tube("beam", beam, np.interp(np.linspace(0, 1, 25), [0, 0.1, 0.6, 1], [0.034, 0.025, 0.021, 0.010]) * h, "antler.L", 0, "antler")
    for i, tip, r in ((4, (0.075, -0.745, 1.690), 0.017), (11, (0.200, -0.650, 1.890), 0.017), (15, (0.420, -0.470, 1.905), 0.015), (19, (0.395, -0.500, 2.035), 0.014)):
        p, t = beam[i], U(*tip)
        ant.tube(f"tine{i}", g.curve([p, p + (t - p) * 0.55 + U(0.010, 0.012, -0.022), t], 9), np.linspace(r, 0.008, 9) * h, "antler.L", 0.016 * h, "antler")
    lo, hi = U(0.0, -0.80, 1.44), U(0.47, -0.42, 2.10)
    cr.solid(ant, {"antler": ("horn", HORN)}, cell=cr.lod["cell"] * 0.62 * h, lo=lo, hi=hi, mirror=True, smooth=0)
    n = 90
    T, B, N3 = g.frames(beam, (0, -1, 0))
    u = np.linspace(0.05, 0.93, n)
    f = u * (len(beam) - 1)
    at = lambda M: np.stack([np.interp(f, np.arange(len(beam)), M[:, i]) for i in range(3)], 1)
    ph = u * 2 * math.pi * 5.0
    rr = (np.interp(u, [0, 0.1, 0.6, 1], [0.034, 0.025, 0.021, 0.010]) + 0.006) * h
    wire = at(beam) + rr[:, None] * (np.cos(ph)[:, None] * at(B) + np.sin(ph)[:, None] * at(N3))
    cr.rod(wire, 0.0028 * h, 0.0028 * h, ("cloth", "#1F4A34"), "antler.L", both=True, seg=6, cap=1)
    cols = ("#FFC860", "#FF5A4A", "#59E0C2", "#FFD98A", "#7FA8FF")
    for j, i in enumerate(range(4, n, 8)):
        d = g.unit(wire[i] - at(beam)[i])
        cr.ball(wire[i] + d * 0.012 * h, U(0.0125, 0.0125, 0.0155), ("glow", cols[j % 5]), "antler.L", both=True, seg=10)

    # ---- where the sleigh is fixed
    y = -float(torso.trace(U(0, 0, 0.665), A([[0, -1, 0]]), h)[0])
    cr.attach("ATT_PRP_sleigh", "chest", (0, y - 0.012 * h, 0.665 * h))
    for s, x in (("L", 1), ("R", -1)):
        p = U(0, -0.03, 0.795)
        t = float(torso.trace(p, A([[x, 0, 0]]), h)[0])
        cr.attach(f"ATT_trace.{s}", "chest", p + A(x * (t + 0.014 * h), 0, 0))
    return cr.finish()
