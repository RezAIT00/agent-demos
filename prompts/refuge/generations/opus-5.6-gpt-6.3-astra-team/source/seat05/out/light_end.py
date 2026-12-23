"""REFUGE seat 5: light, sky, haze, grade.

In the master / render script:
    import sys; sys.path.insert(0, r"{{FOLDER}}/seat05"); import light
    light.build_light(scene)     # collection LIGHT, world W_refuge (safe to call again: it rebuilds)
    light.grade(scene)           # view transform + exposure + haze in all materials + small compositor. Call LAST, after all
                                 # assets and materials are in. Safe to call again.
The wireframe pass must not call grade(); light.strip_haze() removes the haze again if a file already has it.

Haze: no volumes, no mist pass. A node group S5_haze sits in front of every material output and mixes in the mist
colour by camera distance and height (analytic height fog), so it is exact with depth of field and motion blur and cannot flicker.
"""
import sys
sys.path.insert(0, r"{{FOLDER}}/common")
import bpy, math
from mathutils import Vector, Matrix
import refuge_common as rc


def _dir(az, el):
    """unit vector TOWARD the light; az 0 = +Y (away from camera), positive = screen right"""
    a, e = math.radians(az), math.radians(el)
    return Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))


TO_COLD = _dir(112, 40)       # upper right, slightly in front of the robot
TO_SUN2 = _dir(-60, 18)        # the sun that lights things is cheated further left than its glow, for a warmer rim on robot and trunks
TO_GOLD = _dir(-16.5, 7.6)       # low, behind left

# state:            0 cold              1 cool mist          2 golden             3 chest
FOG_DENS = (0.007, 0.080, 0.056, 0.080)
FOG_START = (6.0, 5.2, 6.0, 1.70)
FOG_H = (5.0, 5.0, 4.5, 4.5)
FOG_BASE = ((0.036, 0.050, 0.068), (0.215, 0.275, 0.290), (0.205, 0.275, 0.300), (0.780, 0.610, 0.390))     # away from the sun
FOG_SUN = ((0.190, 0.215, 0.228), (0.420, 0.460, 0.440), (1.080, 0.640, 0.215), (1.450, 0.930, 0.420))      # toward the light
CLOUD_DARK = ((0.010, 0.014, 0.021), (0.160, 0.200, 0.215), (0.200, 0.205, 0.215), (0.150, 0.160, 0.170))
CLOUD_MID = ((0.036, 0.048, 0.064), (0.260, 0.310, 0.320), (0.420, 0.390, 0.340), (0.300, 0.290, 0.270))
CLOUD_LIT = ((0.640, 0.670, 0.670), (0.400, 0.450, 0.450), (0.900, 0.740, 0.520), (0.650, 0.560, 0.430))
AMB_UP = ((0.074, 0.099, 0.134), (0.390, 0.480, 0.520), (0.500, 0.580, 0.680), (0.040, 0.056, 0.074))
AMB_SIDE = ((0.029, 0.040, 0.054), (0.215, 0.260, 0.276), (0.460, 0.450, 0.430), (0.017, 0.022, 0.029))

SHAFT = 1.55
S8_GAIN = 0.46
MACRO_KEYS = [(1, 1.0), (56, 1.0), (108, 0.55), (150, 0.0), (720, 0.0)]
CLOUD_KEYS = [(1, 0.0), (150, 0.10), (192, 0.18), (212, 0.55), (244, 1.75), (262, 2.10), (317, 2.45), (396, 2.62), (720, 2.95)]


# ------------------------------------------------------------------ node helper
class NT:
    def __init__(s, nt):
        s.nt = nt; s.x = 0

    def new(s, t, **kw):
        n = s.nt.nodes.new(t); n.location = (s.x, 0); s.x += 40
        for k, v in kw.items(): setattr(n, k, v)
        return n

    def put(s, sock, v):
        if v is None: return
        if isinstance(v, bpy.types.NodeSocket): s.nt.links.new(v, sock)
        elif sock.type == "RGBA" and len(v) == 3: sock.default_value = (*v, 1)
        else: sock.default_value = v

    def m(s, op, a, b=None, c=None, clamp=False):
        n = s.new("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)): s.put(n.inputs[i], v)
        return n.outputs[0]

    def vm(s, op, a, b=None, scale=None):
        n = s.new("ShaderNodeVectorMath", operation=op)
        s.put(n.inputs[0], a); s.put(n.inputs[1], b)
        if scale is not None: s.put(n.inputs["Scale"], scale)
        return n.outputs["Value"] if op in {"DOT_PRODUCT", "LENGTH", "DISTANCE"} else n.outputs["Vector"]

    def ss(s, x, a, b, o0=0.0, o1=1.0, t="SMOOTHSTEP"):
        n = s.new("ShaderNodeMapRange", interpolation_type=t)
        for i, v in enumerate((x, a, b, o0, o1)): s.put(n.inputs[i], v)
        return n.outputs[0]

    def mixc(s, f, a, b, blend="MIX"):
        n = s.new("ShaderNodeMix", data_type="RGBA", blend_type=blend)
        s.put(n.inputs[0], f); s.put(n.inputs[6], a); s.put(n.inputs[7], b)
        return n.outputs[2]

    def noise(s, v, scale, detail=4, rough=0.5, dist=0.0, dims="3D", w=None):
        n = s.new("ShaderNodeTexNoise", noise_dimensions=dims)
        if v is not None: s.put(n.inputs["Vector"], v)
        if w is not None: s.put(n.inputs["W"], w)
        s.put(n.inputs["Scale"], scale); s.put(n.inputs["Detail"], detail); s.put(n.inputs["Roughness"], rough); s.put(n.inputs["Distortion"], dist)
        return n.outputs[0]

    def comb(s, x, y, z):
        n = s.new("ShaderNodeCombineXYZ")
        for i, v in enumerate((x, y, z)): s.put(n.inputs[i], v)
        return n.outputs[0]

    def sep(s, v):
        n = s.new("ShaderNodeSeparateXYZ"); s.put(n.inputs[0], v); return n.outputs

    def group(s, g, *ins):
        n = s.new("ShaderNodeGroup"); n.node_tree = g
        for i, v in enumerate(ins): s.put(n.inputs[i], v)
        return n.outputs

    def wsum(s, w, vals):
        """weighted sum of four constants (floats or colours) by the state weights"""
        if isinstance(vals[0], (tuple, list)):
            out = None
            for wi, c in zip(w, vals):
                v = s.vm("SCALE", c, scale=wi); out = v if out is None else s.vm("ADD", out, v)
            return out
        out = None
        for wi, c in zip(w, vals):
            out = s.m("MULTIPLY", wi, c) if out is None else s.m("MULTIPLY_ADD", wi, c, out)
        return out


def _group(name, ins=(), outs=()):
    g = bpy.data.node_groups.get(name)
    if g: bpy.data.node_groups.remove(g)
    g = bpy.data.node_groups.new(name, "ShaderNodeTree")
    for n, t in ins: g.interface.new_socket(n, in_out="INPUT", socket_type=t)
    for n, t in outs: g.interface.new_socket(n, in_out="OUTPUT", socket_type=t)
    b = NT(g); gi = b.new("NodeGroupInput") if ins else None; go = b.new("NodeGroupOutput")
    return g, b, gi, go


def drv(owner, path, expr, index=-1, **vars):
    """driver with variables v=CTRL.tod, m=LIGHT_ctl.macro and any extra CTRL props by keyword (a='amber')"""
    fc = owner.driver_add(path, index) if index >= 0 else owner.driver_add(path)
    d = fc.driver; d.type = "SCRIPTED"
    allv = {"v": ("CTRL", "tod"), "m": ("LIGHT_ctl", "macro")}
    for k, p in vars.items(): allv[k] = ("CTRL", p) if isinstance(p, str) else p
    for k, (ob, p) in allv.items():
        if k not in expr.replace("max", "").replace("clamp", "").replace("smoothstep", ""): continue
        x = d.variables.new(); x.name = k; x.type = "SINGLE_PROP"
        x.targets[0].id_type = "OBJECT"; x.targets[0].id = bpy.data.objects[ob]; x.targets[0].data_path = '["%s"]' % p
    d.expression = expr
    return fc


# ------------------------------------------------------------------ shared shader groups
def _state_group():
    g, b, _, go = _group("S5_state", (), [("w0", "NodeSocketFloat"), ("w1", "NodeSocketFloat"), ("w2", "NodeSocketFloat"), ("w3", "NodeSocketFloat"), ("macro", "NodeSocketFloat"), ("cloud", "NodeSocketFloat")])
    val = {}
    for nm, ob in (("tod", "CTRL"), ("macro", "LIGHT_ctl"), ("cloud", "LIGHT_ctl")):
        n = b.new("ShaderNodeValue"); n.name = n.label = nm
        drv(n.outputs[0], "default_value", "z", z=(ob, nm)); val[nm] = n.outputs[0]
    v = val["tod"]
    b.put(go.inputs[0], b.m("SUBTRACT", 1.0, v, clamp=True))
    b.put(go.inputs[1], b.m("SUBTRACT", 1.0, b.m("ABSOLUTE", b.m("SUBTRACT", v, 1.0)), clamp=True))
    b.put(go.inputs[2], b.m("SUBTRACT", 1.0, b.m("ABSOLUTE", b.m("SUBTRACT", v, 2.0)), clamp=True))
    b.put(go.inputs[3], b.m("SUBTRACT", v, 2.0, clamp=True))
    b.put(go.inputs[4], val["macro"]); b.put(go.inputs[5], val["cloud"])
    return g


def _dusk(b):
    """1.0 until f698, then evening falls on sky, mist and ambient"""
    v = b.new("ShaderNodeValue"); v.label = "S5_dusk"; drv(v.outputs[0], "default_value", "1-0.55*smoothstep(698,712,frame)"); return v.outputs[0]


def _fogcol_group(state):
    """mist colour seen along a direction (camera -> point); same for sky and surfaces so far things melt into the sky"""
    g, b, gi, go = _group("S5_fogcol", [("Dir", "NodeSocketVector")], [("Color", "NodeSocketColor")])
    w = b.group(state); d = gi.outputs[0]
    sg = b.vm("DOT_PRODUCT", d, tuple(TO_GOLD)); sc = b.vm("DOT_PRODUCT", d, tuple(Vector((0.85, 0.5, 0.15)).normalized()))
    wide = b.m("POWER", b.m("MULTIPLY_ADD", sg, 0.5, 0.5, clamp=True), 17.0)
    cold = b.m("POWER", b.m("MULTIPLY_ADD", sc, 0.5, 0.5, clamp=True), 3.0)
    f = b.m("ADD", b.m("MULTIPLY", cold, w[0]), b.m("MULTIPLY", wide, b.m("SUBTRACT", 1.0, w[0])))
    col = b.mixc(f, b.wsum(w[:4], FOG_BASE), b.wsum(w[:4], FOG_SUN))
    core = b.m("MULTIPLY", b.m("POWER", b.m("MAXIMUM", sg, 0.0), 60.0), b.m("MULTIPLY_ADD", w[2], 1.0, b.m("MULTIPLY", w[3], 0.6)))
    col = b.vm("ADD", col, b.vm("SCALE", (3.0, 1.60, 0.42), scale=core))
    hot = b.m("MULTIPLY", b.m("POWER", b.m("MAXIMUM", sg, 0.0), 700.0), w[2]); col = b.vm("ADD", col, b.vm("SCALE", (9.0, 5.6, 2.0), scale=hot))
    # light shafts live in the mist colour itself: streaks fanning out from the sun, same on sky and surfaces, no cards needed
    rt = TO_GOLD.cross(Vector((0, 0, 1))).normalized(); upv = rt.cross(TO_GOLD).normalized()
    dx, dy = b.vm("DOT_PRODUCT", d, tuple(rt)), b.vm("DOT_PRODUCT", d, tuple(upv))
    ang = b.m("ARCTAN2", dx, b.m("MULTIPLY", dy, -1.0)); rad = b.m("SQRT", b.m("ADD", b.m("MULTIPLY", dx, dx), b.m("MULTIPLY", dy, dy)))
    fr = b.new("ShaderNodeValue"); drv(fr.outputs[0], "default_value", "frame*0.0016"); T = fr.outputs[0]
    n1 = b.noise(b.comb(b.m("MULTIPLY", ang, 6.5), T, b.m("MULTIPLY", rad, 0.8)), 1.0, 2, 0.6)
    n2 = b.noise(b.comb(b.m("MULTIPLY_ADD", ang, 2.1, 7.7), b.m("MULTIPLY", T, 0.6), 3.1), 1.0, 1, 0.5)
    st = b.m("MULTIPLY", b.m("MULTIPLY", b.ss(n1, 0.40, 0.68), b.ss(n2, 0.34, 0.62)), 0.35)
    for k, (a0, wd, gs) in enumerate(((0.60, 0.080, 0.8), (1.03, 0.060, 0.9), (1.315, 0.052, 1.0))):          # three soft shafts, two of them in the open sky, each breathing a little
        q = b.m("DIVIDE", b.m("SUBTRACT", ang, a0), wd); lob = b.m("EXPONENT", b.m("MULTIPLY", b.m("MULTIPLY", q, q), -1.0))
        br = b.ss(b.noise(b.comb(b.m("MULTIPLY", T, 1.5), 9.1 * k, b.m("MULTIPLY", ang, 5.0)), 1.0, 1, 0.5), 0.25, 0.75, 0.55, 1.15)
        st = b.m("MULTIPLY_ADD", b.m("MULTIPLY", lob, br), gs, st)
    st = b.m("MULTIPLY", st, b.m("MULTIPLY", b.ss(rad, 0.02, 0.10), b.ss(rad, 0.10, 0.95, 1.0, 0.0)))
    amt = b.m("MULTIPLY", st, b.wsum(w[:4], (0.0, 0.10, SHAFT, SHAFT * 0.6)))
    col = b.vm("ADD", b.vm("SCALE", col, scale=b.m("SUBTRACT", 1.0, b.m("MULTIPLY", b.wsum(w[:4], (0.0, 0.0, 0.34, 0.12)), b.ss(rad, 0.1, 0.4)))), b.vm("SCALE", (1.0, 0.62, 0.22), scale=amt))
    # chest state: the sunlit mist falls off toward the ground and to the right, so it is never one flat tone
    fo = b.m("MULTIPLY", b.ss(b.sep(d)[2], -0.32, 0.06, 0.45, 1.0), b.ss(b.sep(d)[0], -0.1, 0.55, 1.0, 0.62))
    col = b.vm("SCALE", col, scale=b.m("ADD", b.m("SUBTRACT", 1.0, w[3]), b.m("MULTIPLY", w[3], fo)))
    col = b.vm("SCALE", col, scale=_dusk(b))
    b.put(go.inputs[0], col)
    return g


def _haze_group(state, fogcol):
    g, b, gi, go = _group("S5_haze", [("Surface", "NodeSocketShader"), ("Alpha", "NodeSocketFloat")], [("Surface", "NodeSocketShader")])
    g.interface.items_tree["Alpha"].default_value = 1.0
    w = b.group(state)
    geo = b.new("ShaderNodeNewGeometry"); cam = b.new("ShaderNodeCameraData"); lp = b.new("ShaderNodeLightPath")
    P, I = geo.outputs["Position"], geo.outputs["Incoming"]; L = cam.outputs["View Distance"]
    pz = b.sep(P)[2]; iz = b.sep(I)[2]
    h = b.wsum(w[:4], FOG_H)
    # mean of exp(-z/h) along the ray: (e^-a - e^-b)/(b-a), safe near a == b
    a = b.m("DIVIDE", pz, h); dz = b.m("DIVIDE", b.m("MULTIPLY", iz, L), h)          # camera z/h = a + dz
    dzs = b.m("ADD", dz, b.m("MULTIPLY", b.m("COMPARE", dz, 0.0, 0.002), 0.004))
    mean = b.m("DIVIDE", b.m("MULTIPLY", b.m("EXPONENT", b.m("MULTIPLY", a, -1.0)), b.m("SUBTRACT", 1.0, b.m("EXPONENT", b.m("MULTIPLY", dzs, -1.0)))), dzs)
    dist = b.m("MAXIMUM", b.m("SUBTRACT", L, b.wsum(w[:4], FOG_START)), 0.0)
    bank = b.noise(b.vm("MULTIPLY", P, (0.16, 0.16, 0.45)), 1.0, 2, 0.5)              # slow big banks, gives layers
    tau = b.m("MULTIPLY", b.m("MULTIPLY", dist, b.wsum(w[:4], FOG_DENS)), b.m("MULTIPLY", mean, b.ss(bank, 0.3, 0.7, 0.65, 1.4)))
    amt = b.m("SUBTRACT", 1.0, b.m("EXPONENT", b.m("MULTIPLY", tau, -1.0)), clamp=True)
    amt = b.m("MULTIPLY", b.m("MULTIPLY", amt, lp.outputs["Is Camera Ray"]), gi.outputs["Alpha"])
    col = b.group(fogcol, b.vm("SCALE", I, scale=-1.0))[0]
    em = b.new("ShaderNodeEmission"); b.put(em.inputs[0], col)
    mx = b.new("ShaderNodeMixShader"); b.put(mx.inputs[0], amt); b.put(mx.inputs[1], gi.outputs["Surface"]); b.put(mx.inputs[2], em.outputs[0])
    b.put(go.inputs[0], mx.outputs[0])
    return g


def _world(scene, state, fogcol):
    wd = bpy.data.worlds.get("W_refuge") or bpy.data.worlds.new("W_refuge")
    wd.use_nodes = True; nt = wd.node_tree; nt.nodes.clear(); b = NT(nt)
    wd.use_fake_user = True
    out = b.new("ShaderNodeOutputWorld"); w = b.group(state)
    tc = b.new("ShaderNodeTexCoord"); D = b.vm("NORMALIZE", tc.outputs["Generated"]); x, y, z = b.sep(D)
    # ---- clouds on a dome: perspective toward the horizon, racing with 'cloud'
    zz = b.m("ADD", b.m("MAXIMUM", z, 0.0), 0.085)
    px, py = b.m("DIVIDE", x, zz), b.m("DIVIDE", y, zz)
    t = w[5]
    def field(ox, oy, detail):
        p = b.comb(b.m("ADD", b.m("MULTIPLY_ADD", t, 3.4, ox), px), b.m("ADD", b.m("MULTIPLY_ADD", t, 1.5, oy), py), b.m("MULTIPLY", t, 0.55))
        big = b.noise(b.vm("MULTIPLY", p, (0.20, 0.30, 0.9)), 1.0, 2, 0.5)
        fine = b.noise(b.vm("MULTIPLY", p, (0.55, 0.80, 1.0)), 1.0, detail, 0.56, 0.35)
        return b.m("MULTIPLY_ADD", big, 0.55, b.m("MULTIPLY", fine, 0.6))
    n0 = field(3.1, 7.7, 7); n1 = field(3.1 + 0.55, 7.7 - 0.10, 5)                   # second sample shifted toward the light
    dens = b.ss(n0, 0.44, 0.70)
    lit = b.ss(b.m("SUBTRACT", n0, n1), -0.035, 0.10)
    col = b.mixc(dens, b.wsum(w[:4], CLOUD_LIT), b.wsum(w[:4], CLOUD_MID))
    col = b.mixc(b.m("MULTIPLY", b.ss(dens, 0.35, 1.0), b.m("SUBTRACT", 1.0, b.m("MULTIPLY", lit, 0.75))), col, b.wsum(w[:4], CLOUD_DARK))
    # the wasteland sky is seat 8's painted cloud field (group S8_sky, time-lapse built in), graded darker and with more contrast
    s8 = bpy.data.node_groups.get("S8_sky")
    if s8 is None:
        try:
            with bpy.data.libraries.load(r"{{FOLDER}}/seat08/out/world.blend") as (src, dst): dst.node_groups = [n for n in src.node_groups if n == "S8_sky"]
            s8 = dst.node_groups[0] if dst.node_groups else None
        except Exception as e: print("S5 no S8_sky:", e)
    if s8:
        gn = b.new("ShaderNodeGroup"); gn.node_tree = s8
        v = b.new("ShaderNodeValue"); drv(v.outputs[0], "default_value", "frame"); b.put(gn.inputs["time"], v.outputs[0])
        v = b.new("ShaderNodeValue"); drv(v.outputs[0], "default_value", "v"); b.put(gn.inputs["tod"], v.outputs[0])
        gm = b.new("ShaderNodeGamma"); b.put(gm.inputs[0], gn.outputs[0]); gm.inputs[1].default_value = 1.45
        col = b.mixc(w[0], col, b.vm("SCALE", gm.outputs[0], scale=S8_GAIN))
    # brighter toward the light at the right in the cold state
    side = b.ss(b.vm("DOT_PRODUCT", D, tuple(Vector((0.8, 0.55, 0.25)).normalized())), 0.3, 1.0, 0.72, 1.35)
    col = b.vm("SCALE", col, scale=side)
    # ---- height fog toward the horizon
    col = b.vm("SCALE", col, scale=_dusk(b))
    dh = b.wsum(w[:4], tuple(d * h for d, h in zip(FOG_DENS, FOG_H)))
    amt = b.m("SUBTRACT", 1.0, b.m("EXPONENT", b.m("DIVIDE", b.m("MULTIPLY", dh, -1.0), b.m("MAXIMUM", z, 0.004))), clamp=True)
    sky = b.mixc(amt, col, b.group(fogcol, D)[0])
    sky = b.vm("SCALE", sky, scale=b.m("MULTIPLY_ADD", w[4], -0.80, 1.0))
    # ---- ambient for diffuse rays: smooth, no noise, no cloud detail
    amb = b.mixc(b.ss(z, -0.2, 0.9), b.wsum(w[:4], AMB_SIDE), b.wsum(w[:4], AMB_UP))
    amb = b.vm("SCALE", amb, scale=b.m("MULTIPLY_ADD", w[4], -0.94, 1.0)); amb = b.vm("SCALE", amb, scale=_dusk(b))
    lp = b.new("ShaderNodeLightPath")
    fin = b.mixc(lp.outputs["Is Diffuse Ray"], sky, amb)
    bg = b.new("ShaderNodeBackground"); b.put(bg.inputs[0], fin); bg.inputs[1].default_value = 1.0
    b.put(out.inputs[0], bg.outputs[0])
    try: wd.cycles.sampling_method = "NONE"
    except Exception as e: print("S5 world sampling", e)
    scene.world = wd
    return wd


# ------------------------------------------------------------------ mist and shaft cards
def _card(name, col, y, x0, x1, z0, z1, mat):
    me = bpy.data.meshes.new(name); me.from_pydata([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new(name, me); me.materials.append(mat); col.objects.link(o)
    for a in ("visible_diffuse", "visible_glossy", "visible_transmission", "visible_shadow", "visible_volume_scatter"): setattr(o, a, False)
    o["refuge_nowire"] = True; o.hide_select = True
    drv(o, "hide_render", "v < 0.02")
    return o


def _card_material(name, state, fogcol, kind, strength, z0, z1, seed=0.0, y=0.0):
    old = bpy.data.materials.get(name)
    if old: bpy.data.materials.remove(old)
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); b = NT(nt)
    out = b.new("ShaderNodeOutputMaterial"); w = b.group(state)
    geo = b.new("ShaderNodeNewGeometry"); P = geo.outputs["Position"]; x, _, z = b.sep(P)
    col = b.group(fogcol, b.vm("SCALE", geo.outputs["Incoming"], scale=-1.0))[0]
    fr = b.new("ShaderNodeValue"); drv(fr.outputs[0], "default_value", "frame*0.0125"); T = fr.outputs[0]
    tr = b.new("ShaderNodeBsdfTransparent"); em = b.new("ShaderNodeEmission")
    if kind == "bank":
        n = b.noise(b.comb(b.m("MULTIPLY_ADD", x, 0.42, b.m("MULTIPLY_ADD", T, 0.10, seed)), b.m("MULTIPLY", T, 0.05), b.m("MULTIPLY", z, 1.5)), 1.0, 3, 0.5, 0.6)
        a = b.m("MULTIPLY", b.ss(n, 0.36, 0.72), b.m("MULTIPLY", b.ss(z, z0, z0 + 0.42 * (z1 - z0)), b.ss(z, z0 + 0.45 * (z1 - z0), z1, 1.0, 0.0)))
        a = b.m("MULTIPLY", b.m("MULTIPLY", a, strength), b.wsum(w[:4], (0.0, 0.9, 1.0, 0.9)))
        b.put(em.inputs[0], b.vm("SCALE", col, scale=1.12))
        mx = b.new("ShaderNodeMixShader"); b.put(mx.inputs[0], a); b.put(mx.inputs[1], tr.outputs[0]); b.put(mx.inputs[2], em.outputs[0])
        b.put(out.inputs[0], mx.outputs[0])
    else:
        raise ValueError(kind)
    hz = bpy.data.node_groups.get("S5_haze")      # not linked to anything: it only makes the haze group travel with the LIGHT collection
    if hz: k_ = b.new("ShaderNodeGroup"); k_.node_tree = hz; k_.label = "travels along"
    m.cycles.emission_sampling = "NONE"
    try: m.surface_render_method = "BLENDED"
    except Exception: pass
    return m


def _bokeh(col):
    """soft out-of-focus light shapes behind the hanging drop: wet glints and sky glimpses, painted as discs so they carry no noise"""
    import random
    rnd = random.Random(5); V, F, A = [], [], []
    # screen u, v (0..1 at f1), radius mm, brightness, warm: placed through the real camera so they always sit where they were composed
    spots = [(.545, .585, 27, .085, 0), (.70, .78, 10, .26, 0), (.84, .60, 8.0, .20, 0), (.93, .86, 12, .24, 0), (.76, .47, 6.0, .10, 0), (.88, .33, 7.0, .11, 1), (.97, .52, 9.0, .10, 0), (.66, .26, 5.0, .06, 0),
             (.80, .14, 6.5, .07, 1), (.42, .84, 7.0, .09, 0), (.36, .60, 5.0, .06, 0), (.60, .94, 6.5, .14, 0), (.98, .18, 6.0, .06, 0), (.47, .36, 4.5, .04, 1)]
    cj = r"{{FOLDER}}/seat01/out/camera.json"
    try:
        import json
        d = json.load(open(cj)); M = Matrix(d["frames"][0]["matrix"]); lens = d["frames"][0]["lens"]
    except Exception as e:
        print("S5 bokeh: no camera.json", e); M = Matrix.Translation((-0.138, -0.23, 0.953)) @ Vector((-0.216, 0.976, -0.035)).to_track_quat("-Z", "Y").to_matrix().to_4x4(); lens = 50.0
    for u, v, rr, a, warm in spots:
        dep = rnd.uniform(0.280, 0.310); P = M @ (Vector(((u - .5) * 36 / lens, (v - .5) * 20.25 / lens, -1)) * dep); x, y, z = P; c = (0.95, 0.36, 0.10) if warm else (0.42, 0.62, 0.86); k0 = len(V)
        for q, g in (((0.0, 1.0), (0.3, .82), (0.55, .48), (0.8, .16), (1.06, 0.0)) if rr > 20 else ((0.0, .70), (0.55, .78), (0.86, 1.0), (0.94, .85), (1.06, 0.0))):
            for j in range(28):
                t = 2 * math.pi * j / 28; V.append((x + math.cos(t) * rr * q * 0.001, y, z + math.sin(t) * rr * q * 0.001)); A.append((*[v * a * g * 1.6 for v in c], 1))
        for i in range(4):
            for j in range(28): F.append((k0 + i * 28 + j, k0 + i * 28 + (j + 1) % 28, k0 + (i + 1) * 28 + (j + 1) % 28, k0 + (i + 1) * 28 + j))
    me = bpy.data.meshes.new("S5_bokeh"); me.from_pydata(V, [], F)
    at = me.color_attributes.new("glow", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", [c for a in A for c in a])
    old = bpy.data.materials.get("S5_bokeh")
    if old: bpy.data.materials.remove(old)
    m = bpy.data.materials.new("S5_bokeh"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); b = NT(nt)
    out = b.new("ShaderNodeOutputMaterial"); ca = b.new("ShaderNodeAttribute"); ca.attribute_name = "glow"
    em = b.new("ShaderNodeEmission"); b.put(em.inputs[0], ca.outputs["Color"]); drv(em.inputs[1], "default_value", "1-smoothstep(28,46,frame)")
    ad = b.new("ShaderNodeAddShader"); tr = b.new("ShaderNodeBsdfTransparent"); b.put(ad.inputs[0], em.outputs[0]); b.put(ad.inputs[1], tr.outputs[0]); b.put(out.inputs[0], ad.outputs[0])
    m.cycles.emission_sampling = "NONE"; me.materials.append(m)
    o = bpy.data.objects.new("MIST_bokeh", me); col.objects.link(o); o["refuge_nowire"] = True
    for a in ("visible_diffuse", "visible_glossy", "visible_shadow", "visible_volume_scatter"): setattr(o, a, False)
    for fr, h in ((1, False), (47, True)): o.hide_render = h; o.keyframe_insert("hide_render", frame=fr)


def _motes(col, count=46):
    """drifting pollen in the golden light, painted as soft discs (no noise, no lamps); fades with CTRL.tod, gone before the nest"""
    import random, json
    try: cj = json.load(open(r"{{FOLDER}}/seat01/out/camera.json"))
    except Exception as e: print("S5 motes: no camera.json", e); return
    rnd = random.Random(21); V, V2, F, A = [], [], [], []
    for i in range(count):
        fr = cj["frames"][rnd.randrange(335, 455)]; M = Matrix(fr["matrix"]); dep = rnd.uniform(0.8, 1.0) if i < 6 else rnd.uniform(1.2, 4.6)
        u, v = rnd.random(), 0.12 + 0.85 * rnd.random(); P = M @ (Vector(((u - .5) * 36 / fr["lens"], (v - .5) * 20.25 / fr["lens"], -1)) * dep)
        if P.y > -0.45: continue
        rr = rnd.uniform(0.0016, 0.0042) * dep; a = rnd.uniform(0.10, 0.34); dr = Vector((rnd.uniform(-0.05, 0.16), rnd.uniform(-0.05, 0.05), rnd.uniform(-0.04, 0.10))) * 1.3; k0 = len(V)
        for q, g in ((0.0, 1.0), (0.45, .72), (0.75, .28), (1.0, 0.0)):
            for j in range(16):
                t = 2 * math.pi * j / 16; w = P + Vector((math.cos(t) * rr * q, 0, math.sin(t) * rr * q)); V.append(w); V2.append(w + dr); A.append((1.0 * a * g, 0.78 * a * g, 0.46 * a * g, 1))
        for i2 in range(3):
            for j in range(16): F.append((k0 + i2 * 16 + j, k0 + i2 * 16 + (j + 1) % 16, k0 + (i2 + 1) * 16 + (j + 1) % 16, k0 + (i2 + 1) * 16 + j))
    me = bpy.data.meshes.new("S5_motes"); me.from_pydata([tuple(v) for v in V], [], F)
    at = me.color_attributes.new("glow", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", [c for a in A for c in a])
    old = bpy.data.materials.get("S5_motes")
    if old: bpy.data.materials.remove(old)
    m = bpy.data.materials.new("S5_motes"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); b = NT(nt)
    out = b.new("ShaderNodeOutputMaterial"); ca = b.new("ShaderNodeAttribute"); ca.attribute_name = "glow"; em = b.new("ShaderNodeEmission"); b.put(em.inputs[0], ca.outputs["Color"])
    drv(em.inputs[1], "default_value", "max(0,1-abs(v-2))"); ad = b.new("ShaderNodeAddShader"); tr = b.new("ShaderNodeBsdfTransparent")
    b.put(ad.inputs[0], em.outputs[0]); b.put(ad.inputs[1], tr.outputs[0]); b.put(out.inputs[0], ad.outputs[0]); m.cycles.emission_sampling = "NONE"; me.materials.append(m)
    o = bpy.data.objects.new("MIST_motes", me); col.objects.link(o); o["refuge_nowire"] = True
    for a in ("visible_diffuse", "visible_glossy", "visible_transmission", "visible_shadow", "visible_volume_scatter"): setattr(o, a, False)
    o.shape_key_add(name="base"); k = o.shape_key_add(name="drift"); k.data.foreach_set("co", [c for v in V2 for c in v]); k.slider_max = 2
    k.value = 0; k.keyframe_insert("value", frame=317); k.value = 1; k.keyframe_insert("value", frame=486)
    for fc in rc._fcurves(me.shape_keys):
        for kp in fc.keyframe_points: kp.interpolation = "LINEAR"
    drv(o, "hide_render", "abs(v-2) > 0.98")


# ------------------------------------------------------------------ lamps
def _lamp(name, kind, col, loc=(0, 0, 0), aim=None, color=(1, 1, 1), **kw):
    d = bpy.data.lights.get(name)
    if d: bpy.data.lights.remove(d)
    d = bpy.data.lights.new(name, kind); d.color = color
    for k, v in kw.items(): setattr(d, k, v)
    o = bpy.data.objects.new(name, d); o.location = loc; col.objects.link(o)
    if aim is not None:
        o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = False
    return o


def _sun(name, col, to, color, angle):
    o = _lamp(name, "SUN", col, Vector((0, 0, 3)) + to * 2, None, color, angle=math.radians(angle))
    o.rotation_euler = (-to).to_track_quat("-Z", "Y").to_euler()
    return o


def build_light(scene):
    if not bpy.data.objects.get("CTRL"): rc.ensure_ctrl(scene)
    old = bpy.data.collections.get("LIGHT")
    if old:
        for o in list(old.all_objects): bpy.data.objects.remove(o)
        bpy.data.collections.remove(old)
    C = rc.collection("LIGHT", scene.collection)
    ctl = bpy.data.objects.new("LIGHT_ctl", None); C.objects.link(ctl); ctl.empty_display_size = 0.1
    for nm, keys in (("macro", MACRO_KEYS), ("cloud", CLOUD_KEYS)):
        for fr, v in keys:
            ctl[nm] = float(v); ctl.keyframe_insert('["%s"]' % nm, frame=fr)
    for fc in rc._fcurves(ctl):
        for k in fc.keyframe_points: k.interpolation = "BEZIER"; k.handle_left_type = k.handle_right_type = "AUTO_CLAMPED"
        fc.update()
    had = bool(bpy.data.node_groups.get("S5_haze")) and any(True for _ in _hazed())
    if had: strip_haze()
    st = _state_group(); fc = _fogcol_group(st); _haze_group(st, fc)
    bpy.data.node_groups["S5_haze"].use_fake_user = True
    _world(scene, st, fc)

    DUSK = "smoothstep(698,712,frame)"; LAMP = "a*(1+0.75*smoothstep(699,708,frame)+0.45*smoothstep(704,712,frame))"      # nothing here acts up to f693
    W0, W1, W2, W3 = "max(0,1-v)", "max(0,1-abs(v-1))", "max(0,1-abs(v-2))", "clamp(v-2,0,1)"
    s = _sun("SUN_key", C, TO_COLD, (0.80, 0.90, 1.0), 14); drv(s.data, "energy", "6.2*%s*(1-0.985*m)" % W0)
    s = _sun("SUN_gold", C, TO_SUN2, (1.0, 0.64, 0.33), 2.0); drv(s.data, "energy", "0.35*%s+17.0*%s+9.0*%s*(1-0.66*%s)" % (W1, W2, W3, DUSK))
    # warm rim that only the machine receives and only the machine can shade: the trees must not take it away (linked in grade)
    s = _sun("SUN_rim", C, _dir(-88, 34), (1.0, 0.58, 0.24), 3.0); drv(s.data, "energy", "20.0*%s+2.0*%s*(1-0.55*%s)" % (W2, W3, DUSK))
    # the same idea for the cool misty phase; never before f109 (the opening is frozen)
    s = _sun("SUN_rim_cool", C, _dir(-80, 40), (0.66, 0.84, 1.0), 9.0); drv(s.data, "energy", "12.0*%s*smoothstep(112,150,frame)" % W1)
    s = _sun("SUN_mist", C, _dir(-60, 62), (0.86, 0.95, 1.0), 40); drv(s.data, "energy", "1.6*%s" % W1)
    # chest: warm key from the upper right on nest and birds
    s = _lamp("KEY_chest", "AREA", C, (0.62, -0.12, 1.27), (0.01, -0.01, 0.73), (1.0, 0.70, 0.42), shape="DISK", size=0.16, spread=math.radians(26))
    drv(s.data, "energy", "(1.75*%s+1.5*%s)*(1-0.42*smoothstep(630,704,frame))*(1-0.57*%s)" % (W3, W2, DUSK))
    # big, weak, cool: keeps shape in the birds' shaded wings and gives the eyes a soft second glint
    s = _lamp("FILL_chest", "AREA", C, (-0.55, -0.80, 1.02), (0.0, 0.0, 0.75), (0.62, 0.80, 1.0), shape="DISK", size=0.45, spread=math.radians(60))
    drv(s.data, "energy", "0.24*%s*(1-0.38*%s)" % (W3, DUSK))
    drv(s.data, "color", "0.62-0.32*" + DUSK, 0); drv(s.data, "color", "0.80-0.20*" + DUSK, 1)      # the sky turns bluer, so blue feathers stay blue in the lamp light
    # push-in: soft sky fill on ribs, hoses and the birch's roots, faded out before the chest shots
    s = _lamp("FILL_push", "AREA", C, (0.95, -1.90, 1.50), (0.40, -0.05, 0.50), (0.86, 0.92, 1.0), shape="DISK", size=0.80, spread=math.radians(80))
    drv(s.data, "energy", "13.0*smoothstep(404,440,frame)*(1-smoothstep(474,494,frame))")
    # bird B's burst into frame (f555-568): backlit warm edges plus a cool fill, for bird B only, gone again once it sits
    env = "smoothstep(546,553,frame)*(1-smoothstep(567,588,frame))"
    s = _lamp("BURST_key", "AREA", C, (0.40, 0.22, 1.24), (0.07, -0.42, 0.85), (1.0, 0.80, 0.55), shape="DISK", size=0.16)
    drv(s.data, "energy", "42.0*(0.12+0.88*smoothstep(558,563,frame))*" + env)
    s = _lamp("BURST_rake", "AREA", C, (0.46, -0.66, 1.34), (0.09, -0.36, 0.86), (1.0, 0.84, 0.62), shape="DISK", size=0.10)
    drv(s.data, "energy", "10.0*smoothstep(560,566,frame)*" + env)
    s = _lamp("BURST_fill", "AREA", C, (-0.40, -0.80, 1.06), (0.07, -0.42, 0.85), (0.66, 0.82, 1.0), shape="DISK", size=0.30)
    drv(s.data, "energy", "4.6*(0.25+0.75*smoothstep(557,562,frame))*" + env)
    # faint warm graze on the rusty back wall, falls off quickly so the wall never goes flat
    s = _lamp("WALL_graze", "AREA", C, (-0.02, -0.02, 1.16), (0.06, 0.28, 0.80), (1.0, 0.54, 0.25), shape="DISK", size=0.14, spread=math.radians(75))
    drv(s.data, "energy", "0.17*%s*(1+0.5*smoothstep(512,536,frame))*(1-0.65*%s)" % (W3, DUSK))   # f109-509 is locked
    # opening macro: small strips just behind the drop, out of the camera's sight; seen through the water and as rims
    s = _lamp("MACRO_rim_R", "AREA", C, (-0.105, 0.050, 0.972), (-0.170, -0.020, 0.948), (0.70, 0.86, 1.0), shape="RECTANGLE", size=0.016, size_y=0.070, spread=math.radians(62))
    drv(s.data, "energy", "0.030*m")
    s = _lamp("MACRO_rim_L", "AREA", C, (-0.228, 0.052, 0.950), (-0.170, -0.020, 0.946), (1.0, 0.82, 0.58), shape="RECTANGLE", size=0.010, size_y=0.060, spread=math.radians(60))
    drv(s.data, "energy", "0.030*m")
    s = _lamp("MACRO_hit", "AREA", C, (-0.075, 0.045, 0.905), (-0.165, -0.020, 0.800), (0.74, 0.88, 1.0), shape="DISK", size=0.045, spread=math.radians(100))
    drv(s.data, "energy", "0.24*m")
    s = _lamp("MACRO_wall", "AREA", C, (-0.06, 0.02, 1.02), (-0.10, 0.30, 0.90), (0.42, 0.64, 1.0), shape="DISK", size=0.05, spread=math.radians(80))
    drv(s.data, "energy", "0.16*m")
    # low soft fill from the camera's left so FLEX and EP / CR read from the impact to the wipe
    s = _lamp("MACRO_text", "AREA", C, (-0.255, -0.330, 0.790), (-0.135, -0.040, 0.735), (0.80, 0.90, 1.0), shape="DISK", size=0.09, spread=math.radians(60))
    drv(s.data, "energy", "0.20*m*smoothstep(20,34,frame)")
    _bokeh(C); _motes(C)
    # panels that only the water sees (light linking to the DROP collection is set in grade)
    s = _lamp("WATER_drop", "AREA", C, (-0.156, 0.064, 0.972), (-0.170, -0.020, 0.945), (0.72, 0.88, 1.0), shape="RECTANGLE", size=0.042, size_y=0.055)
    drv(s.data, "energy", "0.060*m")
    s = _lamp("WATER_warm", "AREA", C, (-0.236, 0.050, 0.935), (-0.170, -0.020, 0.945), (1.0, 0.74, 0.42), shape="RECTANGLE", size=0.016, size_y=0.060)
    drv(s.data, "energy", "0.012*m")
    s = _lamp("WATER_splash", "AREA", C, (-0.130, 0.066, 0.868), (-0.155, -0.020, 0.820), (0.86, 0.94, 1.0), shape="RECTANGLE", size=0.140, size_y=0.105)
    drv(s.data, "energy", "0.260*m")
    # the robot's last work light
    s = _lamp("AMBER_light", "POINT", C, rc.AMBER_POS + Vector((-0.005, -0.045, 0.004)), None, (1.0, 0.41, 0.065), shadow_soft_size=0.016)
    drv(s.data, "energy", "2.7*(1-0.10*%s)*" % DUSK + LAMP, a="amber")
    s.data.use_nodes = True; nt = s.data.node_tree; nt.nodes.clear(); b = NT(nt)      # the glow gathers around the lamp: full to 9 cm, a quarter beyond 27 cm
    lp = b.new("ShaderNodeLightPath"); em = b.new("ShaderNodeEmission"); em.inputs[0].default_value = (1, 1, 1, 1); b.put(em.inputs[1], b.ss(lp.outputs["Ray Length"], 0.09, 0.27, 1.0, 0.24))
    ol = b.new("ShaderNodeOutputLight"); b.put(ol.inputs[0], em.outputs[0])

    # the same glow carried onto the birds and the nest only (linked in grade): warm inner edges
    s = _lamp("AMBER_rim", "POINT", C, (0.008, -0.040, 0.838), None, (1.0, 0.50, 0.16), shadow_soft_size=0.022)
    drv(s.data, "energy", "0.40*(1+0.9*%s)*" % DUSK + LAMP, a="amber")
    s = _lamp("AMBER_nest", "POINT", C, (0.020, 0.030, 0.805), None, (1.0, 0.47, 0.13), shadow_soft_size=0.022)
    drv(s.data, "energy", "0.45*(1+1.1*%s)*" % DUSK + LAMP, a="amber")
    # and as if thrown back by the wall: crests and backs. Less saturated, or blue feathers turn green
    s = _lamp("AMBER_crest", "AREA", C, (0.0, 0.140, 0.965), (0.0, -0.070, 0.750), (1.0, 0.64, 0.36), shape="RECTANGLE", size=0.36, size_y=0.05)
    drv(s.data, "energy", "2.5*(1-0.55*%s)*" % DUSK + LAMP, a="amber")

    # two soft mist banks: camera-only cards (only two, the film renders with 4 transparent bounces)
    for i, (y, x0, x1, z0, z1, a) in enumerate([(2.3, -5, 5, 0.08, 1.9, 0.26), (6.5, -10, 10, 0.1, 3.6, 0.45)]):
        mt = _card_material("S5_bank_%d" % i, st, fc, "bank", a, z0, z1, 11.3 * i + 2)
        _card("MIST_bank_%d" % i, C, y, x0, x1, z0, z1, mt)
    return C


# ------------------------------------------------------------------ haze in every material
def _hazed():
    for m in bpy.data.materials:
        if m.node_tree and not m.name.startswith("S5_"):
            for n in m.node_tree.nodes:
                if n.type == "GROUP" and n.node_tree and n.node_tree.name == "S5_haze": yield m, n


def strip_haze():
    for m, n in list(_hazed()):
        nt = m.node_tree
        src = n.inputs[0].links[0].from_socket if n.inputs[0].links else None
        dst = [l.to_socket for l in n.outputs[0].links]
        nt.nodes.remove(n)
        if src:
            for d in dst: nt.links.new(src, d)


def apply_haze(scene=None, skip=("S5_", "S10_", "W_", "WIRE")):
    g = bpy.data.node_groups["S5_haze"]; strip_haze(); n = 0
    for m in bpy.data.materials:
        if m.name.startswith(skip) or m.library or not m.node_tree or m.get("refuge_nohaze"): continue
        nt = m.node_tree
        for out in [o for o in nt.nodes if o.type == "OUTPUT_MATERIAL" and o.inputs[0].links]:
            src = out.inputs[0].links[0].from_socket
            h = nt.nodes.new("ShaderNodeGroup"); h.node_tree = g; h.name = "S5_haze"; h.location = (out.location.x - 180, out.location.y)
            nt.links.new(src, h.inputs[0]); nt.links.new(h.outputs[0], out.inputs[0])
            pb = src.node if src.node.type == "BSDF_PRINCIPLED" else None
            if pb is not None and pb.inputs["Alpha"].links: nt.links.new(pb.inputs["Alpha"].links[0].from_socket, h.inputs["Alpha"])
        m.cycles.emission_sampling = "NONE"; n += 1
    print("S5 haze in", n, "materials")


def tune_amber():
    """1900 K bulb: deep amber glass with a small filament glow inside it. The hot spot is where the view ray passes closest to the filament,
    so it sits inside the lamp with real parallax and never fills the glass. Driven by CTRL.amber"""
    m = bpy.data.materials.get("M_amber_glass"); lamp = bpy.data.objects.get("AMBER_lamp")
    if not m or not m.node_tree or not lamp: return
    nt = m.node_tree; pb = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not pb: return
    for n in [n for n in nt.nodes if n.label == "S5_amber"]: nt.nodes.remove(n)
    ids = [i for i, x in enumerate(lamp.data.materials) if x and x.name.startswith("M_amber_glass")]
    vs = [lamp.matrix_world @ lamp.data.vertices[v].co for q in lamp.data.polygons if q.material_index in ids for v in q.vertices]
    c = Vector([(min(v[k] for v in vs) + max(v[k] for v in vs)) / 2 for k in range(3)]) if vs else rc.AMBER_POS.copy(); c.z -= 0.004
    old = set(nt.nodes); b = NT(nt)
    geo = b.new("ShaderNodeNewGeometry"); val = b.new("ShaderNodeValue"); drv(val.outputs[0], "default_value", "a", a="amber")
    sq = (1.0, 1.0, 0.42)                                                      # the filament is a little taller than wide
    d = b.vm("LENGTH", b.vm("CROSS_PRODUCT", b.vm("MULTIPLY", b.vm("SUBTRACT", geo.outputs["Position"], tuple(c)), sq), b.vm("NORMALIZE", b.vm("MULTIPLY", geo.outputs["Incoming"], sq))))
    def lobe(rad): q = b.m("DIVIDE", d, rad); return b.m("EXPONENT", b.m("MULTIPLY", b.m("MULTIPLY", q, q), -1.0))
    hot, halo = lobe(0.0030), lobe(0.0125)
    col = b.vm("ADD", b.vm("SCALE", (1.0, 0.185, 0.008), scale=b.m("MULTIPLY_ADD", halo, 0.72, 0.12)), b.vm("SCALE", (3.0, 1.05, 0.11), scale=hot))
    for soc in ("Emission Color", "Emission Strength"):
        for l in list(pb.inputs[soc].links): nt.links.remove(l)
    b.put(pb.inputs["Emission Color"], col); b.put(pb.inputs["Emission Strength"], val.outputs[0])
    for n in nt.nodes:
        if n not in old: n.label = "S5_amber"


# ------------------------------------------------------------------ grade
def bloom(scene, strength=0.11):
    """one soft bloom on the brightest light, so sun, drop and lamp glow a little. Beauty pass only"""
    g = bpy.data.node_groups.get("S5_comp")
    if g: bpy.data.node_groups.remove(g)
    g = bpy.data.node_groups.new("S5_comp", "CompositorNodeTree"); g.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    rl = g.nodes.new("CompositorNodeRLayers"); rl.scene = scene; gl = g.nodes.new("CompositorNodeGlare"); go = g.nodes.new("NodeGroupOutput")
    for k, v in (("Type", "Bloom"), ("Quality", "Medium"), ("Threshold", 0.95), ("Smoothness", 0.6), ("Maximum", 6.0), ("Strength", strength), ("Saturation", 1.0), ("Size", 0.62)): gl.inputs[k].default_value = v
    g.links.new(rl.outputs["Image"], gl.inputs["Image"]); g.links.new(gl.outputs["Image"], go.inputs[0])
    scene.compositing_node_group = g; scene.render.use_compositing = True


def _flat(name, objs):
    c = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    for ch in list(c.children): c.children.unlink(ch)
    have = {o.name for o in c.objects}
    for o in objs:
        if o.name not in have: c.objects.link(o)
    return c


def grade(scene, haze=True, comp=False):
    """Call last, after every asset is in the scene. Beauty pass only."""
    if not bpy.data.worlds.get("W_refuge") or not bpy.data.objects.get("SUN_key") or not bpy.data.node_groups.get("S5_haze"): build_light(scene)
    scene.world = bpy.data.worlds["W_refuge"]
    v = scene.view_settings; v.view_transform = "AgX"; v.exposure = 0.0; v.gamma = 1.0
    try: v.look = "AgX - Medium High Contrast"
    except TypeError as e: print("S5 look", e)
    dc = bpy.data.collections.get("DROP")
    for nm in ("WATER_drop", "WATER_warm", "WATER_splash"):
        o = bpy.data.objects.get(nm)
        if o:
            o.hide_render = not dc
            if dc: o.light_linking.receiver_collection = dc
    own = [o for n in ("ROBOT", "CAVITY") if bpy.data.collections.get(n) for o in bpy.data.collections[n].all_objects if o.type in {"MESH", "CURVE"}]
    rs = _flat("S5_rimset", own)
    for rim in [o for o in (bpy.data.objects.get("SUN_rim"), bpy.data.objects.get("SUN_rim_cool")) if o]:
        rim.hide_render = not own
        if own: rim.light_linking.receiver_collection = rs; rim.light_linking.blocker_collection = rs
    bb = [o for o in bpy.data.objects if o.name.startswith("BIRD_B_") and o.type == "MESH"]
    for nm in ("BURST_key", "BURST_rake", "BURST_fill"):
        o = bpy.data.objects.get(nm)
        if o:
            o.hide_render = not bb
            if bb: o.light_linking.receiver_collection = o.light_linking.blocker_collection = _flat("S5_bird_B", bb)
    birds = [x for x in bpy.data.objects if x.type in {"MESH", "CURVE"} and x.name.startswith(("BIRD_A_", "BIRD_B_"))]
    nest = [x for x in (bpy.data.collections["NEST"].all_objects if bpy.data.collections.get("NEST") else ()) if x.type in {"MESH", "CURVE"}]
    for nm, who, cn in (("AMBER_rim", birds, "S5_birds"), ("AMBER_crest", birds, "S5_birds"), ("AMBER_nest", nest, "S5_nest")):
        o = bpy.data.objects.get(nm)
        if o:
            o.hide_render = not who
            if who: o.light_linking.receiver_collection = _flat(cn, who); o.light_linking.blocker_collection = _flat("S5_near_lamp", birds + nest)
    lamp, amb = bpy.data.objects.get("AMBER_lamp"), bpy.data.objects.get("AMBER_light")
    if lamp and amb:                      # the bulb's own light must not bleach the lamp glass, the glass glows by itself
        ex = _flat("S5_amber_not", [lamp]); amb.light_linking.receiver_collection = ex
        for co in ex.collection_objects: co.light_linking.link_state = "EXCLUDE"
    back = [o for o in (bpy.data.collections["CAVITY"].all_objects if bpy.data.collections.get("CAVITY") else ()) if o.name.startswith(("S2_machinery", "S2_backwall"))]
    if back:                              # the strips for the drop and the wet hose must not leave a glossy smear on the wall behind
        ex = _flat("S5_macro_not", back)
        for co in ex.collection_objects: co.light_linking.link_state = "EXCLUDE"
        for nm in ("MACRO_hit", "MACRO_rim_R", "MACRO_rim_L", "MACRO_text"):
            if bpy.data.objects.get(nm): bpy.data.objects[nm].light_linking.receiver_collection = ex
    tune_amber()
    if haze: apply_haze(scene)
    if comp: bloom(scene)
    return scene


if __name__ == "__main__":
    s = rc.reset()
    build_light(s); grade(s, haze=False)
    out = r"{{FOLDER}}/seat05/out/light"
    bpy.ops.wm.save_as_mainfile(filepath=out + "_tmp.blend", compress=True)
    import os; os.replace(out + "_tmp.blend", out + ".blend"); print("S5 saved light.blend")
