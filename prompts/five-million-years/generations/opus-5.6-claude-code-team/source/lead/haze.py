"""Distance haze. Wraps the surface of every material: what the camera sees = surface * T + horizon light * (1 - T).
Exponential atmosphere (density falls with height), integrated along the ray; colour = the sky's own horizon in that direction."""
import common as C, skymodel as K
import bpy, numpy as np, math
BETA = (0.026, 0.035, 0.055)     # extinction per km at sea level (visibility about 110 km, clear trade-wind air), blue scatters most
HSC = 1000.0                     # scale height, m
NAME = "LEAD_HAZE"
_img = None
_users = []                      # other node trees that call terms() themselves


def terms(g, P, I, dist):
    """(1 - T green, haze colour to mix in by that factor, [T r, g, b]) for a point P seen along -I from dist metres"""
    global _img
    _img = C.data_image("lead_horizon", 360, 4)
    ix, iy, iz = g.xyz(I)
    pz = g.xyz(P)[2]
    cz = g.add(pz, g.mul(iz, dist))
    # mean density along the ray between heights pz and cz
    dz = g.sub(cz, pz)
    dzs = g.m("ADD", g.abs(dz), 1.0)
    lo = g.mn(cz, pz)
    dens = g.mul(g.exp(g.div(lo, -HSC)), g.div(g.sub(1.0, g.exp(g.div(dzs, -HSC))), g.div(dzs, HSC)))
    L = g.mul(g.div(dist, 1000.0), dens)
    tr = [g.exp(g.mul(L, -b)) for b in BETA]
    u = g.fract(g.div(g.m("ARCTAN2", g.mul(iy, -1.0), g.mul(ix, -1.0)), 2 * math.pi))
    hc = g.image(_img, g.vec(u, 0.5, 0))
    # looking down, away from a low sun: haze is lit as at the horizon point that lies as far from the sun as this ray
    sd = g.node("ShaderNodeCombineXYZ", name="haze_sun").outputs[0]                # sun direction / cos(elevation)
    ang = g.m("ARCCOSINE", g.mn(g.mx(g.mul(g.dot(I, sd), -1.0), -1.0), 1.0))
    h2 = g.image(_img, g.vec(g.fract(g.add(g.value("haze_az"), g.div(ang, 2 * math.pi))), 0.5, 0))
    r, gg, b = g.rgb(g.mix(g.value("haze_low"), hc, h2))
    f = g.one_minus(tr[1])
    fs = g.mx(f, 1e-5)
    col = g.col(*[g.mul(c, g.div(g.one_minus(t), fs)) for c, t in zip((r, gg, b), tr)])
    return f, col, tr


def build(scene):
    nt = bpy.data.node_groups.new(NAME, "ShaderNodeTree")
    nt.interface.new_socket("Shader", in_out="INPUT", socket_type="NodeSocketShader")
    nt.interface.new_socket("Shader", in_out="OUTPUT", socket_type="NodeSocketShader")
    g = C.G(nt)
    gi, go = g.node("NodeGroupInput"), g.node("NodeGroupOutput")
    lp = g.node("ShaderNodeLightPath"); geo = g.node("ShaderNodeNewGeometry")
    dist = lp.outputs["Ray Length"]
    f, col, _ = terms(g, geo.outputs["Position"], geo.outputs["Incoming"], dist)
    em = g.node("ShaderNodeEmission"); g.put(em.inputs[0], col)
    mx = g.node("ShaderNodeMixShader")
    g.put(mx.inputs[0], g.mul(f, lp.outputs["Is Camera Ray"]))
    nt.links.new(gi.outputs[0], mx.inputs[1]); nt.links.new(em.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], go.inputs[0])
    return nt


_done = set()


def wrap_all():
    grp = bpy.data.node_groups[NAME]
    for m in bpy.data.materials:
        if m.name in _done or m.node_tree is None or m.get("no_haze"):
            continue
        _done.add(m.name)
        for o in [n for n in m.node_tree.nodes if n.type == "OUTPUT_MATERIAL"]:
            s = o.inputs["Surface"]
            if not s.is_linked:
                continue
            src = s.links[0].from_socket
            n = m.node_tree.nodes.new("ShaderNodeGroup"); n.node_tree = grp
            m.node_tree.links.new(src, n.inputs[0]); m.node_tree.links.new(n.outputs[0], s)


def update(t):
    h = K.horizon(t)
    a = np.ones((4, 360, 4), np.float32); a[..., :3] = h[None]
    C.fill_image(_img, a)
    s = K.T.sun(t); c = max(math.cos(math.radians(s["elevation"])), 0.2); low = 1 - float(K.T.smoothstep(14, 28, s["elevation"]))
    for nt in [bpy.data.node_groups[NAME]] + _users:
        n = nt.nodes
        for i in range(3): n["haze_sun"].inputs[i].default_value = float(s["dir"][i]) / c
        n["haze_az"].outputs[0].default_value = s["azimuth"] / 360.0; n["haze_low"].outputs[0].default_value = low
