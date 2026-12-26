"""builds parts/whale.blend: a 110 m humpback in rest pose, ~1M quads, attributes white/cav/barn/rp, vertex groups for whale_pose.BONES"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, r"{{FOLDER}}\shared")
if sys.platform == "win32":
    import ctypes
    k = ctypes.windll.kernel32; k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
import ramgate; ramgate.enter(heavy=False)
from swlib import *
import whale_pose as WP
WL = WP.WL; r = np.random.default_rng(5)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=DL+r"\whale\humpback_mint.glb", merge_vertices=True)
o = [x for x in bpy.data.objects if x.type == "MESH"][0]; bpy.context.view_layer.update(); mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
sm = o.modifiers.new("s", "SUBSURF"); sm.levels = int(os.environ.get("LV", 3)); sm.uv_smooth = "PRESERVE_BOUNDARIES"
me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); n = len(me.vertices); v = np.empty(n*3, np.float32); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3).astype(float)
k = 1/(v[:, 1].max()-v[:, 1].min()); v = (v-[0, v[:, 1].min(), 0])*k; print("verts", n, "polys", len(me.polygons))
# --- white mask from the colour map
im = [i for i in bpy.data.images if i.name.startswith("diffuse")][0]; w_, h_ = im.size; px = np.empty(w_*h_*4, np.float32); im.pixels.foreach_get(px); lum = px.reshape(h_, w_, 4)[..., :3].mean(-1)
nl = len(me.loops); uv = np.empty(nl*2, np.float32); me.uv_layers[0].uv.foreach_get("vector", uv); uv = uv.reshape(-1, 2); vi = np.empty(nl, np.int32); me.loops.foreach_get("vertex_index", vi)
l = lum[np.clip((uv[:, 1]*h_).astype(int), 0, h_-1), np.clip((uv[:, 0]*w_).astype(int), 0, w_-1)]; c = np.bincount(vi, minlength=n); white = np.bincount(vi, l, minlength=n)/np.maximum(c, 1); white = smooth(.25, .6, white)
pf = np.empty(nl, np.int32).reshape(-1); F = vi.reshape(-1, 4); nr = np.empty(n*3, np.float32); me.vertex_normals.foreach_get("vector", nr); nr = nr.reshape(-1, 3).astype(float)
# --- body frame
x, y, z = v.T; ax = np.abs(x); ys = np.linspace(0, 1, 26)+.02; zlo = np.interp(y, [.02, .06, .10, .14, .18, .22, .26, .30, .34, .38, .42, .46, .50, .54, .70, .82, .9, 1], [.170, .148, .116, .067, .035, .001, -.027, -.049, -.066, -.078, -.087, -.093, -.097, -.1, -.097, -.103, -.14, -.17])
zhi = np.interp(y, [.02, .06, .10, .18, .26, .34, .42, .50, .58, .66, .72, .82, .9, 1], [.283, .291, .279, .28, .25, .23, .21, .194, .171, .155, .07, .034, -.024, -.16]); zc = (zlo+zhi)/2; hw = np.interp(y, [0, .02, .06, .10, .14, .18, .22, .26, .30, .44, .52, .6, .7, .8], [.03, .053, .075, .09, .106, .117, .132, .147, .152, .160, .145, .12, .092, .06])
flip = smooth(-.012, .03, ax-WP.HW(y*WL)/WL)*((y > .26) & (y < .53)); fluke = smooth(.84, .88, y)*smooth(.02, .06, ax)
phi = np.degrees(np.arctan2(ax/hw, -(z-zc)/((zhi-zlo)/2)))     # 0 = belly midline, 90 = side, 180 = back
nz = lambda s, sd=0, o=3: fbm(v*s, o, sd)
d = np.zeros(n); cav = np.zeros(n)
# mouth line, lower lip
zm = np.interp(y, [0, .03, .07, .11, .15, .18, .205, .225], [.226, .214, .194, .172, .146, .120, .088, .052]); e = z-zm; hd = smooth(.232, .20, y)*(ax > .012); lip = np.exp(-(e/.0022)**2)*hd; d -= .0052*lip; d += .0034*np.exp(-((e+.0075)/.005)**2)*hd-.002*np.exp(-((e-.006)/.006)**2)*hd; cav += lip
# ventral pleats: ~30 grooves from the chin to the navel, wandering, some joining
pw = smooth(.012, .05, y)*smooth(.60, .47, y+.03*nz(9, 3))*smooth(96, 80, phi+5*nz(12, 4))*(1-flip)*smooth(-.001, -.010, e*(y < .225)+(-.02)*(y >= .225))
u = phi/96*15*(1+.05*nz(3, 11))+.22*nz(14, 6)+np.where(vnoise(np.c_[np.floor(phi/96*15)*3.1, y*7, 0*y], 9) > .55, .28*np.sin(y*40), 0); a = np.abs((u % 1)-.5)*2   # 1 at the groove
g = np.exp(-((1-a)/.20)**2); ridge = 1-a**2.6; d += pw*(.0026*ridge-.0040*g); cav += .9*pw*g
fine = np.abs(((u*3+.4*nz(40, 8)) % 1)-.5)*2; d -= pw*.00035*np.exp(-((1-fine)/.3)**2)
# tubercles
tb = []
for i, yy in enumerate(np.linspace(.012, .135, 11)): tb += [(yy, 180, 1.)]
for s in (1, -1):
    for i, yy in enumerate(np.linspace(.012, .15, 14)): tb += [(yy+r.normal(0, .002), s*(138+r.normal(0, 5)), r.uniform(.8, 1.15)), (yy+.005+r.normal(0, .002), s*(116+r.normal(0, 4)-20*yy/.15), r.uniform(.65, 1.05))]
    for i, yy in enumerate(np.linspace(.008, .16, 17)): tb += [(yy+r.normal(0, .002), s*(82-14*yy/.15+r.normal(0, 4)), r.uniform(.6, 1.1))]
    for i in range(12): tb += [(r.uniform(.004, .05), s*r.uniform(15, 75), r.uniform(.6, 1.))]
sph = np.where(x >= 0, phi, -phi); near = np.nonzero(y < .2)[0]; seeds = []; tub = np.zeros(n)
for yy, p_, s_ in tb:
    j = near[np.argmin(((y[near]-yy)/.01)**2+((np.minimum(np.abs(sph[near]-p_), 360-np.abs(sph[near]-p_)))/9)**2)]; q = np.linalg.norm(v-v[j], axis=1)/(.0052*s_); b = np.exp(-(q**2)**1.35); d += .0040*s_*b; tub = np.maximum(tub, b); seeds.append(j); cav += .35*np.exp(-((q-1.5)/.35)**2)
# scalloped flipper leading edge, fluke trailing edge serration
fe = flip*smooth(.02, -.01, y-(.30+(ax-.155)*.56)); d += fe*.0035*np.maximum(np.sin(ax*170+1.1*np.sin(ax*60)), 0)**1.5
# body: soft folds near the flipper root and the throat, blubber undulation, blowhole
d += .0011*nz(14, 21)+.0004*nz(55, 22)+.00012*nz(230, 23, 2); fold = np.exp(-((ax-hw)/.03)**2)*np.exp(-((y-.36)/.06)**2); d -= .0011*fold*np.maximum(np.sin(y*330+9*nz(10, 30)), 0)**2
for s in (1, -1):
    b = np.exp(-(((x-s*.0065-(y-.148)*.25*s)/.0016)**2+((y-.148)/.008)**2)**1.2)*(z > zc); d -= .006*b; cav += b
j = np.argmin((ax-.125)**2+(y-.182)**2+(z-.155)**2); eye = v[j].copy(); print("eye at", eye)
v2 = v+nr*d[:, None]; cav = np.clip(cav, 0, 1)
# wrinkles round the eye
for s in (1, -1): q = np.linalg.norm((v-eye*[s*np.sign(eye[0]), 1, 1])*[1, 1, 1.5], axis=1); v2 += nr*(-.0011*np.maximum(np.sin(q*900), 0)**2*np.exp(-(q/.022)**2)*(q > .006)-.004*np.exp(-(q/.0052)**2))[:, None]; cav = np.maximum(cav, .7*np.exp(-(q/.008)**2))
# --- barnacles: little volcanoes in clusters
def barnacle(rr):
    m = 16; t = np.linspace(0, 2*np.pi, m, endpoint=False); R_ = [(1.0, -.15), (.86, .30), (.62, .62), (.50, .66), (.40, .50), (.0, .38)]; V = []
    for ra, hh in R_: k_ = ra*(1+.10*np.cos(t*6+rr.uniform(0, 6))*(ra > .45)); V.append(np.c_[k_*np.cos(t), k_*np.sin(t), np.full(m, hh)])
    return np.concatenate(V), grid_faces(len(R_), m)
def rings(nr_, m): i, j = np.meshgrid(np.arange(nr_-1), np.arange(m), indexing="ij"); a = i*m+j; b = i*m+(j+1) % m; return np.stack([a, b, b+m, a+m], -1).reshape(-1, 4)
bf = rings(6, 16); cand = [near[y[near] < .16][i] for i in r.integers(0, (y[near] < .16).sum(), 60)]+seeds; edge = np.nonzero(fe > .6)[0]; tips = np.nonzero((fluke > .5) & (y > .93))[0]; chin = np.nonzero((y < .06) & (phi < 80))[0]
cl = [(j, .007, 9, .0011) for j in cand if r.random() < .8]+[(chin[i], .009, 14, .0013) for i in r.integers(0, len(chin), 30)]+[(edge[i], .006, 9, .0012) for i in r.integers(0, len(edge), 34)]+[(tips[i], .006, 7, .0010) for i in r.integers(0, len(tips), 24)]+[(i, .012, 6, .0009) for i in r.integers(0, n, 26)]
BV, BN = [], 0; src = []
for j, rad, cnt, sz in cl:
    q = np.nonzero(((v-v[j])**2).sum(1) < rad**2)[0]
    for i in r.choice(q, min(cnt, len(q)), replace=False):
        nn = nr[i]; t1 = nrm(np.cross(nn, [.3, .9, .1])); t2 = np.cross(nn, t1); s_ = sz*np.exp(r.normal(0, .4)); b, _ = barnacle(r); BV.append(v2[i]+(b[:, :1]*t1+b[:, 1:2]*t2+b[:, 2:]*nn)*s_); src.append(i)
nb = len(BV); BV = np.concatenate(BV); BF = (bf[None]+np.arange(nb)[:, None, None]*96).reshape(-1, 4)+n; print("barnacles", nb)
E_ = []; ev, ef = ico(4)
for s in (1, -1): E_.append(eye*[s*np.sign(eye[0]), 1, 1]+ev*.0040-np.array([s*.0008, 0, 0]))
EV = np.concatenate(E_); EF = np.concatenate([ef, ef+len(ev)])+n+len(BV)
allv = np.concatenate([v2, BV, EV])*WL; rest = np.concatenate([v, np.repeat(v[src], 96, 0), np.repeat(np.stack([eye*[s*np.sign(eye[0]), 1, 1] for s in (1, -1)]), len(ev), 0)])*WL
out = mesh("SW_whale", allv, [np.concatenate([F, BF]), EF], [bpy.data.materials.new("SW_whale")]); ex = np.zeros(len(BV)+len(EV)); attr(out, "white", np.concatenate([white, ex])); attr(out, "cav", np.concatenate([cav, ex])); attr(out, "tub", np.concatenate([tub, ex]))
attr(out, "kind", np.concatenate([np.zeros(n), np.ones(len(BV)), np.full(len(EV), 2.)])); attr(out, "rp", allv)
ob = bpy.data.objects.new("SW_whale", out); W = WP.weights(rest); W = np.where(W < 1e-4, 0, W); W /= W.sum(1, keepdims=True)
ob["n"] = 1; bpy.context.scene.collection.objects.link(ob)
# vertex groups the fast way: one attribute per bone is not supported, so quantise and add in blocks
for b, name in enumerate(WP.BONES):
    g_ = ob.vertex_groups.new(name=name); q = np.round(W[:, b]*200).astype(int); idx = np.nonzero(q)[0]; od = idx[np.argsort(q[idx], kind="stable")]; qs = q[od]; cut = np.nonzero(np.diff(qs))[0]+1
    for part in np.split(od, cut):
        if len(part): g_.add(part.tolist(), float(q[part[0]])/200, "REPLACE")
P_ = os.path.dirname(os.path.abspath(__file__)); bpy.data.libraries.write(os.path.join(P_, "whale.blend"), {ob}, fake_user=False); sel = r.choice(n, 60000, replace=False)
np.savez(os.path.join(P_, "whale_pts.npz"), v=rest[sel], n=nr[sel], white=white[sel], flip=flip[sel], fluke=fluke[sel]); print("WHALE verts", len(allv), "done")
