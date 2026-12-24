p='core/wet.py'; s=open(p,encoding='utf-8').read()
def r(a,b,c=1):
    global s
    assert s.count(a)>=1,(a[:70]); s=s.replace(a,b)
# time curve from CAM
r('''apply(o, camera=S.scene.camera, slow=S.slow, frames=S.n, scene=S.scene, **kw)''','''apply(o, camera=S.scene.camera, slow=kw.pop("slow", S.slow), clock=kw.pop("clock", _clock(S)), frames=S.n, scene=S.scene, **kw)''')
r('''def wet(S, objs, **k):''','''def _clock(S):
    """real seconds since frame 1, from CAM's time curve (None = use slow)"""
    try:
        import sys; sys.path.insert(0, os.path.join(ROOT, "core")); import cam
        t1 = float(cam.time(S.id, 1)[0]); return lambda f: float(cam.time(S.id, f)[0]) - t1
    except Exception as e: say("no time curve:", repr(e)); return None

def wet(S, objs, **k):''')
r('tag=None, maxd=14.):','tag=None, maxd=14., clock=None):')
r('tr = lambda f: f / 24 / max(slow, 1e-3)','tr = clock or (lambda f: f / 24 / max(slow, 1e-3)); slow = max(1e-3, (F[-1] - F[0]) / 24 / max(1e-9, tr(F[-1]) - tr(F[0])))')
# more views
r('fs = sorted({1, 1 + n // 3, 1 + 2 * n // 3, n})','fs = sorted({1 + round((n - 1) * i / 6) for i in range(7)})')
# groups per triangle, bones for skinned meshes
r('O = np.concatenate([np.full(len(p[0]), i) for i, p in enumerate(parts)])','part = np.concatenate([np.full(len(p[0]), i) for i, p in enumerate(parts)]); O = np.arange(len(T))')
r('''    G_of = np.array(G_of); tl''','''    G_of = np.array(G_of)[part]
    for i, nm in enumerate(names):          # skinned meshes: follow the nearest bone they are weighted to
        o = bpy.data.objects[nm]; md = next((m for m in getattr(o, "modifiers", []) if m.type == 'ARMATURE' and m.object), None)
        if not md: continue
        rig = md.object; bs = [b for b in rig.pose.bones if b.name in o.vertex_groups]; j = np.nonzero(part == i)[0]
        if not bs: continue
        W = rig.matrix_world; c = T[j].mean(1); a = np.array([W @ b.head for b in bs]); e = np.array([W @ b.tail for b in bs]) - a; u = np.clip(((c[:, None] - a) * e).sum(2) / np.maximum((e * e).sum(1), 1e-9), 0, 1); q = np.argmin(((a + u[..., None] * e - c[:, None]) ** 2).sum(2), axis=1)
        for x in np.unique(q):
            D = (rig.name, bs[x].name)
            if D not in gid: gid[D] = len(reps); reps.append(D)
            G_of[j[q == x]] = gid[D]
    tl''')
r('Ko, Oo = K, O;','Ko, Oo = K, O.copy();')
r('''        rep = bpy.data.objects[reps[g]]; ob.parent''','''        if isinstance(reps[g], tuple):
            rig = bpy.data.objects[reps[g][0]]; b = rig.pose.bones[reps[g][1]]; ob.parent = rig; ob.parent_type = 'BONE'; ob.parent_bone = b.name
            ob.matrix_parent_inverse = (rig.matrix_world @ b.matrix @ Matrix.Translation((0, b.length, 0))).inverted(); return
        rep = bpy.data.objects[reps[g]]; ob.parent''')
# looks
r('ok &= r > mm * .75','ok &= r > mm * 1.0')
r('oy = oy + upy * .55; ox = ox * (1 - .30 * sstep(0, 1.5, upy))','oy = oy + upy * .32; ox = ox * (1 - .16 * sstep(0, 1.3, upy))')
r('oy = oy + upy ** 1.5 * rng.uniform(1.3, 2.6); ox = ox * (1 - .72 * sstep(0, .95, upy))','oy = oy + upy ** 1.4 * rng.uniform(.9, 2.4); ox = ox * (1 - .55 * sstep(0, .95, upy))')
r('amp = dict(round=.03, wob=.10, merge=.06, pear=.05, tail=.05)[kind]','amp = dict(round=.035, wob=.13, merge=.09, pear=.08, tail=.08)[kind]')
r('np.where(sagp > 1.0, 4, np.where(sagp > .5, 3, np.where(rng.random(len(r)) < .22, 2, np.where(rng.random(len(r)) < .45, 1, 0))))','np.where(sagp > 1.9, 4, np.where(sagp > .85, 3, np.where(rng.random(len(r)) < .3 + .25 * (r > .0009), 2, np.where(rng.random(len(r)) < .55, 1, 0))))')
r('wmm = float(np.clip(near * 1000 * 5, .8, 2.6)) * 1e-3','wmm = float(np.clip(near * 1000 * 9, 1.5, 4.0)) * 1e-3')
r('vw / (.018 * max(.018, wmm * 12))','vw / (.022 * max(.03, wmm * 14))')
r('body = .42 + .5 * nz','body = .5 + .45 * nz'); r('(.35 + .35 * nz + 1.15 * bulb)','(.5 + .3 * nz + 1.0 * bulb)')
r('rng.uniform(.012, .07) * (wmm / .0015)','rng.uniform(.015, .07) * (wmm / .002)')
open(p,'w',encoding='utf-8').write(s)
