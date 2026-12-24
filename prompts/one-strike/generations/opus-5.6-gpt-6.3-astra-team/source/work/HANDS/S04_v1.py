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
        j = float(np.interp(Y.push(f), [0, .0018, .0036, .0055], [0, 1, 2, 3]))
        for o in left:
            if o.data.shape_keys:
                for i in (1, 2, 3): kb = o.data.shape_keys.key_blocks[f'push{i}']; kb.value = max(0., 1 - abs(j - i)); kb.keyframe_insert('value', frame=f)
    gm = bpy.data.materials.get('HANDS_glove_A'); pn = gm and gm.node_tree.nodes.get('PRESS')
    if pn:
        for f in fs: pn.outputs[0].default_value = float(Y.sst(1, 8, f) * (1 - .85 * Y.sst(10, 15, f))); pn.outputs[0].keyframe_insert('default_value', frame=f)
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
        L, T, lens = Y.cam(f); sh = np.exp(-max(f - 10.5, 0) / 4) * (f > 10) * .00035; L = L + sh * np.array([np.sin(f * 2.1), 0, np.sin(f * 2.9 + 1)])
        q = (Vector(T) - Vector(L)).to_track_quat('-Z', 'Y'); q = -q if last and last.dot(q) < 0 else q; last = q
        cam.location = L; cam.rotation_quaternion = q; cd.lens = lens; ax = np.array(q @ Vector((0, 0, -1)))
        thumb = Y.w([-.014, -.036, .012]); steel = Y.w([-.004, 0, -.008]); k = Y.sst(17, 33, f); foc = float(((thumb * (1 - k) + steel * k) - L) @ ax)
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
        f0 = 10.6 + rng.rand() * 2.4; v = Y.M @ n * rng.uniform(.10, .55) + draw * rng.uniform(.15, .85) + rng.normal(0, .10, 3) + [0, 0, rng.uniform(0, .35)]
        drop(Y.w(p) + Y.M @ n * .0008, v, 10 ** rng.uniform(-.72, .02) * 1e-3, f0)
    # the big drop bursts on the flat of the blade
    fh = 44; hit = Y.w([-.0040, .001, -.040]); nrm_ = -Y.M[:, 0]; fall = np.array([.25, .10, -2.6])
    big = bpy.data.objects.new('S04_big', pro[1]); dc.objects.link(big); big['wet'] = 'none'
    for f in range(20, fh + 4):
        t = (f - fh) * dt; q = hit + nrm_ * .0022 + fall * min(t, 0) ; s = .0025; k = 1. if f <= fh else 0.
        big.location = q; big.scale = (s * k * 1.05, s * k * 1.05, s * k * .94); big.keyframe_insert('location', frame=f); big.keyframe_insert('scale', frame=f)
    burst(S, hit, nrm_, -Y.M[:, 1], draw, fh, wm, dc)
    tb = nzv(np.cross(nrm_, draw))
    for i in range(110):
        a = rng.uniform(0, 2 * np.pi); e = np.cos(a) * draw + np.sin(a) * tb; el = rng.uniform(.35, 1.1); sp = rng.uniform(.35, 1.7) * (1.2 if rng.rand() < .3 else .8); f0 = fh + rng.uniform(.4, 7)
        drop(hit + e * rng.uniform(.003, .012) + nrm_ * rng.uniform(.001, .008), (e * np.cos(el) + nrm_ * np.sin(el)) * sp, 10 ** rng.uniform(-.95, -.18) * 1e-3, f0, life=40)
    # ---------------------------------------------------------------- surroundings
    S.rain(clear=.30, avoid=[(tuple(Y.T0), .10)], splash=None, density=float(S.opt.get('rain', 1)))
    if S.opt.get('wet', 1): S.wet([o for o in (*saya.all_objects, *kat.all_objects, *left, *right)], bead_mm=(.35, 3.2), density=1.2)
    S.look(c=tuple(Y.T0 + [0, 0, 0]), at=None, r=.24)
    # the line of light: a narrow strip whose reflection runs along the polished flat
    n = Vector(nrm_); L, T, _ = Y.cam(38); v = (Vector(Y.w([0, 0, -.03])) - Vector(L)).normalized(); r = v - 2 * v.dot(n) * n; c = Vector(Y.w([0, 0, -.03])); D = 1.1
    st = S.area('S04_STRIP', c + r * D, c, .035, float(S.opt.get('strip', 34)), (.78, .88, 1), size_y=1.3); st.visible_camera = False
    rc = bpy.data.collections.new('S04_STRIP_ONLY')                   # the strip lights the sword only, not the leather
    for o in kat.all_objects:
        if o.type == 'MESH': rc.objects.link(o)
    st.light_linking.receiver_collection = rc
    side = Vector(draw) - r * Vector(draw).dot(r); side.normalize(); st.rotation_euler = Matrix((side, (-r).cross(side) * -1, r)).transposed().to_euler()
    for f in fs: st.location = c + r * D + side * float(np.interp(f, [22, 34, 52, 66], [-.55, -.22, .30, .55])); st.keyframe_insert('location', frame=f)

def nzv(a): a = np.asarray(a, float); return a / (np.linalg.norm(a) + 1e-12)
def burst(S, p, n, up, along, fh, mat, col):
    """thin crown of water: closed double sheet, baked per frame to a mesh cache"""
    import wet as WET
    A, H = 180, 15; phi = np.arange(A) / A * 2 * np.pi; s = np.linspace(0, 1, H); rng = np.random.RandomState(8); e1 = nzv(along); e2 = nzv(np.cross(n, e1))
    fing = sum(a * np.cos(k * phi + rng.rand() * 6.28) for k, a in ((3, .16), (5, .13), (9, .16), (14, .24), (19, .20), (27, .12))); fine = sum(.5 * np.cos(k * phi + rng.rand() * 6.28) for k in (11, 23, 31))
    fr = []
    for f in range(0, S.n + 4):
        t = max(f - fh, 0.); base = .0125 * (1 - np.exp(-t / 3.2)) + .0008; h = .0135 * (t / 4.2) * np.exp(1 - t / 4.2) if t > 0 else 0; live = float(np.clip(1 - (t - 11) / 6, 0, 1)) if t > 0 else 0
        ht = h * (1 + fing * min(t / 5, 1.3))[:, None] * s[None] ** .9; rad = base * (1 + .05 * fine)[:, None] + (.0010 + .42 * h) * s[None] ** 1.5 + .0008 * np.sin(phi * 7 + t * .3)[:, None] * s[None]
        th = (.00010 + .00052 * s[None] ** 7 + .00025 * (1 - s[None]) ** 4) * (1 + .5 * fine[:, None] * s[None] ** 6) * live
        ctr = lambda r_, z_: p + (r_ * np.cos(phi)[:, None])[..., None] * e1 + (r_ * np.sin(phi)[:, None] * .80)[..., None] * e2 + z_[..., None] * n
        k = 1. if live > 0 else 0.
        fr.append((f, np.concatenate([ctr((rad + th) * k, ht * k * (.4 + .6 * live)).reshape(-1, 3), ctr((rad - th) * k, (ht + th * .3) * k * (.4 + .6 * live)).reshape(-1, 3)])))
    i = np.arange(A * H).reshape(A, H); j = np.roll(i, -1, 0); o_ = A * H; F = [np.stack([i[:, :-1], j[:, :-1], j[:, 1:], i[:, 1:]], -1).reshape(-1, 4), np.stack([i[:, :-1], i[:, 1:], j[:, 1:], j[:, :-1]], -1).reshape(-1, 4) + o_,
        np.stack([i[:, -1], j[:, -1], j[:, -1] + o_, i[:, -1] + o_], -1), np.stack([j[:, 0], i[:, 0], i[:, 0] + o_, j[:, 0] + o_], -1)]
    o = S.mesh('S04_crown', fr[fh + 5][1].tolist(), np.concatenate(F).tolist(), mat, col); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o['wet'] = 'none'
    path = P('cache', 'HANDS', 'crown.pc2'); WET.pc2(path, fr); m = o.modifiers.new('pc', 'MESH_CACHE'); m.cache_format = 'PC2'; m.filepath = path; m.interpolation = 'LINEAR'; m.frame_start = 0; m.play_mode = 'SCENE' if 'SCENE' in [e.identifier for e in m.bl_rna.properties['play_mode'].enum_items] else m.play_mode
    ss = o.modifiers.new('s', 'SUBSURF'); ss.levels = ss.render_levels = 1
