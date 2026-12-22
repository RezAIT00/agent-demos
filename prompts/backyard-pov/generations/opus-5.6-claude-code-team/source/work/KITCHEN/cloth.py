"""cloth sims baked to plain meshes -> work/KITCHEN/cloth.blend.  arg: which = jacket | towels"""
import bpy, os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit; from kit import *; from parts import *
which = sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; c = bpy.data.collections.new("CLOTH"); sc.collection.children.link(c); kit.COL["c"] = c
col = bpy.data.collections.new("COLL"); sc.collection.children.link(col)
def collider(o, th=.004, fr=12):
    m = o.modifiers.new("c", "COLLISION"); o.collision.thickness_outer = th; o.collision.thickness_inner = .02; o.collision.cloth_friction = fr
def cloth(o, frames, mass=.35, tens=20, bend=.6, sq=6, selfc=.003, pin=None, damp=6, air=1.2):
    m = o.modifiers.new("cl", "CLOTH"); s = m.settings; s.quality = sq; s.mass = mass; s.tension_stiffness = tens; s.compression_stiffness = tens; s.shear_stiffness = tens * .4; s.bending_stiffness = bend; s.bending_damping = .6; s.tension_damping = damp; s.compression_damping = damp; s.air_damping = air
    k = m.collision_settings; k.collision_quality = 4; k.distance_min = .004; k.use_self_collision = selfc > 0; k.self_distance_min = max(selfc, .001); k.self_friction = 8
    if pin: s.vertex_group_mass = pin
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
def bake(obs, frames):
    sc.frame_start, sc.frame_end = 1, frames
    import time; t0 = time.time()
    for f in range(1, frames + 1):
        sc.frame_set(f)
        if f % 10 == 0: print("FR", f, round(time.time() - t0), flush=True)
    dg = bpy.context.evaluated_depsgraph_get(); out = []
    for o in obs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); n = bpy.data.objects.new(o.name + "_B", me); me.transform(o.matrix_world); me.name = o.name; c.objects.link(n); out.append(n)
        z = [v.co for v in me.vertices]; print("BAKED", o.name, len(me.vertices), [round(min(v[i] for v in z), 3) for i in range(3)], [round(max(v[i] for v in z), 3) for i in range(3)])
    for o in obs: bpy.data.objects.remove(o)
    for n in out: n.name = n.data.name
mat = bpy.data.materials.new("x")
def nz(x, y, z=0.): return noise.noise(Vector((x, y, z)))
if which == "coat":
    # a canvas work jacket hung over the chair back, built already draped (regular quads), then a short settle
    mb = MB("chaircol"); chair(mb, mat, None, top=.055); collider(mb.obj(False), .003, 25)
    s = MB("JACKET"); B = CHAIR_BACK; LJ = .615; body, coll = bpy.data.materials.new("BODY"), bpy.data.materials.new("COLLAR"); slv = bpy.data.materials.new("SLEEVE")
    railY = lambda x: B["y"] + .032 * (1 - min(1, abs(x) / B["hw"]) ** 2) - .02
    ztop = lambda x: .9735 - .020 * (min(1.25, abs(x) / .205)) ** 3
    def torso(u, v):
        t = u * 2 - 1; a = t * rad(168); hw = .212 + .030 * v ** .8 + .012 * nz(3.1, v * 4); sx = sin(a); x = hw * (1 if sx > 0 else -1) * abs(sx) ** .72; c_ = cos(a); d = min(1, (v / .045)) ** .55; z = ztop(x) - LJ * v
        back = railY(x) + .021 + .012 * v; zz = max(.478, z); front = (.182 + .018 * (1 - min(1, abs(x) / .2) ** 2)) + (.10) * max(0, zz - .47) / .46 - .021
        over = max(0, .478 - z)                                    # front flaps reach the seat and slide forward on it
        s_ = (c_ + 1) / 2; s_ = s_ * s_ * (3 - 2 * s_); y = railY(x) + ((front if s_ < .5 else back) - railY(x)) * d * abs(2 * s_ - 1) ** .5
        amp = .0045 + .034 * v ** 1.1; f = nz(x * 11 + 2, z * 1.7, s_ * 2) * 1.25 + .45 * nz(x * 25, z * 4.5 + 3, s_ * 3) + .35 * nz(x * 7 + z * 9, z * 6 - x * 5, 5 + s_)
        out = 1 if s_ >= .5 else -1; y += out * (amp * (f + .55)) * d + .006 * d * out * nz(x * 5, z * 8, 9)
        x += .010 * v * nz(z * 9, s_ * 4, 1)
        if s_ < .5 and over > 0: y -= over * .95; z = .468 + .010 + .010 * abs(nz(x * 12, over * 30, 2)) + .006
        return (x, y, z)
    s.grid(132, 74, torso, body, None, (1.06, LJ))
    for sg, P in ((-1, [(-.150, .283, .938), (-.200, .290, .930), (-.246, .303, .865), (-.262, .318, .730), (-.257, .322, .610), (-.262, .312, .500), (-.254, .300, .405)]), (1, [(.150, .283, .938), (.200, .288, .930), (.250, .285, .862), (.268, .268, .735), (.272, .240, .620), (.262, .222, .520), (.270, .205, .432)])):
        P = smooth(P, 11); n = len(P); m = 40; rg = []; L_ = 0
        for i, p in enumerate(P):
            q = i / (n - 1); tn = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); w = Vector((cos(rad(62 * sg)), sin(rad(62 * sg)) * sg, 0)); w = (w - tn * w.dot(tn)).normalized(); b = tn.cross(w)
            hd = min(1, .12 + q / .17); hd = hd * (2 - hd); ra = (.062 - .012 * q) * (1 if q < .93 else .90) * hd; rb = (.030 - .007 * q) * hd; L_ += (p - P[i - 1]).length if i else 0; r = []
            for j in range(m):
                a = 2 * pi * j / m; k = 1 + (.20 if q < .92 else .05) * nz(q * 13 + sg * 4, cos(a) * 1.3, sin(a) * 1.3) + .12 * nz(q * 30, a * .6 if a < pi else (2 * pi - a) * .6, sg * 7) + .10 * max(0, 1 - abs(q - .52) * 5) * sin(q * 95 + 1.4 * cos(a)); r.append(tuple(p + w * (ra * cos(a) * k) + b * (rb * sin(a) * (k * 1.25 - .25))))
            rg.append(r)
        s.loft(rg, slv, None, True, True)
    def collar(u, v):
        a = (u * 2 - 1) * rad(128) + .06; rx, ry = .082, .032; cx, cy = rx * sin(a), ry * cos(a); nx, ny = sin(a) * .8, cos(a); nl = math.hypot(nx, ny); nx /= nl; ny /= nl
        h = v * .092; up = .030 * (1 + .2 * nz(a * 2, 1)); x0, y0, z0 = cx, railY(cx) + cy * .8 + .004, ztop(cx) - .004
        if h < up: o, z = .003 * h / up, h
        elif h < up + .012: q = (h - up) / .012; o, z = .003 + .010 * q, up + .004 * sin(pi * q)
        else: q = h - up - .012; o, z = .013 + q * .36, up - q * .90
        wv = 1 + .5 * nz(a * 1.7, v * 3, 4); return (x0 + nx * o * wv, y0 + ny * o * wv + (.004 * nz(a * 4, v * 5)), z0 + z)
    s.grid(64, 16, collar, coll, None, (.30, .092))
    j = s.obj(False); j.name = "JACKET"; me = j.data; g = j.vertex_groups.new(name="pin"); nT = 133 * 75; nS = nT + 2 * 67 * 40
    for i, v in enumerate(me.vertices):
        w = 1. if i >= nS or v.co.z > .925 else (max(0, 1 - (.925 - v.co.z) / .05) if i < nT else max(0, 1 - (.925 - v.co.z) / .10)); g.add([i], w, "REPLACE")
    print("COAT", len(me.vertices), nT, nS); cloth(j, 26, .45, 30, 4, 6, 0, pin="pin", damp=14, air=3.); j.modifiers["cl"].settings.bending_damping = 2.; q = j.modifiers.new("sm", "LAPLACIANSMOOTH"); q.iterations = 1; q.lambda_factor = .25; bake([j], 26)
elif which == "jacket":
    mb = MB("chaircol"); chair(mb, mat, None, top=.055)
    # solid slab in the spindle plane so cloth cannot slip between spindles
    mb.loft([[(x, .172 + .018 * (1 - (x / .17) ** 2) + d, .47) for x in (-.16, -.08, 0, .08, .16)] + [(x, .182 + .018 * (1 - (x / .17) ** 2) + d, .47) for x in (.16, .08, 0, -.08, -.16)] for d in (0,)] + [[(x * 1.18, .262 + .03 * (1 - (x / .17) ** 2) + d, .9) for x in (-.16, -.08, 0, .08, .16)] + [(x * 1.18, .272 + .03 * (1 - (x / .17) ** 2) + d, .9) for x in (.16, .08, 0, -.08, -.16)] for d in (0,)], mat, None, True, True, True)
    ch = mb.obj(False); collider(ch, .006, 20)
    fl = MB("floor"); fl.box((-1, -1, -.05), (1, 1, 0), mat, b=0); collider(fl.obj(False))
    a = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=ROOT + "/assets/other/objaverse/%s.glb" % sys.argv[-2]); ob = [o for o in bpy.data.objects if o not in a]; bpy.context.view_layer.update()
    ms = [o for o in ob if o.type == "MESH"]
    for o in ms: w = o.matrix_world.copy(); o.parent = None; o.data.transform(w); o.matrix_world = Matrix()
    bpy.ops.object.select_all(action="DESELECT")
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    ms.sort(key=lambda o: -len(o.data.polygons)); [bpy.data.objects.remove(o) for o in ms[1:]]
    j = ms[0]; j.name = "JACKET"; me = j.data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4 * max(j.dimensions)); bm.to_mesh(me); bm.free()
    lo = [min(v.co[i] for v in me.vertices) for i in range(3)]; hi = [max(v.co[i] for v in me.vertices) for i in range(3)]; print("JACKET size", [round(h - l, 3) for h, l in zip(hi, lo)], len(me.vertices), [m.name for m in me.materials])
    H = .66; k = H / (hi[2] - lo[2]); print("scale", k)   # collar to hem
    me.transform(T(0, .305, 1.205) @ RX(-11) @ S(k) @ T(-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -hi[2]))
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True, smooth=.25); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(me); bm.free(); print("SUBDIV", len(me.vertices))
    cloth(j, 62, .55, 40, 14, 6, .0045, damp=12, air=2.0); m = j.modifiers["cl"]; m.settings.bending_damping = 2.; m.settings.shear_stiffness = 12; m.settings.compression_stiffness = 30; m.collision_settings.collision_quality = 3; m.collision_settings.self_friction = 3
    q = j.modifiers.new("sm", "LAPLACIANSMOOTH"); q.iterations = 2; q.lambda_factor = .35; q.use_volume_preserve = True; bake([j], 62)
else:
    # tea towel doubled over the oven rail: sheet falls from flat onto the bar
    r = RAIL; mb = MB("rail"); mb.tube([(r["x"], r["y0"], r["z"]), (r["x"], r["y1"], r["z"])], .011, mat, seg=12); mb.box((r["x"] + .045, -2.1, 0), (r["x"] + .4, -1.3, .9), mat, b=0); collider(mb.obj(False), .003, 25)
    def sheet(name, w, h, nx, ny, M, wob=.002):
        s = MB(name); s.grid(nx, ny, lambda u, v: ((u - .5) * w, (v - .5) * h, wob * sin(u * 9 + v * 4) + R.uniform(-1, 1) * .0006), mat, M, 1); o = s.obj(False); o.name = name; return o
    t1 = sheet("TOWEL_OVEN", .40, .66, 56, 84, T(r["x"] - .012, -1.60, r["z"] + .035) @ RZ(94) @ RX(0) @ RY(0) @ RZ(0))
    cloth(t1, 60, .25, 14, .25, 6, .0025, damp=6)
    # cloth over the sink divider: ridge at z=CT-.01 along y, bowls 0.18 deep
    s = MB("sink"); s.box((3.035, -.74, .6), (3.065, -.33, CT - .008), mat, b=.008); s.box((2.6, -.74, .55), (3.5, -.33, CT - .185), mat, b=0); collider(s.obj(False), .003, 25)
    t2 = sheet("DISHCLOTH", .27, .29, 40, 42, T(3.045, -.60, CT + .03) @ RZ(17)); cloth(t2, 60, .3, 12, .15, 6, .0025, damp=6)
    # jumper / dish towel crumpled on the worktop
    f = MB("top"); f.box((3.7, -3.7, .8), (4.4, 0, CT), mat, b=0); collider(f.obj(False), .002, 30)
    bake([t1, t2], 60)
bpy.data.collections.remove(col)
for o in list(bpy.data.objects):
    if o.name not in ("JACKET", "TOWEL_OVEN", "DISHCLOTH"): bpy.data.objects.remove(o)
for im in bpy.data.images:
    if im.packed_file: q = ROOT + f"/assets/other/KITCHEN/jacket_{im.name}.jpg"; im.file_format = "JPEG"; im.filepath_raw = q; im.save(quality=90); im.unpack(method="REMOVE"); im.filepath = q
bpy.ops.wm.save_as_mainfile(filepath=ROOT + f"/work/KITCHEN/cloth_{which}.blend", compress=True)
