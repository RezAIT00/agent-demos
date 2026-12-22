"""World, sun, cirrus, volumetric cumulus along the horizon, the cap cloud on the peak, and cloud shadows."""
import os, math
import numpy as np
import bpy
import common as C, skymodel as K, haze as H
T = C.T
S = {}
BASE = 720.0                                   # cloud base (m), trade-wind sea


def build(scene, quality):
    col = C.collection(scene, "Lead_sky")
    world(scene)
    l = bpy.data.lights.new("lead_sun", "SUN"); l.angle = math.radians(0.53)
    o = bpy.data.objects.new("lead_sun", l); col.objects.link(o)
    S["sun"] = o
    shadow_plane(col)
    k = scene.render.resolution_percentage / 100
    S["W"], S["H"] = int(T.RES[0] * k), int(T.RES[1] * k)
    if not C.OPT.get("noclouds"):
        import cloudmarch
        S["march"] = cloudmarch
        card(col, "lead_farclouds", 10800.0)
        card(col, "lead_cap", 900.0)


def world(scene):
    w = bpy.data.worlds.new("lead_world"); scene.world = w
    nt = w.node_tree; nt.nodes.clear()
    g = C.G(nt)
    sky = g.node("ShaderNodeTexSky", sky_type="MULTIPLE_SCATTERING", sun_disc=False)
    sky.altitude, sky.air_density, sky.aerosol_density, sky.ozone_density = K.ALT, K.AIR, K.AER, K.OZO
    k = g.value("scale", 0.04)
    D = g.node("ShaderNodeTexCoord").outputs["Generated"]
    dx, dy, dz = g.xyz(D)
    up = g.mx(dz, 0.012)
    # the lowest two degrees take the colour just above them: same light as the haze, no brown band on the horizon
    g.put(sky.inputs[0], g.vec(dx, dy, g.m("SQRT", g.add(g.mul(dz, dz), 0.0014))))
    # cirrus sheet at 9.5 km, streaked along an upper wind that is not the surface wind
    ux, uy = g.div(g.mul(dx, 9.5), up), g.div(g.mul(dy, 9.5), up)        # km
    a = math.radians(38.0); ca, sa = math.cos(a), math.sin(a)
    s = g.add(g.mul(ux, ca), g.mul(uy, sa)); n = g.sub(g.mul(uy, ca), g.mul(ux, sa))
    q = g.vec(g.add(g.div(s, 46.0), g.value("cx")), g.div(n, 9.0), 0)
    n1 = g.noise(q, 1.0, 7.0, 0.58, dist=0.6, dims="2D")
    n2 = g.noise(q, 0.31, 2.0, 0.5, dims="2D")
    ci = g.mul(g.step(0.47, 0.80, n1), g.step(0.42, 0.62, n2))
    ci = g.mul(ci, g.mul(g.step(0.015, 0.09, dz), 0.42))
    base = g.v("SCALE", sky.outputs[0], scale=k)
    cc = g.node("ShaderNodeRGB", name="cirrus", label="cirrus").outputs[0]
    # the disc of the sun itself, only for the lens (light and glitter come from the lamp)
    off = g.v("LENGTH", g.vsub(D, g.node("ShaderNodeCombineXYZ", name="sundir").outputs[0]))
    disc = g.mul(g.mul(g.step(0.0050, 0.0043, off), g.node("ShaderNodeLightPath").outputs["Is Camera Ray"]), g.one_minus(ci))
    glow_ = g.node("ShaderNodeRGB", name="sundisc").outputs[0]
    colr = g.vadd(g.mix(ci, base, cc), g.vscale(glow_, disc))
    bg = g.node("ShaderNodeBackground"); out = g.node("ShaderNodeOutputWorld")
    nt.links.new(colr, bg.inputs[0]); nt.links.new(bg.outputs[0], out.inputs[0])
    w.cycles.sampling_method = "MANUAL"; w.cycles.sample_map_resolution = 512
    S["sky"], S["w"] = sky, nt.nodes


def shadow_plane(col):
    """fair-weather cloud shadows: a sheet only shadow rays can see, drifting with the wind"""
    me = bpy.data.meshes.new("lead_cloudshadow")
    r = 30000.0
    me.from_pydata([(-r, -r, 0), (r, -r, 0), (r, r, 0), (-r, r, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new("lead_cloudshadow", me); col.objects.link(o)
    o.location.z = 1500.0
    for k in ("camera", "diffuse", "glossy", "transmission", "volume_scatter"):
        setattr(o, "visible_" + k, False)
    m = bpy.data.materials.new("lead_cloudshadow"); m["no_haze"] = True
    nt = m.node_tree; nt.nodes.clear(); g = C.G(nt)
    P = g.node("ShaderNodeNewGeometry").outputs["Position"]
    off = g.vec(g.value("ox"), g.value("oy"), 0)
    amt = g.value("amount", 1.0)
    p = g.vsub(P, off)
    n1 = g.noise(p, 1 / 2600.0, 1.5, 0.5, dims="2D")
    n2 = g.noise(p, 1 / 420.0, 4.0, 0.55, dims="2D")
    d = g.add(g.mul(n1, 0.62), g.mul(n2, 0.38))
    c = g.step(0.550, 0.60, d)
    tr = g.sub(1.0, g.mul(g.mul(c, 0.80), amt))
    # the cap cloud's own shadow, projected along the sun onto this sheet
    S["capsh"] = C.data_image("lead_capshadow", 190, 170)
    q = g.vsub(P, g.vec(g.value("sx"), g.value("sy"), 0))
    a = math.radians(T.WIND_TO); qx, qy, _ = g.xyz(q)
    u = g.add(g.div(g.add(g.mul(qx, math.cos(a)), g.mul(qy, math.sin(a))), 1710.0), 0.5)
    v = g.add(g.div(g.sub(g.mul(qy, math.cos(a)), g.mul(qx, math.sin(a))), 1530.0), 0.5)
    tr = g.mul(tr, g.rgb(g.image(S["capsh"], g.vec(u, v, 0), ext="EXTEND"))[0])
    S["cellsh"] = C.data_image("lead_cellshadow", 120, 96)
    q = g.vsub(P, g.vec(g.value("cx"), g.value("cy"), 0)); qx, qy, _ = g.xyz(q)
    u = g.add(g.div(g.add(g.mul(qx, math.cos(a)), g.mul(qy, math.sin(a))), 2400.0), 0.5)
    v = g.add(g.div(g.sub(g.mul(qy, math.cos(a)), g.mul(qx, math.sin(a))), 1920.0), 0.5)
    tr = g.mul(tr, g.rgb(g.image(S["cellsh"], g.vec(u, v, 0), ext="EXTEND"))[0])
    b = g.node("ShaderNodeBsdfTransparent"); g.put(b.inputs[0], g.col(tr, tr, tr))
    out = g.node("ShaderNodeOutputMaterial"); nt.links.new(b.outputs[0], out.inputs[0])
    me.materials.append(m); S["shadow_mat"] = m


def card(col, name, depth):
    """a sheet across the view at a fixed distance that shows a ray-marched cloud picture (premultiplied, scene-linear)"""
    me = bpy.data.meshes.new(name); me.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new(name, me); col.objects.link(o)
    for k in ("diffuse", "glossy", "transmission", "volume_scatter", "shadow"):
        setattr(o, "visible_" + k, False)
    m = bpy.data.materials.new(name); m["no_haze"] = True; me.materials.append(m)
    nt = m.node_tree; nt.nodes.clear(); g = C.G(nt)
    im = C.data_image(name, S["W"], S["H"])
    n = g.node("ShaderNodeTexImage", image=im, interpolation="Linear", extension="EXTEND"); g.put(n.inputs[0], g.node("ShaderNodeTexCoord").outputs["Window"])
    e = g.node("ShaderNodeEmission"); g.put(e.inputs[0], n.outputs[0])
    tr = g.node("ShaderNodeBsdfTransparent"); k = g.one_minus(n.outputs[1]); g.put(tr.inputs[0], g.col(k, k, k))
    ad = g.node("ShaderNodeAddShader"); nt.links.new(e.outputs[0], ad.inputs[0]); nt.links.new(tr.outputs[0], ad.inputs[1])
    out = g.node("ShaderNodeOutputMaterial"); nt.links.new(ad.outputs[0], out.inputs[0])
    S[name] = (o, im, depth)


def show(name, rgba, t):
    from mathutils import Vector
    o, im, depth = S[name]
    o.hide_render = rgba is None
    if rgba is None:
        return
    C.fill_image(im, rgba)
    p, q, f = T.camera(t); fw = (q - p) / np.linalg.norm(q - p)
    o.location = p + fw * depth
    o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector(-fw).to_track_quat("Z", "Y")
    k = depth * T.SENSOR / 2 / f * 1.02
    o.scale = (k * T.RES[0] / T.RES[1], k, 1)


def compute(t):
    """ray-marched clouds: needs no Blender"""
    import sys
    M = S["march"]; s = T.sun(t); irr, hz = K.irradiance(t), K.horizon(t); sc = np.array(s["color"]) * s["strength"]
    amb = irr / math.pi; sea = amb * .06 + sc * .010
    # after sunset the bright band over the sun's place still lights the clouds from that side
    sc = sc + 0.55 * hz[int(s["azimuth"]) % 360] * float(np.clip((4.0 - s["elevation"]) / 5.0, 0, 1))
    arg = (S["W"], S["H"], sc, amb, sea, hz, H.BETA, H.HSC)
    api = getattr(sys.modules.get("part_sea"), "S", {}).get("api")
    return dict(t=t, far=M.frame(t, *arg), cap=M.cap(t, np.asarray(api.grid("height", t)), np.asarray(api.grid("height", 12.5)), *arg) if api else None)


def prepare(t):
    if "march" in S:
        S["next"] = compute(t)


def update(scene, t, quality):
    from mathutils import Vector
    s = T.sun(t)
    K.setup(S["sky"], t)
    S["w"]["scale"].outputs[0].default_value = K.scale(t)
    S["w"]["cx"].outputs[0].default_value = 3.1 + t * 0.0009
    irr, hz = K.irradiance(t), K.horizon(t)
    sc = np.array(s["color"]) * s["strength"]
    e = max(s["elevation"], 0.0)
    # high cloud keeps the sun after sea level has lost it
    late = np.array([1.0, 0.45, 0.22]) * 0.10 * max(0.0, 1 - abs(s["elevation"] + 1.5) / 4.5) if s["elevation"] < 3 else 0
    cir = sc * 0.21 * (0.35 + 0.65 * math.sin(math.radians(max(e, 2)))) + irr / math.pi * 1.1 + late
    S["w"]["cirrus"].outputs[0].default_value = (*[float(v) for v in cir], 1)
    for i in range(3): S["w"]["sundir"].inputs[i].default_value = float(s["dir"][i])
    # reddened by the air it shines through; far above white, but not so far that one pixel sprays light
    m = 450.0 * float(np.clip(s["strength"] / 3.0, 0.12, 1)) if s["elevation"] < 14 else 0.0
    S["w"]["sundisc"].outputs[0].default_value = (*[float(v) * m for v in s["color"]], 1)
    o = S["sun"]
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector(s["dir"]).to_track_quat("Z", "Y")
    o.data.energy = s["strength"]; o.data.color = s["color"]
    o.hide_render = s["strength"] <= 1e-4
    n = S["shadow_mat"].node_tree.nodes
    w = T.wind(t, 1200)
    if "march" in S:
        R = S.pop("next", None)
        if R is None or R["t"] != t:
            R = compute(t)
        if R["far"] is not None and t < 4.5:                               # before dawn: thin, their feet dissolved in the haze; a hard dark row on the horizon reads as a wooded coast
            q = float(1 - T.smoothstep(1.5, 4.5, t)); p_, a_, f_ = T.camera(t); fw = np.array([a_[0] - p_[0], a_[1] - p_[1], 0.0]); fw /= np.linalg.norm(fw)
            yh = float(T.project(np.array([p_ + 1e6 * fw]), t)[0, 1]); Hf = R["far"].shape[0]
            el = np.degrees((yh - 1 + (np.arange(Hf) + 0.5) / Hf) * T.SENSOR / f_)
            R["far"] *= ((1 - 0.5 * q) * (1 - q + q * T.smoothstep(0.15, 1.7, el)))[:, None, None].astype(np.float32)
        show("lead_farclouds", R["far"], t); r = R["cap"]
        show("lead_cap", r[0] if r else None, t)
        sh = np.ones((170, 190, 4), np.float32)
        if r:
            sh[..., :3] = r[1].T[..., None]
            d = s["dir"]; k = (1500.0 - r[2][2]) / max(d[2], .1)
            n["sx"].outputs[0].default_value = float(r[2][0][0] + d[0] * k); n["sy"].outputs[0].default_value = float(r[2][0][1] + d[1] * k)
        C.fill_image(S["capsh"], sh)
        s2 = np.ones((96, 120, 4), np.float32)
        if r and r[3]:
            m, c2, _, z2 = r[3]; m = m.copy(); m[:2] = m[-2:] = 1; m[:, :2] = m[:, -2:] = 1; s2[..., :3] = m.T[..., None]
            d = s["dir"]; k = (1500.0 - z2) / max(d[2], .1)
            n["cx"].outputs[0].default_value = float(c2[0] + d[0] * k); n["cy"].outputs[0].default_value = float(c2[1] + d[1] * k)
        C.fill_image(S["cellsh"], s2)
    n["ox"].outputs[0].default_value = float(w[0] * t) + 700
    n["oy"].outputs[0].default_value = float(w[1] * t) - 300
    n["amount"].outputs[0].default_value = float(T.smoothstep(7.5, 10.5, t) * (1 - 0.7 * T.smoothstep(20, 23, t)))
