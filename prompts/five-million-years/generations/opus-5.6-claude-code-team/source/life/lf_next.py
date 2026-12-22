"""The next island, 30 km off, from about 21.3 s: the same eruption, bigger (a 5 km column), slower, seen through the evening haze."""
import bpy, glob, math, os, sys
import numpy as np
import choreo as C, lf_erupt as E
from choreo import TL
N = {}
from lf_next_place import SC, TURN
SF = 1.7      # scale of the column, of the fire fountain; turned a little so that it is not frame 0 again
BETA = (.050, .062, .088)                       # same haze as lead/haze.py
def haze(t):
    """transmission to the next island and the colour of the haze in front of it"""
    p = TL.camera(t)[0]; d = np.linalg.norm(np.array(TL.NEXT_ISLAND) - p) / 1000; z = p[2] / 1400.; dens = (1 - math.exp(-z)) / max(z, 1e-3); T = np.exp(-np.array(BETA) * d * dens * .36)      # a little clearer than the rest, so that it reads
    try:
        import skymodel as K
        h = np.asarray(K.horizon(t)); v = np.array(TL.NEXT_ISLAND) - p; i = int((math.degrees(math.atan2(v[1], v[0])) % 360) / 360 * len(h)) % len(h); c = np.asarray(h[i])[:3]
    except Exception: c = np.array([.35, .30, .32])
    return T, c
def build(scene, col, quality):
    c = bpy.data.collections.new("Life next eruption"); col.children.link(c); W = np.array(TL.NEXT_ISLAND)
    N["mat"] = m = E.volume_material("LF next smoke", ka=.10 / SC, ks=.055 / SC, haze=True)
    v = bpy.data.volumes.new("LF next"); v.render.space = "OBJECT"; v.render.precision = "HALF"; v.materials.append(m); ob = bpy.data.objects.new("LF next", v); ob.location = W; ob.scale = (SC,) * 3; ob.rotation_euler = (0, 0, TURN); c.objects.link(ob); N["vol"] = ob; N["file"] = None
    N["hot"] = E.hot_material("LF next lava", 3.5); N["hot"]["no_haze"] = True; N["pts"] = E._points("LF next fountain", c, 1, N["hot"])
    l = bpy.data.lights.new("LF next fire", "POINT"); l.color = (1, .33, .07); l.shadow_soft_size = 120; lo = bpy.data.objects.new(l.name, l); lo.location = W + [0, -80, 420]; c.objects.link(lo); lo.visible_camera = False; lo.visible_glossy = False; N["light"] = lo
    # a black dot of land under it
    me = bpy.data.meshes.new("LF next cone"); k = 48; rr = [1500, 900, 420, 230]; zz = [-60, 70, 240, 200]; V = [(r * math.cos(i * 2 * math.pi / k) * (1 + .12 * math.sin(3 * i * 2 * math.pi / k + j)), r * math.sin(i * 2 * math.pi / k), z * (1 + .2 * math.sin(5 * i * 2 * math.pi / k))) for j, (r, z) in enumerate(zip(rr, zz)) for i in range(k)]
    me.from_pydata(V, [], [(j * k + i, j * k + (i + 1) % k, j * k + k + (i + 1) % k, j * k + k + i) for j in range(3) for i in range(k)]); mm, nt = E._nt("LF next rock"); d = nt.nodes.new("ShaderNodeBsdfDiffuse"); d.inputs[0].default_value = (.03, .028, .027, 1); o = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(d.outputs[0], o.inputs[0]); me.materials.append(mm); co = bpy.data.objects.new("LF next cone", me); co.location = W; c.objects.link(co); N["cone"] = co
_sp = np.random.default_rng(77).uniform(size=(150, 5))
def spark(t, ts, g, P, R, H):
    """at 30 km a drop is far smaller than a pixel: the hot heart of the fountain is a flame of overlapping big blobs from a fissure on our side of the column, where the smoke does not hide it"""
    p = TL.camera(t)[0]; W = np.array(TL.NEXT_ISLAND, float); u = p - W; u[2] = 0; u /= np.linalg.norm(u); side = np.array([-u[1], u[0], 0])
    k = (_sp[:, 0] + ts * .22 * (.8 + .4 * _sp[:, 1])) % 1; top = 250 * (.80 + .20 * np.sin(ts * 3.1 + 6.28 * _sp[:, 2]))          # they rise and are born again at the foot
    x = (_sp[:, 3] - .5) * (125 * (1 - k) ** .6 + 20) - 60; z = k ** .8 * top; Q = W + u * 1330 + side * x[:, None] + np.array([0, 0, 1.]) * (20 + z)[:, None] * g
    r = (21 * (1 - k) ** .6 + 6) * (.7 + .6 * _sp[:, 4]) * np.clip(k * 9, 0, 1); h = .60 - .28 * k
    return np.concatenate([Q, P]).astype("f4"), np.concatenate([r * min(1, g * 3), R]).astype("f4"), np.concatenate([h, H]).astype("f4")
def update(scene, t, quality):
    a, b = TL.NEXT_ISLAND_TIMES; g = float(TL.smootherstep(a, b, t)); on = t > a; d = N.setdefault("keys", {int(os.path.basename(f)[5:9]): f for f in glob.glob(os.path.join(E.VDB, "next_*.vdb"))})
    for k in ("vol", "pts", "light", "cone"): N[k].hide_render = not on
    if not on: return
    ts = (t - a) * .45                                                    # a column four times the size moves half as fast
    age = 1.6 + 11.5 * float(TL.smootherstep(a - .25, b + .35, t)) + .5 * (t - a)      # it is born and climbs with the land, then boils on slowly
    if d:
        q = min(d, key=lambda k: abs(k - age * 60)); f = d[q]
        if f != N["file"]: N["vol"].data.filepath = f; N["file"] = f; N["vol"].data.update_tag()
    else: N["vol"].hide_render = True
    T, h = haze(t); nt = N["mat"].node_tree.nodes; nt["gain"].outputs[0].default_value = min(1, g * 6) * 1.6
    f, d, a = C.smoke_light(t); mt = N["mat"].node_tree; E.set_colour(mt, "T", T); E.set_colour(mt, "H", h * (1 - T)); E.set_colour(mt, "fire", f / max(C.fire(t), 1e-3) / max(TL.glow(t), .05) * C.fire(ts) * (.55 + .75 * float(TL.smootherstep(22.6, 24.0, t)))); E.set_colour(mt, "sun", d * .9); E.set_colour(mt, "sky", a * .6)          # fresh, wet ash: darker than the sky behind it
    N["cone"].scale = (1, 1, max(g, .02));  P, R, H = C.fountain(ts); R = R * SF * 1.15; P = C.to_world(P * SF * [1, 1, .4 + .6 * g]); P, R, H = spark(t, ts, g, P + np.array(TL.NEXT_ISLAND) + [0, 0, 170 * g], R, H); E._set_points(N["pts"], P, R, H); gl = TL.glow(t); N["hot"].node_tree.nodes["glow"].outputs[0].default_value = float(T[0]) * (.62 - .14 * float(TL.smootherstep(22.8, 24.0, t)))      # the same orange against day and dusk; N["light"].data.energy = 6e6 * gl * g * C.fire(ts)
