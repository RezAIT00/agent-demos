"""S04 THE DRAW. Owner: HANDS. Local macro set at the scabbard mouth (layout numbers in work/HANDS/s04lay.py)."""
import sys, os; sys.path.insert(0, 'core'); sys.path.insert(0, 'work/HANDS')
from common import *
import numpy as np, s04lay as Y

def fc_linear(o, S): pass
def build(S):
    sc = S.scene; N = S.n; rng = np.random.RandomState(4)
    if S.opt.get('env', 1): S.env(only=['COURT_WATERS', 'COURT_GATE', 'COURT_TORO', 'COURT_MARKERS', 'BACKDROP_SKY', 'BACKDROP_LAMPS'])
    # ---------------------------------------------------------------- set
    rig = bpy.data.objects.new('S04_RIG', None); sc.collection.objects.link(rig); rig.matrix_world = Matrix([[*Y.M[i], Y.T0[i]] for i in range(3)] + [[0, 0, 0, 1]])
    piv = bpy.data.objects.new('S04_SWORD', None); sc.collection.objects.link(piv); piv.parent = rig; piv.location = (0, 3.9555, 0)
    def hang(objs, par, inv=None):
        ins = set(objs)
        for o in ins:
            if o.parent not in ins: o.parent = par; o.matrix_parent_inverse = inv or Matrix()
    kat = S.katana('A'); saya = S.katana('A', 'SAYA'); hands = S.append('publish/HANDS.blend', 'HANDS_A')
    left = [o for o in hands.all_objects if o.get('hand') == 'SAYA_L']; right = [o for o in hands.all_objects if o.get('hand') == 'R']
    for o in [o for o in hands.all_objects if o.get('hand') == 'L']: bpy.data.objects.remove(o)
    back = Matrix.Translation((0, -3.9555, 0)); hang(saya.all_objects, rig); hang(left, rig); hang(kat.all_objects, piv, back); hang(right, piv, back)
    for o in left:
        for m in o.modifiers:
            if m.type == 'SUBSURF': m.render_levels = 2
    # draw: rotation about the centre of the blade's curve; a breath of rattle when the collar pops
    fs = range(-1, N + 3)
    for f in fs:
        piv.rotation_euler = (float(Y.sword_angle(f)), 0, 0); piv.keyframe_insert('rotation_euler', index=0, frame=f)
        for o in (*left, *right): setkeys(o, f)
    gm = bpy.data.materials.get('HANDS_glove_A'); pn = gm and gm.node_tree.nodes.get('PRESS')
    if pn:
        for f in fs: pn.outputs[0].default_value = float(.85 * Y.squash(f)); pn.outputs[0].keyframe_insert('default_value', frame=f)
    # ---------------------------------------------------------------- left forearm sleeve, stiff copy laid along the forearm
    J = json.load(open(P('core/joints.json'))); G = json.load(open(P('core/grip.json')))['SAYA_L']
    sl = S.append('publish/SLEEVES.blend', 'SLEEVES_A')
    if sl:
        keep = [o for o in sl.all_objects if o.name.split('.')[-1].startswith('L') and any(t in o.name for t in ('splints', 'cloth', 'lacing', 'seam', 'mail', 'links', 'stitch', 'elbow'))]
        for o in list(sl.all_objects):
            if o not in keep: bpy.data.objects.remove(o)
        a, b = Vector(J['forearm.L'][0]), Vector(J['forearm.L'][1]); d0 = (b - a).normalized(); d1 = Vector(G['forearm_dir']).normalized()
        def fr(z, x): z = z.normalized(); x = (x - z * x.dot(z)).normalized(); return Matrix((x, z.cross(x), z)).transposed()
        D = Vector(np.load(P('work/HANDS/glove.npz'))['SAYA_L_Rm'][0] @ np.array([0, -1., 0]) * np.array([1, 1, -1.]))
        Rm = fr(d1, D) @ fr(d0, Vector((1, -.35, .2))).transposed(); X = Matrix.Translation(Vector(G['wrist'])) @ Rm.to_4x4() @ Matrix.Translation(-b)
        hang(keep, rig, X)
        for o in keep:
            for m in list(o.modifiers):
                if m.type == 'ARMATURE': o.modifiers.remove(m)
    # ---------------------------------------------------------------- camera
    cd = bpy.data.cameras.new('CAM_S04'); cam = bpy.data.objects.new('CAM_S04', cd); sc.collection.objects.link(cam); sc.camera = S.cam = cam
    cd.sensor_width = 36; cd.clip_start = .01; cd.clip_end = 500; cd.dof.use_dof = True; cd.dof.aperture_fstop = 7.1; cd.dof.aperture_blades = 9; cam.rotation_mode = 'QUATERNION'; last = None
    for f in fs:
        L, T, lens = Y.cam(f); u = max(f - 10, 0); sh = np.exp(-u / 5) * .00028 * min(u, 1); L = L + sh * np.array([np.sin(u * .95), 0, np.sin(u * .95 + .6)])
        q = (Vector(T) - Vector(L)).to_track_quat('-Z', 'Y'); q = -q if last and last.dot(q) < 0 else q; last = q
        cam.location = L; cam.rotation_quaternion = q; cd.lens = lens; ax = np.array(q @ Vector((0, 0, -1)))
        thumb = Y.w([-.014, -.036, .012]); steel = Y.w([-.004, 0, -.018]); k = Y.sst(17, 33, f); foc = float(((thumb * (1 - k) + steel * k) - L) @ ax)
        cd.dof.focus_distance = foc
        for idb, p in ((cam, 'location'), (cam, 'rotation_quaternion'), (cd, 'lens'), (cd.dof, 'focus_distance')): (idb if idb is not cd.dof else cd).keyframe_insert(p if idb is not cd.dof else 'dof.focus_distance', frame=f)
    sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = S.shutter
    # ---------------------------------------------------------------- water that moves
    dt = .004; g = np.array([0, 0, -9.81]); draw = -Y.M[:, 2]; import wet as WET
    wm = WET.water_mat(); pro = []
    for i in range(3):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=1); o = bpy.context.object; o.name = f'S04_dropmesh{i}'; me = o.data
        for v in me.vertices: v.co *= 1 + .07 * math.sin(v.co.x * 2.1 + i) * math.cos(v.co.y * 1.7 + i * 2)
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.clear(); me.materials.append(wm); pro.append(me); bpy.data.objects.remove(o)
    dc = coll('S04_DROPS')
    def drop(p, v, r, f0, sit=None, life=60):
        """ballistic drop, born at frame f0 at world p (metres, m/s); sits until then"""
        o = bpy.data.objects.new('S04_drop', pro[rng.randint(3)]); dc.objects.link(o); o['wet'] = 'none'; ph = rng.rand() * 6.28; w0 = 2 * math.pi / max(4., (r * 1e3) ** 1.5 * 9); e = rng.uniform(-3, 3, 3); amp = rng.uniform(.10, .30)
        for f in range(max(-1, int(f0) - 1), min(N + 3, int(f0) + life)):
            t = max(0., f - f0) * dt; q = np.asarray(p) + np.asarray(v) * t + g * t * t / 2; a = amp * math.exp(-t * 14) * math.cos(ph + w0 * (f - f0)) if f > f0 else amp * .4
            o.location = q; o.scale = (r * (1 + a), r * (1 + a * .4), r * (1 - a)) if f >= f0 - .5 else (0, 0, 0); o.rotation_euler = e
            o.keyframe_insert('location', frame=f); o.keyframe_insert('scale', frame=f)
        return o
    # beads shaken off the guard and the thumb by the pop
    for i in range(int(S.opt.get('beads', 80))):
        if i % 4: th = rng.uniform(0, 2 * np.pi); p = np.array([.0392 * np.cos(th), .0392 * np.sin(th), rng.uniform(-.0025, .0025) - .005]); n = np.array([np.cos(th), np.sin(th), 0])
        else: p = np.array([rng.uniform(-.014, .014), rng.uniform(-.022, .02), rng.uniform(-.004, .004)]); n = nzv(p * [1, 1, 0])
        f0 = 11 + rng.rand() * 2.2; v = Y.M @ n * rng.uniform(.10, .55) + draw * rng.uniform(.15, .85) + rng.normal(0, .10, 3) + [0, 0, rng.uniform(0, .35)]
        drop(Y.w(p) + Y.M @ n * .0008, v, 10 ** rng.uniform(-.72, .02) * 1e-3, f0)
    # blade flat (DIRECTOR 10:59: no crown, no film; clean steel and two sliding drops, see S.wet block)
    fh = 44; hit = Y.w([-.0037, .001, -.021]); nrm_ = -Y.M[:, 0]; fall = np.array([.25, .10, -2.6]); down = nzv(g - nrm_ * (g @ nrm_))
    # ---------------------------------------------------------------- surroundings
    if S.opt.get('rain', 1): S.rain(clear=.30, avoid=[(tuple(Y.T0), .10)], splash=None, density=float(S.opt.get('rain', 1)))
    for o in right:                                                        # the gilt boss bottom right pulls the eye: lacquer it over
        dark = next((s.material for s in o.material_slots if s.material and 'lacquer' in s.material.name.lower()), None)
        for s in o.material_slots:
            if dark and s.material and 'gold' in s.material.name.lower(): s.material = dark
    prune(S, fs, [*kat.all_objects, *saya.all_objects, *left, *right, *(sl.all_objects if sl else [])])
    alive = set(bpy.data.objects); K_ = [o for o in kat.all_objects if o in alive]; L_ = [o for o in hands.all_objects if o in alive]; Y_ = [o for o in saya.all_objects if o in alive]
    collar = [o for o in K_ if 'HABAKI' in o.name.upper()]
    steel_ = [o for o in K_ if any(w in o.name.upper() for w in ('BLADE', 'HABAKI'))]
    if S.opt.get('wet', 1):
        S.wet(steel_, bead_mm=(.9, 3.0), density=.02, film=.15, rivulets=0, drips=0)
        S.wet([o for o in (*Y_, *K_) if o not in steel_], bead_mm=(.5, 3.2), density=.9)
        for h in ('SAYA_L', 'R'): S.wet([o for o in L_ if o.get('hand') == h], bead_mm=(1.0, 3.4), density=.40, film=.40, rivulets=0, drips=0)      # beads only: they follow the fingers, see follow()
    fin0 = getattr(S, 'finish', None)
    def finish():                                                            # leather drinks water: the film on it is satin, never a mirror (LOOK 10:24)
        if fin0: fin0()
        for m in {s.material for o in L_ for s in o.material_slots if s.material and 'glove' in s.material.name}:
            t = m.node_tree
            for n in [n for n in t.nodes if n.type == 'BSDF_PRINCIPLED']:
                i = n.inputs['Coat Roughness']; q = t.nodes.new('ShaderNodeMath'); q.operation = 'MAXIMUM'; q.inputs[1].default_value = float(S.opt.get('satin', .36))
                if i.is_linked: t.links.new(i.links[0].from_socket, q.inputs[0])
                t.links.new(q.outputs[0], i)
        for o in collar: gold(o)
        follow(sc, 'S04_2', [o for o in L_ if o.get('hand') == 'SAYA_L'], fs); follow(sc, 'S04_3', [o for o in L_ if o.get('hand') == 'R'], fs)
    S.finish = finish
    import wet as WETM
    bl = next(o for o in steel_ if 'BLADE' in o.name.upper())
    if S.opt.get('slide', 0):
        WETM.hero(S, [bl], tuple(Y.w([-.0037, -.0015, -.047])), 45, 56, mm=1.9, parent=bl, way_mm=4)
    S.look(c=tuple(Y.T0), at=None, r=.24, exposure=.78)
    glove_light(S, L_)
    # the line of light: a narrow strip placed by mirror law, so its reflection sits at a chosen point of the flat and outruns the steel
    n = Vector(nrm_).normalized(); D = 1.1; drw = Vector(draw)
    st = S.area('S04_STRIP', (0, 0, 2), tuple(Y.T0), .024, float(S.opt.get('strip', 30)), (.78, .88, 1), size_y=.9); st.visible_camera = False
    rc = bpy.data.collections.new('S04_STRIP_ONLY')                   # the strip lights the sword only, not the leather
    for o in (*[o for o in steel_ if o not in collar], *dc.objects): rc.objects.link(o)               # water too, or its film would black out the line
    st.light_linking.receiver_collection = rc
    st.rotation_mode = 'QUATERNION'; lastq = None
    for f in fs:
        zq = float(np.interp(f, [24, 32, 36, 40, 44, 48, 52, 57], [.024, .002, -.006, -.018, -.033, -.050, -.070, -.098])); q = Vector(Y.w([-.0037, 0, zq])); v = (q - Vector(Y.cam(f)[0])).normalized(); r = v - 2 * v.dot(n) * n
        side = (drw - r * drw.dot(r)).normalized(); R3 = Matrix((side, r.cross(side), r)).transposed(); qt = R3.to_quaternion(); qt = -qt if lastq and lastq.dot(qt) < 0 else qt; lastq = qt
        st.location = q + r * D; st.rotation_quaternion = qt; st.keyframe_insert('location', frame=f); st.keyframe_insert('rotation_quaternion', frame=f)
    # the gold collar gets the same lamps, about 1.5 stops down (DIRECTOR 11:23)
    g_ = float(S.opt.get('collar', .35)); glove_light(S, collar, dict(KEY=g_, KICK_L=g_, KICK_R=g_, TOP=g_, SILK=g_, BOUNCE=.7, WARMKICK=1.5), 'S04H_')
    s2 = st.copy(); s2.data = st.data.copy(); s2.name = 'S04H_STRIP'; sc.collection.objects.link(s2); s2.data.energy *= float(S.opt.get('cstrip', .06)); s2.light_linking.receiver_collection = bpy.data.collections['S04H_ONLY']
    # two small hard lamps from behind, for the flying water only: rims and glints
    wc = bpy.data.collections.new('S04_WATER_ONLY')
    for o in dc.objects: wc.objects.link(o)
    c = Vector(Y.w([0, 0, -.03])); vw = (c - Vector(Y.cam(46)[0])).normalized(); rt = vw.cross(Vector((0, 0, 1))).normalized(); wl = float(S.opt.get('wlight', 5))
    for nm, d, w in (('S04_WL', -rt * .55 + Vector((0, 0, .45)) + vw * .35, 1.), ('S04_WR', rt * .6 + Vector((0, 0, .25)) + vw * .2, .6)):
        l = S.area(nm, tuple(c + d), tuple(c), .05, wl * w, (.8, .9, 1), size_y=.22); l.visible_camera = False; l.light_linking.receiver_collection = wc

def nzv(a): a = np.asarray(a, float); return a / (np.linalg.norm(a) + 1e-12)
def pose(f):
    """value of every hand shape key at frame f"""
    k = float(Y.push(f)); j = float(np.interp(k, [0, .0018, .0036, .0055], [0, 1, 2, 3])) if k >= 0 else k / .0018
    return {**{f'push{i}': (max(0., 1 - abs(j - i)) if j >= 0 else (j if i == 1 else 0.)) for i in (1, 2, 3)}, 'squash': float(Y.squash(f)), 'open2': float(Y.grab(f))}
def setkeys(o, f):
    if not o.data.shape_keys: return
    kb = o.data.shape_keys.key_blocks
    for n, v in pose(f).items():
        if n in kb: kb[n].value = v; kb[n].keyframe_insert('value', frame=f)

def gold(o):
    """real gold on the collar: deep colour, brushed lengthwise, uneven roughness, no water varnish"""
    for s in [s for s in o.material_slots if s.material]:
        m = s.material.copy(); m.name = 'S04_GOLD'; s.link = 'OBJECT'; s.material = m; t = m.node_tree; N, L = t.nodes.new, t.links.new
        tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (2600, 2600, 90); L(tc.outputs['Object'], mp.inputs[0])
        br = N('ShaderNodeTexNoise'); br.inputs['Scale'].default_value = 1; br.inputs['Detail'].default_value = 3; L(mp.outputs[0], br.inputs['Vector'])
        bl = N('ShaderNodeTexNoise'); bl.inputs['Scale'].default_value = 210; bl.inputs['Detail'].default_value = 4; L(tc.outputs['Object'], bl.inputs['Vector'])
        def rng(src, a, b, c, d): r = N('ShaderNodeMapRange'); L(src, r.inputs[0]); [setattr(r.inputs[i + 1], 'default_value', v) for i, v in enumerate((a, b, c, d))]; return r.outputs[0]
        ad = N('ShaderNodeMath'); ad.operation = 'ADD'; L(rng(bl.outputs[0], .3, .7, .20, .42), ad.inputs[0]); L(rng(br.outputs[0], .3, .7, -.05, .10), ad.inputs[1])
        cm = N('ShaderNodeVectorMath'); cm.operation = 'SCALE'; cm.inputs[0].default_value = (.80, .42, .09); L(rng(bl.outputs[0], .3, .7, 1.05, .72), cm.inputs['Scale'])
        for n in [n for n in t.nodes if n.type == 'BSDF_PRINCIPLED']:
            for a in ('Metallic', 'Coat Weight'):
                for l in list(n.inputs[a].links): t.links.remove(l)
            n.inputs['Metallic'].default_value = 1; n.inputs['Coat Weight'].default_value = 0
            b = N('ShaderNodeBump'); b.inputs['Strength'].default_value = .35; b.inputs['Distance'].default_value = .00004; L(br.outputs[0], b.inputs['Height'])
            if n.inputs['Normal'].is_linked: L(n.inputs['Normal'].links[0].from_socket, b.inputs['Normal'])
            L(cm.outputs[0], n.inputs['Base Color']); L(ad.outputs[0], n.inputs['Roughness']); L(b.outputs[0], n.inputs['Normal']); print('GOLD', o.name)

def nearest(P, q):
    from mathutils.kdtree import KDTree
    t = KDTree(len(P))
    for i, a in enumerate(P.tolist()): t.insert(a, i)
    t.balance(); r = [t.find(a) for a in q.tolist()]; return np.array([a[2] for a in r]), np.array([a[1] for a in r])

def follow(sc, tag, src, fs):
    """WET treats the hand as rigid: give its beads the same shape keys, every bead moving as one with the spot it sits on"""
    src = [o for o in src if o.data.shape_keys]; names = [n for n in pose(1) if any(n in o.data.shape_keys.key_blocks for o in src)]; B, D = [], {n: [] for n in names}
    def co(kb, c): a = np.empty(c * 3, 'f'); kb.data.foreach_get('co', a); return a.reshape(-1, 3).astype(float)
    for o in src:
        kb = o.data.shape_keys.key_blocks; c = len(o.data.vertices); b = co(kb[0], c); B.append(b)
        for n in names: D[n].append(co(kb[n], c) - b if n in kb else np.zeros_like(b))
    B = np.concatenate(B); D = {n: np.concatenate(d) for n, d in D.items()}
    for w in [o for o in bpy.data.objects if o.name.startswith(f'WET_beads_{tag}_')]:
        me = w.data; c = len(me.vertices); v = np.empty(c * 3, 'f'); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3).astype(float); X = np.array(w.matrix_parent_inverse); R = X[:3, :3]; q = v @ R.T + X[:3, 3]
        e = np.empty(len(me.edges) * 2, 'i'); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); lab = np.arange(c)
        while True:                                                          # one label per bead
            old = lab.copy(); m_ = np.minimum(lab[e[:, 0]], lab[e[:, 1]]); np.minimum.at(lab, e[:, 0], m_); np.minimum.at(lab, e[:, 1], m_); lab = lab[lab]
            if (lab == old).all(): break
        lab = np.unique(lab, return_inverse=True)[1]; nc = lab.max() + 1; cnt = np.bincount(lab); ctr = np.stack([np.bincount(lab, q[:, i]) / cnt for i in range(3)], 1)
        best = None
        for f in sorted({1, fs[0], sc.frame_end // 2, sc.frame_end // 2 + 1, sc.frame_end}):                       # which pose were they laid on?
            p0 = pose(f); P0 = B + sum(p0[n] * D[n] for n in names); d, i = nearest(P0, ctr); m = float(np.percentile(d, 90))
            if best is None or m < best[0] - 1e-6: best = (m, f, i)
        m, f0, i = best; p0 = pose(f0); back = np.linalg.inv(R); w.shape_key_add(name='Basis'); base = q - sum(p0[n] * D[n][i] for n in names)[lab]
        w.data.shape_keys.key_blocks[0].data.foreach_set('co', ((base - X[:3, 3]) @ back.T).astype('f').ravel()); me.vertices.foreach_set('co', ((base - X[:3, 3]) @ back.T).astype('f').ravel())
        for n in names: k = w.shape_key_add(name=n); k.slider_min = -1.5; k.value = 0.; k.data.foreach_set('co', ((base + D[n][i][lab] - X[:3, 3]) @ back.T).astype('f').ravel())
        for f in fs: setkeys(w, f)
        print(f'FOLLOW {w.name}: {nc} beads, laid on the pose of frame {f0}, 90% within {m * 1e3:.2f} mm')

def prune(S, fs, objs):
    """delete what no frame of the shot can see (own props only)"""
    sc = S.scene; seen = set(); cur = sc.frame_current; asp = sc.render.resolution_y / sc.render.resolution_x; mesh = [o for o in objs if o.type == 'MESH']
    for f in (1, 10, 20, 30, 40, 50, 60, S.n):
        sc.frame_set(f); cam = S.cam; I = cam.matrix_world.inverted(); tx = 18. / cam.data.lens * 1.12; ty = tx * asp
        for o in mesh:
            if o in seen: continue
            q = np.array([(I @ o.matrix_world @ Vector(c))[:] for c in o.bound_box]); d = np.maximum(-q[:, 2], 1e-3)
            if (q[:, 2] > 0).all(): continue
            if (q[:, 0] > tx * d).all() or (q[:, 0] < -tx * d).all() or (q[:, 1] > ty * d).all() or (q[:, 1] < -ty * d).all(): continue
            seen.add(o)
    sc.frame_set(cur); gone = [o for o in mesh if o not in seen]; print('PRUNE', len(gone), 'of', len(mesh), sorted(o.name for o in gone)[:30])
    for o in gone: bpy.data.objects.remove(o)

def glove_light(S, gloves, k=None, tag='S04G_'):
    """same lamps, other strengths on the leather: soft back light, almost no frontal silk, strong lantern kick"""
    k = k or dict(KEY=.16, KICK_L=.30, KICK_R=.35, TOP=.25, SILK=.35, BOUNCE=2.2, WARMKICK=11.)
    only = bpy.data.collections.new('S04_GLOVES' if tag == 'S04G_' else tag + 'ONLY'); no = {}
    for o in gloves: only.objects.link(o)
    for o in [o for o in bpy.data.objects if o.type == 'LIGHT' and o.name.split('.')[0].replace('LOOK_', '') in k]:
        n = o.name.split('.')[0].replace('LOOK_', ''); old = o.light_linking.receiver_collection; key = old.name if old else ''
        if key not in no:
            c = no[key] = bpy.data.collections.new('S04_NOT_GLOVE')
            for q in (old.objects if old else []): c.objects.link(q)
            for q in gloves:
                if q.name not in c.objects: c.objects.link(q)
            for q in c.collection_objects: q.light_linking.link_state = 'EXCLUDE'
        d = o.copy(); d.data = o.data.copy(); d.name = tag + n; o.users_collection[0].objects.link(d); d.data.energy *= k[n]; d.light_linking.receiver_collection = only; o.light_linking.receiver_collection = no[key]
