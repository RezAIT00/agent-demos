"""NEST_fine: thin dry grasses wound along NEST's own strands. Reads master_C2 (never saved), writes out/nest_fine.blend. Local space of NEST = NEST_ctrl."""
import sys; sys.path.insert(0, r"{{FOLDER}}/seat04")
from s4lib import *
import os, time
from bpy_extras.object_utils import world_to_camera_view
t0 = time.time(); bpy.ops.wm.open_mainfile(filepath=r"{{FOLDER}}/master/master_C2.blend"); s = bpy.context.scene; rng = np.random.default_rng(23)
s.frame_set(620); dg = bpy.context.evaluated_depsgraph_get(); ne = bpy.data.objects["NEST"].evaluated_get(dg); me = ne.data; n = len(me.vertices)
co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); ed = np.empty(len(me.edges) * 2, np.int32); me.edges.foreach_get("vertices", ed); ed = np.sort(ed.reshape(-1, 2), 1)
# strands = runs of consecutive vertices joined by edges; ring size = largest index step inside a strand
reach = np.zeros(n + 1, int); np.add.at(reach, ed[:, 0], 1); np.add.at(reach, ed[:, 1], -1); cut = np.where(np.cumsum(reach)[:-1] == 0)[0] + 1; starts = np.r_[0, cut[:-1]]; step = ed[:, 1] - ed[:, 0]; H = []
sid = np.searchsorted(starts, ed[:, 0], "right") - 1; mx = np.zeros(len(starts), int); np.maximum.at(mx, sid, step)
for a, b, k in zip(starts, cut, mx):
    if k < 3 or k > 7 or (b - a) // k < 6: continue
    m = (b - a) // k; R = co[a:a + m * k].reshape(m, k, 3); c = R.mean(1); L = np.linalg.norm(np.diff(c, axis=0), axis=1).sum(); r = np.linalg.norm(R - c[:, None], axis=2).max(1); H.append((c, r, L))
rr = np.concatenate([h[1] for h in H]); print("NF strands", len(H), "half width mm p10/50/90", (np.quantile(rr, [.1, .5, .9]) * 1e3).round(2), "len mm median", round(float(np.median([h[2] for h in H])) * 1e3))
good = [h for h in H if h[2] > 0.045 and np.hypot(h[0][:, 0], h[0][:, 1]).min() > 0.074 and h[0][:, 2].min() > 0.004]; print("NF hosts", len(good))
# keep-out: voxels of birds and tuft in nest space, and their screen mask
VX = 0.003; occ = set(); W, HH = 480, 270; masks = []
obs = [o for o in bpy.data.objects if o.type == "MESH" and not o.hide_render and any(c.name.startswith(("BIRD_A", "BIRD_B", "TUFT")) for c in o.users_collection)]; print("NF bird meshes", len(obs))
allk = []
for f in list(range(556, 600, 6)) + list(range(600, 674, 4)) + list(range(680, 721, 8)):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); Mi = np.array(bpy.data.objects["NEST_ctrl"].evaluated_get(dg).matrix_world.inverted()); cam = s.camera; mask = np.full((HH, W), np.inf, np.float32); PM = np.array(cam.calc_matrix_camera(dg, x=1920, y=1080) @ cam.matrix_world.inverted())
    for o in obs:
        e = o.evaluated_get(dg); m = e.data; q = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get("co", q); q = q.reshape(-1, 3)
        if not len(q): continue
        M = np.array(e.matrix_world); q = q @ M[:3, :3].T + M[:3, 3]; l = q @ Mi[:3, :3].T + Mi[:3, 3]; near = (np.abs(l[:, 0]) < 0.17) & (np.abs(l[:, 1]) < 0.17) & (l[:, 2] < 0.15); allk.append(np.unique(np.floor(l[near] / VX).astype(np.int32), axis=0))
        h = np.c_[q, np.ones(len(q))] @ PM.T; ok = h[:, 3] > 0.05; x = ((h[ok, 0] / h[ok, 3] * .5 + .5) * W).astype(int); y = ((h[ok, 1] / h[ok, 3] * .5 + .5) * HH).astype(int); i = (x >= 0) & (x < W) & (y >= 0) & (y < HH); np.minimum.at(mask, (y[i], x[i]), h[ok, 3][i])
    masks.append((f, mask, PM @ np.linalg.inv(Mi)))
K = np.unique(np.concatenate(allk), axis=0); D = np.array([(a, b, c) for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1)]); occ = set(map(tuple, (K[:, None] + D).reshape(-1, 3).tolist())); print("NF occupied voxels", len(occ), round(time.time() - t0, 1), "s")
def clear(p):
    if any(k in occ for k in map(tuple, np.floor(p / VX).astype(int).tolist())): return False
    r = np.hypot(p[:, 0], p[:, 1])
    if r.min() < 0.0735 or p[:, 2].max() > 0.112: return False
    hp = np.c_[p, np.ones(len(p))]
    for f, mask, M in masks[::2]:
        h = hp @ M.T; x = ((h[:, 0] / h[:, 3] * .5 + .5) * W).astype(int); y = ((h[:, 1] / h[:, 3] * .5 + .5) * HH).astype(int); i = (x >= 0) & (x < W) & (y >= 0) & (y < HH)
        if (mask[y[i], x[i]] > h[i, 3] ).sum() and (np.isfinite(mask[y[i], x[i]]) & (h[i, 3] < mask[y[i], x[i]])).any(): return False
    return True
PAL = np.array([(0.50, 0.37, 0.19), (0.62, 0.50, 0.30), (0.36, 0.27, 0.15), (0.30, 0.25, 0.185), (0.42, 0.375, 0.30), (0.20, 0.145, 0.085), (0.13, 0.095, 0.06)]); PW = np.array([.22, .15, .19, .17, .12, .10, .05]); PW /= PW.sum()
V = []; F = []; Cc = []; TRI = 0; nw = nl = rej = 0
def add(p, r0, taper):
    global TRI
    m = len(p); T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; a = np.cross(T, [0.31, 0.17, 0.93]); a /= np.linalg.norm(a, axis=1)[:, None] + 1e-9; b = np.cross(T, a); t = np.linspace(0, 1, m); rad = r0 * (0.35 + 0.65 * np.clip(t / 0.12, 0, 1)) * (1 - taper * t ** 2); base = len(V) * 1; o = sum(len(v) for v in V)
    ring = np.stack([p + (a * math.cos(k * 2.0944) + b * math.sin(k * 2.0944)) * rad[:, None] for k in range(3)], 1).reshape(-1, 3); V.append(ring)
    for i in range(m - 1):
        for k in range(3): F.append((o + i * 3 + k, o + i * 3 + (k + 1) % 3, o + i * 3 + 3 + (k + 1) % 3, o + i * 3 + 3 + k))
    TRI += (m - 1) * 6; c = PAL[rng.choice(len(PAL), p=PW)] * rng.uniform(0.78, 1.18); g = c * (1 + 0.22 * np.sin(t * rng.uniform(4, 11) + rng.uniform(0, 6)))[:, None]; Cc.append(np.repeat(g, 3, 0))
def smooth(p, k=2):
    for _ in range(k): p = np.r_[p[:1], (p[:-2] + 2 * p[1:-1] + p[2:]) / 4, p[-1:]]
    return p
wt = np.array([h[2] for h in good]); wt = wt / wt.sum(); tries = 0
while TRI < 143000 and tries < 9000:
    tries += 1; c, r, L = good[rng.choice(len(good), p=wt)]; loose = rng.random() < 0.40; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]
    if rng.random() < 0.5: c = c[::-1]; r = r[::-1]; d = d[-1] - d[::-1]
    want = rng.uniform(0.018, 0.045) if loose else rng.uniform(0.045, 0.13); want = min(want, L * 0.95); s0 = rng.uniform(0, L - want); m = 8 if loose else 13; u = s0 + want * np.linspace(0, 1, m); p = np.stack([np.interp(u, d, c[:, i]) for i in range(3)], 1); hr = np.interp(u, d, r)
    ax = np.hypot(p[:, 0], p[:, 1]); out = np.c_[p[:, :2] / ax[:, None], np.zeros(m)]; up = np.array([0, 0, 1.0]); lift = np.clip((p[:, 2] - 0.055) / 0.03, 0, 1)[:, None]; N = out * (1 - 0.65 * lift) + up * (0.25 + 0.65 * lift); N /= np.linalg.norm(N, axis=1)[:, None]
    T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; B = np.cross(T, N); r0 = rng.uniform(0.00017, 0.00036); ph = rng.uniform(-0.9, 0.9) + np.linspace(0, 1, m) * rng.uniform(-1.6, 1.6); drift = np.linspace(-1, 1, m) * rng.uniform(-0.004, 0.004) + 0.0012 * np.sin(np.linspace(0, 1, m) * rng.uniform(4, 9) + rng.uniform(0, 6))
    p = p + N * ((hr * rng.uniform(0.55, 1.0) + r0) * np.cos(ph))[:, None] + B * (hr * np.sin(ph) + drift)[:, None]
    if loose or rng.random() < 0.35:                      # the end springs free of the wall
        k = 5 if loose else 3; e = p[-1]; Td = T[-1]; ln = rng.uniform(0.007, 0.026) * (1.0 if loose else 0.7); hi = lift[-1, 0]; dirn = Td * rng.uniform(0.5, 1.0) + out[-1] * rng.uniform(0.35, 0.95) + up * (rng.uniform(-0.15, 0.55) if hi > 0.5 else rng.uniform(-0.45, 0.25)) + rng.normal(0, 0.16, 3); q = []; cur = rng.normal(0, 0.22, 3) + np.array([0, 0, -0.10])
        for i in range(k): dirn = dirn / np.linalg.norm(dirn) + cur * 0.5; e = e + dirn / np.linalg.norm(dirn) * ln / k * 1.0; q.append(e)
        p = np.r_[p, q]
    p = smooth(p, 1)
    if not clear(p): rej += 1; continue
    add(p, r0, 0.72 if loose else 0.5); nl += loose; nw += not loose
V = np.concatenate(V); Cc = np.concatenate(Cc); print("NF woven", nw, "loose", nl, "rejected", rej, "tris", TRI, "bbox", V.min(0).round(3), V.max(0).round(3)); PMi = np.array(bpy.data.objects["NEST"].matrix_parent_inverse); print("NF parent inverse identity", np.allclose(PMi, np.eye(4)))
# ---- clean handoff file
sc = rc.reset(); col = rc.collection("NEST_FINE"); me = bpy.data.meshes.new("NEST_fine"); me.from_pydata(V.tolist(), [], F); me.polygons.foreach_set("use_smooth", [True] * len(F)); at = me.attributes.new("S4_straw", "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", np.c_[np.clip(Cc, 0, 1), np.ones(len(Cc))].astype(np.float32).ravel())
m, g = new_mat("S4_straw_fine"); o_ = g.n("ShaderNodeOutputMaterial"); p = g.n("ShaderNodeBsdfPrincipled"); g.set(p.inputs["Base Color"], sh_attr(g, "S4_straw").outputs["Color"]); p.inputs["Roughness"].default_value = 0.62; p.inputs["Specular IOR Level"].default_value = 0.3; g.t.links.new(p.outputs[0], o_.inputs[0]); me.materials.append(m)
ob = bpy.data.objects.new("NEST_fine", me); col.objects.link(ob); ct = bpy.data.objects.new("NEST_ctrl", None); ct["refuge_ext"] = True; ct.location = (0, 0, 0.615); sc.collection.objects.link(ct); ob.parent = ct; ob["refuge_nowire"] = True
for f, h in ((1, True), (529, True), (530, False)): ob.hide_render = h; ob.keyframe_insert("hide_render", frame=f); ob.hide_viewport = h; ob.keyframe_insert("hide_viewport", frame=f)
for fc in rc._fcurves(ob):
    for k in fc.keyframe_points: k.interpolation = "CONSTANT"
out = r"{{FOLDER}}/seat04/out/nest_fine.blend"; tmp = out.replace("nest_fine", "nest_fine_tmp"); bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True); os.replace(tmp, out); print("NF SAVED", round(time.time() - t0, 1), "s")
