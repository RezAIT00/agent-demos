"""02 LOOKDEV: ENV_sky. Night sky, stars, moon and aurora, all driven by CTRL_ENV_sky.

    aurora      0..2   0 none, 1 a quiet curtain in the north, 2 the whole sky. It spreads outwards from behind the star as it grows
    aurora_hue  0..1   0 teal with violet, 1 violet with rose
    moon        0..1   brightness of the disc and its glow (the light on the ground is 08's moon lamp)
    stars       0..1

Everything except the moon is in the world shader, infinitely far away like the real thing. The aurora is a short ray march through folded curtains that stand
upright in a layer of air: where a fold is seen edge-on it gets bright by itself, and the rays converge overhead. It is real light: it colours snow and shows in ice.
The moon is a sphere at core.standin_world.MOON (08 and 09 frame it), 96 m across, without shadow.
"""
import math

import bpy
from mathutils import Vector

from core import meshkit as mk
from core import registry
from core.standin_world import MOON
from lib import mat_lib
from lib.mat_nodes import PI2, G

ASSET_ID = "ENV_sky"
DEPS = ["lib/mat_lib.py", "lib/mat_nodes.py", "core/standin_world.py"]
MOON_R = 48.0
HEART = (0.05, 1.55)                      # where in the layer the aurora is born: in the north, behind the star as seen from the village


def march_step():
    """One look into the layer of air, as a node group (a hundred times faster to build than loose nodes)."""
    name = f"{ASSET_ID}_aurora_step"
    t = bpy.data.node_groups.get(name)
    if t:
        return t
    t = bpy.data.node_groups.new(name, "ShaderNodeTree")
    t["film_key"] = name
    for n in ("px", "py", "u", "t", "amount", "hue"):
        t.interface.new_socket(n, in_out="INPUT", socket_type="NodeSocketFloat")
    t.interface.new_socket("Color", in_out="OUTPUT", socket_type="NodeSocketColor")
    g = G(t, clear=False)
    i = g.add("NodeGroupInput")
    px, py, u, t_, amount, hue = (g.out(i, k) for k in range(6))
    h = u * 0.55 + 1.0
    qx0, qy0 = px * h, py * h
    w = g.noise(g.vadd(g.vec(qx0, qy0, 0.0), g.vec(t_ * 0.006, 3.0, t_ * 0.012)), 0.62, 2.0, 0.45, out="Color")
    wx, wy, wz = g.xyz(w)
    qx, qy = qx0 + (wx - 0.5) * 2.6, qy0 + (wy - 0.5) * 3.4                         # bends far enough to fold back on itself
    s = g.pingpong(qy * 0.72 + 0.76, 0.5)                                          # 0 on a curtain
    sheet = (g.step(s, 0.045, 0.0) + g.step(s, 0.24, 0.0) * 0.13) * g.map(wz, 0.36, 0.62, 0.25, 1.35)
    ray = g.noise(g.vec(qx, qy * 0.25, t_ * 0.05), 11.0, 3.0, 0.62)                  # upright rays: the same at every height
    ray = g.map(ray, 0.30, 0.72, 0.12, 1.45)
    far = g.length(g.vec((qx0 - HEART[0]) * 0.55, qy0 - HEART[1], 0.0))
    reach = g.step(far - amount * 2.1 + (wx - 0.5) * 1.2, 0.8, -0.7)                # how far it has spread
    tall = g.step(u, 0.0, 0.05) * g.math("EXPONENT", u * -2.5)
    col = g.ramp(u, [(0.0, "#5CFFC8"), (0.035, "#38E0C0"), (0.075, "#5A7CF4"), (0.12, "#9A58FF"), (0.30, "#B45CFF"), (0.70, "#FF7FB4")])
    col2 = g.ramp(u, [(0.0, "#6FE8FF"), (0.12, "#6C8CFF"), (0.36, "#A45BFF"), (0.70, "#FF6FB0"), (1.0, "#FF9FC0")])
    o = g.add("NodeGroupOutput")
    g.put(o.inputs[0], g.tint(g.mix(hue, col, col2), sheet * ray * reach * tall * g.map(u, 0.04, 0.16, 1.0, 1.9)))
    return t


def aurora(g, d, c, steps, seed=0.0):
    """Colour of the aurora in direction d."""
    x, y, z = g.xyz(d)
    k = ("aurora", "inputs")
    if k not in g._one:
        g._one[k] = (g.time(1.0), g.driven(c, "aurora"), g.driven(c, "aurora_hue"))
    t, amount, hue = g._one[k]
    flat = 1.0 / (g.max(z, 0.0) + 0.10)
    px, py = x * flat, y * flat                                                    # point on the layer, per unit of height
    jitter = g.white(g.vscale(d, 9173.0 + seed))                                   # every sample looks between the steps, so few steps are enough
    total = None
    for i in range(steps):
        u = (jitter + float(i)) / float(steps)
        u = u * u * 0.85 + u * 0.15                                                 # more steps low down, where the detail is
        n = g.add("ShaderNodeGroup")
        n.node_tree = march_step()
        for sock, v in zip(n.inputs, (px, py, u, t, amount, hue)):
            g.put(sock, v)
        part = g.out(n)
        total = part if total is None else g.mix(1.0, total, part, "ADD")
    return g.tint(total, g.step(z, 0.16, 0.42) * g.math("POWER", amount, 0.8) * (5.2 / steps))


def rich(world, k=1.0, hem=0.0):
    """The big aurora of the wide pictures of the valley (SH010, SH100): curtains in green, teal, violet and rose beside each other, higher rays, the violet already low above the mountains. 0: as everywhere else.
    Per shot, from its light.py: sky.rich(scene.world). k, hem: a number, or [(frame, number), ...]. hem 1: the lower edge frays out ray by ray and blue light hangs under it; smooth, it reads as a dark hill in front of
    the light where the lens sees far under the curtains (SH100 f1950)."""
    for name, x in (("RICH", k), ("HEM", hem)):
        n = world.node_tree.nodes.get(name) if world and world.node_tree else None
        if n is None:
            print(f"[film] WARNING sky.rich: this ENV_sky has no {name} yet (22 Dec), the aurora stays as it was")
            continue
        v = n.outputs[0]
        if isinstance(x, (int, float)):
            v.default_value = x
        else:
            for f, y in x:
                v.default_value = y
                v.keyframe_insert("default_value", frame=f)


def curtain_step():
    """One look along the horizontal ray into the folded curtains behind the mountains, as a node group. Inputs: direction on the ground (ax, ay), slope of the ray, distance, time, amount, hue."""
    name = f"{ASSET_ID}_curtain_step"
    t = bpy.data.node_groups.get(name)
    if t:
        return t
    t = bpy.data.node_groups.new(name, "ShaderNodeTree")
    t["film_key"] = name
    for n in ("ax", "ay", "slope", "s", "t", "amount", "hue", "rich", "hem"):
        t.interface.new_socket(n, in_out="INPUT", socket_type="NodeSocketFloat")
    t.interface.new_socket("Color", in_out="OUTPUT", socket_type="NodeSocketColor")
    g = G(t, clear=False)
    i = g.add("NodeGroupInput")
    ax, ay, slope, s, t_, amount, hue, big, soft = (g.out(i, k) for k in range(9))
    x, y, h = ax * s, ay * s, slope * s
    wx, wy, wz = g.xyz(g.noise(g.vec(x * 1.05 + 4.0, y * 0.95, t_ * 0.010), 1.0, 1.5, 0.45, out="Color"))
    u, v = x + (wx - 0.5) * 1.3, y + (wy - 0.5) * 1.9                                # seen from above every curtain is a ribbon that folds back on itself
    lane = v * 0.95 + 0.30
    k = g.floor(lane + 0.5)
    d = abs(lane - k)
    sheet = g.step(d, 0.042, 0.0) * 0.55 + g.step(d, 0.20, 0.0) * 0.17                 # a soft skirt on both sides, so that a fold seen edge-on does not end like cut paper
    there = g.step(g.noise(g.vec(u * 0.75, k * 7.3, t_ * 0.012), 1.0, 1.0), 0.28, 0.62)            # torn: dark sky between the pieces
    foot = 0.030 + g.noise(g.vec(u * 1.3, k * 3.1 + 9.0, t_ * 0.01), 1.0, 1.0) * 0.32
    fine = g.noise(g.vec(u * 17.0, k * 5.0, t_ * 0.10), 1.0, 2.5, 0.6)
    up = h - foot - soft * (fine - 0.5) * 0.09                                       # hem: the lower edge is frayed ray by ray, a smooth one reads as a dark hill in front of the light
    tall = g.map(g.noise(g.vec(u * 4.2, k * 5.0 + 3.0, t_ * 0.05), 1.0, 2.0, 0.55), 0.30, 0.68, 0.22, 1.0)   # some rays shoot high up, others stay short
    edge = g.math("EXPONENT", up * -15.0) * g.map(fine, 0.30, 0.70, 0.6, 1.3) * 2.0                                      # the bright lower edge
    veil = g.math("EXPONENT", up * -2.4 / tall) * g.map(fine, 0.30, 0.70, 0.25, 1.25) * 0.55
    q = up / (tall * 0.75 + 0.15) * (1.0 + big * 0.9)
    q = q + soft * (abs(q) - q)                                                      # below the edge the same colours again, into blue and violet
    place = g.noise(g.vec(u * 0.62, k * 6.1 + 1.7, t_ * 0.008), 1.0, 1.0)                 # rich: every stretch of a curtain has its own family
    col = g.ramp(q, [(0.0, "#8CFFD8"), (0.05, "#3CE8C4"), (0.17, "#35B8E0"), (0.36, "#7A6CFF"), (0.62, "#B45CFF"), (1.0, "#FF6FB8")])
    col2 = g.ramp(q, [(0.0, "#9CF0FF"), (0.06, "#5C9CFF"), (0.20, "#8A62FF"), (0.42, "#C45CF0"), (0.70, "#FF6FB0"), (1.0, "#FF8FB8")])
    green = g.ramp(q, [(0.0, "#C8FFB0"), (0.06, "#58F08A"), (0.22, "#22D8A0"), (0.45, "#2FA8E8"), (0.75, "#8A62FF"), (1.0, "#D060F0")])
    rose = g.ramp(q, [(0.0, "#A8F4FF"), (0.05, "#6CA8FF"), (0.14, "#9A62FF"), (0.34, "#E058E0"), (0.62, "#FF5FA0"), (1.0, "#FF8F9A")])
    col = g.mix(big * g.step(place, 0.50, 0.42), col, green)
    col = g.mix(big * g.step(place, 0.55, 0.63), col, rose)
    az = g.atan2(ax, ay) / (0.50 + 0.38 * amount + big * 0.25)
    gap = g.noise(g.vec(u * 2.6 + 11.0, k * 8.3, t_ * 0.03), 1.0, 1.5, 0.5)                    # dark sky between the bundles of rays
    veil = veil * (1.0 + big * (g.map(fine, 0.38, 0.68, 0.1, 2.0) * g.map(gap, 0.40, 0.60, 0.08, 1.30) * 1.75 - 1.0))                                        # rays
    hem = g.step(up, -0.004, 0.012)
    glow = soft * (1.0 - hem) * g.math("EXPONENT", g.min(up, 0.0) * 9.0) * 0.75          # and light hangs under it, soft
    level = sheet * there * (hem * (edge * (1.0 - big * 0.35) + veil * g.map(q, 0.15, 0.6, 1.0, 1.9)) + glow) * g.math("EXPONENT", az * az * -1.0)
    o = g.add("NodeGroupOutput")
    g.put(o.inputs[0], g.tint(g.mix(hue, col, col2), level))
    return t


def far_curtain(g, d, c, steps=16, seed=0.0):
    """Folded curtains that stand on the ground far behind the mountains, 2 degrees up and higher. Where a fold is seen edge-on it is bright, between the folds the sky stays dark."""
    x, y, z = g.xyz(d)
    t, amount, hue = g._one[("aurora", "inputs")]
    flat = g.max(g.sqrt(x * x + y * y), 0.05)
    ax, ay, slope = x / flat, y / flat, z / flat
    jitter = g.white(g.vscale(d, 7919.0 + seed))
    total = None
    for i in range(steps):
        n = g.add("ShaderNodeGroup")
        n.node_tree = curtain_step()
        for sock, v in zip(n.inputs, (ax, ay, slope, 0.95 + (jitter + float(i)) * (2.3 / steps), t, amount, hue, g._one["rich"], g._one["hem"])):
            g.put(sock, v)
        part = g.out(n)
        total = part if total is None else g.mix(1.0, total, part, "ADD")
    return g.tint(total, g.math("POWER", g.min(amount, 1.4), 0.8) * g.step(z, 0.72, 0.45) * (15.0 / steps))


def stars(g, d, c):
    t = g.time(1.0)
    band = g.dot(d, tuple(Vector((0.62, -0.30, 0.72)).normalized()))                # the Milky Way: a great circle
    dust = g.noise(d, 5.0, 5.0, 0.62, 0.6)
    milky = g.step(abs(band) + (dust - 0.5) * 0.5, 0.34, 0.0)
    total = None
    for scale, size, power, keep in ((55.0, 0.042, 9.0, 0.62), (150.0, 0.075, 3.2, 0.50), (330.0, 0.125, 1.1, 0.30)):
        dist, col = g.voronoi(d, scale, out=("Distance", "Color"))
        a, b, e = g.xyz(col)
        there = g.step(a + milky * (0.45 if scale > 100 else 0.0), 1.0 - keep - 0.05, 1.0 - keep + 0.10)
        r = size * 1.0
        spot = g.step(dist, r, r * 0.15) * there * g.map(b * b * b, 0, 1, 0.25, 1.6)
        twinkle = g.sin(t * g.map(e, 0, 1, 5.0, 13.0) + b * 60.0) * g.sin(t * g.map(a, 0, 1, 2.0, 5.0) + e * 40.0)
        spot = spot * (1.0 + twinkle * 0.45) * power
        tone = g.ramp(e, [(0.0, "#9FC0FF"), (0.55, "#F4F6FF"), (0.85, "#FFE9C8"), (1.0, "#FFC48F")])
        part = g.tint(tone, spot)
        total = part if total is None else g.mix(1.0, total, part, "ADD")
    z = g.xyz(d)[2]
    haze = g.step(z, 0.01, 0.20)                                                   # drowned in the glow near the horizon
    glow = g.tint("#5E6FB8", milky * dust * 0.13)
    return g.tint(g.mix(1.0, total, glow, "ADD"), haze * g.driven(c, "stars"))


def world(c):
    w = bpy.data.worlds.get(ASSET_ID) or bpy.data.worlds.new(ASSET_ID)
    w["film_world"] = ASSET_ID
    g = G(w.node_tree)
    d = g.norm(g.tc("Generated"))
    for n in ("rich", "hem"):
        v = g.add("ShaderNodeValue")
        v.name = v.label = n.upper()
        v.outputs[0].default_value = 0.0
        g._one[n] = g.out(v)
    x, y, z = g.xyz(d)
    base = g.ramp(g.math("POWER", g.max(z, 0.0), 0.62), [(0.0, "#4A62A8"), (0.14, "#33468A"), (0.36, "#1F2C66"), (0.66, "#121A46"), (1.0, "#0A1030")])
    air = g.noise(g.vmul(d, (1.0, 1.0, 3.2)), 2.3, 5.0, 0.6, 0.5)
    base = g.mix(g.step(air, 0.48, 0.78) * g.step(z, 0.75, 0.05) * 0.40, base, "#4C5C9C")        # thin high cloud, just enough that the gradient is not empty
    md = Vector(MOON).normalized()
    near_moon = g.max(g.dot(d, tuple(md)), 0.0)
    base = g.mix(1.0, base, g.tint("#6F8ED6", g.math("POWER", near_moon, 14.0) * g.driven(c, "moon", 0.14)), "ADD")
    base = g.mix(g.step(z, 0.0, -0.12), base, "#2A3768")
    base = g.tint(base, 0.60)
    # camera and mirrors get everything, light rays a cheap version
    full = g.mix(1.0, g.mix(1.0, base, g.mix(1.0, aurora(g, d, c, 12), far_curtain(g, d, c), "ADD"), "ADD"), stars(g, d, c), "ADD")
    mirror = g.mix(1.0, base, g.mix(1.0, aurora(g, d, c, 8, 11.0), far_curtain(g, d, c, 10, 5.0), "ADD"), "ADD")
    light = g.hsv(g.mix(1.0, base, aurora(g, d, c, 3, 23.0), "ADD"), 0.5, 0.62, 1.7)       # paler than it looks, or snow turns into flat cyan
    bg = lambda col: g.shader("ShaderNodeBackground", Color=col, Strength=1.0)
    out = g.mixsh(g.lightpath("Is Diffuse Ray"), g.mixsh(g.lightpath("Is Camera Ray"), bg(mirror), bg(full)), bg(light))
    o = g.add("ShaderNodeOutputWorld")
    g.L.new(out, o.inputs["Surface"])
    w.cycles.sampling_method = "MANUAL"
    w.cycles.sample_map_resolution = 512
    return w


def build(quality):
    col = bpy.data.collections.new(ASSET_ID)
    bpy.context.scene.collection.children.link(col)
    root = bpy.data.objects.new(ASSET_ID, None)
    col.objects.link(root)
    c = bpy.data.objects.new(f"CTRL_{ASSET_ID}", None)
    for k, v in registry.CONTROLS[ASSET_ID].items():
        c[k] = v
        lo, hi = registry.RANGES[k]
        c.id_properties_ui(k).update(min=lo, max=hi, soft_min=lo, soft_max=hi)
    col.objects.link(c)
    c.parent = root
    bpy.context.scene.world = world(c)

    def mesh(name, V, F, m, smooth=True):
        me = bpy.data.meshes.new(name)
        me.from_pydata(V, [], F)
        me.polygons.foreach_set("use_smooth", [smooth] * len(me.polygons))
        me.materials.append(m)
        o = bpy.data.objects.new(name, me)
        col.objects.link(o)
        o.parent = root
        o.visible_shadow = o.visible_diffuse = False
        return o
    n, k = 96, 48
    V = [(math.sin(math.pi * j / k) * math.cos(PI2 * i / n), math.sin(math.pi * j / k) * math.sin(PI2 * i / n), math.cos(math.pi * j / k)) for j in range(k + 1) for i in range(n)]
    F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)[::-1] for j in range(k) for i in range(n)]
    o = mesh(f"{ASSET_ID}_moon", V, F, mat_lib.get("moon", control=c, face=tuple(Vector((0, -60, 20)) - Vector(MOON))))
    o.location, o.scale = MOON, (MOON_R,) * 3
    # its glow in the air: a disc behind it, seen by the camera only
    m = bpy.data.materials.new(f"{ASSET_ID}_moonglow")
    m["film_key"] = f"{ASSET_ID}_moonglow"
    g = G(m.node_tree)
    p = g.tc("Object")
    r = g.length(p)
    f = g.max(1.0 - r, 0.0)
    x, y, _ = g.xyz(p)
    k = 330.0 / MOON_R                                                              # the clouds of the veil in front of the moon go on here, lit by it
    veil = mat_lib.moon_veil(g, x * k, y * k) * g.step(r, 0.62, 0.16)
    glow = f * f * f * 0.16 + g.math("POWER", f, 9.0) * 0.62 + veil * (f * f * 0.16)
    g.output(g.addsh(g.transparent(), g.emission(g.mix(g.step(f, 0.60, 0.88), "#8FAEFF", "#FFEBCB"), glow * g.driven(c, "moon"))))
    m.cycles.emission_sampling = "NONE"
    V = [(0, 0, 0)] + [(math.cos(PI2 * i / 64), math.sin(PI2 * i / 64), 0) for i in range(64)]
    o = mesh(f"{ASSET_ID}_moonglow", V, [(0, i + 1, (i + 1) % 64 + 1) for i in range(64)], m)
    to = (Vector((0, -60, 20)) - Vector(MOON)).normalized()
    o.location, o.scale = Vector(MOON) - to * 60, (330.0,) * 3
    o.rotation_euler = to.to_track_quat("Z", "Y").to_euler()
    o.visible_glossy = o.visible_transmission = False
    return col
