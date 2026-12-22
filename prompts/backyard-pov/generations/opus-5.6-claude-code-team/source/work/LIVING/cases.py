"""Hard furniture: coffee table (second-hand pine), TV unit (flat-pack veneer), TV + cables, bookcase, floor lamp, side stool. Each with worn edges, gaps, sag."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from livlib import *
from mathutils import Matrix, Euler, Vector
sc = fresh(); C = coll("LIVING_cases"); r = np.random.default_rng(5)
def board(m, c, s, grain=0, mat=0, bev=.002, uv0=None, sag=0., warp=0., R=None, wedge=0.):
    """rounded box. c centre, s size, grain axis. returns vertex index array. uv in metres, u along the grain. attribute edge is written later from geometry"""
    c, s = np.array(c, float), np.array(s, float); h = s / 2; b = min(bev, h.min() * .8); P = []; uv0 = uv0 if uv0 is not None else r.uniform(0, 5, 2); ids = {}; long_ = np.argmax(s)
    def ax(k): n = max(1, int(s[k] / .07)); return np.concatenate([[-h[k], -h[k] + b * .35], np.linspace(-h[k] + b, h[k] - b, n + 1), [h[k] - b * .35, h[k]]])
    axs = [ax(0), ax(1), ax(2)]; start = m.n; V = []
    def vid(i, j, k):
        if (i, j, k) not in ids:
            p = np.array([axs[0][i], axs[1][j], axs[2][k]]); q = np.clip(p, -h + b, h - b); d = p - q; L = np.linalg.norm(d); p = q + d / L * b if L > 1e-9 else p
            ids[(i, j, k)] = len(V); V.append(p)
        return ids[(i, j, k)]
    faces = []; n = [len(a) for a in axs]
    for a in range(3):
        u, v = [k for k in range(3) if k != a]
        if u != grain and v == grain: u, v = v, u
        for side in (0, n[a] - 1):
            for i in range(n[u] - 1):
                for j in range(n[v] - 1):
                    q = []; t = []
                    for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1)): I = [0, 0, 0]; I[a] = side; I[u] = i + di; I[v] = j + dj; q.append(vid(*I)); t.append((axs[u][i + di] + uv0[0] + (.13 if a != 2 else 0) , axs[v][j + dj] + uv0[1] + a * .37))
                    faces.append((q, t))
    V = np.array(V); t = V[:, long_] / h[long_]
    if sag: V[:, 2] -= sag * (1 - t ** 2)
    if warp: V[:, 2] += warp * (V[:, (long_ + 1) % 3 if (long_ + 1) % 3 != 2 else (long_ + 2) % 3] / h[:2].min()) * t
    if R is not None: V = V @ np.array(Euler(R).to_matrix()).T
    I = m.add(V + c)
    for q, t in faces: m.f.append([int(I[k]) for k in q]); m.uv.append(t); m.m.append(mat)
    return I
def place(o, x, y, rot, z=0.): T = np.array(Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rot), 4, "Z")); set_verts(o, verts(o) @ T[:3, :3].T + T[:3, 3]); return o
def edges(o, w=.004):
    """edge attribute: 1 on convex edges and corners, from vertex normals vs face normals"""
    me = o.data; n = normals(o); acc = np.ones(len(n))
    for p in me.polygons:
        for i in p.vertices: acc[i] = min(acc[i], float(np.dot(n[i], p.normal)))
    attr(o, "wear", ss(.995, .80, acc))
def wood(name, tex, tile, tint, gain=1., rough=(.35, .6), wornc=(.45, .32, .19), coat=.0, sat=.8, bump=.35, mask=None, dust=.25, scale=1., res="2k", rot=0.):
    k = N(name); uv = k.uv(scale / tile, rot); c = k.img(ph(tex, "diff" if any("_diff" in f for f in os.listdir(os.path.join(PH, tex))) else "Diffuse", res), uv, False); lum = k.n("RGBToBW", {0: c}).outputs[0]; c = k.mix(sat, k.n("CombineColor", {0: lum, 1: lum, 2: lum}).outputs[0], c)
    c = k.mix(1., c, tuple(gain * t for t in tint), "MULTIPLY"); n = k.noise(1.7, 5, .6); c = k.mix(1., c, k.n("CombineColor", {i: k.rng(n, .3, .7, .86, 1.12) for i in range(3)}).outputs[0], "MULTIPLY")
    e = k.math("MULTIPLY", k.attr("wear"), k.rng(k.noise(45, 5, .7), .38, .62), clamp=True); c = k.mix(k.math("MULTIPLY", e, .8), c, wornc); R = k.rng(k.math("ADD", k.math("MULTIPLY", lum, .5), k.math("MULTIPLY", k.noise(8, 5), .5)), .25, .6, *rough)
    up = k.math("POWER", k.rng(k.n("SeparateXYZ", {0: k.n("NewGeometry").outputs[1]}).outputs[2], .6, 1.), 2.); hgt = k.math("MULTIPLY", lum, .6)
    if mask:
        M_ = k.n("SeparateColor", {0: k.img(os.path.join(HERE, mask), k.n("UVMap", uv_map="mask").outputs[0])}); ri, sc_, du = M_.outputs
        c = k.mix(k.math("MULTIPLY", ri, .75), c, k.mix(1., c, (1.75, 1.72, 1.65), "MULTIPLY")); c = k.mix(k.math("MULTIPLY", sc_, .5), c, (.50, .36, .22)); R = k.math("ADD", R, k.math("MULTIPLY", ri, .22)); hgt = k.math("SUBTRACT", hgt, k.math("MULTIPLY", sc_, .8))
        dd = k.math("MULTIPLY", du, .30)
    else: dd = k.math("MULTIPLY", k.rng(k.noise(5, 5, .65), .35, .75), dust)
    dd = k.math("MULTIPLY", dd, up); c = k.mix(dd, c, (.42, .38, .33)); R = k.lerp(dd, R, .95)
    k.surf(k.n("BsdfPrincipled", {"Base Color": c, "Roughness": R, "Coat Weight": coat, "Coat Roughness": .25, "Specular IOR Level": .45, "Normal": k.n("Bump", {"Strength": bump, "Distance": .0005, "Height": hgt}).outputs[0]})); return k.mat
PINE = wood("table_pine", "wood_table_worn", .55, (1.0, .80, .58), 1.35, (.50, .74), (.52, .37, .21), 0., .85, .6, "table_mask.png"); PINE2 = wood("table_legs", "wood_table_worn", .55, (.95, .72, .50), 1.2, (.50, .72), (.52, .37, .21), 0.)
VEN = wood("unit_veneer", "wood_table_001", 1.0, (.62, .80, 1.05), .62, (.40, .58), (.42, .33, .22), 0., .55, .15, dust=.45, rot=math.pi / 2); BIR = wood("shelf_birch", "oak_veneer_01", 1.83, (1.06, .98, .84), 1.05, (.45, .65), (.60, .52, .40), 0., .75, .15, dust=.30, rot=math.pi / 2, scale=1.3); WHT = plain("unit_white", (.62, .60, .55), .45, bump=.1, bscale=300); HB = plain("hardboard", (.30, .20, .12), .8, bump=.4, bscale=700)
BLK = plain("black_plastic", (.012, .012, .013), .42, bump=.25, bscale=1500, var=.05); CAB = plain("cable_black", (.015, .015, .016), .5, var=.05); CABW = plain("cable_white", (.55, .53, .48), .5); MET = plain("metal", (.35, .34, .33), .35, 1.)

# shared grime from PROPS: dust on tops, finger marks, hairlines (only on parts the camera sees up close)
try:
    sys.path.insert(0, os.path.join(ROOT, "work", "PROPS")); import grime
    grime.dress(BLK, dust=.55, smudge=.45, scratch=.25, seed=1.); grime.dress(VEN, smudge=.35, scratch=.30, seed=2.); grime.dress(BIR, smudge=.25, scratch=.2, seed=3.); grime.dress(PINE, dust=.22, smudge=.60, scratch=.30, seed=4.); grime.dress(CABW, dust=.35, seed=5.)
except Exception as e: log("!! no shared grime:", e)

# ---- coffee table ----
T = plan.TABLE; w, d, top = T["w"], T["d"], T["top"]; m = M(); th = .026; ws = [.118, .131, .124, .127]; x = -w / 2
for i, bw in enumerate(ws): board(m, (x + bw / 2, r.normal(0, .0008), top - th / 2 + [0, -.0005, .0003, -.0002][i]), (bw - .0006, d + r.normal(0, .001), th), 1, 0, .0028, warp=.0004 * r.normal()); x += bw
for sx in (-1, 1):
    for sy in (-1, 1): board(m, (sx * (w / 2 - .045), sy * (d / 2 - .045), (top - th) / 2 + .002), (.050, .050, top - th - .004), 2, 1, .004)
for sx in (-1, 1): board(m, (sx * (w / 2 - .042), 0, top - th - .033), (.019, d - .14, .064), 1, 1, .002)
for sy in (-1, 1): board(m, (0, sy * (d / 2 - .042), top - th - .033), (w - .14, .019, .064), 0, 1, .002)
sh = T["shelf"]
for sy in (-1, 1): board(m, (0, sy * (d / 2 - .045), sh - .032), (w - .14, .022, .036), 0, 1, .002)
for i in range(5): board(m, (-.152 + i * .076 + r.normal(0, .0012), r.normal(0, .002), sh - .007), (.062, d - .062, .014), 1, 1, .0022, sag=.0035 + .002 * r.random())
o = m.obj("LIVING_coffee_table", [PINE, PINE2], C); edges(o); mk = o.data.uv_layers.new(name="mask"); v = verts(o); uvm = np.array([[v[l.vertex_index][0] / w + .5, .5 - v[l.vertex_index][1] / d] for l in o.data.loops], np.float32); mk.data.foreach_set("uv", uvm.ravel()); place(o, T["x"], T["y"], T["rot"], .004)
v = verts(o); v[:, 2] = np.where(v[:, 2] > .3, v[:, 2] - .004, v[:, 2]); set_verts(o, v)

# ---- TV unit: y = length. open bay near the window end, two drawers at the other end ----
U = plan.TVU; w, d, top = U["w"], U["d"], U["top"]; m = M(); t = .018; lg = .115
board(m, (0, 0, top - t / 2), (w, d, t), 1, 0, .0010, sag=.0025); board(m, (0, 0, lg + t / 2), (w - .004, d - .002, t), 1, 0, .0010)
for y in (-d / 2 + t / 2, .06, d / 2 - t / 2): board(m, (-.004, y, (top + lg) / 2), (w - .008, t, top - lg - 2 * t), 2, 0, .0010)
board(m, (-.004, (.06 + d / 2) / 2, lg + .175), (w - .012, d / 2 - .06 - t, .016), 1, 0, .0010, sag=.002)
hd = (top - lg - 2 * t - .010) / 2; yl = (-d / 2 + .06) / 2 
for i in range(2): board(m, (w / 2 - .009 + [.0, .0035][i], yl + [.0008, -.001][i], lg + t + .003 + hd / 2 + i * (hd + .004)), (.017, d / 2 + .06 - t - .008, hd - .001), 1, 0, .0012, R=(0, 0, [.0, .006][i]))
board(m, (-w / 2 + .004, .30, (top + lg) / 2), (.003, .46, top - lg - .02), 1, 2, .0005)
for sx in (-1, 1):
    for sy in (-1, 1): board(m, (sx * (w / 2 - .05), sy * (d / 2 - .09), lg / 2), (.032, .032, lg), 2, 0, .003)
o = m.obj("LIVING_tv_unit", [VEN, WHT, HB, PINE2], C); edges(o); place(o, U["x"], U["y"], U["rot"])
UW = lambda x, y: (U["x"] + x, U["y"] + y)
for i in range(2):   # knobs
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=.012, location=(*UW(w / 2 + .013, yl + [.004, -.006][i]), lg + t + .003 + hd / 2 + i * (hd + .004))); k = bpy.context.object; k.name = "LIVING_tv_unit_knob"; k.scale.x = .8; k.data.materials.append(MET); k.data.polygons.foreach_set("use_smooth", [True] * len(k.data.polygons)); sc.collection.objects.unlink(k); C.objects.link(k)
# set-top box and router in the open bay
m = M(); board(m, (.045, .20, lg + .175 + .008 + .021), (.21, .27, .038), 1, 0, .003, R=(0, 0, .05)); board(m, (.02, .38, lg + t + .016), (.13, .19, .028), 1, 0, .004, R=(0, 0, -.2)); board(m, (.05, .235, lg + .175 + .008 + .040 + .005), (.135, .19, .010), 1, 1, .001, R=(0, 0, .25)); board(m, (.045, .24, lg + .175 + .008 + .055 + .005), (.135, .19, .014), 1, 1, .001, R=(0, 0, .12))
o = m.obj("LIVING_tv_boxes", [BLK, plain("disc_case", (.03, .05, .10), .28, var=.3)], C); edges(o); place(o, U["x"], U["y"], U["rot"])

# ---- TV ----
V_ = plan.TV; w, h = V_["w"], V_["h"]; zb = U["top"] + .062; m = M(); board(m, (-.020, 0, zb + h / 2), (.028, w, h), 1, 0, .004); board(m, (-.050, 0, zb + h * .40), (.040, w * .62, h * .60), 1, 0, .014)          # local +x = screen normal
for s_, sz, z in ((-1, .011, 0), (1, .011, 0)): board(m, (-.004, s_ * (w / 2 - sz / 2), zb + h / 2), (.010, sz, h), 2, 0, .0025)
board(m, (-.004, 0, zb + h - .0055), (.010, w, .011), 1, 0, .0025); board(m, (-.004, 0, zb + .010), (.011, w, .020), 1, 0, .0025); board(m, (-.045, 0, U["top"] + .035), (.030, .085, .09), 2, 0, .006); board(m, (-.035, 0, U["top"] + .008), (.21, .44, .012), 1, 0, .005)
o = m.obj("LIVING_tv", [BLK], C); edges(o); place(o, V_["x"], V_["y"], V_["face_deg"])
k = N("tv_screen"); s = k.img(os.path.join(HERE, "screen_mask.png"), k.n("UVMap", uv_map="UVMap").outputs[0]); k.surf(k.n("BsdfPrincipled", {"Base Color": k.mix(k.math("MULTIPLY", s, .05), (.0035, .0036, .0042), (.40, .37, .33)), "Roughness": k.rng(s, 0, 1, .055, .34), "IOR": 1.5, "Coat Weight": 0., "Normal": k.n("Bump", {"Strength": .02, "Distance": .002, "Height": k.noise(3, 1)}).outputs[0]}))
m = M(); I = m.add([(-.0045, y, z) for z in (zb + .019, zb + h - .010) for y in (-w / 2 + .010, w / 2 - .010)]).reshape(2, 2); m.grid(I, np.array([[(0, 0), (1, 0)], [(0, 1), (1, 1)]]), 0); place(m.obj("LIVING_tv_screen", [k.mat], C, False), V_["x"], V_["y"], V_["face_deg"])
led = N("tv_led"); led.surf(led.n("Emission", {0: (1, .03, .01), 1: 3.})); m = M(); board(m, (.0019, w / 2 - .07, zb + .008), (.0008, .003, .0015), 1, 0, .0002); place(m.obj("LIVING_tv_led", [led.mat], C), V_["x"], V_["y"], V_["face_deg"])

# ---- cables: hang as catenaries, then lie on the floor ----
def cable(name, pts, rad, mat, jitter=.004, n=90):
    """Catmull-Rom through control points, floor clamp"""
    p = np.array(pts, float); p = np.concatenate([[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]); out = []
    for i in range(1, len(p) - 2):
        for t in np.linspace(0, 1, max(4, n // (len(p) - 3)), endpoint=False): out.append(.5 * ((2 * p[i]) + (-p[i - 1] + p[i + 1]) * t + (2 * p[i - 1] - 5 * p[i] + 4 * p[i + 1] - p[i + 2]) * t ** 2 + (-p[i - 1] + 3 * p[i] - 3 * p[i + 1] + p[i + 2]) * t ** 3))
    q = np.array(out); q += jitter * np.stack([noise(q, 5, a) for a in (1, 2, 3)], 1); q[:, 2] = np.maximum(q[:, 2], rad); m = M(); tube(m, q, rad, 8, 0, False); return m.obj("LIVING_cable_" + name, [mat], C)
tx, ty = V_["x"], V_["y"]; wall = -3.592
cable("tv_power", [(tx - .085, ty - .10, .74), (tx - .150, ty - .13, .60), (-3.585, -1.02, .40), (-3.582, -1.10, .16), (-3.50, -1.16, .01), (-3.36, -1.05, .006), (-3.40, -.86, .006), (-3.52, -.98, .02), (-3.575, -1.05, .20), (wall, -1.05, .315)], .0032, CAB)
cable("tv_hdmi", [(tx - .085, ty + .08, .66), (tx - .16, ty + .10, .55), (-3.584, -.70, .46), (-3.583, -.62, .36), (-3.56, -.64, .335), (-3.45, -.70, .325)], .0034, CAB)
cable("coax", [(tx - .085, ty + .16, .70), (-3.583, -.68, .52), (-3.584, -.52, .22), (-3.50, -.42, .008), (-3.30, -.50, .006), (-3.28, -.74, .006), (-3.42, -.80, .007), (-3.48, -.60, .008), (-3.575, -.40, .03), (-3.590, -.36, .10)], .0034, CABW)
cable("router", [(-3.40, -.56, .165), (-3.52, -.60, .15), (-3.583, -.70, .07), (-3.50, -.92, .006), (-3.38, -1.20, .006), (-3.22, -1.22, .006), (-3.20, -1.10, .006), (-3.36, -1.00, .012), (-3.55, -1.00, .05), (wall, -1.05, .345)], .0024, CAB)
m = M(); board(m, (-3.40, -1.08, .022), (.055, .30, .040), 1, 0, .005, R=(0, 0, .3)); o = m.obj("LIVING_power_strip", [CABW], C); edges(o)

# ---- bookcase ----
S = plan.SHELF; w, d, H = S["w"], S["d"], S["h"]; m = M(); t = .018; zs = [.065, .415, .735, 1.045, 1.375]; plan_z = [z + t for z in zs]
for sx in (-1, 1): board(m, (sx * (w / 2 - t / 2), 0, H / 2), (t, d, H), 2, 0, .0012, warp=.0)
for i, z in enumerate(zs): board(m, (0, .004 if i else 0, z + t / 2), (w - 2 * t - .001, d - (.012 if i else .0), t), 0, 0, .0010, sag=[.0, .0045, .0065, .0040, .0030][i])
board(m, (0, 0, H - t / 2 + .0), (w - 2 * t - .001, d, t), 0, 0, .0010); board(m, (0, d / 2 - .012, .032), (w - 2 * t, .015, .062), 0, 0, .001)
bz = np.linspace(.07, H - .004, 24); bx = np.linspace(-w / 2 + .004, w / 2 - .004, 16); X, Z = np.meshgrid(bx, bz); Y = -d / 2 - .0015 - .0025 * (1 - (X / (w / 2)) ** 2) * np.sin(Z * 5) ** 2; Y[-3:] -= np.linspace(0, .003, 3)[:, None]; I = m.add(np.stack([X, Y, Z], -1)).reshape(24, 16); m.grid(I, np.stack([Z, X], -1), 1)
o = m.obj("LIVING_bookcase", [BIR, HB], C); edges(o); v = verts(o); v[:, 0] += .004 * (v[:, 2] / H) ** 1.0; set_verts(o, v); place(o, S["x"], S["y"], .5)
m = M(); th = np.linspace(0, 2 * np.pi, 9)[:-1]                                              # shelf-pin holes
for sx in (-1, 1):
    for yy in (-.10, .10):
        for z in np.arange(.22, 1.66, .032):
            if min(abs(z - q) for q in zs) < .02: continue
            x = sx * (w / 2 - t - .0004) + .004 * z / H; c = m.add([(x, yy, z)])[0]; I = m.add(np.stack([np.full(8, x), yy + .0025 * np.cos(th), z + .0025 * np.sin(th)], 1))
            for j in range(8): m.f.append([int(c), int(I[j]), int(I[(j + 1) % 8])]); m.uv.append([(0, 0)] * 3); m.m.append(0)
place(m.obj("LIVING_bookcase_holes", [plain("hole", (.03, .02, .012), .9)], C, False), S["x"], S["y"], .5)

# ---- floor lamp ----
P = plan.LAMP; lx, ly, H = P["x"], P["y"], P["h"]
def lathe(name, prof, mat, k=48, cx=0., cy=0., sm=True, closed=False):
    prof = np.array(prof, float); th = np.linspace(0, 2 * np.pi, k + 1)[:-1]; m = M(); I = np.array([m.add(np.stack([cx + a * np.cos(th), cy + a * np.sin(th), np.full(k, z)], 1)) for a, z in prof]); I = np.concatenate([I, I[:, :1]], 1)
    s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(prof, axis=0).T))]); R = prof[:, 0].max(); m.grid(I, np.stack(np.broadcast_arrays(np.linspace(0, 2 * np.pi * R, k + 1)[None], s[:, None]), -1), 0); return m.obj(name, [mat], C, sm)
BRS = N("lamp_brass"); nb = BRS.noise(22, 6, .7); BRS.surf(BRS.n("BsdfPrincipled", {"Base Color": BRS.mix(BRS.rng(nb, .40, .68), (.55, .37, .15), (.13, .085, .045)), "Metallic": BRS.rng(nb, .45, .75, 1., .75), "Roughness": BRS.rng(nb, .3, .7, .22, .55)})); BRS = BRS.mat
grime.dress(BRS, dust=.45, smudge=.35, seed=6.) if "grime" in globals() else None
a = [lathe("LIVING_lamp_base", [(.0, .0), (.128, .0), (.134, .004), (.134, .014), (.128, .021), (.06, .027), (.022, .036), (.015, .055), (.0125, .06)], BRS), lathe("LIVING_lamp_pole", [(.0115, .05), (.0115, .62), (.0150, .624), (.0150, .646), (.0115, .650), (.0105, .66), (.0105, 1.20), (.016, 1.204), (.020, 1.215), (.018, 1.235), (.010, 1.245), (.010, 1.262), (.017, 1.266), (.017, 1.312), (.0, 1.314)], BRS, 24)]
kb = N("lamp_bulb"); kb.surf(kb.n("MixShader", {0: .12, 1: kb.n("BsdfPrincipled", {"Base Color": (.80, .78, .72), "Roughness": .35, "Subsurface Weight": .4}), 2: kb.n("Emission", {0: (1., .72, .42), 1: 0.})})); a.append(lathe("LIVING_lamp_bulb", [(.013, 1.305), (.014, 1.325), (.022, 1.345), (.029, 1.368), (.030, 1.385), (.025, 1.405), (.013, 1.418), (.0, 1.421)], kb.mat, 24))
sh = fabric("lampshade", "rough_linen", (.27, .27), (.60, .50, .35), sat=0., pivot=.40, scale=1., nstr=.7, rough=.9, sheen=.15, wear=False, trans=.55, contrast=1.1)
z0, z1, r0, r1 = 1.235, 1.520, .205, .155; prof = [(r0 + (r1 - r0) * t, z0 + (z1 - z0) * t) for t in np.linspace(0, 1, 14)]; s_ = lathe("LIVING_lamp_shade", prof, sh, 96); v = verts(s_); an = np.arctan2(v[:, 1], v[:, 0]); v[:, :2] *= (1 + .006 * np.sin(2 * an + 1) + .003 * np.sin(5 * an))[:, None]; v[:, 2] += .0; q = np.hypot((v[:, 2] - 1.36) / .05, ((an + 2.2 + np.pi) % (2 * np.pi) - np.pi) / .35); v[:, :2] *= (1 - .035 * np.exp(-q ** 2))[:, None]; set_verts(s_, v); a.append(s_)
trim = plain("lamp_trim", (.45, .36, .24), .9)
for rr, z, nm in ((r0, z0, "a"), (r1, z1, "b")): m = M(); tt = np.linspace(0, 2 * np.pi, 97)[:-1]; e = 1 + .006 * np.sin(2 * tt + 1) + .003 * np.sin(5 * tt); tube(m, np.stack([rr * e * np.cos(tt), rr * e * np.sin(tt), np.full(96, z)], 1), .0035, 6, 0, True); a.append(m.obj("LIVING_lamp_trim_" + nm, [trim], C))
m = M()
for i in range(3): q = i * 2.094 + .3; tube(m, np.array([(.012 * math.cos(q), .012 * math.sin(q), 1.262), (.09 * math.cos(q), .09 * math.sin(q), 1.262), (r0 * .985 * math.cos(q), r0 * .985 * math.sin(q), z0 + .012)]), .0014, 6, 0, False)
a.append(m.obj("LIVING_lamp_spider", [MET], C))
tilt = np.array(Matrix.Translation((lx, ly, 0)) @ Euler((.008, -.012, .7)).to_matrix().to_4x4()); st = np.array(Matrix.Translation((lx + .012 * 0, ly, 1.262)) @ Euler((.045, .035, 0.)).to_matrix().to_4x4() @ Matrix.Translation((0, 0, -1.262)))
for o in a: T_ = st if any(s in o.name for s in ("shade", "trim", "spider")) else tilt; v = verts(o); v = v @ T_[:3, :3].T + T_[:3, 3]; v[:, 2] = np.maximum(v[:, 2], .0005) if "base" in o.name else v[:, 2]; set_verts(o, v)
cable("lamp", [(lx - .125, ly + .02, .010), (lx - .24, ly + .06, .004), (lx - .36, ly - .10, .004), (lx - .52, ly + .05, .004), (lx - .62, ly + .30, .004), (lx - .80, ly + .28, .004), (lx - 1.02, ly + .50, .004), (-3.565, -4.32, .03), (-3.578, -4.30, .16), (wall, -4.30, .315)], .0030, plain("cable_brown", (.05, .03, .018), .55)); m = M(); board(m, (lx - .36, ly - .10, .012), (.055, .030, .022), 0, 0, .005, R=(0, 0, -.7)); o = m.obj("LIVING_lamp_switch", [BLK], C); edges(o)

# ---- side stool (Poly Haven scan, rescaled, re-coloured) ----
f = os.path.join(PH, "wooden_stool_01", "wooden_stool_01_1k.blend")
with bpy.data.libraries.load(f, link=False) as (s, dd): dd.objects = s.objects
obs = [o for o in dd.objects if o and o.type == "MESH"]; allp = np.concatenate([np.array([o.matrix_world @ v.co for v in o.data.vertices]) for o in obs]); lo, hi = allp.min(0), allp.max(0); log("stool size", hi - lo); Sd = plan.SIDE; sc_z = Sd["top"] / (hi[2] - lo[2]); rr = max(hi[0] - lo[0], hi[1] - lo[1]) / 2
for o in obs:
    v = np.array([o.matrix_world @ v.co for v in o.data.vertices]); v = (v - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) * [Sd["r"] / rr, Sd["r"] / rr, sc_z]; an = 1.1; R_ = np.array([[math.cos(an), -math.sin(an), 0], [math.sin(an), math.cos(an), 0], [0, 0, 1]]); o.parent = None; o.matrix_world = Matrix(); set_verts(o, v @ R_.T + [Sd["x"], Sd["y"], 0]); o.name = "LIVING_side_stool"; C.objects.link(o)
    for ms in o.data.materials:
        ms.name = "LIVING_stool"
        for n_ in ms.node_tree.nodes:
            if n_.type == "BSDF_PRINCIPLED" and n_.inputs["Base Color"].links: s0 = n_.inputs["Base Color"].links[0].from_socket; h_ = ms.node_tree.nodes.new("ShaderNodeHueSaturation"); h_.inputs["Saturation"].default_value = .85; h_.inputs["Value"].default_value = .75; ms.node_tree.links.new(s0, h_.inputs["Color"]); ms.node_tree.links.new(h_.outputs[0], n_.inputs["Base Color"])
            if n_.type == "TEX_IMAGE" and n_.image: n_.image.name = "LIVING_" + n_.image.name
save("LIVING_cases"); print("SHELF_TOPS", [round(z, 3) for z in plan_z])
