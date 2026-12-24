"""Bramble, bear, 2.20 m. A rounded barrel on small legs, a small head sunk into huge shoulders, a big soft lower lip, a waistcoat that is one button short of fitting."""
import numpy as np

import critter as c
import critter_geo as g
import wardrobe as w
from critter_geo import A, smoothstep

ASSET_ID, HEIGHT = "CHR_bramble", 2.20
FUR, LIGHT, VEST = "#7C4B3A", "#F3DDC6", "#D01C5C"
PROPS = {"species": "bear", "legs": 0.165, "head": 0.235, "head_w": 0.128, "head_d": 0.118, "torso_w": 0.245, "torso_d": 0.215, "shoulder": 0.198, "hip": 0.108, "arm": 0.385, "arm_drop": 56,
         "hand": 0.150, "foot": 0.190, "ankle": 0.048, "ear": 0.060, "ear_x": 0.094, "ear_spread": 42, "eye_x": 0.0405, "eye_h": 0.655, "eye_r": 0.0265, "scarf": 0.20}


def build(quality):
    h = HEIGHT
    U = lambda *v: A(*v) * h
    cr = c.Critter(ASSET_ID, quality, h, PROPS, bend=dict(spine=(0.02 * h, 0.012 * h, 0.0, -0.010 * h, -0.030 * h), head=-0.060 * h))
    L, sp = cr.L, c.spine(cr)

    # ---- a barrel
    body = cr.clay()
    body.tube("torso", [U(0, 0.018, 0.262), U(0, 0.0, 0.36), U(0, 0.004, 0.53), U(0, 0.002, 0.655)], A(0.196, 0.232, 0.222, 0.165) * h, sp, 0, "torso", squash=((0, 1, 0), 0.90))
    body.ell("belly", U(0, -0.055, 0.335), U(0.222, 0.190, 0.185), {"hips": 0.35, "spine_01": 0.65}, 0.08 * h, "torso")
    body.ell("hump", U(0, 0.055, 0.655), U(0.165, 0.125, 0.115), {"chest": 1.0}, 0.10 * h, "torso")
    body.ell("seat", U(0, 0.075, 0.215), U(0.186, 0.146, 0.105), "hips", 0.08 * h, "torso")
    body.ell("neck", U(0, -0.030, 0.745), U(0.140, 0.125, 0.100), {"chest": 0.45, "neck": 0.55}, 0.10 * h, "torso")
    c.arms(cr, body, (0.092, 0.088, 0.080, 0.084, 0.072), "arm", 0.09)
    c.legs(cr, body, (0.106, 0.090, 0.066, 0.058), "torso", 0.035)
    body.floor(0.012 * h, 0.01 * h)

    def tint(V, N, tags, C):                                            # a lighter chest
        q = V / h
        m = smoothstep(1.15, 0.75, np.linalg.norm((q - A(0, -0.20, 0.40)) / A(0.135, 0.15, 0.235), axis=1)) * smoothstep(0.1, -0.2, N[:, 1])
        return c.mixc(FUR, LIGHT, m)
    cr.solid(body, {"torso": ("fur", FUR), "arm": ("fur", FUR)}, tint=tint)

    # ---- the waistcoat: open in a V at the top, closed by two buttons, and the lowest one gives up
    B, arm = c.sleeveless(cr, body, 0.485, (0.50, 0.010), (0.68, -0.026))
    neck = lambda X: np.minimum(0.112 * h - np.abs(X[:, 0]), X[:, 2] - np.where(X[:, 1] > 0, 0.762 + 0.05 * (X[:, 0] / (0.112 * h)) ** 2, 0.700) * h)      # round at the back

    def front(X):                                                       # half width of the opening at each height
        z = X[:, 2] / h
        half = np.interp(z, [0.20, 0.265, 0.335, 0.455, 0.60, 0.72], [0.115, 0.062, 0.006, 0.006, 0.075, 0.118])
        return np.where(X[:, 1] < 0.02 * h, half * h - np.abs(X[:, 0]), -h)
    region = lambda X: np.maximum.reduce([0.225 * h + 0.030 * h * np.clip(X[:, 1] / (0.2 * h), -1, 1) - X[:, 2], neck(X), arm(X), front(X)])
    cr.garment(B, region, 0.011, ("plaid", VEST), weights=c.vest_weights(cr, body, ["torso"], bottom=0.485), hem=0.006, hem_w=0.014, k=0.007, uv_r=0.225 * h, cell=0.62 * cr.lod["cell"] * h)
    for x, z in ((0.0, 0.440), (0.0, 0.350), (-0.066, 0.268)):          # the last button hangs on one side of the gap
        c.button(cr, B, x * h, z * h, 0.0135 * h, "#C9973A", "metal", ["torso"], 0.014 * h)
    c.hand(cr, FUR, fat=1.0, pads="#3A2318", thumb=1.1)
    c.foot(cr, FUR, wide=0.31, high=0.95, toes=3, toe_r=0.40)
    cr.ball(cr.at("tail_01") + U(0, 0.055, -0.005), U(0.042, 0.042, 0.042), ("fur", FUR), "tail_01")

    # ---- a small head with a big muzzle
    hc = A(L["head_centre"])
    head = cr.clay()
    head.ell("skull", hc + U(0, 0.012, 0.006), U(0.128, 0.118, 0.108), "head", 0, "head")
    for x in (1, -1):
        head.ell(f"cheek{x}", hc + U(x * 0.070, -0.030, -0.045), U(0.070, 0.075, 0.062), "head", 0.05 * h, "head")
        head.ell(f"pad{x}", hc + U(x * 0.026, -0.128, -0.030), U(0.046, 0.050, 0.036), "head", 0.03 * h, "head")
    head.ell("bridge", hc + U(0, -0.090, -0.016), U(0.044, 0.072, 0.034), "head", 0.04 * h, "head")
    head.ell("lip", hc + U(0, -0.122, -0.072), U(0.056, 0.050, 0.026), "jaw", 0.018 * h, "head")
    mz = hc[2] - 0.055 * h
    H = c.Head(cr, head, hc + U(0, -0.02, -0.035), mz, 0.058 * h, curl=0.40, jaw=1.1, chin=(0.7, 1.7))
    H.mouth_shapes(cheeks=0.35, puffs=0.55)
    H.mouth_inside(teeth="#F6EBD6", teeth_h=0.22, teeth_w=0.62)
    H.eyes(iris="#8A4C1C", lid=c.hexed(c.mixc(FUR, "#D8B09A", 0.35)), pale=0.34, size=1.02, pupil=0.62, gaze_light=2.6, yaw=6, glint=0.18, rim_w=1.4, lids={"open": ((44, 55, 42), (-38, -49, -39)), "blink": ((-16, -10, -20), (-17, -11, -21))})      # shut above the muzzle and a little paler, or nobody sees the lash line
    H.brows(c.shade(FUR, 0.60), high=1.84, wide=1.10, thick=0.27, arch=0.28, inner=-0.70, move=1.2, out=0.45, tilt=-0.46)
    H.nose(hc[2] - 0.008 * h, U(0.029, 0.021, 0.019), "#1E1410", tri=0.35, out=0.30)

    def htint(P, N):
        q = (P - hc) / h
        m = smoothstep(0.108, 0.078, np.linalg.norm((q - A(0, -0.150, -0.045)) / A(1.0, 1.25, 0.90), axis=1))
        return c.mixc(FUR, LIGHT, m)
    H.finish(htint, "fur", FUR, lips="#3A1E16")
    e0, e2 = A(L["ear_01.L"][0]), A(L["ear_02.L"][1])
    c.ear(cr, [e0 - 0.35 * (e2 - e0), e2], lambda t: 0.036 * h * c.rounded(t, 0.7), cr.line("ear_01.L", "ear_02.L"), FUR, "#8F6450", cup=0.40, thick=0.010 * h, face=(0.15, -1, 0), both=True, margin=0.78)

    # ---- where things are held (axes = the prop's axes)
    lips = H.upper(0.0)
    cr.attach("ATT_PRP_tuba", "chest", lips + A(0, -0.330 - 0.004, -0.420))
    cr.attach("ATT_PRP_present_01", "chest", (0, -0.245 * h - 0.24, 0.415 * h))
    top = head.trace(hc, A([[0, 0.10, 0.995]]), 0.5 * h)[0]
    cr.attach("ATT_pip_ride", "head", hc + A(0, 0.10, 0.995) * top)
    return cr.finish()
