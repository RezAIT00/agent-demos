"""Stand-in characters: right size, colours, skeleton, controls and named face shapes. Good enough to judge staging, eyelines and acting."""
import math

import bpy
import numpy as np

from . import meshkit as mk
from . import rig_core as rc

A = lambda v: np.array(v, float)


def _shade(hex_color, k):
    c = [int(hex_color[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{max(0, min(255, int(x * k))):02X}" for x in c)


def _face(kit, L, look, species, bone_head="head"):
    """Eyes, lids, brows, nose, mouth and all contract shape keys."""
    h, er = L["height"], L["eye_radius"]
    c, r = A(L["head_centre"]), A(L["head_radii"])
    head_z = L["head"][0].z
    hh = 2 * r[2]
    light = kit.mat("light", look["light"], sheen=0.4)
    dark = kit.mat("dark", look.get("dark", _shade(look["fur"], 0.55)))
    lid = kit.mat("lid", _shade(look["fur"], 0.80))
    nose_m = kit.mat("nose", look.get("nose", "#D9737F"), rough=0.25, coat=0.6)
    white, iris = kit.mat("eyewhite", "#F4F1EA", rough=0.12, coat=1.0), kit.mat("iris", look["eye"], rough=0.15, coat=1.0)
    black, glint = kit.mat("pupil", "#0B0807", rough=0.1, coat=1.0), kit.mat("catchlight", "#FFFFFF", emit=2.0)
    mouth_m, tongue_m, teeth_m = kit.mat("mouth", "#3A0F14", rough=0.5), kit.mat("tongue", "#E0707A", rough=0.4), kit.mat("teeth", "#FBF7EC", rough=0.2)
    solids = [(c, r)]                                   # ellipsoids the mouth has to follow

    # ---- muzzle and nose
    mz = head_z + 0.255 * hh
    beak = species in ("penguin", "owl")
    fy = c[1] - r[1]
    if species == "cat":
        for s in (1, -1):
            e = (A((s * 0.19 * r[0], fy + 0.16 * r[1], mz)), A((0.25 * r[0], 0.30 * r[1], 0.21 * r[2])))
            solids.append(e)
            kit.ellipsoid(f"pad{s}", *e, light, bone_head, morphs=lambda v: {"nose_scrunch": v + (0, 0, 0.018 * h)})
        e = (A((0, fy + 0.20 * r[1], mz - 0.23 * r[2])), A((0.21 * r[0], 0.25 * r[1], 0.17 * r[2])))
        solids.append(e)
        kit.ellipsoid("chin", *e, light, "jaw")
        nose_c, nose_r = A((0, fy - 0.12 * r[1], mz + 0.17 * r[2])), A((0.085 * r[0], 0.06 * r[1], 0.055 * r[2]))
    elif species in ("mouse", "fox", "rabbit", "bear"):
        ln, wd, ht = {"mouse": (0.62, 0.30, 0.27), "fox": (1.10, 0.36, 0.26), "rabbit": (0.40, 0.44, 0.27), "bear": (0.62, 0.56, 0.40)}[species]
        if species == "bear":
            mz += 0.06 * hh
        e = (A((0, fy + 0.18 * r[1], mz)), A((wd * r[0], ln * r[1], ht * r[2])))
        solids.append(e)
        kit.ellipsoid("muzzle", *e, light, bone_head, morphs=lambda v: {"nose_scrunch": v + (0, 0, 0.012 * h)})
        tip = e[0][1] - e[1][1]
        k = {"mouse": 0.13, "fox": 0.15, "rabbit": 0.12, "bear": 0.24}[species]
        nose_c, nose_r = A((0, tip + 0.06 * r[1], mz + ht * r[2] * 0.50)), A((k * r[0], 0.10 * r[1], k * 0.72 * r[0]))
        if species == "fox":
            nose_c[2] = mz + ht * r[2] * 0.25
    else:
        ln = 0.55 if species == "penguin" else 0.30
        nose_c, nose_r = A((0, fy + 0.02 * r[1], mz + 0.18 * r[2])), A((0.20 * r[0], ln * r[1], 0.15 * r[2]))
        kit.ellipsoid("beak_low", nose_c - (0, -0.03 * r[1], 0.13 * r[2]), nose_r * (0.8, 0.85, 0.55), nose_m, "jaw")
    kit.ellipsoid("nose", nose_c, nose_r, nose_m, bone_head, morphs=lambda v: {"nose_scrunch": nose_c + (0, 0, 0.026 * h) + (v - nose_c) * (1.2, 1, 0.8)})

    def front(x, z):
        """y of the foremost surface of the face at (x, z)."""
        y = c[1]
        for cc, rr in solids:
            q = 1 - ((x - cc[0]) / rr[0]) ** 2 - ((z - cc[2]) / rr[2]) ** 2
            if q > 0:
                y = min(y, cc[1] - rr[1] * math.sqrt(q))
        return y

    # ---- mouth: a line that bends, and painted-on openings that grow out of it
    if species == "cat":
        mx, mw = mz - 0.13 * r[2], 0.44 * r[0]
    elif beak:
        mx, mw = nose_c[2] - 0.30 * r[2], 0.30 * r[0]
    else:
        mx, mw = mz - 0.55 * solids[1][1][2], 0.80 * solids[1][1][0]
    e1 = 0.005 * h

    def line(fz, wide=None):
        p = []
        for q in np.linspace(-1, 1, 25):
            x, z = q * mw * (wide(q) if wide else 1.0), mx + fz(q)
            p.append((x, front(x, z) - e1 * 0.4, z))
        return np.array(p)
    base_fz = lambda q: 0.10 * mw * q * q
    lrad = np.interp(np.abs(np.linspace(-1, 1, 25)), [0, 0.8, 1], [1, 1, 0.55]) * 0.0065 * h
    mv = lambda fz, wide=None: kit.tube_geometry(line(fz, wide), lrad, 8, 1.0, 2, up=(0, -1, 0))[0]
    side = lambda q, s: max(0.0, s * q)
    kit.tube("mouthline", line(base_fz), lrad, mouth_m, bone_head, seg=8, caps=2, up=(0, -1, 0), morphs={
        "smile.L": mv(lambda q: base_fz(q) + 0.55 * mw * side(q, 1) ** 2, lambda q: 1.12 if q > 0 else 1.0),
        "smile.R": mv(lambda q: base_fz(q) + 0.55 * mw * side(q, -1) ** 2, lambda q: 1.12 if q < 0 else 1.0),
        "frown.L": mv(lambda q: base_fz(q) - 0.60 * mw * side(q, 1) ** 1.7),
        "frown.R": mv(lambda q: base_fz(q) - 0.60 * mw * side(q, -1) ** 1.7),
        "grin": mv(lambda q: base_fz(q) + 0.45 * mw * q * q, lambda q: 1.15),
        "mouth_o": mv(lambda q: 0.12 * mw * (1 - q * q), lambda q: 0.45)})

    def opening(off, shape):
        """A disc on the face. shape(a, b): offsets in units of mw for a in -1..1 across and b in 0..1 downwards; None = hidden."""
        def fn(u, v):
            a = 2 * u - 1
            if shape is None:
                x, z = a * mw * 0.75, mx
                return (x, front(x, z) + 0.03 * h, z)
            dx, dz = shape(a, v)
            x, z = dx * mw, mx + dz * mw
            g = 0.016 * h                               # stay in front of every bump nearby, the faces between the points are flat
            return (x, min(front(x + i * g, z + j * g) for i in (-1, 0, 1) for j in (-1, 0, 1)) - off, z)
        return fn
    arc = lambda a: math.sqrt(max(0.0, 1 - a * a))
    D = lambda w, top, deep: (lambda a, b: (a * w, top * a * a - b * deep * arc(a)))
    kit.patch("mouth_open", opening(0, None), 20, 9, mouth_m, bone_head, {
        "mouth_open": opening(e1, D(0.72, 0.10, 1.05)),
        "mouth_o": opening(e1, lambda a, b: (a * 0.36, (1 - 2 * b) * 0.42 * arc(a) - 0.15)),
        "grin": opening(e1, D(1.12, 0.52, 0.62))}, flip=True)

    def tongue_out(u, v):
        x = (2 * u - 1) * 0.30 * mw * (1.0 if v < 0.6 else math.sqrt(max(0.05, 1 - ((v - 0.6) / 0.42) ** 2)))
        z = mx - v * 1.05 * mw
        return (x, front(x, z) - 0.018 * h * (1 - 0.6 * (2 * u - 1) ** 2), z)
    kit.patch("tongue", opening(0, None), 14, 7, tongue_m, bone_head, {
        "mouth_open": opening(e1 * 1.5, lambda a, b: (a * 0.42, -0.98 + (1 - b) * 0.42 * arc(a))), "tongue_out": tongue_out}, flip=True)
    kit.patch("teeth", opening(0, None), 20, 4, teeth_m, bone_head, {
        "grin": opening(e1 * 1.6, lambda a, b: (a * 1.02, 0.50 * a * a - 0.03 - b * 0.30 * arc(a))),
        "mouth_open": opening(e1 * 1.6, lambda a, b: (a * 0.50, 0.05 * a * a - 0.03 - b * 0.17 * arc(a)))}, flip=True)
    if species == "rabbit":
        kit.box("buckteeth", (0, front(0, mx - 0.012 * h) - 0.004 * h, mx - 0.018 * h), (0.040 * h, 0.010 * h, 0.036 * h), teeth_m, bone_head, bevel=0.004 * h)

    # ---- eyes
    for s, x in rc.SIDES:
        E = A(L[f"eye.{s}"][0])
        eb = f"eye.{s}"
        kit.ellipsoid(f"eyeball.{s}", E, (er,) * 3, white, eb, seg=24, rings=16)

        def disc(rad, ang_x, ang_z, ox=0.0, oz=0.0, E=E):
            def fn(u, v):
                a = 2 * math.pi * u
                px, pz = ox + ang_x * v * math.cos(a), oz + ang_z * v * math.sin(a)
                d = A((math.sin(px), -math.cos(px) * math.cos(pz), math.sin(pz) * math.cos(px)))
                return E + d / np.linalg.norm(d) * er * rad
            return fn
        slit = 0.72 if species in ("cat", "fox") else 0.95
        kit.patch(f"iris.{s}", disc(1.012, 0.66, 0.66), 24, 4, iris, eb, flip=True)
        kit.patch(f"pupil.{s}", disc(1.024, 0.40 * slit, 0.40), 24, 3, black, eb,
                  {"pupil_big": disc(1.024, 0.55, 0.57), "pupil_small": disc(1.024, 0.13 * slit, 0.17)}, flip=True)
        kit.patch(f"glint.{s}", disc(1.036, 0.12, 0.12, -0.20, 0.24), 12, 2, glint, eb, flip=True)

        # lids turn like a visor about the eye's left-right axis; elevation 0 = straight ahead, 90 = up
        def lidfn(edge, back, rad=1.10, E=E):
            def fn(u, v):
                az = math.radians(-88 + 176 * u)
                el = math.radians(back + (edge - back) * v)
                ro = er * (rad + 0.05 * v ** 6)
                return E + ro * A((math.sin(az), -math.cos(az) * math.cos(el), math.cos(az) * math.sin(el)))
            return fn

        def fix(back, open_e, closed_e):
            """Extra shape for the middle of a blink: moves the lid from the straight line back onto the ball."""
            o, cl, m = lidfn(open_e, back), lidfn(closed_e, back), lidfn(0.5 * (open_e + closed_e), back)
            return lambda u, v: o(u, v) + m(u, v) - 0.5 * (o(u, v) + cl(u, v))
        up_o, lo_o, shut = 52, -58, -28
        kit.patch(f"lid_up.{s}", lidfn(up_o, 125), 18, 8, lid, bone_head, {
            f"blink.{s}": lidfn(shut, 125), f"blink_mid.{s}": fix(125, up_o, shut), f"wide.{s}": lidfn(76, 125), f"squint.{s}": lidfn(26, 125),
            f"brow_down.{s}": lidfn(up_o - 16, 125), "grin": lidfn(up_o - 8, 125)}, flip=True)
        kit.patch(f"lid_low.{s}", lidfn(lo_o, -125), 18, 6, lid, bone_head, {
            f"blink.{s}": lidfn(shut - 1, -125), f"blink_mid.{s}": fix(-125, lo_o, shut - 1), f"wide.{s}": lidfn(-72, -125), f"squint.{s}": lidfn(-24, -125),
            f"smile.{s}": lidfn(-46, -125), "grin": lidfn(-40, -125)})

        # brows: dark strips above the eyes, they carry the acting
        zb = E[2] + er * 1.36

        def brow(inner=0.0, outer=0.0, mid=0.0, sx=x, E=E, zb=zb):
            t = np.linspace(0, 1, 9)                       # 0 = inner end
            p = []
            for q in t:
                bx = abs(E[0]) + er * (-0.78 + 1.60 * q)
                z = zb + er * (inner * (1 - q) + outer * q + (0.16 + mid) * math.sin(math.pi * q))
                p.append((sx * bx, min(front(sx * bx, z), E[1] - er * 0.55) - 0.006 * h, z))
            return kit.tube_geometry(p, np.interp(t, [0, 0.4, 1], [0.12, 0.15, 0.05]) * er, 8, 0.6, 2, up=(0, -1, 0))
        v0, f0, _ = brow()
        kit.add(f"brow.{s}", v0, f0, dark, bone_head, {
            f"brow_up.{s}": brow(0.42, 0.42, 0.16)[0], f"brow_down.{s}": brow(-0.62, -0.12, -0.05)[0], f"brow_sad.{s}": brow(0.46, -0.36, -0.02)[0],
            "nose_scrunch": brow(-0.32, 0.0)[0]})


def build_biped(asset_id, asset, collection):
    look = asset.look
    species = look["species"]
    p = {"species": species}
    rig = rc.build_biped(asset_id, asset.height, p)
    bpy.context.scene.collection.objects.unlink(rig)
    collection.objects.link(rig)
    L = rc.layout(asset.height, p)
    P, h = L["p"], asset.height
    crowd = asset_id.startswith("CRD")
    kit = mk.Kit(asset_id)
    fur = kit.mat("fur", look["fur"], noise=0.08, sheen=0.4)
    light = kit.mat("light", look["light"], sheen=0.4)
    dark = kit.mat("dark", look.get("dark", _shade(look["fur"], 0.55)))
    coat = kit.mat("coat", look["coat"], rough=0.9, sheen=0.5, noise=0.05)
    pink = kit.mat("earpink", "#EFA79A" if species != "penguin" else look["fur"])
    hand_m = kit.mat("mittens", look["hands"]) if "hands" in look else (light if species == "cat" else fur)
    bird = species in ("penguin", "owl")

    # ---- body
    hip_z, neck_z = L["hips"][0].z, L["neck"][0].z
    span = neck_z - hip_z
    prof = {"cat": ([-0.12, -0.06, 0.1, 0.3, 0.55, 0.8, 0.95, 1.04], [0.55, 0.90, 1.04, 1.0, 0.86, 0.68, 0.52, 0.34]),
            "bear": ([-0.22, -0.08, 0.15, 0.4, 0.7, 0.88, 1.0, 1.06], [0.50, 0.84, 1.03, 1.05, 0.95, 0.76, 0.52, 0.30]),
            "fox": ([-0.12, 0.0, 0.2, 0.45, 0.7, 0.88, 0.98, 1.03], [0.60, 0.95, 1.0, 0.86, 1.0, 0.92, 0.55, 0.38]),
            "penguin": ([-0.10, 0.02, 0.25, 0.5, 0.8, 0.95, 1.05, 1.12], [0.55, 0.86, 1.03, 1.02, 0.90, 0.82, 0.74, 0.60])}
    zt, zr = prof.get({"mouse": "cat", "rabbit": "cat", "owl": "penguin"}.get(species, species))
    t = np.linspace(zt[0], zt[-1], 22)
    rad = np.interp(t, zt, zr) * P["torso_w"] * h
    chain = mk.Chain([(b, *L[b]) for b in ("hips", "spine_01", "spine_02", "chest")])
    at = lambda q: chain.weight(float(np.clip(q, 0, 1)) * chain.S[-1])
    pts = np.stack([np.zeros_like(t), np.zeros_like(t), hip_z + t * span], 1)
    flat = P["torso_d"] / P["torso_w"]
    if species == "bear" and not crowd:
        body = lambda c, n: np.where(np.abs(np.arctan2(c[:, 0], -c[:, 1])) < 0.30, light, np.where(c[:, 2] > hip_z + 0.86 * span, fur, coat))
    elif bird:
        body = lambda c, n: np.where(np.abs(np.arctan2(c[:, 0], -c[:, 1])) < 0.85, light, coat if species == "owl" else fur)
    elif species == "fox" and not crowd:
        body = lambda c, n: np.where(np.abs(np.arctan2(c[:, 0], -c[:, 1])) < 0.30, light, coat)
    else:
        body = coat
    kit.tube("torso", pts, rad, body, [at(q) for q in t], seg=26, squash=flat, up=(0, -1, 0), round=0.22)
    if species in ("cat", "mouse", "rabbit") or (species in ("fox", "bear") and crowd):          # the skirt of a coat
        q0 = max(-0.24, -0.42 * hip_z / span)                                                     # ends above the knee, so that feet and legs can be judged
        tt = np.linspace(0.36, q0, 6)
        kit.tube("skirt", [(0, 0, hip_z + q * span) for q in tt], np.interp(tt, [q0, 0.36], [1.24, 1.04]) * P["torso_w"] * h, coat,
                 [at(q) for q in tt], seg=26, squash=flat, up=(0, -1, 0), caps=1, round=0.06)
    if asset_id == "CHR_marmalade":
        wood = kit.mat("toggle", "#B98A54")
        for i, q in enumerate((0.70, 0.44, 0.18)):
            y = -np.interp(q, zt, zr) * P["torso_d"] * h * (1.06 if q > 0.3 else 1.14)
            z = hip_z + q * span
            kit.tube(f"toggle{i}", [(-0.03 * h, y, z), (0.03 * h, y, z)], [0.010 * h] * 2, wood, [at(q)] * 2, seg=8)
    if "apron" in look:
        ap = kit.mat("apron", look["apron"], rough=0.95)

        def apron(u, v):
            q = 0.74 - 1.02 * v
            a = math.radians((-52 + 104 * u) * (0.55 + 0.6 * min(1, v * 2.2)))
            k = np.interp(q, zt, zr) * h * (1.10 if q > 0.34 else 1.30)
            return (k * P["torso_w"] * math.sin(a), -k * P["torso_d"] * math.cos(a), hip_z + q * span)
        kit.patch("apron", apron, 14, 12, ap, [at(0.74 - 1.02 * j / 12) for j in range(13) for _ in range(15)], flip=True)

    # ---- limbs
    aw, lw = {"cat": (0.050, 0.055), "mouse": (0.045, 0.050), "bear": (0.072, 0.085), "rabbit": (0.040, 0.062), "fox": (0.032, 0.040), "penguin": (0.050, 0.05),
              "owl": (0.062, 0.03)}[species]
    footc = kit.mat("feet", look.get("nose", "#D9A24A")) if bird else (light if species == "cat" else fur)
    for s, x in rc.SIDES:
        ch = mk.Chain([(f"{b}.{s}", *L[f"{b}.{s}"]) for b in ("upper_arm", "forearm")], 7, 0.45)
        pt = np.array(ch.pts)
        w = ch.weights
        w[0] = {f"shoulder.{s}": 0.6, f"upper_arm.{s}": 0.4}
        if bird:                                   # flippers and wings: flat, broad, tapering
            hd = A(L[f"hand.{s}"][1]) - A(L[f"hand.{s}"][0])
            wr = A(L[f"hand.{s}"][0])
            pt = np.vstack([pt, [wr + hd * 0.6, wr + hd * 1.25]])
            w = w + [{f"hand.{s}": 1.0}] * 2
            rr = np.interp(np.linspace(0, 1, len(pt)), [0, 0.25, 0.7, 1], [0.9, 1.35, 1.1, 0.45]) * aw * h
            kit.tube(f"arm.{s}", pt, rr, coat if species == "owl" else fur, w, seg=14, squash=0.38, up=A(L[f"palm.{s}"]))
            for f in "abc":
                for k in ("01", "02"):
                    a0, a1 = L[f"finger_{f}_{k}.{s}"]
                    kit.tube(f"feather{f}{k}.{s}", [a0, a1], [0.017 * h, 0.012 * h], fur, f"finger_{f}_{k}.{s}", seg=8, caps=2)
        else:
            rr = np.interp(ch.t, [0, 0.5, 1], [1.15, 0.95, 0.90]) * aw * h
            kit.tube(f"arm.{s}", pt, rr, coat if species != "bear" or crowd else fur, w, seg=14, up=(0, -1, 0))
            H0, H1 = (A(q) for q in L[f"hand.{s}"])
            pm, d = A(L[f"palm.{s}"]), H1 - H0
            d = d / np.linalg.norm(d)
            R = np.stack([d, np.cross(pm, d), pm], 1)
            hs = P["hand"] * h
            kit.ellipsoid(f"palm.{s}", H0 + d * hs * 0.34, (hs * 0.48, hs * 0.46, hs * 0.32), hand_m, f"hand.{s}", rot=R, seg=16, rings=10)
            for f in ("finger_a", "finger_b", "finger_c", "thumb"):
                for k, rk in (("01", 1.0), ("02", 0.88)):
                    a0, a1 = L[f"{f}_{k}.{s}"]
                    kit.tube(f"{f}{k}.{s}", [a0, a1], [hs * 0.155 * rk, hs * 0.145 * rk], hand_m, f"{f}_{k}.{s}", seg=8, caps=2)
        lg = mk.Chain([(f"{b}.{s}", *L[f"{b}.{s}"]) for b in ("thigh", "shin")], 6, 0.45)
        kit.tube(f"leg.{s}", lg, np.interp(lg.t, [0, 0.45, 1], [1.25, 1.0, 0.72]) * lw * h, footc if bird else fur, seg=14, up=(0, -1, 0))
        fl, an = P["foot"] * h, P["ankle"] * h
        hx = x * P["hip"] * h
        heel, ball = L[f"sole.{s}"]["heel"].y, L[f"sole.{s}"]["ball"].y

        def flatten(v):
            v = v.copy()
            v[:, 2] = np.maximum(v[:, 2], -0.72)
            return v
        thick = an * (0.45 if bird else 0.70)
        kit.ellipsoid(f"foot.{s}", (hx, (heel + ball) * 0.5, thick * 0.72), (fl * 0.27, (heel - ball) * 0.62, thick), footc, f"foot.{s}", shape=flatten, seg=16, rings=10)
        kit.ellipsoid(f"toe.{s}", (hx, ball - fl * 0.08, thick * 0.65), (fl * 0.29, fl * 0.22, thick * 0.90), footc, f"toe.{s}", shape=flatten, seg=16, rings=10)

    # ---- tail
    tc = mk.Chain([(f"tail_{i:02d}", *L[f"tail_{i:02d}"]) for i in range(1, 7)], 4, 0.5)
    prof_t = {"cat": ([0, 0.1, 0.8, 1], [0.034, 0.040, 0.046, 0.040]), "mouse": ([0, 1], [0.017, 0.007]), "fox": ([0, 0.2, 0.62, 0.9, 1], [0.03, 0.055, 0.085, 0.045, 0.018]),
              "rabbit": ([0, 0.5, 1], [0.035, 0.055, 0.035]), "bear": ([0, 0.5, 1], [0.03, 0.045, 0.03]), "penguin": ([0, 1], [0.05, 0.012]), "owl": ([0, 0.6, 1], [0.05, 0.075, 0.05])}[species]
    if species == "cat":
        rm = [light if q > 0.86 else dark if (0.22 < q < 0.30 or 0.44 < q < 0.52 or 0.66 < q < 0.74) else fur for q in tc.t]
    elif species == "fox":
        rm = [light if q > 0.70 else fur for q in tc.t]
    else:
        rm = [pink if species == "mouse" else light if species == "rabbit" else fur] * len(tc.t)
    kit.tube("tail", tc, np.interp(tc.t, *prof_t) * h, fur, seg=12, squash=0.35 if bird else 1.0, up=(0, 0, 1), ring_mats=rm)

    # ---- head
    c, r = A(L["head_centre"]), A(L["head_radii"])
    ex, ez, er = L["eye.L"][0].x, L["eye.L"][0].z, L["eye_radius"]

    def cheeks(v):
        low = np.exp(-((v[:, 2] + 0.35) / 0.42) ** 2)
        v = v.copy()
        v[:, 0] *= 1 + (0.03 if bird else 0.10) * low
        return v

    def puff(v):
        d = v - c
        low = np.exp(-((d[:, 2] / r[2] + 0.38) / 0.30) ** 2) * np.clip(-d[:, 1] / r[1] + 0.3, 0, 1)
        n = v.copy()
        n[:, 0] += np.sign(d[:, 0]) * np.minimum(1, np.abs(d[:, 0]) / (0.5 * r[0])) * low * 0.17 * r[0]
        n[:, 1] -= low * 0.05 * r[1]
        return {"cheek_puff": n}
    if species == "penguin":
        hm = lambda q, n: np.where((q[:, 1] < -0.45 * r[1]) & (((np.abs(q[:, 0]) - ex) / (0.55 * r[0])) ** 2 + ((q[:, 2] - c[2] + 0.12 * r[2]) / (0.62 * r[2])) ** 2 < 1), light, fur)
    elif species == "owl":
        hm = lambda q, n: np.where((q[:, 1] < -0.3 * r[1]) & ((np.abs(q[:, 0]) - ex) ** 2 + (q[:, 2] - ez) ** 2 < (1.55 * er) ** 2), light, fur)
    elif species == "cat":                        # tabby: an M on the forehead, stripes on the cheeks
        def hm(q, n):
            x_, z_ = np.abs(q[:, 0]) / r[0], (q[:, 2] - c[2]) / r[2]
            stripes = ((q[:, 1] < 0.1 * r[1]) & (x_ > 0.72) & (np.mod(z_ + 0.1, 0.34) < 0.13) & (np.abs(z_) < 0.55)) | (
                (q[:, 1] < 0) & (z_ > 0.50) & (np.mod(x_ + 0.045, 0.22) < 0.09) & (x_ < 0.40))
            return np.where(stripes, dark, fur)
    elif species == "fox":
        hm = lambda q, n: np.where((q[:, 2] < c[2] - 0.12 * r[2]) & (q[:, 1] < 0.3 * r[1]), light, fur)
    else:
        hm = fur
    kit.tube("neck", [A(L["neck"][0]) - (0, 0, 0.03 * h), A(L["head"][0]) + (0, 0, 0.04 * h)], [min(0.075, P["torso_w"] * 0.5) * h] * 2, fur, "neck", seg=14)
    kit.ellipsoid("head", c, r, hm, "head", shape=cheeks, seg=44, rings=28, morphs=puff)
    _face(kit, L, look, species)

    # ---- ears
    el = P["ear"] * h
    for s, x in rc.SIDES:
        e0, e1 = (A(q) for q in L[f"ear_01.{s}"])
        e2 = A(L[f"ear_02.{s}"][1])
        d = (e2 - e0) / max(np.linalg.norm(e2 - e0), 1e-9)
        if species in ("cat", "fox", "owl", "rabbit"):
            ch = mk.Chain([(f"ear_01.{s}", e0, e1), (f"ear_02.{s}", e1, e2)], 5, 0.5)
            if species == "rabbit":
                rr, sq = np.interp(ch.t, [0, 0.2, 0.55, 0.9, 1], [0.55, 0.85, 1.0, 0.65, 0.35]) * 0.048 * h, 0.35
            else:
                rr, sq = np.interp(ch.t, [0, 0.15, 1], [1.0, 0.98, 0.14]) * el * (0.30 if species == "owl" else 0.46), 0.30
            kit.tube(f"ear.{s}", ch, rr, dark if species == "owl" else fur, seg=14, squash=sq, up=(0, -1, 0))
            if species != "owl":
                inner = ch.pts[1:-1].copy()
                inner[:, 1] -= rr[1:-1] * sq * 0.45
                kit.tube(f"earin.{s}", inner, rr[1:-1] * 0.68, pink, ch.weights[1:-1], seg=12, squash=sq * 0.95, up=(0, -1, 0))
        elif species in ("mouse", "bear"):
            R = mk.rot_xyz(0, math.degrees(math.atan2(d[0], d[2])), 0)
            mid = e0 + d * el * 0.50
            k = np.clip((mk.Kit.sphere(24, 12)[0][:, 2] + 0.35) / 0.9, 0, 1)
            wf = [{f"ear_01.{s}": float(1 - q), f"ear_02.{s}": float(q)} for q in k]
            kit.ellipsoid(f"ear.{s}", mid, (el * 0.52, el * 0.10, el * 0.52), fur, wf, rot=R, seg=24, rings=12)
            kit.ellipsoid(f"earin.{s}", mid + (0, -el * 0.05, 0), (el * 0.40, el * 0.09, el * 0.40), pink, wf, rot=R, seg=24, rings=12)

    # ---- hat
    if look.get("hat", "none") != "none":
        hc = kit.mat("hat", look["hat_color"], rough=0.95, sheen=0.6, noise=0.06)
        cream = kit.mat("pompom", "#F6EAD2", rough=1.0, sheen=0.8)
        zb = c[2] + r[2] * 0.70
        rb = r[0] * 0.70 * (0.86 if species in ("cat", "rabbit", "fox") else 1.0)
        ch = mk.Chain([(f"hat_{i:02d}", *L[f"hat_{i:02d}"]) for i in range(1, 4)], 5, 0.6)
        slouch = look["hat"] == "slouch"
        pt = np.vstack([[(0, 0.02 * h, zb)], ch.pts[1:]])
        rr = np.interp(ch.t, [0, 0.12, 0.35, 0.7, 1.0], [1.0, 1.02, 0.86, 0.50, 0.20] if slouch else [1.0, 1.0, 0.85, 0.50, 0.12]) * rb
        sq = min(1.0, r[1] / r[0] * 1.08)
        kit.tube("hat", pt, rr, hc, ch.weights, seg=24, squash=sq, up=(0, -1, 0))
        kit.torus("hatbrim", (0, 0.02 * h, zb), rb, rb * 0.17, hc if slouch else cream, "hat_01", scale=(1, sq, 1))
        kit.ellipsoid("pompom", A(L["hat_03"][1]) + (0, 0.01 * h, 0), (0.24 * rb + 0.012 * h,) * 3, cream, "hat_03", seg=16, rings=10)

    # ---- scarf, bow tie, spectacles, whiskers
    if "scarf" in look:
        sc = kit.mat("scarf", look["scarf"], rough=0.95, sheen=0.6, noise=0.10)
        rn = max(0.45 * P["torso_w"], 0.055) * h * 1.12
        kit.torus("scarfring", (0, -0.004 * h, neck_z - 0.004 * h), rn, 0.034 * h, sc, "chest", scale=(1.12, 1.0, 1.15))
        for k in "ab":
            ch = mk.Chain([(f"scarf_{k}_{i:02d}", *L[f"scarf_{k}_{i:02d}"]) for i in range(1, 5)], 4, 0.5)
            off = A((0, -0.012 * h if k == "a" else 0.012 * h, 0))
            kit.tube(f"scarf_{k}", ch.pts + off, np.full(len(ch.t), 0.040 * h), sc, ch.weights, seg=12, squash=0.32, up=(0, -1, 0), caps=1)
    if "bow" in look:
        bc = kit.mat("bow", look["bow"], rough=0.5)
        yb, zb = -P["torso_d"] * h * 0.86, neck_z - 0.02 * h
        for x in (1, -1):
            kit.ellipsoid(f"bow{x}", (x * 0.055 * h, yb, zb), (0.055 * h, 0.022 * h, 0.040 * h), bc, "chest", seg=12, rings=8)
        kit.ellipsoid("bowknot", (0, yb - 0.01 * h, zb), (0.02 * h,) * 3, bc, "chest", seg=10, rings=8)
    if asset_id == "CHR_hoot":
        gold = kit.mat("spectacles", "#D8B35A", rough=0.25, metal=1.0)
        for s, x in rc.SIDES:
            kit.torus(f"glass.{s}", A(L[f"eye.{s}"][0]) + (0, -er * 1.05, -0.35 * er), er * 0.95, 0.008 * h, gold, "head", rot=mk.rot_xyz(90))
    if species == "cat":
        wh = kit.mat("whisker", "#F7F2E8")
        for x in (1, -1):
            for i in (-1, 0, 1):
                a0 = A((x * 0.30 * r[0], c[1] - 0.98 * r[1], L["head"][0].z + 0.235 * 2 * r[2] + i * 0.016 * h))
                a1 = a0 + A((x * 0.17 * h, 0.03 * h, i * 0.030 * h + 0.004 * h))
                kit.tube(f"whisker{x}{i}", [a0, (a0 + a1) / 2 + (0, 0, 0.006 * h), a1], [0.0022 * h, 0.0016 * h, 0.0008 * h], wh, "head", seg=5, caps=0)
    ob = kit.skinned(f"{asset_id}_body", collection, rig, rc.FACE_KEYS)
    add_blink_mid(ob)
    return rig


def add_blink_mid(ob):
    """blink_mid.* = 4 v (1 - v) of blink.*: keeps the lids outside the eyeball half way through a blink."""
    keys = ob.data.shape_keys
    for s in "LR":
        k = keys.key_blocks.get(f"blink_mid.{s}")
        if not k:
            continue
        d = k.driver_add("value").driver
        d.type = "SCRIPTED"
        v = d.variables.new()
        v.name, v.type = "b", "SINGLE_PROP"
        v.targets[0].id_type = "KEY"
        v.targets[0].id = keys
        v.targets[0].data_path = f'key_blocks["blink.{s}"].value'
        d.expression = "4*b*(1-b)"


def build_quadruped(asset_id, asset, collection):
    look, h = asset.look, asset.height
    rig = rc.build_quadruped(asset_id, h)
    bpy.context.scene.collection.objects.unlink(rig)
    collection.objects.link(rig)
    B = {b.name: (A(b.head_local), A(b.tail_local)) for b in rig.data.bones}
    kit = mk.Kit(asset_id)
    fur, light = kit.mat("fur", look["fur"], noise=0.08, sheen=0.4), kit.mat("light", look["light"], sheen=0.4)
    dark = kit.mat("dark", _shade(look["fur"], 0.55))
    red, brass = kit.mat("harness", look["coat"], rough=0.5), kit.mat("bells", "#E3B45A", rough=0.25, metal=1.0)
    horn = kit.mat("antler", "#B99B74", rough=0.7)
    ch = mk.Chain([(b, *B[b]) for b in ("hips", "spine_01", "spine_02", "chest")], 5, 0.5)
    kit.tube("torso", ch.pts - A((0, 0, 0.10 * h)), np.interp(ch.t, [0, 0.2, 0.55, 0.85, 1], [0.13, 0.185, 0.17, 0.195, 0.14]) * h,
             lambda c, n: np.where(n[:, 2] < -0.75, light, fur), ch.weights, seg=22, squash=1.12, up=(0, 0, 1), caps=4)
    n0 = B["neck_01"][0]
    nk = mk.Chain([("chest", n0 + (0, 0.10 * h, -0.10 * h), n0), ("neck_01", *B["neck_01"]), ("neck_02", *B["neck_02"])], 4, 0.5)
    kit.tube("neck", nk, np.interp(nk.t, [0, 0.4, 1], [0.15, 0.115, 0.085]) * h, lambda c, n: np.where(n[:, 1] < -0.6, light, fur), seg=16, up=(0, -1, 0))
    hd0, hd1 = B["head"]
    kit.tube("head", np.linspace(hd0 + (0, 0.03 * h, 0), hd1, 9), np.array([0.075, 0.105, 0.112, 0.10, 0.082, 0.070, 0.066, 0.066, 0.055]) * h,
             lambda c, n: np.where(c[:, 1] < hd1[1] + 0.09 * h, light, fur), "head", seg=20, up=(0, 0, 1), caps=4)
    kit.tube("jaw", [B["jaw"][0], B["jaw"][1]], [0.045 * h, 0.038 * h], light, "jaw", seg=12)
    kit.ellipsoid("nose", hd1 + (0, -0.045 * h, 0.030 * h), (0.045 * h, 0.03 * h, 0.032 * h), kit.mat("nose", look["nose"], rough=0.25, coat=0.6), "head")
    er = 0.040 * h
    white, iris = kit.mat("eyewhite", "#F4F1EA", rough=0.12, coat=1.0), kit.mat("iris", look["eye"], rough=0.1, coat=1.0)
    lid, glint = kit.mat("lid", _shade(look["fur"], 0.8)), kit.mat("catchlight", "#FFFFFF", emit=2.0)
    bulbs = [kit.mat(f"bulb{i}", c, emit=4.0) for i, c in enumerate(("#FFC24A", "#FF5A4A", "#48E0C8", "#A07BFF"))]
    for s, x in rc.SIDES:
        E, ET = B[f"eye.{s}"]
        f = (ET - E) / np.linalg.norm(ET - E)
        right = np.cross((0, 0, 1.0), f)
        right /= np.linalg.norm(right)
        u_ = np.cross(f, right)
        kit.ellipsoid(f"eyeball.{s}", E, (er,) * 3, white, f"eye.{s}", seg=20, rings=14)

        def disc(rad, ang, ox=0.0, oz=0.0, E=E, f=f, right=right, u_=u_):
            def fn(u, v):
                a = 2 * math.pi * u
                a1, a2 = math.sin(ox + ang * v * math.cos(a)), math.sin(oz + ang * v * math.sin(a))
                return E + er * rad * (a1 * right + a2 * u_ + math.sqrt(max(0, 1 - a1 * a1 - a2 * a2)) * f)
            return fn
        kit.patch(f"iris.{s}", disc(1.02, 0.95), 20, 4, iris, f"eye.{s}", flip=True)
        kit.patch(f"glint.{s}", disc(1.04, 0.16, -0.2, 0.35), 10, 2, glint, f"eye.{s}", flip=True)

        def lidfn(edge, back, E=E, f=f, right=right, u_=u_):
            def fn(u, v):
                az, el = math.radians(-88 + 176 * u), math.radians(back + (edge - back) * v)
                return E + er * 1.12 * (math.sin(az) * right + math.cos(az) * math.cos(el) * f + math.cos(az) * math.sin(el) * u_)
            return fn
        for nm, o, cl, b in (("up", 48, -26, 125), ("low", -60, -27, -125)):
            lo, lc, lm = lidfn(o, b), lidfn(cl, b), lidfn((o + cl) / 2, b)
            kit.patch(f"lid_{nm}.{s}", lo, 14, 7, lid, "head", {
                f"blink.{s}": lc, f"blink_mid.{s}": lambda u, v, lo=lo, lc=lc, lm=lm: lo(u, v) + lm(u, v) - 0.5 * (lo(u, v) + lc(u, v)),
                f"wide.{s}": lidfn(o * 1.35, b), f"squint.{s}": lidfn(o * 0.5, b)}, flip=nm == "up")
        e = mk.Chain([(f"ear_01.{s}", *B[f"ear_01.{s}"]), (f"ear_02.{s}", *B[f"ear_02.{s}"])], 5, 0.5)
        kit.tube(f"ear.{s}", e, np.interp(e.t, [0, 0.4, 1], [0.6, 1.0, 0.15]) * 0.042 * h, fur, seg=12, squash=0.35, up=(0, -1, 0))
        a0, a1 = B[f"antler.{s}"]
        beam = np.array([a0, a0 + (x * 0.09 * h, 0.06 * h, 0.10 * h), a0 + (x * 0.17 * h, 0.09 * h, 0.23 * h), a1])
        tt = np.linspace(0, 1, 12)
        curve = np.stack([np.interp(tt, np.linspace(0, 1, 4), beam[:, i]) for i in range(3)], 1)
        kit.tube(f"antler.{s}", curve, np.linspace(0.020, 0.009, 12) * h, horn, f"antler.{s}", seg=8, caps=2)
        for j, (k, d) in enumerate(((3, (0.02 * x, -0.10, 0.06)), (6, (0.05 * x, -0.07, 0.10)), (9, (0.07 * x, -0.03, 0.08)))):
            tip = curve[k] + A(d) * h
            kit.tube(f"tine{j}.{s}", [curve[k], tip], [0.012 * h, 0.006 * h], horn, f"antler.{s}", seg=7, caps=2)
            kit.ellipsoid(f"bulb{j}.{s}", tip, (0.016 * h,) * 3, bulbs[(j + (x > 0)) % 4], f"antler.{s}", seg=10, rings=6)
        for bones, radii in (((f"upper_arm.{s}", f"forearm.{s}", f"cannon_f.{s}"), [0.080, 0.056, 0.036, 0.032]),
                             ((f"thigh.{s}", f"shin.{s}", f"cannon_b.{s}"), [0.115, 0.070, 0.038, 0.034])):
            lg = mk.Chain([(b, *B[b]) for b in bones], 5, 0.4)
            kit.tube(bones[0] + "leg", lg, np.interp(lg.t, [0, 0.33, 0.66, 1], radii) * h, fur, seg=12, up=(0, -1, 0))
        for b in (f"hoof_f.{s}", f"hoof_b.{s}"):
            q0 = B[b][0]
            kit.tube(b, [(q0[0], q0[1] - 0.02 * h, 0.060 * h), (q0[0], q0[1] - 0.035 * h, 0.002 * h)], [0.036 * h, 0.050 * h], dark, b, seg=12, caps=0, up=(0, -1, 0))
    kit.tube("tail", [B["tail_01"][0], B["tail_01"][1], B["tail_02"][1]], np.array([0.035, 0.05, 0.02]) * h, light, [{"tail_01": 1}, {"tail_01": 0.5, "tail_02": 0.5}, {"tail_02": 1}], seg=10)
    for i, (y, bone, rr) in enumerate(((-0.25, "chest", 0.225), (0.10, "spine_01", 0.20))):
        kit.torus(f"harness{i}", (0, y * h, 0.80 * h), rr * h, 0.018 * h, red, bone, rot=mk.rot_xyz(90), scale=(0.93, 1.10, 1.6))
        for a in np.linspace(-0.9, 0.9, 5):
            kit.ellipsoid(f"bell{i}{a:.1f}", (math.sin(a) * rr * h * 0.98, (y - 0.03) * h, 0.80 * h - math.cos(a) * rr * h * 1.12), (0.022 * h,) * 3, brass, bone, seg=10, rings=8)
    ob = kit.skinned(f"{asset_id}_body", collection, rig, rc.FACE_KEYS)
    add_blink_mid(ob)
    return rig
