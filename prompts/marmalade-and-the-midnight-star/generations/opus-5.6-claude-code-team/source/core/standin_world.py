"""Stand-in places, props and sky: right size, right place, working CTRL_ controls, simple but lit and coloured."""
import math

import bpy
import numpy as np

from . import meshkit as mk
from . import world as W

A = lambda v: np.array(v, float)
MOON = (260.0, 820.0, 330.0)


# ------------------------------------------------------------------ helpers
def _root(aid, col):
    r = bpy.data.objects.new(f"{aid}_ROOT", None)
    r.empty_display_size = 0.5
    col.objects.link(r)
    return r


def make_control(aid, props, col, parent=None):
    """The empty CTRL_<asset_id> with its custom properties at their default values."""
    from . import registry
    c = bpy.data.objects.new(f"CTRL_{aid}", None)
    c.empty_display_size = 0.3
    col.objects.link(c)
    if parent:
        c.parent = parent
    for k, v in props.items():
        c[k] = float(v)
        lo, hi = registry.RANGES.get(k, (0, 1))
        c.id_properties_ui(k).update(min=float(lo), max=float(hi), soft_min=float(lo), soft_max=float(hi))
    return c


def wave_material(name, color, ctrl, strength, attr="lit_at", unlit="#2A2622", glow=True, soft=0.05, vary=0.0):
    """Emission that is on where the point attribute `attr` (0..1) is below ctrl["wave"] and above ctrl["dark"], times ctrl["glow"]."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = mk.simple_material(name, unlit, rough=0.35)
    nt = m.node_tree
    N, K = nt.nodes, nt.links
    p = next(n for n in N if n.bl_idname == "ShaderNodeBsdfPrincipled")
    a = N.new("ShaderNodeAttribute")
    a.attribute_type, a.attribute_name = "GEOMETRY", attr
    wave = N.new("ShaderNodeValue")
    wave.name = "wave"
    mk.drive_value(wave.outputs[0], "default_value", ctrl, "wave", scale=1.0 + soft)
    sub = N.new("ShaderNodeMath")
    sub.operation = "SUBTRACT"
    K.new(wave.outputs[0], sub.inputs[0])
    K.new(a.outputs["Fac"], sub.inputs[1])
    mr = N.new("ShaderNodeMapRange")
    mr.inputs["From Max"].default_value = soft
    K.new(sub.outputs[0], mr.inputs["Value"])
    mul = N.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = strength
    K.new(mr.outputs[0], mul.inputs[0])
    out = mul.outputs[0]
    if "dark" in ctrl:                                     # and off again where the front of the darkness has passed
        dk = N.new("ShaderNodeValue")
        dk.name = "dark"
        mk.drive_value(dk.outputs[0], "default_value", ctrl, "dark", scale=1.0 + 2 * soft, offset=-soft)
        s2 = N.new("ShaderNodeMath")
        s2.operation = "SUBTRACT"
        K.new(a.outputs["Fac"], s2.inputs[0])
        K.new(dk.outputs[0], s2.inputs[1])
        m2 = N.new("ShaderNodeMapRange")
        m2.inputs["From Max"].default_value = soft
        K.new(s2.outputs[0], m2.inputs["Value"])
        md = N.new("ShaderNodeMath")
        md.operation = "MULTIPLY"
        K.new(out, md.inputs[0])
        K.new(m2.outputs[0], md.inputs[1])
        out = md.outputs[0]
    if glow and "glow" in ctrl:
        g = N.new("ShaderNodeValue")
        mk.drive_value(g.outputs[0], "default_value", ctrl, "glow")
        mg = N.new("ShaderNodeMath")
        mg.operation = "MULTIPLY"
        K.new(out, mg.inputs[0])
        K.new(g.outputs[0], mg.inputs[1])
        out = mg.outputs[0]
    K.new(out, p.inputs["Emission Strength"])
    p.inputs["Emission Color"].default_value = mk.srgb(color)
    m.diffuse_color = mk.srgb(color)
    return m


def driven_emission(name, color, terms, strength, base="#666666", rough=0.3, alpha=1.0):
    """Principled + emission = strength * product of controls. terms: [(ctrl, prop, invert), ...]"""
    m = mk.simple_material(name, base, rough=rough, alpha=alpha)
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled")
    out = None
    for ctrl, prop, inv in terms:
        v = nt.nodes.new("ShaderNodeValue")
        mk.drive_value(v.outputs[0], "default_value", ctrl, prop, scale=-1.0 if inv else 1.0, offset=1.0 if inv else 0.0)
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        nt.links.new(v.outputs[0], mul.inputs[0])
        if out is None:
            mul.inputs[1].default_value = strength
        else:
            nt.links.new(out, mul.inputs[1])
        out = mul.outputs[0]
    nt.links.new(out, p.inputs["Emission Strength"])
    p.inputs["Emission Color"].default_value = mk.srgb(color)
    m.diffuse_color = mk.srgb(color)
    return m


def _set_attr(ob, name, values):
    at = ob.data.attributes.new(name, "FLOAT", "POINT")
    at.data.foreach_set("value", np.asarray(values, "f"))


class Lit:
    """Collects many small lights (windows, bulbs) in one mesh, each with its own lit_at value."""

    def __init__(self, prefix):
        self.kit, self.at = mk.Kit(prefix), []

    def mark(self, lit_at):
        self.at += [float(lit_at)] * (self.kit.n - len(self.at))

    def object(self, name, col, mats, parent):
        for m in mats:
            self.kit.mats.append(m)
        ob = self.kit.object(name, col, False, parent)
        _set_attr(ob, "lit_at", self.at)
        return ob


def dist_wave(x, y, reach=150.0):
    """0 at the tree, 1 at `reach` metres."""
    return min(1.0, math.hypot(x, y) / reach)


# ------------------------------------------------------------------ sky
def _sky(aid, asset, col):
    root = _root(aid, col)
    c = make_control(aid, asset.controls, col, root)
    w = bpy.data.worlds.get(aid) or bpy.data.worlds.new(aid)
    w["film_world"] = aid
    nt = w.node_tree
    nt.nodes.clear()
    N, K = nt.nodes, nt.links
    tc, sep = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ")
    K.new(tc.outputs["Generated"], sep.inputs[0])
    ramp = N.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.0, mk.srgb("#3A4A86")
    e[1].position, e[1].color = 0.75, mk.srgb("#0A1030")
    mid = e.new(0.22)
    mid.color = mk.srgb("#1B2350")
    K.new(sep.outputs["Z"], ramp.inputs[0])
    vor = N.new("ShaderNodeTexVoronoi")
    vor.inputs["Scale"].default_value = 190.0
    K.new(tc.outputs["Generated"], vor.inputs["Vector"])
    mr = N.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = 0.075, 0.02
    K.new(vor.outputs["Distance"], mr.inputs["Value"])
    sv = N.new("ShaderNodeValue")
    mk.drive_value(sv.outputs[0], "default_value", c, "stars", scale=2.5)
    mul = N.new("ShaderNodeMath")
    mul.operation = "MULTIPLY"
    K.new(mr.outputs[0], mul.inputs[0])
    K.new(sv.outputs[0], mul.inputs[1])
    lp = N.new("ShaderNodeLightPath")                 # stars are for the camera only: as light they would be fireflies
    cam = N.new("ShaderNodeMath")
    cam.operation = "MULTIPLY"
    K.new(mul.outputs[0], cam.inputs[0])
    K.new(lp.outputs["Is Camera Ray"], cam.inputs[1])
    add = N.new("ShaderNodeMix")
    add.data_type, add.blend_type = "RGBA", "ADD"
    add.inputs["Factor"].default_value = 1.0
    comb = N.new("ShaderNodeCombineColor")
    for i in range(3):
        K.new(cam.outputs[0], comb.inputs[i])
    K.new(ramp.outputs[0], add.inputs["A"])
    K.new(comb.outputs[0], add.inputs["B"])
    bg, out = N.new("ShaderNodeBackground"), N.new("ShaderNodeOutputWorld")
    bg.inputs["Strength"].default_value = 0.55
    K.new(add.outputs["Result"], bg.inputs["Color"])
    K.new(bg.outputs[0], out.inputs["Surface"])
    bpy.context.scene.world = w

    kit = mk.Kit(aid)
    kit.ellipsoid("moon", MOON, (48,) * 3, 0, seg=40, rings=24)
    kit.mats.append(driven_emission(f"{aid}_moonlight", "#E9F0FF", [(c, "moon", False)], 5.0, base="#0A1030", rough=1.0))
    m = kit.object(f"{aid}_moon", col, True, root)
    m.visible_shadow = False
    # aurora: three folded curtains, additive
    mat = bpy.data.materials.new(f"{aid}_aurora")
    mat.surface_render_method = "BLENDED"
    nt = mat.node_tree
    nt.nodes.clear()
    N, K = nt.nodes, nt.links
    uv = N.new("ShaderNodeAttribute")
    uv.attribute_name = "ab"
    s = N.new("ShaderNodeSeparateXYZ")
    K.new(uv.outputs["Vector"], s.inputs[0])
    noise = N.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.0
    cx = N.new("ShaderNodeCombineXYZ")
    stretch = N.new("ShaderNodeMath")
    stretch.operation = "MULTIPLY"
    stretch.inputs[1].default_value = 60.0
    K.new(s.outputs["X"], stretch.inputs[0])
    K.new(stretch.outputs[0], cx.inputs["X"])
    K.new(cx.outputs[0], noise.inputs["Vector"])
    rays = N.new("ShaderNodeMapRange")
    rays.inputs["From Min"].default_value, rays.inputs["From Max"].default_value = 0.35, 0.75
    K.new(noise.outputs[0], rays.inputs["Value"])
    fade = N.new("ShaderNodeValToRGB")
    e = fade.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = 0.0, (0, 0, 0, 1), 1.0, (0, 0, 0, 1)
    for pos, hexc in ((0.10, "#38E0C0"), (0.40, "#2F9FC8"), (0.70, "#6A3BC8")):
        q = e.new(pos)
        q.color = mk.srgb(hexc)
    K.new(s.outputs["Y"], fade.inputs[0])
    hue = N.new("ShaderNodeHueSaturation")
    K.new(fade.outputs[0], hue.inputs["Color"])
    mk.drive_value(hue.inputs["Hue"], "default_value", c, "aurora_hue", scale=0.35, offset=0.5)
    av = N.new("ShaderNodeValue")
    mk.drive_value(av.outputs[0], "default_value", c, "aurora", scale=1.1)
    st = N.new("ShaderNodeMath")
    st.operation = "MULTIPLY"
    K.new(rays.outputs[0], st.inputs[0])
    K.new(av.outputs[0], st.inputs[1])
    em, tr, ad, out = N.new("ShaderNodeEmission"), N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeAddShader"), N.new("ShaderNodeOutputMaterial")
    K.new(hue.outputs[0], em.inputs["Color"])
    K.new(st.outputs[0], em.inputs["Strength"])
    K.new(em.outputs[0], ad.inputs[0])
    K.new(tr.outputs[0], ad.inputs[1])
    K.new(ad.outputs[0], out.inputs["Surface"])
    V, F, AB = [], [], []
    for k, (y0, z0, hgt, amp, ph) in enumerate(((620, 210, 260, 60, 0.3), (380, 330, 260, 90, 2.0), (-40, 430, 220, 110, 4.1))):
        base, n = len(V), 90
        for i in range(n + 1):
            u = i / n
            x = -900 + 1800 * u
            y = y0 + amp * math.sin(u * 9 + ph) + 0.4 * amp * math.sin(u * 23 + ph)
            for j, v in enumerate((0, 0.12, 0.45, 1.0)):
                V.append((x, y - v * 60, z0 + v * hgt + 25 * math.sin(u * 5 + ph)))
                AB.append((u + k * 1.7, v, 0))
        F += [(base + i * 4 + j, base + i * 4 + 4 + j, base + i * 4 + 5 + j, base + i * 4 + 1 + j) for i in range(n) for j in range(3)]
    me = bpy.data.meshes.new(f"{aid}_aurora")
    me.from_pydata(V, [], F)
    me.materials.append(mat)
    at = me.attributes.new("ab", "FLOAT_VECTOR", "POINT")
    at.data.foreach_set("vector", np.array(AB, "f").ravel())
    o = bpy.data.objects.new(f"{aid}_aurora", me)
    col.objects.link(o)
    o.parent, o.visible_shadow = root, False
    return root


# ------------------------------------------------------------------ land
def _terrain(aid, asset, col):
    root = _root(aid, col)
    kit = mk.Kit(aid)
    snow = kit.mat("snow", "#D9E4F5", rough=0.85, sheen=0.2)
    # a grid that is fine near the village and coarse at the edges
    g = np.concatenate([-np.geomspace(700, 70, 26), np.linspace(-66, 66, 67), np.geomspace(70, 700, 26)])
    gy = np.concatenate([-60 - np.geomspace(700, 134, 22), np.linspace(-190, 60, 126), -60 + np.geomspace(124, 700, 24)])
    X, Y = np.meshgrid(g, gy)
    Z = W.ground_z(X, Y)
    under = (np.hypot(X, Y) < W.SQUARE_RADIUS + 0.5) | ((np.abs(X) < 5) & (Y > -96) & (Y < -20))
    Z = Z - 0.05 * under - 0.5 * (np.hypot(X, Y - W.LAKE[1]) < W.LAKE_RADIUS - 2)
    nx, ny = len(g), len(gy)
    V = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    F = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    kit.add("ground", V, F, snow)
    kit.object(f"{aid}_ground", col, True, root)
    return root


def _lake(aid, asset, col):
    root = _root(aid, col)
    kit = mk.Kit(aid)
    ice, rim = kit.mat("ice", "#16324A", rough=0.08, coat=1.0), kit.mat("rim", "#DCE8F8", rough=0.9)
    x, y, z = W.LAKE
    kit.cone("ice", (x, y, z - 0.5), W.LAKE_RADIUS, W.LAKE_RADIUS, 0.5, ice, seg=96)
    kit.torus("bank", (x, y, z), W.LAKE_RADIUS + 1.0, 0.9, rim, seg=96, sub=8, scale=(1, 1, 0.35))
    kit.box("jetty", (0, y + W.LAKE_RADIUS - 2.5, -0.35), (2.2, 6, 0.18), kit.mat("wood", "#6A4A32"))
    kit.object(f"{aid}_ice", col, True, root)
    return root


def _tree_mesh(kit, base, h, r, mats, seed, tiers=4):
    rng = np.random.default_rng(seed)
    kit.cone("t", base, 0.09 * r + 0.05, 0.06 * r + 0.04, 0.2 * h, mats[1], seg=6)
    for i in range(tiers):
        k = i / tiers
        rr = r * (1 - 0.78 * k)
        zz = h * (0.13 + 0.70 * k)
        kit.cone("c", (base[0], base[1], base[2] + zz), rr, 0.06 * r, h * (0.42 - 0.06 * i), mats[0] if rng.random() < 0.55 else mats[2], seg=9, wobble=0.12, seed=seed * 7 + i)


def _forest(aid, asset, col):
    root = _root(aid, col)
    c = make_control(aid, asset.controls, col, root)
    kit = mk.Kit(aid)
    mats = [kit.mat("pine", "#23473F", rough=0.9), kit.mat("trunk", "#4A3527"), kit.mat("snowy", "#C9D8EC", rough=0.9)]
    rng = np.random.default_rng(6)
    lit = Lit(aid + "_fairy")
    n = 0
    while n < 900:
        a, d = rng.uniform(0, 2 * math.pi), 40 + 260 * rng.random() ** 0.7
        x, y = d * math.cos(a), -60 + d * math.sin(a)
        if math.hypot(x / 56, (y + 32) / 80) < 1.05 or math.hypot(x, y - W.LAKE[1]) < W.LAKE_RADIUS + 9 or abs(x) < 16 and y < -165:
            continue
        rr = math.hypot(x / W.RAIL_AXES[0], (y + 60) / W.RAIL_AXES[1])
        if abs(rr - 1) * 122 < 9:
            continue
        h = rng.uniform(5, 13)
        base = (x, y, W.ground_z(x, y) - 0.3)
        _tree_mesh(kit, base, h, h * rng.uniform(0.24, 0.33), mats, n)
        if n % 3 == 0:
            for q in range(5):
                an, k = rng.uniform(0, 6.28), rng.uniform(0.2, 0.8)
                rad = h * 0.27 * (1 - 0.75 * k)
                lit.kit.ellipsoid("b", (x + rad * math.cos(an), y + rad * math.sin(an), base[2] + h * (0.15 + 0.8 * k)), (0.14,) * 3, 0, seg=6, rings=4)
            lit.mark(dist_wave(x, y, 320))
        n += 1
    kit.object(f"{aid}_trees", col, False, root)
    lit.object(f"{aid}_fairylights", col, [wave_material(f"{aid}_fairy", "#FFC766", c, 14.0)], root)
    return root


def _viaduct(aid, asset, col):
    root = _root(aid, col)
    kit = mk.Kit(aid)
    stone, snow, iron = kit.mat("stone", "#7E7A86", noise=0.12), kit.mat("snow", "#DCE8F8", rough=0.9), kit.mat("rail", "#4A4650", rough=0.4, metal=0.8)
    L = W.rail_length()
    n = 260
    P = np.array([W.rail_at(L * i / n) for i in range(n)])
    T = np.roll(P, -1, 0) - np.roll(P, 1, 0)
    side = np.stack([T[:, 1], -T[:, 0], np.zeros(n)], 1)
    side /= np.linalg.norm(side, axis=1, keepdims=True)

    def band(name, half, top, depth, mat, off=0.0):
        c = P + side * off
        rows = [c - side * half + (0, 0, top - depth), c - side * half + (0, 0, top), c + side * half + (0, 0, top), c + side * half + (0, 0, top - depth)]
        V = np.stack(rows, 1).reshape(-1, 3)
        kit.add(name, V, [(i * 4 + j, ((i + 1) % n) * 4 + j, ((i + 1) % n) * 4 + j + 1, i * 4 + j + 1) for i in range(n) for j in range(3)], mat)
    band("bed", 2.0, -0.15, 0.6, snow)
    band("railL", 0.06, 0.0, 0.15, iron, 0.72)
    band("railR", 0.06, 0.0, 0.15, iron, -0.72)
    for k in range(8):                                      # seven arches between eight piers
        x = -60 + 120 * k / 7
        s = x if x >= 0 else L + x
        # find the rail point with this x on the south side
        m = min((W.rail_at(q) for q in np.linspace(s - 4, s + 4, 33)), key=lambda p: abs(p[0] - x))
        z0 = W.ground_z(m[0], m[1]) - 1.0
        kit.box(f"pier{k}", (m[0], m[1], (z0 + m[2] - 1.3) / 2), (2.0, 4.4, m[2] - 1.3 - z0), stone, taper=0.85)
        if k < 7:
            x2 = x + 120 / 7
            y2 = W.RAIL_CENTRE[1] - W.RAIL_AXES[1] * math.sqrt(1 - ((x + x2) / 2 / W.RAIL_AXES[0]) ** 2)
            cx, r = (x + x2) / 2, 120 / 14 - 0.9
            pts = [(cx + r * math.cos(t), y2, m[2] - 1.35 - r * 0.62 + r * 0.62 * math.sin(t)) for t in np.linspace(0.02, math.pi - 0.02, 12)]
            V, F = [], []
            for p in pts:
                for yy in (-2.1, 2.1):
                    V += [(p[0], p[1] + yy, p[2]), (p[0], p[1] + yy, m[2] - 0.6)]
            for i in range(len(pts) - 1):
                b = i * 4
                F += [(b, b + 4, b + 5, b + 1), (b + 2, b + 3, b + 7, b + 6), (b, b + 2, b + 6, b + 4)]
            kit.add(f"arch{k}", V, F, stone)
    kit.object(f"{aid}_track", col, False, root)
    return root


def _mountains(aid, asset, col):
    root = _root(aid, col)
    kit = mk.Kit(aid)
    rock, snow = kit.mat("rock", "#3A4468", rough=1.0), kit.mat("snow", "#B9CBEA", rough=1.0)
    rng = np.random.default_rng(11)
    for ring, (rad, lo, hi, n) in enumerate(((420, 110, 160, 17), (560, 160, 220, 15))):
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * ring + rng.uniform(-0.2, 0.2)) / n
            h = rng.uniform(lo, hi)
            if abs(math.sin(a) + 1) < 0.10:                  # lower on the south side, where SH010 flies in
                h *= 0.55
            base, r = (rad * math.cos(a), -60 + rad * math.sin(a), -5.0), h * rng.uniform(0.85, 1.15)
            seg, rings = 11, 5
            V = [(0, 0, h)]
            for q in range(1, rings + 1):
                t = q / rings
                for s in range(seg):
                    an = 2 * math.pi * s / seg
                    k = r * t * (1 + 0.28 * rng.uniform(-1, 1))
                    V.append((k * math.cos(an), k * math.sin(an), h * (1 - t) ** 1.25 * (1 + 0.15 * rng.uniform(-1, 1))))
            F = [(0, 1 + s, 1 + (s + 1) % seg) for s in range(seg)]
            for q in range(rings - 1):
                F += [(1 + q * seg + s, 1 + (q + 1) * seg + s, 1 + (q + 1) * seg + (s + 1) % seg, 1 + q * seg + (s + 1) % seg) for s in range(seg)]
            kit.add("m", A(V) + base, F, lambda c, nr, h=h: np.where((c[:, 2] > 0.42 * h) | (np.abs(nr[:, 2]) > 0.72), snow, rock))
    kit.object(f"{aid}_ring", col, False, root)
    return root


def _clouds(aid, asset, col):
    root = _root(aid, col)
    kit = mk.Kit(aid)
    m = kit.mat("cloud", "#C9CFE8", rough=1.0, alpha=0.80)
    rng = np.random.default_rng(3)
    for i in range(110):
        x, y = rng.uniform(-240, 240), rng.uniform(-420, 120)
        s = rng.uniform(16, 38)
        kit.ellipsoid("c", (x, y, rng.uniform(153, 162)), (s, s * rng.uniform(0.6, 1), rng.uniform(4, 8)), m, seg=16, rings=10)
    o = kit.object(f"{aid}_deck", col, True, root)
    o.visible_shadow = False
    return root


# ------------------------------------------------------------------ village
HOUSE_COLOURS = ("#E8D3B0", "#D79A8F", "#9DB08A", "#D9A94E", "#B9C4D6", "#C98B6B")


def _house(kit, lit, x, y, w, d, h, yaw, colour, seed, reach=150.0):
    """A house facing its local -Y. kit gets walls and roof, lit gets the windows."""
    rng = np.random.default_rng(seed)
    wall, roof, snow, beam, door = colour, *(kit.mat(n, c, rough=0.9) for n, c in (("roof", "#5A3A34"), ("snow", "#DCE8F8"), ("beam", "#5B4030"), ("door", "#7A2E2A")))
    z = W.ground_z(x, y)
    c, s = math.cos(yaw), math.sin(yaw)
    R = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
    T = lambda P: A(P) @ R + (x, y, z)
    kit.box("wall", (x, y, z + h / 2 - 0.3), (w, d, h + 0.6), wall, yaw=yaw, taper=1.04)
    rh, ov, sag = 0.62 * d, 0.45, 0.25
    for lift, mat, o2 in ((0.0, roof, ov), (0.16, snow, ov * 0.82)):
        ridge, eave = h + rh, h - 0.25
        n = 7
        top = [((-w / 2 - o2) + (w + 2 * o2) * i / (n - 1), 0, ridge + lift - sag * math.sin(math.pi * i / (n - 1))) for i in range(n)]
        V, F = [], []
        for t in top:
            V += [(t[0], -d / 2 - o2, eave + lift), (t[0], -d / 4, eave + (ridge - eave) * 0.42 + lift), t, (t[0], d / 4, eave + (ridge - eave) * 0.42 + lift), (t[0], d / 2 + o2, eave + lift)]
        for i in range(n - 1):
            F += [(i * 5 + j, (i + 1) * 5 + j, (i + 1) * 5 + j + 1, i * 5 + j + 1) for j in range(4)]
        kit.add("roof", T(V), F, mat)
    for e in (-1, 1):
        kit.add("gable", T([(e * w / 2 * 1.02, -d / 2, h - 0.25), (e * w / 2 * 1.02, d / 2, h - 0.25), (e * w / 2 * 1.02, 0, h + rh - 0.2)]), [(0, 1, 2)], wall)
    cx = rng.choice([-1, 1]) * w * 0.28
    q = T([(cx, 0.15 * d, h + rh * 0.9)])[0]
    kit.box("chimney", q, (0.7, 0.7, 1.9), beam, yaw=yaw)
    kit.box("chimneysnow", q + (0, 0, 1.0), (0.85, 0.85, 0.18), snow, yaw=yaw)
    at = lambda px, pz, fw, fh, face: T([(px - fw / 2, face, pz - fh / 2), (px + fw / 2, face, pz - fh / 2), (px + fw / 2, face, pz + fh / 2), (px - fw / 2, face, pz + fh / 2)])
    face = -d / 2 * 1.02 - 0.05
    floors = max(1, int(h // 2.6))
    cols = max(2, int(w // 2.0))
    for f in range(floors):
        for i in range(cols):
            px, pz = (i - (cols - 1) / 2) * w / cols, 1.45 + f * 2.5
            if f == 0 and i == cols // 2:
                kit.add("door", at(px, 1.0, 1.1, 2.1, face), [(0, 1, 2, 3)], door)
                continue
            for sgn in (1, -1):
                q = at(px, pz, 0.95, 1.15, face * sgn)
                lit.kit.add("win", q, [(0, 1, 2, 3)] if sgn > 0 else [(3, 2, 1, 0)], int(rng.integers(0, 3)))
                lit.mark(min(1, max(0, dist_wave(x, y, reach) + rng.uniform(-0.03, 0.03))))
                if sgn > 0:
                    kit.add("sill", at(px, pz - 0.65, 1.2, 0.14, face - 0.06), [(0, 1, 2, 3)], snow)
    return z + h + rh


def _window_mats(aid, ctrl):
    return [wave_material(f"{aid}_window{i}", c, ctrl, s) for i, (c, s) in enumerate((("#FFA23C", 2.6), ("#FFB860", 2.2), ("#FF8C34", 2.0)))]


def _shared_village_ctrl(col, root):
    """ENV_mainstreet, ENV_bakery and the others follow CTRL_ENV_village. In a file of their own they carry a copy; the loader joins the copies."""
    from . import registry
    c = bpy.data.objects.get("CTRL_ENV_village")
    return c or make_control("ENV_village", registry.CONTROLS["ENV_village"], col, root)


def _village(aid, asset, col):
    root = _root(aid, col)
    c = _shared_village_ctrl(col, root)
    kit, lit = mk.Kit(aid), Lit(aid + "_windows")
    cols = [kit.mat(f"wall{i}", h, rough=0.9, noise=0.06) for i, h in enumerate(HOUSE_COLOURS)]
    spots = []
    for ring, (rad, n) in enumerate(((29.5, 15), (43.0, 19))):
        for i in range(n):
            a = 2 * math.pi * (i + 0.5 * ring) / n + 0.1
            x, y = rad * math.sin(a), -rad * math.cos(a)
            if y < -8 and abs(x) < 17 or (abs(x) < 6 and y > 0 and ring == 0):
                continue                                    # Main Street, the bakery and the clock tower stand here
            spots.append((x, y, W.yaw_to((x, y), (0, 0))))
    for i, y in enumerate(range(-86, -38, 12)):              # a second row behind the shops
        for s in (-1, 1):
            spots.append((s * (19 + 2 * (i % 2)), y + 3 * s, W.yaw_to((s * 19, y), (0, y))))
    for i, (x, y, yaw) in enumerate(spots):
        rng = np.random.default_rng(100 + i)
        _house(kit, lit, x, y, rng.uniform(6, 8.5), rng.uniform(5.5, 7), rng.uniform(3.2, 6.2), yaw + rng.uniform(-0.12, 0.12), cols[(i * 5 + i // 6) % 6], 100 + i)
    kit.object(f"{aid}_houses", col, False, root)
    lit.object(f"{aid}_windows", col, _window_mats(aid, c), root)
    return root


def _mainstreet(aid, asset, col):
    root = _root(aid, col)
    c = _shared_village_ctrl(col, root)
    kit, lit = mk.Kit(aid), Lit(aid + "_lights")
    cols = [kit.mat(f"wall{i}", h, rough=0.9, noise=0.06) for i, h in enumerate(HOUSE_COLOURS)]
    kit.box("street", (0, -58, -0.05), (8.0, 72, 0.10), kit.mat("cobbles", "#8D93A8", rough=0.95, noise=0.15))
    k = 0
    for s in (-1, 1):
        y = -90.5
        while y < (-37 if s < 0 else -26):
            rng = np.random.default_rng(300 + k)
            w = rng.uniform(6.2, 7.8)
            _house(kit, lit, s * 8.3, y + w / 2 - 3, w - 0.3, 6.4, rng.uniform(4.6, 6.6), W.yaw_to((s * 8, 0), (0, 0)), cols[(k * 5 + 2) % 6], 300 + k)
            # shop window, awning and hanging sign
            yy = y + w / 2 - 3
            for q in (-1, 1):
                p = [(s * 5.00, yy + q * 1.9 + s * 1.0, 0.7), (s * 5.00, yy + q * 1.9 - s * 1.0, 0.7), (s * 5.00, yy + q * 1.9 - s * 1.0, 2.2), (s * 5.00, yy + q * 1.9 + s * 1.0, 2.2)]
                lit.kit.add("shop", p, [(0, 1, 2, 3)], k % 3)
                lit.mark(dist_wave(0, yy))
            aw = kit.mat(f"awning{k % 3}", ("#C2383A", "#2F7A5A", "#D9A02E")[k % 3])
            kit.add("awning", [(s * 5.1, yy - 2.9, 2.9), (s * 5.1, yy + 2.9, 2.9), (s * 4.1, yy + 2.9, 2.35), (s * 4.1, yy - 2.9, 2.35)], [(0, 1, 2, 3)], aw)
            kit.box("sign", (s * 4.4, yy + 3.0, 3.6), (1.0, 0.08, 0.8), kit.mat("signs", "#C9974A"), bevel=0.02)
            y += w
            k += 1
    # lantern strings zigzag overhead at 4.5 to 6 m
    wire = kit.mat("wire", "#2A2622")
    ys = np.arange(-90, -24, 5.5)
    for i, y in enumerate(ys):
        a, b = A((-5.0, y, 5.9)), A((5.0, y + 5.0, 5.9))
        if i % 2:
            a[1], b[1] = b[1], a[1]
        pts = [a + (b - a) * t - A((0, 0, 1.25 * 4 * t * (1 - t))) for t in np.linspace(0, 1, 9)]
        kit.tube("wire", pts, [0.012] * 9, wire, seg=5, caps=0)
        for j, p in enumerate(pts[1:-1]):
            lit.kit.ellipsoid("bulb", p - (0, 0, 0.16), (0.12, 0.12, 0.15), j % 3 + 3, seg=8, rings=6)
            lit.mark(dist_wave(p[0], p[1]))
    kit.object(f"{aid}_shops", col, False, root)
    bulbs = [wave_material(f"{aid}_bulb{i}", h, c, 12.0) for i, h in enumerate(("#FFC24A", "#FF6A4A", "#58E0C8"))]
    lit.object(f"{aid}_lights", col, _window_mats(aid, c) + bulbs, root)
    return root


def _square(aid, asset, col):
    root = _root(aid, col)
    kit = mk.Kit(aid)
    kit.cone("cobbles", (0, 0, -0.1), W.SQUARE_RADIUS, W.SQUARE_RADIUS, 0.1, kit.mat("cobbles", "#B4BED6", rough=0.95, noise=0.15), seg=96)
    kit.torus("ring", (0, 0, 0.0), 17.4, 0.10, kit.mat("ringstone", "#6D7288"), seg=96, sub=6, scale=(1, 1, 0.05))
    wood, snow = kit.mat("wood", "#7A5236"), kit.mat("snow", "#DCE8F8")
    for i in range(10):
        a = 2 * math.pi * (i + 0.5) / 10
        x, y = 19.6 * math.sin(a), -19.6 * math.cos(a)
        yaw = W.yaw_to((x, y), (0, 0))
        kit.box("bench", (x, y, 0.42), (1.8, 0.5, 0.10), wood, yaw=yaw)
        kit.box("benchleg", (x, y, 0.2), (1.4, 0.3, 0.38), wood, yaw=yaw)
        if i in (3, 4, 6):                                  # market stalls with striped awnings
            q = A((x, y, 0)) * 1.0
            kit.box("stall", q * 1.02 + (0, 0, 0.5), (2.6, 1.2, 1.0), wood, yaw=yaw)
            kit.box("canopy", q * 1.02 + (0, 0, 2.4), (3.0, 1.8, 0.16), kit.mat(f"stall{i % 2}", ("#C2383A", "#2F7A5A")[i % 2]), yaw=yaw)
    kit.box("bandstand", (-14.5, 9.5, 0.25), (5, 5, 0.5), wood, yaw=0.6)
    kit.box("bandstandsnow", (-14.5, 9.5, 0.52), (4.6, 4.6, 0.04), snow, yaw=0.6)
    kit.object(f"{aid}_ground", col, False, root)
    return root


def _bakery(aid, asset, col):
    root = _root(aid, col)
    c = _shared_village_ctrl(col, root)
    kit, lit = mk.Kit(aid), Lit(aid + "_windows")
    x, y, _ = W.BAKERY
    wall = kit.mat("wall", "#E7C690", rough=0.9, noise=0.06)
    d, w = 7.0, 9.5
    # a ridge along Y? No: the ridge runs along X so that two can sit on it facing the tree; its snow is at exactly 7.5
    h = W.BAKERY_SEAT[2] - 0.16 - 0.62 * d + 0.25
    _house(kit, lit, x, y, w, d, h, math.pi * 0.5 * 0, wall, 77)
    p = lambda a, b, z0, z1: [(x + a, y + d / 2 + 0.12, z0), (x + b, y + d / 2 + 0.12, z0), (x + b, y + d / 2 + 0.12, z1), (x + a, y + d / 2 + 0.12, z1)]
    lit.kit.add("big", p(2.6, -0.6, 0.7, 2.3), [(0, 1, 2, 3)], 1)
    lit.mark(dist_wave(x, y))
    kit.box("sign", (x + 3.6, y + d / 2 + 0.6, 2.9), (0.9, 0.1, 0.7), kit.mat("sign", "#C9974A"), bevel=0.02)
    kit.object(f"{aid}_house", col, False, root)
    lit.object(f"{aid}_windows", col, _window_mats(aid, c), root)
    return root


def _clocktower(aid, asset, col):
    root = _root(aid, col)
    c = _shared_village_ctrl(col, root)
    kit, lit = mk.Kit(aid), Lit(aid + "_face")
    x, y, _ = W.CLOCKTOWER
    stone, roof, snow = kit.mat("stone", "#A79C94", noise=0.1), kit.mat("roof", "#4C3A52"), kit.mat("snow", "#DCE8F8")
    kit.box("tower", (x, y, 6.4), (5.2, 5.2, 13.2), stone, taper=0.88)
    kit.box("belfry", (x, y, 13.4), (5.4, 5.4, 1.0), stone)
    kit.cone("roof", (x, y, 13.9), 3.9, 0.12, 4.1, roof, seg=4)
    kit.cone("snowcap", (x, y, 15.3), 2.55, 0.10, 2.8, snow, seg=4)
    hand = kit.mat("hands", "#2A2622")
    for t, ln, wd in ((math.radians(-2), 0.95, 0.16), (math.radians(-30), 1.45, 0.10)):    # five to midnight
        q = A((math.sin(t), 0, math.cos(t)))
        kit.tube("hand", [A((x, y - 2.52, 11.0)), A((x, y - 2.52, 11.0)) + q * ln], [wd * 0.5, wd * 0.3], hand, seg=6)
    lit.kit.cone("dial", (0, 0, 0), 1.75, 1.75, 0.1, 1, seg=40)
    V = lit.kit.V[-1]
    lit.kit.V[-1] = np.stack([V[:, 0] + x, -V[:, 2] + y - 2.40, V[:, 1] + 11.0], 1)
    lit.mark(dist_wave(x, y))
    kit.object(f"{aid}_tower", col, False, root)
    lit.object(f"{aid}_dial", col, _window_mats(aid, c), root)
    return root


def _gate(aid, asset, col):
    root = _root(aid, col)
    c = _shared_village_ctrl(col, root)
    kit, lit = mk.Kit(aid), Lit(aid + "_lanterns")
    y = W.GATE[1]
    wood, green = kit.mat("wood", "#7A4A2E", noise=0.1), kit.mat("garland", "#2C5A40", rough=0.9)
    pts = [(-4.2, y, 0), (-4.2, y, 3.0)] + [(4.2 * -math.cos(t), y, 3.0 + 3.3 * math.sin(t)) for t in np.linspace(0.25, math.pi - 0.25, 9)] + [(4.2, y, 3.0), (4.2, y, 0)]
    kit.tube("arch", pts, [0.38] * len(pts), wood, seg=10)
    kit.tube("garland", [(p[0], p[1] - 0.35, p[2]) for p in pts[1:-1]], [0.24] * (len(pts) - 2), green, seg=8)
    kit.box("sign", (0, y - 0.5, 6.9), (5.4, 0.22, 1.0), kit.mat("sign", "#D9A94E"), bevel=0.05)
    for s in (-1, 1):
        lit.kit.box("lantern", (s * 4.2, y - 0.8, 3.1), (0.4, 0.4, 0.6), 0)
    lit.mark(dist_wave(0, y))
    kit.object(f"{aid}_arch", col, True, root)
    lit.object(f"{aid}_lanterns", col, _window_mats(aid, c), root)
    return root


def _windowsill(aid, asset, col):
    root = _root(aid, col)
    kit = mk.Kit(aid)
    wood, wall = kit.mat("wood", "#8A5A38", rough=0.45, noise=0.12), kit.mat("wall", "#7A4E44", rough=0.95)
    kit.box("sill", (0, -0.12, -0.03), (2.4, 0.74, 0.06), wood, bevel=0.01)
    kit.box("floor", (0, 2.2, W.SILL_FLOOR_Z - 0.05), (6, 5, 0.10), kit.mat("floor", "#5A3A28"))
    kit.box("backwall", (0, 4.4, 0.6), (6, 0.1, 2.9), wall)
    kit.box("wallL", (-3.0, 2.0, 0.6), (0.1, 5, 2.9), wall)
    kit.box("wallR", (3.0, 2.0, 0.6), (0.1, 5, 2.9), wall)
    kit.box("fireplace", (-1.3, 4.1, -0.15), (1.5, 0.5, 1.3), kit.mat("brick", "#8C5148", noise=0.1))
    kit.box("fire", (-1.3, 3.83, -0.35), (0.8, 0.05, 0.6), kit.mat("fire", "#FF8A2A", emit=14.0))
    pine = kit.mat("pine", "#2C5A40", rough=0.9)
    for i in range(3):
        kit.cone("tree", (1.5, 3.6, -0.6 + 0.42 * i), 0.55 - 0.14 * i, 0.03, 0.62, pine, seg=14, wobble=0.1, seed=i)
    rng = np.random.default_rng(5)
    warm = kit.mat("bulb", "#FFC24A", emit=25.0)
    for i in range(40):
        a, k = rng.uniform(0, 6.28), rng.random()
        rr = 0.52 * (1 - 0.85 * k)
        kit.ellipsoid("bulb", (1.5 + rr * math.cos(a), 3.6 + rr * math.sin(a), -0.52 + 1.35 * k), (0.018,) * 3, warm, seg=8, rings=5)
    for s in (-1, 1):
        kit.box("curtain", (s * 1.15, -0.15, 0.55), (0.32, 0.10, 1.2), kit.mat("curtain", "#B0453C", rough=0.95), bevel=0.04)
    kit.cone("mug", (0.42, 0.02, 0.0), 0.040, 0.045, 0.10, kit.mat("mug", "#E8E0D0", rough=0.3), seg=20)
    kit.cone("candle", (-0.45, 0.02, 0.0), 0.025, 0.025, 0.12, kit.mat("wax", "#F3E6C8", rough=0.4), seg=16)
    kit.ellipsoid("candleflame", (-0.45, 0.02, 0.145), (0.008, 0.008, 0.020), kit.mat("flame", "#FFB04A", emit=60.0), seg=10, rings=8)
    kit.tube("pole", [(2.6, 4.0, -0.8), (2.75, 4.2, 1.1)], [0.02, 0.02], wood, seg=8)
    kit.object(f"{aid}_room", col, False, root)
    return root


def _lookdev(aid, asset, col):
    """Neutral set for still.py --asset: soft warm key, cool rim, bounce, curved backdrop. Everything scales with the subject (root scale)."""
    root = _root(aid, col)
    kit = mk.Kit(aid)
    m = kit.mat("backdrop", "#8E93A3", rough=0.9)
    prof = [(-12, 0), (3.0, 0), (4.4, 0.35), (5.2, 1.3), (5.5, 2.6), (5.5, 9)]
    V = [(x, y, z) for y, z in prof for x in (-14, 14)]
    kit.add("backdrop", V, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(len(prof) - 1)], m)
    kit.object(f"{aid}_backdrop", col, True, root)
    for name, loc, size, energy, hexc in (("key", (-2.6, -3.2, 3.2), 1.8, 260, "#FFE8CC"), ("rim", (2.4, 2.6, 2.8), 1.2, 300, "#A9C4FF"), ("fill", (3.6, -3.0, 1.2), 3.0, 55, "#C9D4F0")):
        l = bpy.data.lights.new(f"{aid}_{name}", "AREA")
        l.size, l.energy, l.color = size, energy, mk.srgb(hexc)[:3]
        o = bpy.data.objects.new(f"{aid}_{name}", l)
        col.objects.link(o)
        o.parent, o.location = root, loc
        from mathutils import Vector
        o.rotation_euler = (Vector((0, 0, 0.5)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    w = bpy.data.worlds.get(aid) or bpy.data.worlds.new(aid)
    w["film_world"] = aid
    bg = next(n for n in w.node_tree.nodes if n.bl_idname == "ShaderNodeBackground")
    bg.inputs["Color"].default_value, bg.inputs["Strength"].default_value = mk.srgb("#5A6480"), 0.5
    bpy.context.scene.world = w
    return root


# ------------------------------------------------------------------ the Great Tree
def _greattree(aid, asset, col):
    root = _root(aid, col)
    c = make_control(aid, asset.controls, col, root)
    kit, lit = mk.Kit(aid), Lit(aid + "_bulbs")
    green, green2, snow, bark = kit.mat("needles", "#1E4A38", rough=0.9), kit.mat("needles2", "#2A5C46", rough=0.9), kit.mat("snow", "#D5E2F4", rough=0.9), kit.mat("bark", "#5A3E2C", noise=0.1)
    kit.tube("trunk", [(0, 0, -0.3), (0, 0, 12), (0, 0, 24.2)], [0.95, 0.55, 0.12], bark, seg=12)
    tiers = 13
    for i in range(tiers):
        z = 1.3 + 21.2 * i / (tiers - 1)
        r = W.tree_radius(z) * 1.0
        drop = 0.9 + 0.10 * r
        seg = 22
        rng = np.random.default_rng(40 + i)
        ph = np.linspace(0, 2 * math.pi, seg, endpoint=False) + rng.uniform(0, 1)
        wob = 1 + 0.10 * rng.uniform(-1, 1, seg) * np.where(np.arange(seg) % 2, 1, -0.4)
        V = [(0.10 * r * math.cos(p), 0.10 * r * math.sin(p), z + drop * 1.35) for p in ph]
        V += [(0.62 * r * math.cos(p), 0.62 * r * math.sin(p), z + drop * 0.62) for p in ph]
        V += [(r * w * math.cos(p), r * w * math.sin(p), z - 0.25 * drop * (0.6 + 0.4 * w)) for p, w in zip(ph, wob)]
        V += [(0.55 * r * math.cos(p), 0.55 * r * math.sin(p), z + 0.05) for p in ph]
        F = [(k * seg + j, (k + 1) * seg + j, (k + 1) * seg + (j + 1) % seg, k * seg + (j + 1) % seg) for k in range(3) for j in range(seg)]
        kit.add("bough", V, F, lambda q, n, i=i, r=r: np.where((np.hypot(q[:, 0], q[:, 1]) < 0.60 * r) & (np.arange(len(q)) % 3 == 0) & (n[:, 2] > 0.1), snow, green if i % 2 else green2))
    # bulbs along eleven turns of a spiral, lit_at = 0 at the star, 1 at the ground
    rng = np.random.default_rng(1)
    n = 760
    for i in range(n):
        t = (i + 0.5) / n
        z = 23.6 * (1 - t) ** 0.86 + 1.0 * t
        r = W.tree_radius(z) * rng.uniform(0.93, 1.02) + 0.05
        a = 2 * math.pi * 14 * t + rng.uniform(-0.1, 0.1)
        s = rng.uniform(0.075, 0.115)
        lit.kit.ellipsoid("b", (r * math.sin(a), -r * math.cos(a), z), (s, s, s * 1.25), int(rng.choice([0, 0, 0, 0, 1, 2, 3])), seg=7, rings=5)
        lit.mark(t)
    orn = [kit.mat(f"ornament{i}", h, rough=0.12, coat=1.0) for i, h in enumerate(("#C62F38", "#D9A63A", "#2F8F9A", "#8A56B8"))]
    for i in range(46):
        z = 2.0 + 19.5 * ((i * 0.618) % 1)
        r, a, s = W.tree_radius(z) + 0.10, i * 2.399, 0.62 - 0.018 * z
        kit.ellipsoid("ornament", (r * math.sin(a), -r * math.cos(a), z - s), (s,) * 3, orn[i % 4], seg=16, rings=10)
    gold = kit.mat("garland", "#D9A63A", rough=0.4)
    red = kit.mat("garland2", "#B8323A", rough=0.7)
    pts = [A(W.garland_point(u)) - (0, 0, 0.32) for u in np.linspace(0, 1, 260)]
    kit.tube("garland", pts, [0.40] * 260, red, seg=9, squash=0.8, up=(0, 0, 1), ring_mats=[gold if (i // 4) % 2 else red for i in range(260)])
    for p in W.perches():
        q = A(p.pos)
        rad = q * (1, 1, 0)
        rad /= max(np.linalg.norm(rad), 1e-6)
        kit.tube(f"perch{p.n}", [q - rad * 1.0 - (0, 0, 0.12), q + rad * 0.45 - (0, 0, 0.11)], [0.12, 0.09], snow if p.kind == "snowy" else bark, seg=10)
        if p.kind != "snowy":
            kit.ellipsoid(f"perchtop{p.n}", q - (0, 0, 0.035), (0.30, 0.30, 0.035), green2, seg=14, rings=6)
    cane = A(W.candy_cane())
    white, red2 = kit.mat("cane", "#F6F0E6", rough=0.25, coat=0.8), kit.mat("canered", "#D22B33", rough=0.25, coat=0.8)
    up = [cane + (0, 0.16 - 0.16 * math.cos(t), 0.16 * math.sin(t)) for t in np.linspace(0, math.pi, 9)] + [cane + (0, 0.32, -0.12 * k) for k in range(1, 8)]
    kit.tube("candycane", up, [0.045] * len(up), white, seg=10, ring_mats=[red2 if (i // 2) % 2 else white for i in range(len(up))])
    nest = A(W.nest())
    kit.torus("nest", nest + (0, 0, 0.02), 0.42, 0.10, bark, seg=20, sub=8)
    kit.cone("nestfloor", nest - (0, 0, 0.12), 0.40, 0.44, 0.12, bark, seg=16)
    kit.tube("nestbranch", [(0, 0, 23.4), nest * (0.5, 0.5, 0) + (0, 0, nest[2] - 0.55), nest - (0, 0, 0.13)], [0.11, 0.09, 0.07], bark, seg=8)
    kit.object(f"{aid}_boughs", col, False, root)
    lit.object(f"{aid}_bulbs", col, [wave_material(f"{aid}_bulb{i}", h, c, s, unlit="#4A3A30") for i, (h, s) in enumerate((("#FFC24A", 14.0), ("#FF4A3A", 12.0), ("#38E0C0", 9.0), ("#8A5BFF", 14.0)))], root)
    return root


# ------------------------------------------------------------------ props
def _star(aid, asset, col):
    root = _root(aid, col)
    c = make_control(aid, asset.controls, col, root)
    kit = mk.Kit(aid)
    R, r, d = 0.80, 0.36, 0.26
    ring = [((R if i % 2 == 0 else r) * math.sin(math.pi * i / 5), 0.0, (R if i % 2 == 0 else r) * math.cos(math.pi * i / 5)) for i in range(10)]
    V = ring + [(0, -d, 0), (0, d, 0)]
    F = [(i, (i + 1) % 10, 10) for i in range(10)] + [((i + 1) % 10, i, 11) for i in range(10)]
    kit.add("glass", V, F, 0)
    kit.mats.append(driven_emission(f"{aid}_glass", "#FFD36B", [(c, "glow", False), (c, "flicker", True)], 2.4, base="#8D9099", rough=0.15))
    kit.object(f"{aid}_glass", col, False, root)
    k2 = mk.Kit(aid)
    brass = k2.mat("brass", "#C9974A", rough=0.3, metal=1.0)
    for i in range(10):
        a, b = A(ring[i]), A(ring[(i + 1) % 10])
        k2.tube("frame", [a, b], [0.022, 0.022], brass, seg=6, caps=1)
    k2.tube("mount", [(0, 0.05, -0.55), (0, 0.05, -1.5)], [0.05, 0.07], brass, seg=8)
    k2.object(f"{aid}_frame", col, True, root)
    return root


def _handlantern(aid, asset, col):
    """Origin = the ring he holds; the lantern hangs below it. The door opens on his right (-X side front)."""
    root = _root(aid, col)
    c = make_control(aid, asset.controls, col, root)
    kit = mk.Kit(aid)
    brass, glass = kit.mat("brass", "#C9974A", rough=0.3, metal=1.0), kit.mat("glass", "#FFE6B8", rough=0.05, alpha=0.18)
    w, z0, z1 = 0.058, -0.225, -0.085
    kit.torus("ring", (0, 0, -0.018), 0.018, 0.004, brass, rot=mk.rot_xyz(90), seg=16, sub=6)
    kit.cone("roof", (0, 0, z1), w * 1.45, 0.012, 0.045, brass, seg=4)
    kit.box("base", (0, 0, z0 - 0.008), (w * 2.3, w * 2.3, 0.016), brass, bevel=0.004)
    for x in (-1, 1):
        for y in (-1, 1):
            kit.box("post", (x * w, y * w, (z0 + z1) / 2), (0.009, 0.009, z1 - z0), brass)
    for x, y, sx, sy in ((1, 0, 0.003, 2 * w), (-1, 0, 0.003, 2 * w), (0, 1, 2 * w, 0.003)):
        kit.box("pane", (x * w, y * w, (z0 + z1) / 2), (sx, sy, z1 - z0), glass)
    kit.object(f"{aid}_cage", col, False, root)
    k2 = mk.Kit(aid)
    k2.box("door", (w, 0, 0), (2 * w, 0.004, z1 - z0), k2.mat("glass"))
    k2.box("doorframe", (2 * w, 0, 0), (0.008, 0.010, z1 - z0), k2.mat("brass"))
    door = k2.object(f"{aid}_door", col, False, root)
    door.location = (-w, -w, (z0 + z1) / 2)
    mk.drive_value(door, "rotation_euler", c, "door", index=2, scale=-1.9)
    k3 = mk.Kit(aid)
    k3.ellipsoid("flame", (0, 0, 0.022), (0.013, 0.013, 0.030), 0, seg=12, rings=10, shape=lambda v: v * np.stack([1 - 0.45 * np.clip(v[:, 2], 0, 1), 1 - 0.45 * np.clip(v[:, 2], 0, 1), np.ones(len(v))], 1))
    k3.mats.append(driven_emission(f"{aid}_flame", "#FF8A2A", [(c, "flame", False)], 40.0, base="#2A1408"))
    fl = k3.object(f"{aid}_flame", col, True, root)
    fl.location = (0, 0, z0 + 0.012)
    for i in range(3):
        mk.drive_value(fl, "scale", c, "flame", index=i, scale=0.98, offset=0.02)
    l = bpy.data.lights.new(f"{aid}_light", "POINT")          # moves with the lantern, dims with the flame
    l.color, l.shadow_soft_size = mk.srgb("#FF9A3C")[:3], 0.03
    mk.drive_value(l, "energy", c, "flame", scale=9.0)
    lo = bpy.data.objects.new(f"{aid}_light", l)
    col.objects.link(lo)
    lo.parent, lo.location = root, (0, 0, (z0 + z1) / 2)
    return root


def _lamp(aid, asset, col):
    """One lamp. The assembler instances it 22 times on empties CTRL_PRP_lamp_## whose `on` property the shader reads."""
    root = _root(aid, col)
    root["on"] = 0.0
    kit = mk.Kit(aid)
    iron, snow = kit.mat("iron", "#2E3440", rough=0.5, metal=0.6), kit.mat("snow", "#DCE8F8", rough=0.9)
    kit.cone("foot", (0, 0, 0), 0.20, 0.10, 0.30, iron, seg=10)
    kit.tube("post", [(0, 0, 0.2), (0.03, 0, 1.2), (-0.02, 0, 2.35)], [0.055, 0.045, 0.040], iron, seg=8)
    kit.cone("cup", (0, 0, 2.33), 0.08, 0.17, 0.10, iron, seg=6)
    kit.cone("roof", (0, 0, 2.80), 0.24, 0.03, 0.15, iron, seg=6)
    kit.ellipsoid("snowcap", (0, 0, 2.90), (0.20, 0.20, 0.09), snow, seg=14, rings=8)
    lamp = mk.simple_material(f"{aid}_glass", "#FFB45A", rough=0.3, emit=16.0, attr="on")
    next(n for n in lamp.node_tree.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled").inputs["Base Color"].default_value = mk.srgb("#5C5850")
    kit.mats.append(lamp)
    kit.cone("glass", (0, 0, 2.43), 0.13, 0.17, 0.38, len(kit.mats) - 1, seg=6)
    kit.object(f"{aid}_post", col, False, root)
    return root


def _pole(aid, asset, col):
    """Origin = where he grips it, 0.95 m above the lower end. Upright along Z, brass hook and wick at the top."""
    root = _root(aid, col)
    kit = mk.Kit(aid)
    wood, brass = kit.mat("wood", "#8A5A38", noise=0.1), kit.mat("brass", "#C9974A", rough=0.3, metal=1.0)
    kit.tube("pole", [(0, 0, -0.95), (0, 0, 0.88)], [0.014, 0.012], wood, seg=10)
    kit.tube("hook", [(0, 0, 0.84), (0, -0.02, 0.93), (0, -0.07, 0.95), (0, -0.09, 0.90)], [0.009, 0.007, 0.006, 0.005], brass, seg=8)
    kit.ellipsoid("wick", (0, 0, 0.945), (0.008, 0.008, 0.014), kit.mat("wick", "#FF8A2A", emit=30.0), seg=10, rings=6)
    kit.object(f"{aid}_pole", col, True, root)
    return root


TRAIN = (("loco", 7.2), ("tender", 4.0), ("car1", 7.6), ("car2", 7.6), ("car3", 7.6), ("car4", 7.6))


def _train(aid, asset, col):
    """Runs on core.world.rail_point: key CTRL_PRP_train["dist"] in metres; 0 = the nose of the locomotive at the south point (0, -180, 6), heading east.
    Negative values approach from the west."""
    root = _root(aid, col)
    c = make_control(aid, asset.controls, col, root)
    L = W.rail_length()
    cu = bpy.data.curves.new(f"{aid}_rail", "CURVE")
    cu.dimensions, cu.twist_mode, cu.use_path, cu.use_path_follow = "3D", "Z_UP", True, True
    n = 720
    sp = cu.splines.new("POLY")
    sp.points.add(n - 1)
    sp.points.foreach_set("co", np.array([(*W.rail_at(L * i / n), 1.0) for i in range(n)], "f").ravel())
    sp.use_cyclic_u = True
    rail = bpy.data.objects.new(f"{aid}_rail", cu)
    col.objects.link(rail)
    rail.parent = root
    rail.hide_render = True
    s = 0.0
    for name, ln in TRAIN:
        e = bpy.data.objects.new(f"{aid}_{name}_pivot", None)
        col.objects.link(e)
        e.parent = root
        k = e.constraints.new("FOLLOW_PATH")
        k.target, k.use_curve_follow, k.use_fixed_location = rail, True, True
        k.forward_axis, k.up_axis = "TRACK_NEGATIVE_Y", "UP_Z"
        d = k.driver_add("offset_factor").driver
        d.type = "SCRIPTED"
        v = d.variables.new()
        v.name, v.type = "m", "SINGLE_PROP"
        v.targets[0].id, v.targets[0].data_path = c, '["dist"]'
        off = s + ln / 2
        d.expression = f"(m-{off:.3f})/{L:.4f}-floor((m-{off:.3f})/{L:.4f})"
        s += ln + 0.5
        kit = mk.Kit(aid)
        red, black, brass, cream = kit.mat("red", "#B8262E", rough=0.3, coat=0.6), kit.mat("black", "#23242B", rough=0.4), kit.mat("brass", "#D8A648", rough=0.25, metal=1.0), kit.mat("cream", "#EBD9B0")
        glow, wheel, snow = kit.mat("windows", "#FFB45A", emit=7.0), kit.mat("wheel", "#7A1E22"), kit.mat("snow", "#DCE8F8")
        if name == "loco":
            kit.box("frame", (0, 0, 0.95), (2.0, ln, 0.35), black, bevel=0.05)
            kit.tube("boiler", [(0, 1.0, 1.95), (0, -3.1, 1.95)], [0.92, 0.92], red, seg=20)
            for y in (-2.9, -1.4, 0.1):
                kit.torus("band", (0, y, 1.95), 0.93, 0.05, brass, rot=mk.rot_xyz(90), seg=24, sub=6)
            kit.cone("stack", (0, -2.5, 2.75), 0.22, 0.42, 0.95, black, seg=14)
            kit.ellipsoid("dome", (0, -0.9, 2.85), (0.36, 0.36, 0.40), brass)
            kit.box("cab", (0, 2.2, 2.2), (2.3, 2.2, 2.3), red, bevel=0.08)
            kit.box("cabroof", (0, 2.2, 3.45), (2.7, 2.7, 0.18), black, bevel=0.06)
            kit.box("cabwin", (0, 2.2, 2.55), (2.36, 1.2, 0.8), glow)
            kit.cone("plow", (0, -3.5, 0.15), 1.2, 0.5, 0.8, brass, seg=4)
            kit.ellipsoid("headlight", (0, -3.75, 2.35), (0.24, 0.16, 0.24), kit.mat("headlight", "#FFF0C8", emit=40.0))
        elif name == "tender":
            kit.box("body", (0, 0, 1.55), (2.1, ln, 1.4), red, bevel=0.06)
            kit.box("coal", (0, 0, 2.25), (1.7, ln - 0.6, 0.3), black, bevel=0.1)
        else:
            kit.box("body", (0, 0, 1.95), (2.4, ln, 2.0), red if name in ("car1", "car3") else kit.mat("green", "#2F6A4E", rough=0.35, coat=0.5), bevel=0.08)
            kit.box("band", (0, 0, 2.95), (2.44, ln + 0.02, 0.14), cream)
            kit.box("roof", (0, 0, 3.15), (2.6, ln + 0.3, 0.30), snow, bevel=0.12)
            for i in range(5):
                kit.box("win", (0, (i - 2) * 1.35, 2.25), (2.46, 0.85, 0.80), glow)
        for y in np.linspace(-ln / 2 + 0.9, ln / 2 - 0.9, 4 if name == "loco" else 3 if name == "tender" else 4):
            for x in (-0.75, 0.75):
                k2 = 0.46 if name == "loco" else 0.36
                kit.tube("wheel", [(x - 0.08, y, k2), (x + 0.08, y, k2)], [k2, k2], wheel, seg=16, caps=1)
        kit.object(f"{aid}_{name}", col, False, e)
    return root


def _sleigh(aid, asset, col):
    """Origin on the ground under the seat, front towards -Y. Seat height 0.55 m; Juniper's harness meets it at (0, -1.3, 0.75)."""
    root = _root(aid, col)
    kit = mk.Kit(aid)
    red, gold, cloth = kit.mat("red", "#A8222C", rough=0.3, coat=0.7), kit.mat("gold", "#D8A648", rough=0.3, metal=1.0), kit.mat("cushion", "#2F5A48", rough=0.95)
    for x in (-0.48, 0.48):
        kit.tube("runner", [(x, 1.0, 0.03), (x, 0, 0.03), (x, -0.75, 0.04), (x, -1.05, 0.18), (x, -1.12, 0.42), (x, -0.95, 0.58)], [0.03] * 6, gold, seg=8)
        for y in (-0.45, 0.5):
            kit.tube("strut", [(x, y, 0.03), (x * 0.9, y, 0.32)], [0.022] * 2, gold, seg=6)
        kit.add("side", [(x, -0.8, 0.32), (x, 0.85, 0.32), (x, 0.95, 1.10), (x, 0.55, 1.05), (x, 0.1, 0.72), (x, -0.55, 0.78), (x, -0.9, 0.95)], [(0, 1, 2, 3, 4, 5, 6)], red)
    kit.box("floor", (0, 0, 0.32), (0.96, 1.7, 0.06), red)
    kit.box("seat", (0, 0.42, 0.47), (0.92, 0.62, 0.16), cloth, bevel=0.05)
    kit.box("back", (0, 0.84, 0.80), (0.92, 0.12, 0.66), cloth, bevel=0.05)
    kit.box("dash", (0, -0.82, 0.60), (0.96, 0.06, 0.58), red)
    kit.object(f"{aid}_body", col, True, root)
    return root


def _snowglobe(aid, asset, col):
    root = _root(aid, col)
    kit = mk.Kit(aid)
    kit.cone("base", (0, 0, 0), 0.165, 0.135, W.GLOBE_BASE, kit.mat("wood", "#6B3F28", rough=0.35, coat=0.6), seg=40)
    kit.torus("collar", (0, 0, W.GLOBE_BASE), 0.118, 0.012, kit.mat("brass", "#D8A648", rough=0.25, metal=1.0))
    kit.box("plate", (0, -0.150, 0.032), (0.12, 0.008, 0.028), kit.mat("brass"), bevel=0.002)
    kit.object(f"{aid}_base", col, True, root)
    k2 = mk.Kit(aid)
    k2.ellipsoid("glass", W.GLOBE_CENTRE, (W.GLOBE_RADIUS,) * 3, k2.mat("glass", "#DCEBFF", rough=0.02, alpha=0.10, coat=1.0), seg=56, rings=36)
    g = k2.object(f"{aid}_glass", col, True, root)
    g.visible_shadow = False
    return root


def _flake(aid, asset, col):
    """Lies in the XZ plane, facing -Y; `height` across the arms."""
    root = _root(aid, col)
    kit = mk.Kit(aid)
    R = asset.height / 2
    m = kit.mat("ice", "#CFE8FF", rough=0.06, emit=0.35, coat=1.0)
    var = int(aid[-2:]) if aid[-2:].isdigit() else 0
    rng = np.random.default_rng(var)
    kit.cone("plate", (0, 0, 0), 0.20 * R, 0.20 * R, 0.035 * R, m, seg=6)
    V = kit.V[-1]
    kit.V[-1] = np.stack([V[:, 0], V[:, 2] - 0.0175 * R, V[:, 1]], 1)
    pat = [(0.38, 0.22), (0.55, 0.30), (0.72, 0.22), (0.86, 0.12)] if var == 0 else [(q, rng.uniform(0.10, 0.34)) for q in (0.4, 0.6, 0.8)]
    for i in range(6):
        a = math.pi / 3 * i
        d = A((math.sin(a), 0, math.cos(a)))
        kit.tube("arm", [d * 0.15 * R, d * R], [0.036 * R, 0.018 * R], m, seg=6, caps=1)
        for q, ln in pat:
            for s in (-1, 1):
                b = a + s * math.pi / 3
                e = d * q * R + A((math.sin(b), 0, math.cos(b))) * ln * R
                kit.tube("branch", [d * q * R, e], [0.024 * R, 0.010 * R], m, seg=5, caps=1)
    kit.object(f"{aid}_crystal", col, False, root)
    return root


def _small(aid, asset, col):
    """Hand-held and little things. Origins are at the grip."""
    root = _root(aid, col)
    kit = mk.Kit(aid)
    brass, wood = "#D8A648", "#8A4B28"
    n = aid[4:]
    if n == "tuba":
        b = kit.mat("brass", brass, rough=0.2, metal=1.0)
        kit.tube("bell", [(0.18, 0.05, -0.1), (0.18, 0.05, 0.35), (0.18, 0.05, 0.62), (0.18, 0.05, 0.74)], [0.07, 0.10, 0.20, 0.32], b, seg=24, caps=0)
        kit.torus("body", (0, 0.05, -0.08), 0.26, 0.075, b, rot=mk.rot_xyz(90), scale=(0.9, 1.35, 1))
        kit.tube("lead", [(-0.12, 0.0, 0.2), (-0.10, 0.12, 0.42), (-0.02, 0.2, 0.46)], [0.02, 0.016, 0.02], b, seg=8)
        for i in range(3):
            kit.tube("valve", [(-0.08 + 0.06 * i, -0.06, -0.12), (-0.08 + 0.06 * i, -0.06, 0.16)], [0.024] * 2, b, seg=10)
    elif n == "violin":
        w = kit.mat("wood", wood, rough=0.25, coat=0.8)
        for z, r in ((0.06, 0.075), (0.18, 0.062)):
            kit.ellipsoid("body", (0, 0, z), (r, 0.022, 0.08), w)
        kit.box("neck", (0, -0.012, 0.32), (0.022, 0.018, 0.20), kit.mat("dark", "#2A1A12"))
    elif n == "bow":
        kit.tube("stick", [(0, 0, 0), (0, 0, 0.44)], [0.004, 0.003], kit.mat("wood", wood), seg=6)
        kit.box("hair", (0, -0.014, 0.22), (0.006, 0.001, 0.42), kit.mat("hair", "#F0E8D8"))
    elif n == "baton":
        kit.tube("stick", [(0, 0, -0.02), (0, 0, 0.24)], [0.004, 0.0015], kit.mat("white", "#F6F0E6"), seg=6)
        kit.ellipsoid("grip", (0, 0, -0.01), (0.010, 0.010, 0.018), kit.mat("cork", "#B98A54"))
    elif n == "tray":
        kit.cone("tray", (0, 0, 0), 0.20, 0.23, 0.03, kit.mat("wood", wood), seg=24)
        ginger = kit.mat("ginger", "#B26A2C", rough=0.9)
        for i in range(7):
            a = i * 2 * math.pi / 6
            r = 0.0 if i == 6 else 0.13
            kit.cone("cookie", (r * math.cos(a), r * math.sin(a), 0.03), 0.045, 0.04, 0.02, ginger, seg=10)
    elif n == "gingerstar":
        g, ic = kit.mat("ginger", "#B26A2C", rough=0.9), kit.mat("icing", "#FBF3E4", rough=0.6)
        ring = [((0.06 if i % 2 == 0 else 0.03) * math.sin(math.pi * i / 5), (0.06 if i % 2 == 0 else 0.03) * math.cos(math.pi * i / 5)) for i in range(10)]
        V = [(x, y, z) for y in (-0.008, 0.008) for x, z in ring]
        kit.add("star", V, [tuple(range(10)), tuple(reversed(range(10, 20)))] + [((i + 1) % 10, i, i + 10, (i + 1) % 10 + 10) for i in range(10)], g)
        kit.ellipsoid("dot", (0, -0.009, 0), (0.012, 0.004, 0.012), ic, seg=10, rings=6)
    elif n.startswith("present"):
        i = int(n[-2:])
        rng = np.random.default_rng(900 + i)
        h = asset.height
        w, d = h * rng.uniform(0.9, 1.6), h * rng.uniform(0.8, 1.3)
        paper = kit.mat("paper", ("#C2383A", "#2F7A5A", "#2F62B5", "#D9A02E", "#8A56B8", "#E3D9C6")[i % 6], rough=0.5)
        rib = kit.mat("ribbon", ("#F2D27A", "#F6F0E6", "#D22B33")[i % 3], rough=0.35)
        kit.box("box", (0, 0, h / 2), (w, d, h), paper, bevel=0.01)
        kit.box("r1", (0, 0, h / 2), (w * 1.02, d * 0.14, h * 1.02), rib)
        kit.box("r2", (0, 0, h / 2), (w * 0.14, d * 1.02, h * 1.02), rib)
        for s in (-1, 1):
            kit.ellipsoid("loop", (s * 0.12 * w, 0, h * 1.06), (0.11 * w, 0.05 * d, 0.07 * h), rib, seg=10, rings=6)
    elif n == "mug":
        kit.cone("mug", (0.045, 0, -0.05), 0.036, 0.040, 0.10, kit.mat("glaze", "#C2383A", rough=0.25, coat=0.6), seg=20)
        kit.torus("handle", (0, 0, 0), 0.028, 0.007, kit.mat("glaze"), rot=mk.rot_xyz(90), seg=16, sub=6)
    elif n == "banner":
        kit.box("cloth", (0, 0, 0), (3.2, 0.02, 0.6), kit.mat("cloth", "#C2383A", rough=0.95))
        kit.tube("rod", [(-1.7, 0, 0.32), (1.7, 0, 0.32)], [0.02] * 2, kit.mat("wood", wood), seg=8)
    else:                                           # skates: one pair, origin between the heels, blades down to Z = 0
        for x in (-0.05, 0.05):
            kit.box("blade", (x, -0.03, 0.02), (0.006, 0.17, 0.035), kit.mat("steel", "#C9D4E0", rough=0.15, metal=1.0))
            kit.box("sole", (x, -0.03, 0.045), (0.05, 0.15, 0.012), kit.mat("leather", "#5A3A28"))
    kit.object(f"{aid}_mesh", col, n in ("tuba", "violin", "bow", "baton", "mug"), root)
    return root


BUILDERS = {"ENV_sky": _sky, "ENV_terrain": _terrain, "ENV_lake": _lake, "ENV_forest": _forest, "ENV_viaduct": _viaduct, "ENV_mountains": _mountains, "ENV_clouds": _clouds,
            "ENV_village": _village, "ENV_mainstreet": _mainstreet, "ENV_square": _square, "ENV_bakery": _bakery, "ENV_clocktower": _clocktower, "ENV_gate": _gate,
            "SET_windowsill": _windowsill, "SET_lookdev": _lookdev, "PRP_greattree": _greattree, "PRP_star": _star, "PRP_handlantern": _handlantern, "PRP_lamp": _lamp,
            "PRP_pole": _pole, "PRP_train": _train, "PRP_sleigh": _sleigh, "PRP_snowglobe": _snowglobe}


def build(aid, asset, col):
    if aid.startswith("PRP_snowflake"):
        return _flake(aid, asset, col)
    return BUILDERS.get(aid, _small)(aid, asset, col)
