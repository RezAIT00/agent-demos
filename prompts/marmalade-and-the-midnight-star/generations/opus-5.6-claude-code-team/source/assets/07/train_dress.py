"""What makes the little train festive: passengers behind the windows, coloured bulbs, fir garlands, wreaths, lit wood inside. Used by PRP_train only.
Everything is in the axes of one part of the train (its middle, rail top, front to -Y); sizes in metres. The lens sees it from 12 to 170 m (SH010 f85-205), so shapes are large and round."""
import math

import bpy
import numpy as np

from core import meshkit as mk
from p7 import A, principled, rz

BULBS = ("#FF2436", "#FFB21E", "#12C98E", "#2E7BFF", "#FF4F9E", "#17C9D8")
FUR = dict(cat="#E88A34", tabby="#8C93A6", bunny="#F2E6DA", bear="#A9683C", mouse="#B9BCCB", fox="#E2622C", panda="#F4F1EC", pup="#D9B27C")
COATS = ("#0A9C98", "#D11E5E", "#F2BC1E", "#3A8CE6", "#3FCB9B", "#8B3CA8", "#F2637E", "#2D4FC4")
HATS = ("#F2BC1E", "#F7E9D0", "#D11E5E", "#3FCB9B", "#F47FA6", "#2D4FC4", "#0A9C98", "#C0143A")


def slot(k, m):
    """Index of a material in a kit, added when it is new."""
    if m not in k.mats:
        k.mats.append(m)
    return k.mats.index(m)


def cloth(color):
    return mk.simple_material(f"PRP_train_c{color[1:]}", color, rough=0.8, sheen=0.4)


def bulb_mat(color, strength=2.8):
    """Coloured glass with a hot heart: lighter in the middle, its own full colour at the rim, so that it stays coloured however small it is in the picture."""
    m = mk.simple_material(f"PRP_train_b{color[1:]}", color, rough=0.12, coat=0.8, emit=strength)
    nt, p = m.node_tree, principled(m)
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.35
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    c = np.array(mk.srgb(color)[:3])
    a, b = [q for q in mix.inputs if q.type == "RGBA"][:2]
    a.default_value, b.default_value = (*(c * 0.86 + 0.14 * c.max()), 1), (*c, 1)
    nt.links.new(lw.outputs["Facing"], next(q for q in mix.inputs if q.name == "Factor" and q.type == "VALUE"))
    nt.links.new(next(q for q in mix.outputs if q.type == "RGBA"), p.inputs["Emission Color"])
    m.cycles.emission_sampling = "NONE"
    return m


def lit_wood():
    """The wooden walls inside, bathed in lamplight: pale gold under the ceiling, amber near the floor, with boards."""
    m = mk.simple_material("PRP_train_lit_wood", "#F2C06A", rough=0.6, emit=1.0)
    nt, p = m.node_tree, principled(m)
    N, K = nt.nodes, nt.links
    tc, sp = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ")
    K.new(tc.outputs["Object"], sp.inputs[0])
    mr = N.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = 1.3, 2.8
    K.new(sp.outputs[2], mr.inputs["Value"])
    r = N.new("ShaderNodeValToRGB")
    for e, (at, col) in zip(r.color_ramp.elements, ((0.0, "#F07A12"), (1.0, "#FFC65C"))):
        e.position, e.color = at, mk.srgb(col)
    K.new(mr.outputs[0], r.inputs[0])
    K.new(r.outputs[0], p.inputs["Emission Color"])
    w = N.new("ShaderNodeMath")                                         # joints between the boards, every 0.19 m
    w.operation = "PINGPONG"
    w.inputs[1].default_value = 0.095
    K.new(sp.outputs[1], w.inputs[0])
    j = N.new("ShaderNodeMapRange")
    j.inputs["From Max"].default_value, j.inputs["To Min"].default_value = 0.012, 0.45
    K.new(w.outputs[0], j.inputs["Value"])
    up = N.new("ShaderNodeMapRange")
    up.inputs["To Min"].default_value, up.inputs["To Max"].default_value = 0.9, 2.1
    K.new(mr.outputs[0], up.inputs["Value"])
    s = N.new("ShaderNodeMath")
    s.operation = "MULTIPLY"
    K.new(j.outputs[0], s.inputs[0]), K.new(up.outputs[0], s.inputs[1])
    K.new(s.outputs[0], p.inputs["Emission Strength"])
    m.cycles.emission_sampling = "NONE"
    return m


# ------------------------------------------------------------------ passengers
def rider(k, at, turn, kind, coat, hat, size=1.0, wave=0, seed=0, nod=0.0):
    """A small animal in winter clothes, head and shoulders. at: middle of the head; turn: degrees about Z, 0 looks along -Y; wave: +1/-1 raises that arm."""
    r = np.random.default_rng(seed)
    R = rz(turn) @ mk.rot_xyz(nod, 0, r.uniform(-7, 7))
    T = lambda *p: A(at) + R @ (A(p) * size)
    ell = lambda n, p, q, m, seg=14, rings=9: k.ellipsoid(n, T(*p), tuple(A(q) * size), m, seg=seg, rings=rings, rot=R)
    fur, c, h = slot(k, cloth(FUR[kind])), slot(k, cloth(coat)), slot(k, cloth(hat))
    pale, dark, pink = slot(k, cloth("#FBF1E4")), slot(k, mk.simple_material("PRP_train_eye", "#120E14", rough=0.15, coat=1.0)), slot(k, cloth("#F08A9A"))
    ell("coat", (0, 0.03, -0.40), (0.25, 0.20, 0.27), c)
    k.torus("scarf", T(0, 0.0, -0.185), 0.135 * size, 0.062 * size, h, seg=16, sub=7, rot=R)
    k.rod("scarfend", [T(0.07, -0.16, -0.20), T(0.10, -0.23, -0.32), T(0.09, -0.24, -0.46)], [0.05 * size, 0.055 * size, 0.04 * size], h, seg=6)
    ell("head", (0, 0, 0), (0.215, 0.195, 0.185), fur, 18, 12)
    ell("cheeks", (0, -0.125, -0.055), (0.125, 0.10, 0.085), fur if kind == "bear" else pale)
    ell("nose", (0, -0.225, -0.025), (0.030, 0.022, 0.020), dark if kind in ("bear", "panda", "fox", "pup") else pink, 8, 6)
    for x in (-1, 1):
        if kind == "panda":
            ell("patch", (x * 0.085, -0.150, 0.035), (0.055, 0.045, 0.060), dark, 10, 7)
        ell("eye", (x * 0.080, -0.178, 0.040), (0.026, 0.020, 0.034), dark if kind != "panda" else pale, 8, 6)
        e = x * 0.135
        if kind in ("cat", "tabby", "fox"):
            k.rod("ear", [T(e, 0.0, 0.11), T(x * 0.165, 0.0, 0.27 if kind != "fox" else 0.31)], [0.082 * size, 0.012 * size], fur, seg=8)
        elif kind == "bunny":
            k.rod("ear", [T(x * 0.075, 0.02, 0.13), T(x * 0.10, 0.03, 0.32), T(x * (0.12 if x > 0 else 0.20), 0.03, 0.48)], [0.045 * size, 0.062 * size, 0.030 * size], fur, seg=8, smooth_n=3)
        elif kind == "mouse":
            ell("ear", (x * 0.185, 0.03, 0.155), (0.105, 0.030, 0.105), fur, 12, 8)
            ell("earin", (x * 0.185, 0.008, 0.155), (0.072, 0.022, 0.072), pink, 10, 6)
        elif kind == "pup":
            k.rod("ear", [T(x * 0.15, 0.0, 0.11), T(x * 0.235, -0.01, 0.0), T(x * 0.225, -0.02, -0.12)], [0.045 * size, 0.062 * size, 0.040 * size], slot(k, cloth("#8A5A34")), seg=7, smooth_n=3)
        else:
            ell("ear", (x * 0.155, 0.02, 0.150), (0.068, 0.045, 0.068), dark if kind == "panda" else fur, 10, 7)
    if kind not in ("bunny", "mouse"):                                    # a bobble hat between the ears
        ell("hat", (0, 0.035, 0.125), (0.135, 0.130, 0.125), h, 14, 8)
        k.torus("cuff", T(0, 0.025, 0.125), 0.125 * size, 0.034 * size, pale, seg=14, sub=6, rot=R)
        ell("bobble", (0, 0.04, 0.275), (0.055, 0.055, 0.055), pale, 10, 7)
    if wave:
        p = [T(wave * 0.20, -0.02, -0.30), T(wave * 0.36, -0.10, -0.20), T(wave * 0.38, -0.14, 0.02)]
        k.rod("arm", p, [0.075 * size, 0.065 * size, 0.055 * size], c, seg=8, smooth_n=3)
        ell("mitten", (wave * 0.385, -0.15, 0.09), (0.062, 0.05, 0.075), h, 10, 7)


# ------------------------------------------------------------------ garlands and bulbs
def bulb(k, at, color, size=1.0, up=(0, 0, 1)):
    """A fat old-fashioned bulb that hangs from `at`; up=(0, 0, -1) stands it on its foot."""
    s = 1 if up[2] > 0 else -1
    g = slot(k, color)
    prof = [(0.0, -0.200), (0.020, -0.190), (0.046, -0.158), (0.062, -0.112), (0.058, -0.072), (0.034, -0.040)]
    rot = np.eye(3) if s > 0 else mk.rot_xyz(180, 0, 0)
    k.lathe("bulb", [(q * size, z * size) for q, z in prof], g, seg=10, rot=rot, at=at)
    return rot


def string(k, P, colors, cap, wire, every=0.32, size=1.0, start=0, stand=False):
    """Bulbs along the polyline P with a wire and small caps."""
    P = np.asarray(P, float)
    k.rod("wire", P, 0.012, wire, seg=5)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    for i, t in enumerate(np.arange(every / 2, d[-1], every)):
        q = A([np.interp(t, d, P[:, j]) for j in range(3)])
        rot = bulb(k, q, colors[(i + start) % len(colors)], size, (0, 0, -1) if stand else (0, 0, 1))
        k.lathe("cap", [(0.030 * size, -0.050 * size), (0.032 * size, -0.010 * size), (0.0, 0.004)], cap, seg=8, rot=rot, at=q)


def swags(a, b, n, sag, m=8):
    """Points of n even swags between a and b."""
    a, b = A(a), A(b)
    t = np.linspace(0, 1, n * m + 1)
    P = a + (b - a) * t[:, None]
    P[:, 2] -= sag * np.sin(np.pi * (t * n % 1.0)) ** 0.8
    return P


def garland(k, P, leaf, r, thick=0.05, needle=0.13, every=0.030):
    """A fir garland: a green rope with needles all round."""
    P = np.asarray(P, float)
    k.rod("rope", P, thick * 0.8, leaf, seg=6)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    for t in np.arange(0, d[-1], every):
        q = A([np.interp(t, d, P[:, j]) for j in range(3)])
        v = r.normal(0, 1, 3)
        v /= np.linalg.norm(v)
        k.rod("needle", [q, q + v * needle * r.uniform(0.7, 1.15)], [0.024, 0.005], leaf, seg=4)


def wreath(k, at, turn, R, leaf, ribbon, colors, r):
    """A wreath flat on a wall: turn 90 looks along +X, -90 along -X."""
    M = rz(turn)
    n = int(120 * R / 0.3)
    for i in range(n):
        a = 2 * math.pi * i / n
        p = A((R * math.sin(a) + r.normal(0, 0.02), r.normal(-0.03, 0.02), R * math.cos(a) + r.normal(0, 0.02)))
        d = A((math.cos(a) + r.normal(0, 0.6), -0.55 + r.normal(0, 0.4), -math.sin(a) + r.normal(0, 0.6)))
        k.rod("needle", [A(at) + M @ p, A(at) + M @ (p + d / np.linalg.norm(d) * 0.11)], [0.026, 0.006], leaf, seg=4)
    for i in range(8):
        a = 2 * math.pi * (i + 0.5) / 8
        k.ball("berry", A(at) + M @ A((R * math.sin(a), -0.095, R * math.cos(a))), 0.040, slot(k, colors[i % len(colors)]), seg=9, rings=6)
    for x in (-1, 1):                                                       # the bow at its foot
        k.rod("loop", [A(at) + M @ A(p) for p in ((0, -0.10, -R), (x * 0.10, -0.14, -R + 0.09), (x * 0.18, -0.12, -R + 0.03), (x * 0.10, -0.12, -R - 0.05), (0, -0.10, -R))], 0.030, ribbon, seg=6, smooth_n=4, squash=0.5)
        k.rod("tail", [A(at) + M @ A(p) for p in ((0, -0.10, -R), (x * 0.07, -0.12, -R - 0.12), (x * 0.10, -0.10, -R - 0.24))], [0.022, 0.034, 0.040], ribbon, seg=5, squash=0.4)


def area(P, name, at, to, w, h, watt, color, parent):
    """A long soft lamp, unseen."""
    l = bpy.data.lights.new(f"{P.id}_{name}", "AREA")
    l.shape, l.size, l.size_y, l.energy, l.color = "RECTANGLE", w, h, watt, mk.srgb(color)[:3]
    o = bpy.data.objects.new(l.name, l)
    P.col.objects.link(o)
    d = A(to) - A(at)
    o.parent, o.location = parent, at
    o.rotation_euler = [math.radians(q) for q in (0, 0, 0)]
    o.rotation_mode = "XYZ"
    from mathutils import Matrix, Vector
    z = -Vector(d).normalized()                                             # a lamp shines along its -Z; its long side stays along Y of the train
    x = Vector((0, 1, 0))
    o.rotation_euler = Matrix((x, z.cross(x), z)).transposed().to_euler()
    o.visible_camera = o.visible_transmission = o.visible_glossy = False
    return o
