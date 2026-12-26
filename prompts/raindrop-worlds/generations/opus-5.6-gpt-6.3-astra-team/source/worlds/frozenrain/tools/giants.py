"""flying drops that cover a large part of the picture for only one or two frames (they read as a broken frame).
blender -b x.blend --python giants.py -- a b [write]     coverage = rays of a 36x45 grid that hit the drop; 'write' adds them to fr_flyby.py, the build then leaves them out"""
import bpy, sys, os, json, numpy as np
sys.path.insert(0, r"{{FOLDER}}\shared"); import ramgate; ramgate.enter(heavy=False)
av = sys.argv[sys.argv.index("--")+1:]; a, b = int(av[0]), int(av[1]); s = bpy.context.scene; W = r"{{FOLDER}}\worlds\frozenrain"
NAMES = [n for n in ("FR_near", "FR_rush", "FR_rush_big", "FR_shell") if n in bpy.data.objects]
for g in bpy.data.node_groups:          # no deletion while measuring, so the numbers stay the numbers of the drops
    for n in g.nodes:
        if n.type == "DELETE_GEOMETRY":
            for l in list(n.inputs["Selection"].links): g.links.remove(l)
            n.inputs["Selection"].default_value = False
libs = {o.name for c in bpy.data.collections if c.name.endswith("_lib") for o in c.all_objects}
for o in s.objects:
    if o.name not in NAMES and o.name not in libs and o.type != "CAMERA": o.hide_viewport = True
gx, gy = np.meshgrid(np.linspace(-1, 1, 37)[:-1]+1/36, np.linspace(-1, 1, 46)[:-1]+1/45); hit = {}
def slow(o, dg):
    out = {}
    for it in dg.object_instances:
        if it.is_instance and it.parent and it.parent.original.name == o.name: out[it.persistent_id[0]] = np.array(it.matrix_world)
    v = np.zeros((max(out)+1 if out else 0, 4, 4))
    for i, m in out.items(): v[i] = m
    return v
FAST = [True]
import time; T0 = time.time()
def inst(o, dg):
    if FAST[0]:
        try:
            geo = o.evaluated_get(dg).evaluated_geometry(); pc = geo.instances_pointcloud()          # keep geo alive while reading
            if pc is None or not len(pc.points): return np.zeros((0, 4, 4))
            at = pc.attributes["instance_transform"].data; v = np.empty(len(at)*16, np.float32); at.foreach_get("value", v); v = v.reshape(-1, 4, 4).astype(float).copy(); del at, pc, geo
            if np.abs(v[:, 3, :3]).max() > 1e-6 and np.abs(v[:, :3, 3]).max() < 1e-6: v = v.transpose(0, 2, 1)
            return np.array(o.matrix_world)[None]@v
        except Exception as e: print("GIANTS fast way failed (%s), reading one by one" % e); FAST[0] = False
    return slow(o, dg)
def check(o, dg):
    """the fast numbers must be the same as Blender's own list"""
    A = inst(o, dg); B = slow(o, dg); n = min(len(A), len(B)); print("GIANTS check %s: %d / %d instances, largest difference %.5f" % (o.name, len(A), len(B), np.abs(A[:n]-B[:n]).max() if n else -1))
for f in range(a, b+1):
    s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); cam = s.camera; Mw = np.array(cam.matrix_world); C = Mw[:3, 3]; k = 18./cam.data.lens; D = np.stack([gx.ravel()*k*.8, gy.ravel()*k, -np.ones(gx.size)], 1)@Mw[:3, :3].T
    for n in NAMES:
        o = bpy.data.objects[n]
        if o.hide_render: continue
        if f == max(a, 1186): check(o, dg)
        M4 = inst(o, dg)
        if not len(M4): continue
        c = M4[:, :3, 3]; A = M4[:, :3, :3]; L = np.linalg.norm(A, axis=1); r = np.sort(L, 1)[:, 0]; z = A[:, :, 2]; q = C-c; u = np.clip((q*z).sum(1)/np.maximum((z*z).sum(1), 1e-12), -1, 1); d = np.linalg.norm(q-u[:, None]*z, axis=1)
        for i in np.nonzero((r > 1e-4) & (r > .035*d) & (c[:, 2] > 0))[0]:
            try: I = np.linalg.inv(A[i])
            except np.linalg.LinAlgError: continue
            p = I@(C-c[i]); e = D@I.T; qa = (e*e).sum(1); qb = e@p; qc = p@p-1; di = qb*qb-qa*qc; far = (-qb+np.sqrt(np.maximum(di, 0)))/qa; cov = float(((di > 0) & (far > 0)).mean())
            if cov > .004: hit.setdefault((n, int(i)), {})[f] = cov
print('GIANTS measured in %.0f s' % (time.time()-T0))
bad = []
for key, h in hit.items():
    m = max(h.values()); dw = sum(v > .3*m for v in h.values()); fm = max(h, key=h.get)
    if (m > .035 and dw < 3) or (m > .15 and dw < 4): bad.append((m, dw, fm, key))
bad.sort(reverse=True); print("GIANTS %d-%d: %d drops over 0.4 %% measured, %d out of them huge for too short" % (a, b, len(hit), len(bad)))
for m, dw, fm, key in bad[:40]: print("GIANT f%d %s #%d covers %.0f%% of the picture, %d frame(s)" % (fm, key[0], key[1], 100*m, dw))
top = sorted(((max(h.values()), sum(v > .3*max(h.values()) for v in h.values()), max(h, key=h.get), k) for k, h in hit.items()), reverse=True)[:14]; print("GIANTS biggest of all:", [(t[2], t[3][0][3:], "%.0f%%" % (100*t[0]), t[1]) for t in top])
if "write" in av:
    p = W+r"\fr_flyby.py"; old = {}
    if os.path.exists(p): exec(open(p).read(), old)
    out = {k: list(v) for k, v in old.get("OUT", {}).items()}
    for *_, (n, i) in bad: out.setdefault(n, []); out[n] = sorted(set(out[n]) | {i})
    open(p, "w").write('"""drops that would fill the picture for one or two frames only, found by tools/giants.py: the build gives them size 0"""\nOUT = %r\n' % out); print("GIANTS written", {k: len(v) for k, v in out.items()})
