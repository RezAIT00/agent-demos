import sys, os; sys.path[:0] = [r"{{FOLDER}}\countries\ke\src", r"{{FOLDER}}\countries\au\src"]
from a5 import *
ws.fresh(); sc = bpy.context.scene; D = "countries/au/downloads/ov/life/"
def verts(o):
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); m = e.to_mesh(); v = np.empty(len(m.vertices)*3, np.float32); m.vertices.foreach_get("co", v); M = np.array(e.matrix_world); e.to_mesh_clear()
    return v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
def load(uid, yaw):
    new, act = load_model(D + uid + ".glb"); o = max((x for x in new if x.type == "MESH" and not x.name.startswith("Ico")), key=lambda x: len(x.data.vertices))
    a = act[0].frame_range; F = np.arange(int(a[0]) + 1, int(a[1]) - 1); sc.frame_set(int(F[0])); v0 = verts(o); c = np.median(v0, 0)
    R = np.array(Matrix.Rotation(math.radians(yaw), 3, "Z")); w = (v0 - c) @ R.T; tip = np.argsort(-np.abs(w[:, 0]))[:20]; tip = tip[w[tip, 0] > 0] if (w[tip, 0] > 0).any() else tip
    z = []; q = []
    for f in F: sc.frame_set(int(f)); v = verts(o); z.append((v[tip].mean(0) - np.median(v, 0))[2]); 
    z = np.array(z); s = np.convolve(z, np.ones(3)/3, "same"); pk = [i for i in range(2, len(s)-2) if s[i] == s[max(0, i-4):i+5].max() and s[i] > s.mean() + .4*s.std()]
    print("BIRD", uid, "size", np.round(v0.max(0)-v0.min(0), 2), "frames", F[0], F[-1], "peaks", [int(F[i]) for i in pk], "z", np.round(z[:80:3]/np.abs(z).max(), 2).tolist())
    return new, o, F, z, pk
def poses(src, o, f0, f1, N, yaw, span, extra=()):
    """N poses over one wing beat, starting and ending wings-up; plus glide poses at the end"""
    out = []
    for i, f in enumerate(list(np.linspace(f0, f1, N, endpoint=False)) + list(extra)):
        sc.frame_set(int(f), subframe=float(f - int(f))); me = world_mesh([o], f"{src}_{i:02d}", Matrix.Rotation(math.radians(yaw), 4, "Z")); out.append(me)
    lo, hi = bounds(out[N//2 if not extra else -1]); W = max(b[1][0]-b[0][0] for b in map(bounds, out)); s = span / W
    v = np.empty(len(out[0].vertices)*3, np.float32); out[0].vertices.foreach_get("co", v); c = np.median(v.reshape(-1, 3), 0)
    for m in out: m.transform(Matrix.Scale(s, 4) @ Matrix.Translation(-Vector([float(x) for x in c])))
    return out
def recolor(name, src, mode):
    """feather materials from the source texture's light and dark"""
    n = mat(name); im = next(x.image for x in src.node_tree.nodes if x.type == "TEX_IMAGE" and x.image and "ormal" not in x.image.name); uv = n.uv()
    t = n.new("ShaderNodeTexImage", image=im); n.set(t.inputs[0], uv); c = t.outputs[0]; l = n.bw(c)
    if mode == "white": col = n.mix(l, (.42, .41, .39), (.86, .85, .82))
    elif mode == "dark": col = n.ramp(l, [(0, (.006, .006, .008)), (1, (.035, .034, .040))])
    elif mode == "vulture": col = n.ramp(l, [(0, (.012, .009, .007)), (.45, (.055, .036, .022)), (.8, (.20, .14, .09)), (1, (.45, .38, .30))])
    elif mode == "macaw": z = n.noise(n.uv(), 3, 2); col = n.ramp(l, [(0, (.02, .05, .30)), (.4, (.03, .12, .42)), (.55, (.60, .32, .03)), (.75, (.50, .02, .015)), (1, (.55, .03, .02))])
    elif mode == "cockatoo": col = n.mix(l, (.55, .50, .36), (.88, .87, .80))
    n.out(n.mixs(.18, n.bsdf(col, .62, spec=.3), n.shader("BsdfTranslucent", Color=col))); return n.id
def publish(name, meshes, mt=None):
    c = coll("pose_" + name); c.use_fake_user = True
    for i, m in enumerate(meshes):
        m = m.copy(); m.name = f"sh5_{name}_{i:02d}"; 
        if mt: m.materials.clear(); m.materials.append(mt)
        c.objects.link(bpy.data.objects.new(f"sh5_{name}_{i:02d}", m))
    return c
def flock(name, src, n, R, zlo, zhi, seed, speed=9.0, N=12, beat=1.0, glide=.35, scale=1.0, kind="wheel"):
    """closed Lissajous loops over 1800 frames; wings beat, then glide (pose N = glide) in whole beats"""
    r = np.random.default_rng(seed); f = frames(); t = 2*np.pi*(f - 1)/1800; P_ = np.zeros((n, NS, 3)); 
    for i in range(n):
        a, rad = r.uniform(0, 6.28), R*r.uniform(.45, 1); k = max(1, int(round(speed*60/(2*np.pi*rad)))); d = r.choice([-1, 1]) if kind == "wander" else 1
        x = rad*np.cos(d*k*t+a) + .22*rad*np.cos((k+1)*t + r.uniform(0, 6)); y = rad*np.sin(d*k*t+a)*r.uniform(.6, 1) + .2*rad*np.sin((k+2)*t + r.uniform(0, 6))
        z = zlo + (zhi-zlo)*r.random() + (zhi-zlo)*.13*np.sin((k+1)*t + r.uniform(0, 6)); P_[i] = np.stack([x, y, z], 1)
    yaw = heading(P_); w = np.gradient(yaw, axis=1)/(STEP/30); v = np.linalg.norm(np.gradient(P_, axis=1), axis=2)/(STEP/30); roll = np.clip(np.arctan(w*v/9.81), -.8, .8)*-1
    ph = beat*(f[None]-1) + r.integers(0, N, n)[:, None]; cyc = np.floor(ph/N).astype(int); h = np.sin(cyc*12.9898 + np.arange(n)[:, None]*78.233)*43758.5453; h -= np.floor(h); gl = (h < glide)
    c = coll(name, sc.collection); g0 = np.where(gl, N, 0); gn = np.where(gl, 1, N)
    herd("sh5_" + name, src, c, P_, yaw, ph, g0, gn, r.uniform(.88, 1.12, n)*scale, roll=roll); return c
if __name__ == "__main__":
    N = 12
    new, act = load_model(D + "dc42ffc.glb"); o = next(x for x in new if x.name.startswith("Object_7")); gm = poses("gull", o, 15, 51.5, N, -90, 1.0, extra=(130,)); m0 = gm[0].materials[0]; purge(new)
    m0.name = "sh5_gull_mat"; import bird_own as BO; own = {k: BO.poses_own(k) for k in BO.K}   # vulture, condor, eagle and macaw are own models
    S = {"gull": publish("gull", gm), "egret": publish("egret", gm, recolor("sh5_white_feather", m0, "white")), "crow": publish("crow", gm, recolor("sh5_dark_feather", m0, "dark")), "eagle": publish("eagle", own["eagle"]), "condor": publish("condor", own["condor"]),
         "vulture": publish("vulture", own["vulture"]), "macaw": publish("macaw", own["macaw"]), "cockatoo": publish("cockatoo", gm, recolor("sh5_cockatoo_feather", m0, "cockatoo"))}
    flock("FLOCK_GULLS", S["gull"], 28, 85, 8, 42, 1, 9.5, scale=1.15, kind="wander", glide=.45)
    flock("FLOCK_EGRETS", S["egret"], 16, 70, 5, 22, 2, 9, scale=1.4, beat=.8, glide=.12)
    flock("FLOCK_CROWS", S["crow"], 24, 60, 8, 40, 3, 10, scale=1.15, kind="wander", glide=.3)
    flock("FLOCK_VULTURES", S["vulture"], 11, 60, 45, 130, 4, 11, scale=2.3, beat=.55, glide=.93)
    flock("FLOCK_CONDORS", S["condor"], 5, 95, 20, 90, 5, 14, scale=2.9, beat=.45, glide=.96)
    flock("FLOCK_COCKATOOS", S["cockatoo"], 16, 45, 6, 24, 6, 11, scale=1.0, kind="wander", glide=.2)
    flock("FLOCK_MACAWS", S["macaw"], 8, 55, 8, 26, 7, 12, scale=1.05, beat=1.2, glide=.15)
    for im in bpy.data.images: shrink(im, 1024)
    bpy.data.orphans_purge(do_recursive=True)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    print("TRIS", {k: tris(c.objects[0].data) for k, c in S.items()}); ws.save(sys.argv[-1] if sys.argv[-1].endswith(".blend") else "shared/birds.blend")
