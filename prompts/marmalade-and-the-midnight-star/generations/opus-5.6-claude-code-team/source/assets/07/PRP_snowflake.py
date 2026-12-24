"""PRP_snowflake (the hero flake of frame 1) and PRP_snowflake_01 to _06, its drifting neighbours.

A stellar dendrite: six arms 60 degrees apart, side branches at 60 degrees to their arm, sub-branches parallel to the arms, every part a thin plate with
a raised spine and a crystal tip, round a clear hexagonal plate with growth rings. It lies in the XZ plane and faces -Y; origin in the centre;
0.10 m across the arms (variants 0.05). The plate is an object of its own, and in it sits a lens (PRP_snowflake_lens) in which the village stands on its head.
"""
import math

import numpy as np

from p7 import A, Prop, Shapes, real_glass

ASSET_ID = "PRP_snowflake"
S60 = math.sin(math.radians(60))

# (place along the arm, length) of the branch pairs, as fractions of the radius; a branch never reaches the neighbouring arm while length < 0.9 * place
HERO = [(0.300, 0.150), (0.385, 0.285), (0.455, 0.200), (0.545, 0.395), (0.615, 0.225), (0.690, 0.300), (0.755, 0.170), (0.815, 0.175), (0.870, 0.085)]
VARIANTS = {
    1: dict(branches=[(0.45, 0.22), (0.62, 0.30), (0.78, 0.18)], plate=0.30, rib=0.050, sub=0.0, tip=0.10),        # stellar with a large plate
    2: dict(branches=[(0.30, 0.18), (0.40, 0.27), (0.50, 0.33), (0.60, 0.30), (0.70, 0.24), (0.80, 0.16), (0.89, 0.08)], plate=0.10, rib=0.030, sub=0.6, tip=0.05),     # fern
    3: dict(branches=[(0.55, 0.12)], plate=0.36, rib=0.075, sub=0.0, tip=0.24),                                    # sectored plate
    4: dict(branches=[(0.62, 0.16), (0.80, 0.12)], plate=0.13, rib=0.034, sub=0.0, tip=0.05),                      # simple star
    5: dict(branches=[(0.36, 0.24), (0.58, 0.36), (0.80, 0.16)], plate=0.17, rib=0.055, sub=0.5, tip=0.09),        # broad branches
    6: dict(branches=[(0.34, 0.14), (0.50, 0.14), (0.66, 0.14), (0.82, 0.12)], plate=0.20, rib=0.040, sub=0.0, tip=0.07),   # ladder
}


def d2(a):
    """Direction in the plane, a in radians from +Z towards +X."""
    return A((math.sin(a), 0.0, math.cos(a)))


def blade(k, name, a, b, w, mat, te, tr, start=0.25, tip=1.0, belly=0.0):
    """A thin crystal plate from a to b with a raised spine, half width w, edge thickness te, spine thickness tr, blunt 120-degree tip. belly: widest place
    moves out and swells (leaf shape)."""
    a, b = A(a), A(b)
    L = np.linalg.norm(b - a)
    u = (b - a) / L
    side = np.cross(u, (0, 1, 0))
    tl = min(0.45, w * 0.62 / L)                                        # length of the pointed end
    if belly:
        st = [(0.0, start), (0.35, 0.72), (0.62, 1.0), (1 - tl, 0.86 * tip), (1.0, 0.0)]
    else:
        st = [(0.0, start), (min(0.12, tl), 1.0), (0.55, 1.0 - 0.10), (1 - tl, 0.72 * tip), (1.0, 0.0)]
    V, F = [], []
    sec = ((-1.0, 0.45), (-0.80, 1.0), (-0.26, 1.10), (0.0, None), (0.26, 1.10), (0.80, 1.0), (1.0, 0.45))        # across: bevelled rim, flat, spine
    m = len(sec)
    for s, kw in st:
        for sg in (-1, 1):
            for x, h in sec:
                th = (tr if h is None else te * h) * (1.0 if s < 0.999 else 0.55)
                V.append(a + u * L * s + side * x * w * kw + A((0, sg * th / 2, 0)))
    n = 2 * m
    for i in range(len(st) - 1):
        p, q = i * n, (i + 1) * n
        for j in range(m - 1):
            F.append((p + j, p + j + 1, q + j + 1, q + j))
            F.append((p + m + j + 1, p + m + j, q + m + j, q + m + j + 1))
        F.append((p, q, q + m, p + m))
        F.append((p + m - 1, p + 2 * m - 1, q + 2 * m - 1, q + m - 1))
    F.append(tuple(range(m)) + tuple(range(2 * m - 1, m - 1, -1)))
    e = (len(st) - 1) * n
    F.append(tuple(reversed(tuple(range(e, e + m)) + tuple(range(e + 2 * m - 1, e + m - 1, -1)))))
    k.add(name, V, F, mat)


def hexagon(r, y, turn=0.0):
    return [A((r * math.sin(math.pi / 3 * i + turn), y, r * math.cos(math.pi / 3 * i + turn))) for i in range(6)]


def plate(k, R, mat, te, seed=0):
    """The hexagonal centre: a clear window, growth steps round it, a raised rim, corners towards the arms."""
    steps = [(0.00, 0.62), (0.52, 0.62), (0.56, 1.05), (0.66, 1.05), (0.69, 0.80), (0.86, 0.80), (0.90, 1.35), (0.97, 1.35), (1.00, 0.70)]
    V, F = [], []
    for sg in (-1, 1):
        base = len(V)
        V.append(A((0, sg * te * 0.31, 0)))
        for r, h in steps[1:]:
            V += hexagon(R * r, sg * te * h / 2)
        for i in range(6):
            F.append((base, base + 1 + i, base + 1 + (i + 1) % 6))
        for s in range(len(steps) - 2):
            p, q = base + 1 + 6 * s, base + 7 + 6 * s
            F += [(p + i, q + i, q + (i + 1) % 6, p + (i + 1) % 6) for i in range(6)]
    n = len(V) // 2
    F += [(n - 6 + i, n - 6 + (i + 1) % 6, 2 * n - 6 + (i + 1) % 6, 2 * n - 6 + i) for i in range(6)]
    k.add("plate", V, F, mat)


def ice(rainbow=1.0):
    """02's ice: real refraction, colours split at the first surface, thin-film colour in the reflections. It has no light of its own: it shows what is behind it."""
    from lib import mat_lib
    return mat_lib.get("ice_crystal", rainbow=rainbow, size=0.5)


def frosted_ice(R, te, tr, name="PRP_snowflake_ice", white=0.62):
    """The hero's ice: about a quarter of it is white frost, most on the spines and the outer ribs, so that lamps have something to light; the rest stays clear.
    Object property `glow` (0..1, keyed by 07) gives it a faint cool light of its own when it lies on white fur;
    `clear` (0..1) takes the frost away again, for the moment it fills the picture."""
    import bpy

    from lib import mat_lib
    from lib.fx_nodes import Shade as _Sh
    m = mat_lib.fork(ice(1.0), name)
    m["film_key"] = "07:" + name
    s = _Sh(m.node_tree)
    out = next(n for n in s.N if n.type == "OUTPUT_MATERIAL")
    last = out.inputs["Surface"].links[0].from_node                                  # 02's "light passes through": keep it, put the frost in front of it
    clear = last.inputs[1].links[0].from_socket
    x = s.new("SeparateXYZ")
    tc = s.new("TexCoord")
    s.K.new(tc.outputs["Object"], x.inputs[0])
    r = s.math("DIVIDE", s.math("SQRT", s.math("ADD", s.math("MULTIPLY", x.outputs[0], x.outputs[0]), s.math("MULTIPLY", x.outputs[2], x.outputs[2]))), R)
    spine = s.ramp(s.math("ABSOLUTE", x.outputs[1]), te * 0.55, tr * 0.46)
    big, fine = s.new("TexNoise"), s.new("TexNoise")
    for n, sc, de in ((big, 0.55 / te / 4, 2.0), (fine, 0.55 / te, 5.0)):
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Roughness"].default_value = sc, de, 0.68
        s.K.new(tc.outputs["Object"], n.inputs["Vector"])
    k = s.math("ADD", s.math("MULTIPLY", s.ramp(r, 0.18, 0.95), 0.36), s.math("MULTIPLY", spine, 0.34))
    k = s.math("ADD", k, s.math("MULTIPLY", s.math("SUBTRACT", big.outputs[0], 0.5), 0.55))
    k = s.math("MULTIPLY", s.ramp(k, 0.24, 0.92), s.ramp(fine.outputs[0], 0.34, 0.62, 0.15, 1.0))
    k = s.math("MULTIPLY", k, white, clamp=True)
    frost = s.mixs(0.42, s.node("BsdfDiffuse", Color="#F3F9FF"), s.node("BsdfTranslucent", Color="#E2F1FF"))
    both = s.mixs(k, clear, frost)
    ad = s.new("AddShader")
    s.K.new(both, ad.inputs[0])
    s.K.new(s.node("Emission", Color="#BFE9FF", Strength=s.math("MULTIPLY", s.attr("glow", "OBJECT"), s.math("ADD", 0.25, s.math("MULTIPLY", k, 0.9)))), ad.inputs[1])
    s.K.new(ad.outputs[0], last.inputs[1])
    m.cycles.emission_sampling = "NONE"
    mat_lib.frost_ribs(m, much=0.5)                                                   # 02: white patches on the slanted faces, clear panels between them, calmer ice
    k = both.node.inputs[0]
    s.K.new(s.math("MULTIPLY", k.links[0].from_socket, s.math("SUBTRACT", 1.0, s.attr("clear", "OBJECT"))), k)
    return m


def drop(k, a, b, mat, seg=40, rings=20):
    """A clear lens of ice in the middle of the plate. A thick lens turns the picture behind it upside down, by itself: the village on its head is no trick."""
    k.ellipsoid("lens", (0, 0, 0), (a, b, a), mat, seg=seg, rings=rings)


def crystal(k, R, spec, m, bead, seed, wild=0.02):
    """All six arms. The arms share one pattern, with the tiny differences real flakes have."""
    rng = np.random.default_rng(seed)
    te, tr = 0.020 * R, 0.052 * R
    rp, rib = spec["plate"], spec["rib"]
    for i in range(6):
        a = math.pi / 3 * i
        u = d2(a)
        blade(k, "root", u * rp * 0.55 * R, u * min(0.46, rp + 0.17) * R, 0.36 * rp * R, m, te * 1.05, tr * 0.80, start=0.55, tip=0.7)          # sector at the foot of the arm
        blade(k, "arm", u * rp * 0.70 * R, u * 0.985 * R, rib * R, m, te, tr, start=0.8, tip=0.75)
        blade(k, "tip", u * (0.985 - 2.3 * spec["tip"]) * R, u * R, spec["tip"] * R, m, te * 0.9, tr * 0.9, start=0.18, belly=1)
        for j, (q, ln) in enumerate(spec["branches"]):
            for s in (-1, 1):
                l2 = ln * (1 + rng.uniform(-wild, wild) * 2)
                q2 = q + rng.uniform(-wild, wild) * 0.25
                v = d2(a + s * math.pi / 3)
                o = u * q2 * R
                w = rib * (0.50 + 0.55 * min(1, ln / 0.32)) * R
                blade(k, "branch", o, o + v * l2 * R, w, m, te * 0.92, tr * 0.80, start=0.9, tip=0.95, belly=1 if ln > 0.27 else 0)
                if spec["sub"] and ln > 0.16:
                    for f, g in ((0.42, 0.34), (0.60, 0.30), (0.78, 0.22)) if ln > 0.24 else ((0.55, 0.32),):
                        for t in (-1, 1):
                            z = d2(a + s * math.pi / 3 + t * math.pi / 3)
                            l3 = ln * g * spec["sub"] * (1.0 if t * s < 0 else 0.62) * R          # longer on the outer side, away from the centre
                            p = o + v * l2 * f * R
                            blade(k, "twig", p, p + z * l3, w * 0.46, m, te * 0.8, tr * 0.58, start=0.9, tip=0.9)
        if bead is not None:
            for q in rng.uniform(0.30, 0.92, 13):                                       # tiny trapped air bubbles, scattered beside the spine
                r = rng.uniform(0.0022, 0.0068) * R * (1.25 - 0.5 * q)
                off = np.cross(u, (0, 1, 0)) * rng.normal(0, 0.30) * rib * R
                k.ellipsoid("bubble", u * q * R + off + A((0, -tr * 0.44, 0)), (r, r * 0.6, r * 1.25), bead, seg=8, rings=6)
    if bead is not None:
        for _ in range(16):
            an, q = rng.uniform(0, 6.283), rp * math.sqrt(rng.uniform(0.34, 0.72))
            r = rng.uniform(0.004, 0.009) * R
            k.ellipsoid("bubble", d2(an) * q * R + A((0, -te * 0.42, 0)), (r, r * 0.5, r), bead, seg=8, rings=6)


def build(quality, asset_id=ASSET_ID):
    var = int(asset_id[-2:]) if asset_id[-2:].isdigit() else 0
    P = Prop(asset_id, quality)
    R = 0.025 if var else 0.05
    spec = VARIANTS[var] if var else dict(branches=HERO, plate=0.205, rib=0.036, sub=1.0, tip=0.062)
    m = frosted_ice(R, 0.020 * R, 0.052 * R, f"{asset_id}_ice", 0.28 if var else 0.62)
    k = Shapes(asset_id)
    k.mats.append(m)
    bead = None
    if not var:
        b = real_glass(f"{ASSET_ID}_bubble", "#FFFFFF", ior=0.78)                 # air inside ice
        k.mats.append(b)
        bead = 1
    crystal(k, R, spec, 0, bead, seed=11 + var, wild=0.02 if not var else 0.05)
    P.put(k, "crystal", smooth=False)
    k2 = Shapes(asset_id)
    k2.mats.append(m)
    plate(k2, spec["plate"] * R, 0, 0.026 * R)
    P.put(k2, "plate", smooth=False)
    if not var:
        from lib import mat_lib
        k3 = Shapes(asset_id)
        k3.mats.append(mat_lib.get("glass_solid", color="#F6FBFF", ior=1.42))
        drop(k3, 0.60 * spec["plate"] * R * S60, 0.40 * spec["plate"] * R, 0, seg=P.seg(28), rings=P.seg(14))
        P.put(k3, "lens", smooth=True)
    P.root["film_soft"] = True                               # the camera may touch it: it is the lens of the first shot
    P.root["flake_radius"] = R
    return P.col
