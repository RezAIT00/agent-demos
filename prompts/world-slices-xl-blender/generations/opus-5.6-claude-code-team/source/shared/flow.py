"""Moving columns: herds on the march, traffic, people on a path. Owner: agent 5. One object per column, one instance per animal or car, exact on the ground, smooth at fractional frames.

  import sys; sys.path.append(os.path.join(ws.ROOT, "shared")); import flow
  # 400 wildebeest on a closed trail (n,2 or n,3 points). height(x, y) -> z is your own numpy height function
  flow.flow("ke_herd", flow.lib("animals.blend", "an_wildebeest_walk_lite"), cols["MAIN"], pts, height, 400, width=14, speed=1.3, stride=1.9, seed=1)
  # cars both ways on a road: right-hand or left-hand side, one source object per model
  flow.traffic("ke_cars", source, cols["MAIN"], road_pts, height, 24, lane=1.9, speed=11, left=True)

source = a collection whose children (alphabetical) are the poses of ONE animation cycle, or, with cycle=False, different things (car models) that never change.
speed in m/s, stride = metres per whole pose cycle. Everything runs over scene frames 1-1800 and can be read at any fraction of a frame.
A trail that is not closed is walked out and back (two lanes). clear=function(x, y)->metres keeps the spots free where it is < 0 when the column is laid out (static test on the lane)."""
import bpy, numpy as np, os, math
HERE = os.path.dirname(os.path.abspath(__file__))

def lib(path, name):
    for c in bpy.data.collections:
        if c.name == name and c.library: return c
    with bpy.data.libraries.load(os.path.join(HERE, path), link=True) as (a, b):
        if name not in a.collections: raise KeyError(f"{name} not in {path}: {list(a.collections)}")
        b.collections = [name]
    return b.collections[0]

class _G:
    def __init__(s, name):
        s.t = bpy.data.node_groups.new(name, "GeometryNodeTree"); s.t.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); s.t.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); s.i, s.o = s.t.nodes.new("NodeGroupInput"), s.t.nodes.new("NodeGroupOutput")
    def sock(s, n, ty): s.t.interface.new_socket(n, in_out="INPUT", socket_type=ty); return s.i.outputs[n]
    def n(s, ty, props=None, **inp):
        n = s.t.nodes.new(ty)
        for k, v in (props or {}).items(): setattr(n, k, v)
        for k, v in inp.items(): so = next(q for q in n.inputs if q.name == k.replace("_", " ") and q.enabled); s.t.links.new(v, so) if isinstance(v, bpy.types.NodeSocket) else setattr(so, "default_value", v)
        return n
    def out(s, n, name=None): return next(q for q in n.outputs if q.enabled and (name is None or q.name == name))
    def m(s, op, *a):
        n = s.t.nodes.new("ShaderNodeMath"); n.operation = op
        for so, v in zip(n.inputs, a): s.t.links.new(v, so) if isinstance(v, bpy.types.NodeSocket) else setattr(so, "default_value", v)
        return n.outputs[0]
    def attr(s, name, ty="FLOAT"): return s.out(s.n("GeometryNodeInputNamedAttribute", {"data_type": ty}, Name=name), "Attribute")
    def mix(s, f, a, b, ty):
        n = s.n("ShaderNodeMix", {"data_type": ty}); i = [q for q in n.inputs if q.enabled]; s.t.links.new(f, i[0]); s.t.links.new(a, i[1]); s.t.links.new(b, i[2]); return s.out(n)

def _group():
    g = bpy.data.node_groups.get("A5_FLOW")
    if g and not g.library: return g
    G = _G("A5_FLOW"); src = G.sock("Source", "NodeSocketCollection"); tab = G.sock("Table", "NodeSocketObject"); M = G.sock("M", "NodeSocketInt"); K = G.sock("K", "NodeSocketInt"); geo = G.i.outputs["Geometry"]; m = G.m
    fr = m("DIVIDE", m("SUBTRACT", G.out(G.n("GeometryNodeInputSceneTime"), "Frame"), 1.0), 1800.0); tg = G.out(G.n("GeometryNodeObjectInfo", {"transform_space": "ORIGINAL"}, Object=tab), "Geometry")
    s = m("MULTIPLY", m("FRACT", m("ADD", G.attr("s0"), m("ADD", m("MULTIPLY", G.attr("laps"), fr), 16.0))), M); i0 = m("FLOOR", s); f = m("SUBTRACT", s, i0); i1 = m("FLOORED_MODULO", m("ADD", i0, 1.0), M)
    la = m("ADD", G.attr("lat"), m("MULTIPLY", G.attr("wam"), m("SINE", m("MULTIPLY", m("ADD", G.attr("s0"), m("MULTIPLY", G.attr("wfr"), fr)), 6.283185)))); la = m("MINIMUM", m("MAXIMUM", la, 0.0), 0.9999); u = m("MULTIPLY", la, m("SUBTRACT", K, 1.0)); j0 = m("FLOOR", u); h = m("SUBTRACT", u, j0)
    at = lambda i, j: m("ADD", m("MULTIPLY", i, K), j)
    def sm(name, i, j): return G.out(G.n("GeometryNodeSampleIndex", {"data_type": "FLOAT_VECTOR", "domain": "POINT"}, Geometry=tg, Value=G.attr(name, "FLOAT_VECTOR") if name else G.out(G.n("GeometryNodeInputPosition")), Index=at(i, j)))
    j1 = m("ADD", j0, 1.0); pos = G.mix(h, G.mix(f, sm(None, i0, j0), sm(None, i1, j0), "VECTOR"), G.mix(f, sm(None, i0, j1), sm(None, i1, j1), "VECTOR"), "VECTOR"); rot = G.mix(f, sm("dir", i0, j0), sm("dir", i1, j0), "VECTOR")
    x = G.n("ShaderNodeSeparateXYZ", Vector=rot); X, Y, Z = x.outputs; yaw = m("ARCTAN2", m("MULTIPLY", X, -1.0), Y); pit = m("ARCTAN2", Z, m("SQRT", m("ADD", m("MULTIPLY", X, X), m("MULTIPLY", Y, Y))))
    sf = lambda i: G.out(G.n("GeometryNodeSampleIndex", {"data_type": "FLOAT", "domain": "POINT"}, Geometry=tg, Value=G.attr("rol"), Index=at(i, j0))); e = G.out(G.n("ShaderNodeCombineXYZ", X=pit, Y=G.mix(f, sf(i0), sf(i1), "FLOAT"), Z=yaw)); pose = m("ADD", G.attr("g0"), m("FLOORED_MODULO", m("ROUND", m("ADD", G.attr("ph0"), m("MULTIPLY", G.attr("cyc"), fr))), G.attr("gn")))
    p = G.out(G.n("GeometryNodeSetPosition", Geometry=geo, Position=pos)); ci = G.out(G.n("GeometryNodeCollectionInfo", {"transform_space": "ORIGINAL"}, Collection=src, Separate_Children=True, Reset_Children=True)); sc = G.attr("scl")
    ins = G.n("GeometryNodeInstanceOnPoints", Points=p, Instance=ci, Pick_Instance=True, Instance_Index=pose, Rotation=G.out(G.n("FunctionNodeEulerToRotation", Euler=e)), Scale=G.out(G.n("ShaderNodeCombineXYZ", X=sc, Y=sc, Z=sc))); G.t.links.new(G.out(ins), G.o.inputs[0]); return G.t

def smooth_loop(pts, n):
    """closed smooth curve through the points, n even samples"""
    p = np.asarray(pts, float)[:, :2]; m = len(p); u = np.linspace(0, m, 4000, endpoint=False); i = u.astype(int); t = (u-i)[:, None]; a, b, c, d = p[(i-1) % m], p[i % m], p[(i+1) % m], p[(i+2) % m]; q = .5*(2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t**3); return _even(np.vstack([q, q[:1]]), n)
def _even(q, n): s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; v = np.linspace(0, s[-1], n, endpoint=False); return np.stack([np.interp(v, s, q[:, 0]), np.interp(v, s, q[:, 1])], 1), s[-1]

def _emit(name, source, coll, P, L, W, height, pts, dz, K, roll=0.0):
    """P even centre line (M,2), W half width"""
    M = len(P); T = np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True) + 1e-9; N = np.stack([T[:, 1], -T[:, 0]], 1); lat = np.linspace(-W, W, K); xy = P[:, None] + N[:, None]*lat[None, :, None]; z = np.asarray(height(xy[..., 0], xy[..., 1])) + dz
    d3 = np.concatenate([np.roll(xy, -1, 0) - np.roll(xy, 1, 0), (np.roll(z, -1, 0) - np.roll(z, 1, 0))[..., None]], -1); ln = np.linalg.norm(d3, axis=-1, keepdims=True); fl = np.sum(d3[..., :2]*T[:, None], -1, keepdims=True) <= 0; d3 = np.where(fl, np.concatenate([np.repeat(T[:, None], K, 1), 0*z[..., None]], -1), d3/(ln + 1e-9))
    tm = bpy.data.meshes.new(name + "_table"); tm.vertices.add(M*K); tm.vertices.foreach_set("co", np.concatenate([xy, z[..., None]], -1).astype(np.float32).ravel()); tm.attributes.new("dir", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", d3.astype(np.float32).ravel()); tm.attributes.new("rol", "FLOAT", "POINT").data.foreach_set("value", (np.arctan(np.gradient(z, lat, axis=1))*-roll).astype(np.float32).ravel()); to = bpy.data.objects.new(name + "_table", tm); coll.objects.link(to); to.hide_render = True
    me = bpy.data.meshes.new(name); n = len(pts["s0"]); me.vertices.add(n); si = (pts["s0"]*M).astype(int) % M; me.vertices.foreach_set("co", np.c_[P[si], np.zeros(n)].astype(np.float32).ravel())
    for k in ("s0", "laps", "lat", "wam", "wfr", "g0", "gn", "ph0", "cyc", "scl"): me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", np.broadcast_to(np.asarray(pts[k], np.float32), (n,)).copy())
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob); md = ob.modifiers.new("flow", "NODES"); md.node_group = _group()
    for it in md.node_group.interface.items_tree:
        if getattr(it, "in_out", "") == "INPUT" and it.name in ("Source", "Table", "M", "K"): getattr(md.properties.inputs, it.identifier).value = dict(Source=source, Table=to, M=M, K=K)[it.name]
    return ob

def flow(name, source, coll, line, height, n, width=10.0, speed=1.3, stride=1.9, scale=(.9, 1.05), seed=0, closed=True, g0=0, gn=None, dz=0.0, step=2.5, lanes=9, clump=.35, spread=None, clear=None, roll=0.0):
    """a column of n animals (or people) that fills `width` metres round the line. clump 0-1: how bunched they walk"""
    r = np.random.default_rng(seed); line = np.asarray(line, float)[:, :2]
    if not closed: line = np.vstack([line, line[::-1]])
    P, L = smooth_loop(line, 512) if closed else _even(line, 512); M = max(16, int(L/step)); P, L = smooth_loop(line, M) if closed else _even(line, M); gn = gn or len(source.objects)
    k = 6; s0 = r.random(n*k); den = .5 + .5*np.sin(s0*2*np.pi*max(2, round(L/90)) + r.uniform(0, 6)) * np.sin(s0*2*np.pi*max(3, round(L/37)) + 1.0); s0 = s0[r.random(n*k) < 1 - clump + clump*den][:n]; n = len(s0); lat = np.clip(.5 + r.normal(0, .19, n), .02, .98)
    if clear is not None: i = (s0*M).astype(int) % M; T = np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True); q = P[i] + np.stack([T[i, 1], -T[i, 0]], 1)*((lat*2-1)*width/2)[:, None]; k = clear(q[:, 0], q[:, 1]) >= 0; s0, lat = s0[k], lat[k]; n = len(s0)
    sc = r.uniform(*scale, n); v = speed*60/L; print(f"FLOW {name}: {n} on {L:.0f} m, {speed} m/s")
    return _emit(name, source, coll, P, L, width/2, height, dict(s0=s0, laps=np.full(n, v), lat=lat, wam=r.uniform(.0, .05, n), wfr=np.round(r.uniform(2, 5, n)), g0=g0, gn=gn, ph0=r.uniform(0, gn, n), cyc=speed*60/(stride*sc)*gn, scl=sc), dz, lanes, roll)

def march(name, sources, coll, line, height, animals, per, width=16.0, speed=1.25, stride=1.9, seed=0, closed=True, gap=11.0, scale=(.96, 1.05), clear=None):
    """a big herd out of joined marching groups (MARCH_* in animals.blend, 12 poses each): animals = how many heads, per = heads in a group. one object per 10-15 animals, lies against the slope"""
    k = max(1, round(animals/per/len(sources))); return [flow(f"{name}_{i}", q, coll, line, height, k, width, speed, stride, scale, seed*10+i, closed, step=3.0, lanes=5, clump=.55, clear=clear, roll=1.0) for i, q in enumerate(sources)]

def traffic(name, source, coll, line, height, n, lane=1.9, speed=11.0, left=False, seed=0, scale=(1, 1), dz=0.0, step=2.0, idx=None, gap=9.0):
    """n vehicles out on one lane and back on the other, evenly spread with some bunching; every child of source is one model"""
    r = np.random.default_rng(seed); l = np.asarray(line, float)[:, :2]; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(l, axis=0), axis=1))]; q = np.linspace(0, s[-1], max(8, int(s[-1]/3))); l = np.stack([np.interp(q, s, l[:, 0]), np.interp(q, s, l[:, 1])], 1); T = np.gradient(l, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.stack([T[:, 1], -T[:, 0]], 1)*lane*(-1 if left else 1); loop = np.vstack([l + N, (l - N)[::-1]]); P, L = _even(np.vstack([loop, loop[:1]]), max(16, int((2*s[-1])/step)))
    n = min(n, int(L/gap)); s0 = (np.arange(n) + r.uniform(-.3, .3, n))/n; k = len(source.objects); i = np.asarray(idx) if idx is not None else r.integers(0, k, n); laps = speed*60/L; print(f"TRAFFIC {name}: {n} on {L:.0f} m, {laps*L/60:.1f} m/s")
    return _emit(name, source, coll, P, L, .6, height, dict(s0=s0, laps=np.full(n, float(laps)), lat=r.uniform(.3, .7, n), wam=0., wfr=1., g0=i[:n], gn=1., ph0=0., cyc=0., scl=r.uniform(*scale, n)), dz, 3)
