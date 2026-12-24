"""ENV_lake: the ice (level at Z = -0.6 out to 34.8 m), the frozen stream that leaves it to the south and falls under the viaduct, a jetty on the west shore, lanterns and reeds.

The lanterns belong to the golden wave of the forest: they read CTRL_ENV_forest (wave, dark) with lit_at from lib/fx_front.forest_lit_at.
"""
import math

import numpy as np

import ice06 as I
import kit06 as K
import shape06 as S
import shore06 as SH
from core import meshkit as mk
from core import world as W
from lib import mat_lib
from lib.fx_front import forest_lit_at

ASSET_ID = "ENV_lake"
DEPS = ["assets/06/cams.json", *SH.L_DEPS]
A = np.array
TAU = 2 * math.pi
LANTERN_R = 36.6
JETTY = 248.0                                     # bearing of the jetty seen from the middle, 0 = south, + = east


def lanterns():
    """Bearings (0 = south, + = east) of the lanterns round the shore. The way down from the gate and the outflow stay free."""
    a = np.arange(0, 360, 360 / 26) + 360 / 52
    return [b for b in a if min(abs(b - 180), 360 - abs(b - 180)) > 8 and min(b, 360 - b) > 14 and abs(b - JETTY) > 5]


def build(quality):
    col, root = K.start(ASSET_ID)
    ctrl = K.control("ENV_forest", col, root)
    cx, cy, zi = W.LAKE
    n = {"proxy": 240, "mid": 360, "hero": 720}[quality]
    an = np.linspace(0, TAU, n, endpoint=False)
    rings = A([0.02, 6, 12, 18, 24, 29, 33, 35.3])
    V = np.stack([cx + rings[:, None] * np.cos(an), cy + rings[:, None] * np.sin(an), np.full((len(rings), n), zi)], -1).reshape(-1, 3)
    ice = K.lake_ice(col, root, size=2.4, dusting=0.22, scratches=0.35)                             # at its natural size the cracks look like cobbles from the air
    K.link(f"{ASSET_ID}_ice", K.mesh(f"{ASSET_ID}_ice", V, K.grid_faces(n, len(rings), True), [ice], 0, True), col, root)
    snow = K.snow_land(col, root)
    # wind-blown snow lying on the ice along the shore: thin tongues, highest at the bank
    rng = np.random.default_rng(4)
    N = S.Noise(91)
    r = np.linspace(0, 1, 9)
    reach = 1.9 + 1.7 * N.fbm(np.cos(an) * 2.2 + 9, np.sin(an) * 2.2 + 4, 2) + 0.35 * N.fbm(np.cos(an) * 9, np.sin(an) * 9, 2)
    reach *= 1 - 0.75 * np.exp(-((np.degrees(an) - 90) / 7.0) ** 2)                 # little snow where everybody steps on the ice (north)
    R = 35.4 - r[:, None] * reach[None]
    H = 0.07 * (1 - r[:, None]) ** 1.3 * (1 + 0.5 * N.fbm(np.cos(an) * R / 1.4, np.sin(an) * R / 1.4, 2)) - 0.004
    V = np.stack([cx + R * np.cos(an), cy + R * np.sin(an), zi + H], -1).reshape(-1, 3)
    SH.build(quality, col, root, ASSET_ID, snow, K)
    K.link(f"{ASSET_ID}_dust", K.mesh(f"{ASSET_ID}_dust", V, K.grid_faces(n, 9, True)[:, ::-1], [snow], 0, True), col, root)

    # wind-blown snow with ripples, the strokes of the blades cut into it, cracks that caught some of it, plates pushed up along the shore (ice06.py)
    on = K.Bag()
    for V, F in I.patches(quality):
        on.add(V + (0, 0, zi), F)
    on.object(f"{ASSET_ID}_blown", col, root, [snow])
    V, F, kind = I.lines(quality)
    me = K.mesh(f"{ASSET_ID}_marks", V + (0, 0, zi), F, [K.ice_marks_material()], 0, True, {"kind": kind})
    K.link(f"{ASSET_ID}_marks", me, col, root)
    slabs = K.Bag()
    for c, yaw, tilt, roll, poly, thick in I.plates():
        k = len(poly)
        P = np.concatenate([np.column_stack([poly, np.full(k, thick / 2)]), np.column_stack([poly * 0.96, np.full(k, -thick / 2)])])
        ca, sa, ct, st, cr, sr = math.cos(yaw), math.sin(yaw), math.cos(tilt), math.sin(tilt), math.cos(roll), math.sin(roll)
        P = P @ A([[1, 0, 0], [0, cr, sr], [0, -sr, cr]]) @ A([[ct, 0, -st], [0, 1, 0], [st, 0, ct]]) @ A([[ca, sa, 0], [-sa, ca, 0], [0, 0, 1]])
        i = np.arange(1, k - 1)
        z = np.zeros(k - 2, int)
        j = np.arange(k)
        slabs.add(P + c + (0, 0, zi), np.concatenate([np.stack([z, i, i + 1, i + 1], 1), np.stack([z + k, i + 1 + k, i + k, i + k], 1), np.stack([j, j + k, (j + 1) % k + k, (j + 1) % k], 1)]), smooth=False)
    slabs.object(f"{ASSET_ID}_plates", col, root, [mat_lib.get("ice_lake", color="#B4DCEE", deep="#5C9CC0", dusting=0.9, scratches=0.0, rough=0.18)])

    # the stream and its fall: snowed over, only the ribs of the fall show pale ice (dark ice under the arch looks like a hole)
    frozen = mat_lib.get("ice_lake", color="#A9CFE6", deep="#5E92B8", dusting=1.6, scratches=0.0, rough=0.25)
    y = np.r_[np.arange(-167.0, -171.0, -1.0), np.arange(-171.0, -181.0, -0.5), np.arange(-181.0, -600.0, -3.0)]
    xm, zm = S.river_x(y), S.river_z(y)
    half = 3.6 + 4.2 * S.smooth(-190, -270, y)
    k = np.linspace(-1, 1, 9)
    V = np.stack([xm[:, None] + half[:, None] * k, np.repeat(y[:, None], 9, 1), zm[:, None] + 0.04 + 0.10 * S.smooth(-171, -175, y)[:, None] * (1 - S.smooth(-179, -182, y))[:, None] * np.sin(k * 9 + 1)], -1).reshape(-1, 3)
    K.link(f"{ASSET_ID}_stream", K.mesh(f"{ASSET_ID}_stream", V, K.grid_faces(9, len(y)), [frozen], 0, True, {"path": np.zeros(V.shape[0]), "rock": np.zeros(V.shape[0])}), col, root)

    # the jetty
    a = math.radians(JETTY)
    o, side = A([math.sin(a), -math.cos(a), 0.0]), A([math.cos(a), math.sin(a), 0.0])
    yaw = math.atan2(o[1], o[0])
    wood = K.Bag()
    q0, top = A([cx, cy, 0.0]), -0.16
    for i, d in enumerate(np.arange(29.4, 37.2, 0.30)):
        wood.add(*K.box(q0 + o * d + (0, 0, top - 0.04 + 0.008 * math.sin(i * 2.3)), (0.26, 1.7 + 0.06 * math.sin(i * 1.7), 0.07), yaw), smooth=False)
    for d in (29.8, 32.2, 34.6):
        for sg in (-1, 1):
            p = q0 + o * d + side * 0.80 * sg
            wood.add(*K.tube(A([p + (0, 0, -1.1), p + (0, 0, top + 0.42)]), 0.085, 8))
    wood.object(f"{ASSET_ID}_jetty", col, root, [mat_lib.get("wood_raw", color="#7A5638", snow=0.55)])

    # lanterns
    post, glass, lit = K.Bag(), K.Bag(), []
    for b in lanterns():
        t = math.radians(b)
        p = A([cx + LANTERN_R * math.sin(t), cy - LANTERN_R * math.cos(t), 0.0])
        p[2] = W.ground_z(p[0], p[1])
        post.add(*K.tube(A([p - (0, 0, 0.3), p + (0, 0, 1.25)]), [0.055, 0.045], 8))
        post.add(*K.box(p + (0, 0, 1.27), (0.26, 0.26, 0.04), t), smooth=False)
        post.add(*K.box(p + (0, 0, 1.66), (0.34, 0.34, 0.10), t, taper=0.25), smooth=False)
        for sx in (-1, 1):
            for sy in (-1, 1):
                post.add(*K.box(p + A([0.105 * (sx * math.cos(t) - sy * math.sin(t)), 0.105 * (sx * math.sin(t) + sy * math.cos(t)), 1.45]), (0.025, 0.025, 0.34), t), smooth=False)
        V, F = K.box(p + (0, 0, 1.45), (0.18, 0.18, 0.30), t)
        glass.add(V, F, smooth=False)
        lit += [float(forest_lit_at(p[0], p[1]))] * len(V)
    post.object(f"{ASSET_ID}_posts", col, root, [mk.simple_material(f"{ASSET_ID}_iron", "#2C2A33", rough=0.5, metal=0.6)])
    lamp = K.bulb_material("LAKE_lanterns", ctrl, strength=26.0, twinkle=0.10, sampling="AUTO", glass=0.0)
    me = glass.mesh(f"{ASSET_ID}_lanterns", [lamp], lit_at=A(lit), tint=np.tile(A(mk.srgb("#FFA63C"), "f"), (len(lit), 1)))
    K.link(f"{ASSET_ID}_lanterns", me, col, root)

    # frosted reeds in groups; blades that bent over in the storm, cattails with little caps
    reeds = K.Bag()
    side = 4 if quality != "hero" else 6
    for kind, P, u in SH.reeds(quality):
        top, tall = P[-1], P[-1, 2] - P[0, 2]
        reeds.add(*K.tube(P, [0.012, 0.011, 0.009, 0.007, 0.003], side), snow=0.30 + 0.25 * u)
        if u < 0.42:                                                             # a cattail near the top
            c = P[3] * 0.35 + P[4] * 0.65
            reeds.add(*K.ball(c, (0.030, 0.030, 0.105), 7, 6), wood=1.0)
            reeds.add(*K.ball(c + (0, 0, 0.100), (0.034, 0.034, 0.026), 7, 5), snow=1.0)
        else:                                                                    # a blade: rises, bends, hangs
            a = u * 97.0
            d = A([math.cos(a), math.sin(a), 0.0])
            q = np.linspace(0, 1, 5)[:, None]
            l = tall * (0.35 + 0.35 * ((u * 7.3) % 1))
            B = P[1] + d * q * l * 0.75 + A([0, 0, 1.0]) * (q * 0.95 - q * q * (0.75 + 0.5 * ((u * 13.7) % 1))) * l
            w = A([-d[1], d[0], 0.0]) * 0.014
            V = np.concatenate([B - w * (1 - q ** 3), B + w * (1 - q ** 3)])
            i = np.arange(4)
            reeds.add(V, np.stack([i, i + 1, i + 6, i + 5], 1), snow=0.42)
    reeds.object(f"{ASSET_ID}_reeds", col, root, [K.tree_material("LAND_reeds", "#7F8A72", "#C9CDA4")])
    return col
