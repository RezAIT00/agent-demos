"""things both countries use when they are put together: placing scans, tree belts, clump makers, dust"""
import sys; sys.path[:0] = [r"{{FOLDER}}\countries\ke\src"]; sys.path.append(r"{{FOLDER}}\shared")
from a5 import *; import a3lib, night as NL
CAM = {}
def cam(cc):
    if cc not in CAM: CAM[cc] = np.load(P(f"countries/{cc}/assets/cam.npy"))
    return CAM[cc]
def camdist(cc, x, y):
    c = cam(cc)[::3, 1:3]; x, y = np.asarray(x, float), np.asarray(y, float); return np.sqrt(((x[..., None]-c[:, 0])**2 + (y[..., None]-c[:, 1])**2).min(-1))
def prefix(cc, ids):
    for d in ids:
        if d and not d.library and not d.name.startswith((cc+"_", "WS_", "WEDGE")): d.name = f"{cc}_{d.name}"
def bring(cc, path, names, parent):
    """append own modules and hang them under the country"""
    C, _ = append(path, names)
    for c in C.values():
        if parent and c.name not in parent.children: parent.children.link(c)
    return C
def pick(name, libs):
    """hidden source collection made of linked library collections or own objects, order as given"""
    c = bpy.data.collections.new(name); c.use_fake_user = True
    for i, l in enumerate(libs): e = bpy.data.objects.new(f"{name}_{i:02d}", None); e.instance_type = "COLLECTION"; e.instance_collection = l; c.objects.link(e)
    return c
def scat(name, c, src, x, y, z, g, s=(.8, 1.2), n=1, yaw=None, tilt=0.0, idx=None):
    k = len(x); return a3lib.scatter(name, c, src, np.stack([x, y, z], 1), g.uniform(0, 6.28, k) if yaw is None else yaw, g.uniform(*s, k), g.integers(0, n, k) if idx is None else idx, None if not tilt else g.normal(0, tilt, (k, 2)))
def spread(g, n, box, ok, dmin=0.0, tries=30):
    """random points in box=(x0,x1,y0,y1) that satisfy ok(x,y); dmin keeps them apart"""
    out = np.zeros((0, 2)); cell = {}
    for _ in range(tries):
        x, y = g.uniform(box[0], box[1], n), g.uniform(box[2], box[3], n); a = np.arctan2(np.abs(x), y); r = np.hypot(x, y); k = (a < ws.HALF) & (r < ws.R - 2) & (r > 66); k[k] &= ok(x[k], y[k])
        for p in np.stack([x[k], y[k]], 1):
            if dmin:
                i, j = int(p[0]//dmin), int(p[1]//dmin)
                if any(np.hypot(*(p-q)) < dmin for di in (-1, 0, 1) for dj in (-1, 0, 1) for q in cell.get((i+di, j+dj), ())): continue
                cell.setdefault((i, j), []).append(p)
            out = np.vstack([out, p[None]]) if dmin else out
            if dmin and len(out) >= n: return out[:, 0], out[:, 1]
        if not dmin: out = np.vstack([out, np.stack([x[k], y[k]], 1)])
        if len(out) >= n: break
    out = out[:n]; return out[:, 0], out[:, 1]
def inside(xy, m=3.2, w=15.0):
    """bends positions (...,2) that come nearer than w to a cut face so that they never get closer than m"""
    x, y = xy[..., 0], xy[..., 1]; r = np.hypot(x, y); a = np.arctan2(x, y); ed = (ws.HALF - np.abs(a))*r; e = np.where(ed < w, m + (w-m)*np.exp((np.minimum(ed, w)-w)/(w-m)), ed); a = np.sign(a)*(ws.HALF - e/r); return np.stack([r*np.sin(a), r*np.cos(a)], -1)
def edge(x, y): return (ws.HALF - np.abs(np.arctan2(x, y)))*np.hypot(x, y)
def tussock(name, c, mats, n=90, R=.35, h=.45, w=.006, lean=1.0, seed=0, seg=3, curve=.5):
    """one grass tussock of real blades"""
    g = np.random.default_rng(seed); a = g.uniform(0, 6.28, n); r = R*g.random(n)**.6; root = np.stack([r*np.cos(a)*.55, r*np.sin(a)*.55, 0*r], 1); d = np.stack([np.cos(a)*r/R*lean, np.sin(a)*r/R*lean, np.full(n, 1.0)], 1) + g.normal(0, .16, (n, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); L = h*g.uniform(.55, 1.15, n); sd = np.cross(d, g.normal(size=(n, 3))); sd /= np.linalg.norm(sd, axis=1, keepdims=True); t = np.linspace(0, 1, seg+1); V = root[:, None] + d[:, None]*(L[:, None]*t)[..., None]; V[..., 2] -= curve*(L[:, None]*t)**2*np.linalg.norm(d[:, :2], axis=1)[:, None]/max(h, .1); hw = w*(1-t)**.6*.5 + .0006; A = V - sd[:, None]*hw[None, :, None]; B = V + sd[:, None]*hw[None, :, None]; co = np.stack([A, B], 2).reshape(-1, 3); i = np.arange(n)[:, None]*(seg+1)*2 + np.arange(seg)[None]*2; F = np.stack([i, i+1, i+3, i+2], -1).reshape(-1, 4)
    tint = np.repeat(g.random(n), (seg+1)*2); hgt = np.tile(np.repeat(t, 2), n); return mesh(name, co, F, c, mats, None, dict(tint=tint, h=hgt))
def grassmat(name, base, tip, dead, trans=.35, wind=None):
    n = mat(name); t = n.attr("tint"); h = n.attr("h"); r = n.rnd(); c = n.mix(n.ss(h, .05, .75), base, tip); c = n.mix(n.ss(t, .55, .9), c, dead); c = n.hsv(c, n.remap(r, 0, 1, .488, .512), n.remap(r, 0, 1, .85, 1.1), n.remap(n.m("FRACT", n.mul(r, 9.7)), 0, 1, .75, 1.2)); return n.out(n.mixs(trans, n.bsdf(c, .55, spec=.3), n.shader("BsdfTranslucent", Color=c)))
def patch(name, c, objs, n, size, g, s=(.7, 1.25)):
    """joins copies of tussocks into one clump mesh so the instance count stays low"""
    P_, F_, T_, H_, k = [], [], [], [], 0; src = []
    for o in objs: v = np.empty(len(o.data.vertices)*3, np.float32); o.data.vertices.foreach_get("co", v); f = np.empty(len(o.data.polygons)*4, np.int32); o.data.polygons.foreach_get("vertices", f); a = [np.empty(len(o.data.vertices), np.float32) for _ in range(2)]; o.data.attributes["tint"].data.foreach_get("value", a[0]); o.data.attributes["h"].data.foreach_get("value", a[1]); src.append((v.reshape(-1, 3), f.reshape(-1, 4), *a))
    for i in range(n): v, f, t, h = src[g.integers(len(src))]; a = g.uniform(0, 6.28); q = g.uniform(*s); R = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])*q; P_.append(v @ R.T + [g.uniform(-size/2, size/2), g.uniform(-size/2, size/2), 0]); F_.append(f + k); T_.append(np.clip(t + g.uniform(-.2, .2), 0, 1)); H_.append(h); k += len(v)
    return mesh(name, np.concatenate(P_), np.concatenate(F_), c, [objs[0].data.materials[0]], None, dict(tint=np.concatenate(T_), h=np.concatenate(H_)))
def loop_course(pts, n=2000):
    """closed smooth course -> function s -> (x, y), length"""
    p = np.asarray(pts, float); m = len(p); u = np.linspace(0, m, n, endpoint=False); i = u.astype(int); t = (u-i)[:, None]; a, b, c, d = p[(i-1) % m], p[i % m], p[(i+1) % m], p[(i+2) % m]; q = .5*(2*b + (c-a)*t + (2*a-5*b+4*c-d)*t*t + (3*b-a-3*c+d)*t**3); q = np.vstack([q, q[:1]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]; L = s[-1]; return (lambda v: np.stack([np.interp(np.mod(v, L), s, q[:, 0]), np.interp(np.mod(v, L), s, q[:, 1])], -1)), L
def off_course(at, s, off, L):
    p, q = at(s + .6), at(s - .6); d = p - q; d /= np.linalg.norm(d, axis=-1, keepdims=True) + 1e-9; return at(s) + np.stack([d[..., 1], -d[..., 0]], -1)*off[..., None]
def finish(cc, cols, path):
    root = bpy.data.collections["WEDGE_"+cc]; own = [c for c in bpy.data.collections if not c.library]; prefix(cc, [c for c in own if c.name != "WEDGE_"+cc]); 
    for k in ("objects", "meshes", "materials", "node_groups", "images", "curves"): prefix(cc, [d for d in getattr(bpy.data, k) if not d.library])
    fix_space(); space_props(dict(au=1186, ke=1260)[cc])
    ws.save(path); vl = bpy.context.view_layer; lc = vl.layer_collection.children[f"WEDGE_{cc}"].children; out = {}
    for lay, on in (("MAIN+FAR", ("MAIN", "FAR")), ("NEAR+CUT", ("NEAR", "CUT"))):
        for l in lc: l.exclude = l.name.split("_")[-1] not in on
        vl.update(); dg = bpy.context.evaluated_depsgraph_get(); ni = 0; seen = {}
        for i in dg.object_instances:
            o = i.object
            if o.type in ("MESH", "CURVE") and not o.hide_render: ni += 1
            if o.type == "MESH" and o.data.name_full not in seen: seen[o.data.name_full] = sum(len(p.vertices)-2 for p in o.data.polygons) if len(o.data.polygons) < 3000 else len(o.data.loops) - 2*len(o.data.polygons)
        out[lay] = dict(objects=ni, tris_unique=sum(seen.values())); print("BUILD", cc, lay, "objects", ni, "unique tris M", round(sum(seen.values())/1e6, 2), "biggest", sorted(((v, k) for k, v in seen.items()), reverse=True)[:7], flush=True)
    for l in lc: l.exclude = False
    im = sum(i.size[0]*i.size[1]*4 for i in bpy.data.images if i.size[0])/1e6; out["images_mb"] = round(im); print("BUILD", cc, "image MB", round(im), flush=True); import json; json.dump(out, open(P(f"countries/{cc}/assets/count.json"), "w"), indent=1)
