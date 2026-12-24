"""S10 THE CUT. Owner: LEGS.  Everything is a function of the film frame (real time, 24 fps).
Mask: falls in, hits the 3 cm of water and the stone at HIT, bounces with one tumble, lands at HIT2, rocks to rest, eye hole to the lens."""
import sys, os, math, json; sys.path.insert(0, 'core')
from common import *
import numpy as np
G = 9.81
FALL = json.load(open(P('work', 'LEGS', 'fall.json'))); HIT, HIT2 = FALL['HIT'], FALL['HIT2']; P1, P2 = FALL['p1'], FALL['p2']      # baked by work/LEGS/fall_bake.py (strike, one tumble, second strike, rocks to rest)

def droplets(S, t0, n, pos, power, seed, up=1.6, lean=(0, -.5, 0), rad=.05, size=(.0011, .0062), mat=None):
    """ballistic drops thrown up at frame t0, one realised mesh through geometry nodes, true motion blur"""
    R = np.random.RandomState(seed); a = R.uniform(0, 2 * np.pi, n); el = np.radians(np.clip(R.normal(58, 14, n), 15, 88)); v = power * R.uniform(.25, 1., n) ** .8
    d = np.stack([np.cos(a) * np.cos(el), np.sin(a) * np.cos(el), np.sin(el)], 1); V = d * v[:, None] + np.array(lean) * R.uniform(0, 1, (n, 1)); p0 = np.array(pos) + np.stack([np.cos(a), np.sin(a), 0 * a], 1) * (rad * R.uniform(.6, 1.2, n))[:, None]
    r = np.exp(R.uniform(np.log(size[0]), np.log(size[1]), n)) * (1 - .4 * v / power); dl = R.exponential(.35, n) * 1.2
    me = bpy.data.meshes.new('S10_drops'); me.vertices.add(n); me.vertices.foreach_set('co', p0.astype('f').ravel())
    for nm, ty, x, k in (('vel', 'FLOAT_VECTOR', V, 'vector'), ('rad', 'FLOAT', r, 'value'), ('t0', 'FLOAT', t0 + dl, 'value')): me.attributes.new(nm, ty, 'POINT').data.foreach_set(k, x.astype('f').ravel())
    o = bpy.data.objects.new('S10_drops', me); S.scene.collection.objects.link(o)
    g = bpy.data.node_groups.new('S10_ballistic', 'GeometryNodeTree'); g.interface.new_socket('G', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('G', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N = g.nodes.new; L = g.links.new
    def at(nm, ty): x = N('GeometryNodeInputNamedAttribute'); x.data_type = ty; x.inputs[0].default_value = nm; return x.outputs[0]
    def m(op, a, b=0.): x = N('ShaderNodeMath'); x.operation = op; [L(v, x.inputs[i]) if hasattr(v, 'links') else setattr(x.inputs[i], 'default_value', v) for i, v in enumerate((a, b))]; return x.outputs[0]
    def vm(op, a, b=None, sc=None):
        x = N('ShaderNodeVectorMath'); x.operation = op; L(a, x.inputs[0])
        if b is not None: L(b, x.inputs[1])
        if sc is not None: L(sc, x.inputs['Scale'])
        return x.outputs[0]
    tm = N('GeometryNodeInputSceneTime').outputs['Frame']; t = m('DIVIDE', m('SUBTRACT', tm, at('t0', 'FLOAT')), 24.); tp = m('MAXIMUM', t, 0.); c = N('ShaderNodeCombineXYZ'); L(m('MULTIPLY', m('MULTIPLY', tp, tp), -G / 2), c.inputs[2])
    off = vm('ADD', vm('SCALE', at('vel', 'FLOAT_VECTOR'), sc=tp), c.outputs[0]); sp = N('GeometryNodeSetPosition'); i, u = N('NodeGroupInput'), N('NodeGroupOutput'); L(i.outputs[0], sp.inputs[0]); L(off, sp.inputs['Offset'])
    z = N('ShaderNodeSeparateXYZ'); L(N('GeometryNodeInputPosition').outputs[0], z.inputs[0]); alive = m('MULTIPLY', m('GREATER_THAN', t, 0.), m('GREATER_THAN', z.outputs[2], -.004))
    ico = N('GeometryNodeMeshIcoSphere'); ico.inputs['Subdivisions'].default_value = 3; ico.inputs['Radius'].default_value = 1.
    ins = N('GeometryNodeInstanceOnPoints'); L(sp.outputs[0], ins.inputs['Points']); L(ico.outputs[0], ins.inputs['Instance']); L(m('MULTIPLY', at('rad', 'FLOAT'), alive), ins.inputs['Scale']); re = N('GeometryNodeRealizeInstances'); L(ins.outputs[0], re.inputs[0])
    ss = N('GeometryNodeSetShadeSmooth'); L(re.outputs[0], ss.inputs[0]); sm = N('GeometryNodeSetMaterial'); L(ss.outputs[0], sm.inputs[0]); w = mat or S.mat('S10_water', (1, 1, 1), .02, 0., IOR=1.333, **{'Transmission Weight': 1.}); sm.inputs['Material'].default_value = w; L(sm.outputs[0], u.inputs[0])
    o.modifiers.new('B', 'NODES').node_group = g; o['wet'] = 'none'; return o

def spray(S):
    """torn water, white and cold: straight see-through + cold reflections + a little air. NO refraction: glass drops would carry the red of the mask and read as blood"""
    m = bpy.data.materials.new('S10_spray'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N, L = t.nodes.new, t.links.new
    out, a, b, tr, gl, tl, lw, r = (N('ShaderNode' + k) for k in ('OutputMaterial', 'MixShader', 'MixShader', 'BsdfTransparent', 'BsdfAnisotropic', 'BsdfTranslucent', 'LayerWeight', 'MapRange'))
    gl.inputs['Color'].default_value = (.92, .97, 1, 1); gl.inputs['Roughness'].default_value = .08; tl.inputs['Color'].default_value = (.80, .88, 1, 1); lw.inputs['Blend'].default_value = .5
    r.inputs['To Min'].default_value = float(S.opt.get('foam', .16)); r.inputs['To Max'].default_value = .9; L(lw.outputs['Facing'], r.inputs['Value']); L(r.outputs[0], a.inputs[0]); L(tr.outputs[0], a.inputs[1]); b.inputs[0].default_value = .45; L(gl.outputs[0], b.inputs[1]); L(tl.outputs[0], b.inputs[2]); L(b.outputs[0], a.inputs[2]); L(a.outputs[0], out.inputs[0]); m['wet'] = 'none'; return m

def ring_water(S, base, c, half=1.0, n=420):
    """fine water patch round the mask: rings from both hits, a slow slop from the rocking mask; same material as COURT's near water. The faces of the big sheet under it are removed."""
    import bmesh; me = base.data; bm = bmesh.new(); bm.from_mesh(me); e = half - .004; off = base.location
    for ax in (0, 1):
        for sg in (-1, 1):
            co = [0, 0, 0]; no = [0, 0, 0]; co[ax] = c[ax] + sg * e - off[ax]; no[ax] = 1; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(abs(f.calc_center_median()[a] + off[a] - c[a]) < e for a in (0, 1))], context='FACES'); bm.to_mesh(me); bm.free()
    q = np.linspace(-1, 1, n); q = .55 * q + .45 * q ** 3; X, Y = np.meshgrid(c[0] + q * half, c[1] + q * half, indexing='ij'); V = np.stack([X, Y, 0 * X], -1).reshape(-1, 3); I = np.arange(n * n).reshape(n, n); F = np.stack([I[:-1, :-1], I[1:, :-1], I[1:, 1:], I[:-1, 1:]], -1).reshape(-1, 4)
    m = bpy.data.meshes.new('S10_rings'); m.vertices.add(n * n); m.vertices.foreach_set('co', V.astype('f').ravel()); m.loops.add(F.size); m.loops.foreach_set('vertex_index', F.ravel().astype('i')); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start', np.arange(0, F.size, 4).astype('i')); m.update(calc_edges=True); m.polygons.foreach_set('use_smooth', np.ones(len(F), bool))
    o = bpy.data.objects.new('S10_rings', m); S.scene.collection.objects.link(o); m.materials.append(me.materials[0]); o['water'] = 1
    g = bpy.data.node_groups.new('S10_ringwaves', 'GeometryNodeTree'); g.interface.new_socket('G', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('G', in_out='OUTPUT', socket_type='NodeSocketGeometry'); N = g.nodes.new; L = g.links.new
    def mt(op, a, b=0., c_=0.): x = N('ShaderNodeMath'); x.operation = op; [L(v, x.inputs[i]) if hasattr(v, 'links') else setattr(x.inputs[i], 'default_value', v) for i, v in enumerate((a, b, c_))]; return x.outputs[0]
    P_ = N('ShaderNodeSeparateXYZ'); L(N('GeometryNodeInputPosition').outputs[0], P_.inputs[0]); px, py = P_.outputs[0], P_.outputs[1]; fr = N('GeometryNodeInputSceneTime').outputs['Frame']; H = None
    # (centre, start frame, height m, speed m/s, wavelength m, damping 1/s, packet length m)
    for (cx, cy), t0, A, v, lam, dmp, pk in (((P1[0], P1[1]), HIT, .0085, .52, .060, 2.0, .085), ((P1[0], P1[1]), HIT, .0035, .34, .026, 2.6, .10), ((c[0], c[1]), HIT2, .0050, .46, .046, 1.9, .075), ((c[0], c[1]), HIT2 + 2, .0022, .30, .024, 1.3, .16)):
        t = mt('DIVIDE', mt('SUBTRACT', fr, t0), 24.); t = mt('MAXIMUM', t, 0.); dx, dy = mt('SUBTRACT', px, cx), mt('SUBTRACT', py, cy); r = mt('SQRT', mt('ADD', mt('MULTIPLY', dx, dx), mt('MULTIPLY', mt('MULTIPLY', dy, dy), 1.12)))
        d = mt('SUBTRACT', r, mt('ADD', mt('MULTIPLY', t, v), .02)); env = mt('EXPONENT', mt('MULTIPLY', mt('POWER', mt('DIVIDE', d, pk), 2.), -1.)); fall = mt('DIVIDE', mt('EXPONENT', mt('MULTIPLY', t, -dmp)), mt('SQRT', mt('ADD', mt('DIVIDE', r, .10), .6))); on = mt('SMOOTH_MIN', mt('MULTIPLY', t, 18.), 1., .1)
        h = mt('MULTIPLY', mt('MULTIPLY', mt('MULTIPLY', mt('COSINE', mt('MULTIPLY', d, 2 * math.pi / lam)), env), mt('MULTIPLY', fall, on)), A); H = h if H is None else mt('ADD', H, h)
    ed = mt('MAXIMUM', mt('ABSOLUTE', mt('SUBTRACT', px, c[0])), mt('ABSOLUTE', mt('SUBTRACT', py, c[1]))); H = mt('MULTIPLY', H, mt('SMOOTH_MIN', mt('MULTIPLY', mt('SUBTRACT', half, ed), 9.), 1., .1)); cb = N('ShaderNodeCombineXYZ'); L(H, cb.inputs[2])
    sp = N('GeometryNodeSetPosition'); i, u = N('NodeGroupInput'), N('NodeGroupOutput'); L(i.outputs[0], sp.inputs[0]); L(cb.outputs[0], sp.inputs['Offset']); L(sp.outputs[0], u.inputs[0]); o.modifiers.new('R', 'NODES').node_group = g; return o

CRACK, SLIP, LOOSE, GONE = 45, 48, 54, 57      # film frames: dark line down B's mask, the half slips a few mm, comes off, is out of sight (the lens is already racking to the water)
def fighters(S):
    import samurai; A, B = S.samurai('A', 'AFTER'), S.samurai('B', 'AFTER')      # POSE's own motion: B's head tips from f40 to f55
    samurai.animate(A, 'S10'); samurai.animate(B, 'S10')
    get = lambda n: next((o for o in B.all_objects if o.name.split('.')[0] == n), None)
    def vis(o, on):      # on = [(from frame, visible)]
        o.hide_viewport = False
        for f, v in on: o.hide_render = not v; o.keyframe_insert('hide_render', frame=f)
    for n in ('MASK_B_shell', 'MASK_B_teeth'): vis(get(n), [(0, True), (CRACK, False)])
    for n in ('MASK_B_half2', 'MASK_B_half2_teeth'): vis(get(n), [(0, False), (CRACK, True)])
    top = Vector((.02, -.09, 1.66))      # it hinges on the brow; half1 = his right half, the one in S10's water. The cut runs across the nose, so the lens (his left, front) sees the line
    for n in ('MASK_B_half1', 'MASK_B_half1_teeth'):
        o = get(n); vis(o, [(0, False), (CRACK, True), (GONE, False)]); o.rotation_mode = 'QUATERNION'; B0 = o.matrix_basis.copy(); prev = None
        for f in range(CRACK - 1, GONE + 1):
            a = min(1, max(0, (f - CRACK + 1) / 2)); b = min(1, max(0, (f - SLIP) / 2.5)); b = b * b * (3 - 2 * b); t = max(0, f - LOOSE) / 24; d = Vector((-.0016 * a - .0035 * b, -.001 * a, -.0045 * b)) + Vector((-.05 * t, -.45, -.89)) * (G / 2 * t * t)
            M = B0 @ Matrix.Translation(top + d) @ Matrix.Rotation(math.radians(1.6 * b + 640 * t * t), 4, 'Y') @ Matrix.Translation(-top); l, q, sc = M.decompose(); q = -q if prev and prev.dot(q) < 0 else q; prev = q
            o.location, o.rotation_quaternion, o.scale = l, q, sc; [o.keyframe_insert(c, frame=f) for c in ('location', 'rotation_quaternion')]
    dr = [o for o in A.all_objects if 'tailA_drip' in o.name]      # its drops hop while the tail settles
    for o in dr: vis(o, [(0, False), (12, True)])
    if not dr: S.warn('S10: tailA_drip not found')
    print('S10 tail drops hidden until f12:', [o.name for o in dr])
    sk = get('MASK_B_skin'); cl = get('MASK_B_cloth')
    if sk and cl:
        for sl in sk.material_slots: sl.link = 'OBJECT'; sl.material = cl.material_slots[0].material      # no bare face behind the mask
    return [A, B]

def focus_pull(S, pose, a=53, b=57):
    """CAM's rack ends at f69; here the focus is on the half mask as soon as it is in the picture (f57) and stays on it, on its near side"""
    from shot import fcurves
    cd = S.scene.camera.data; C = json.load(open(P('core', 'cams', 'S10.json')))['f']; key = {c['n']: c for c in C}
    def depth(n): c = key[n]; q = Quaternion(c['quat']); return -(q.inverted() @ (pose(n)[0] - Vector(c['loc']))).z - .03
    fc = [f for f in fcurves(cd) if f.data_path == 'dof.focus_distance']
    if not fc: S.warn('S10: focus is not keyed, pull skipped'); return
    d0 = key[a]['focus']
    for k in fc[0].keyframe_points:
        n = round(k.co.x)
        if n > a and n in key: u = min(1, (n - a) / (b - a)); u = u * u * (3 - 2 * u); k.co.y = 1 / ((1 - u) / d0 + u / depth(max(n, b)))      # even in 1/distance, like a focus ring
    fc[0].update(); print('S10 focus', [(n, round(fc[0].evaluate(n), 3)) for n in (50, 54, 55, 56, 57, 60, 64, 70, 96)])

def clean_lens(S, near=1.3, f0=40, f1=96):
    """HAIR's helper from S03: delete exactly those rain points that pass through the picture closer than `near` metres in f0..f1 (thick milky bars across the mask)"""
    import bmesh
    s = S.scene; kill = {}; cur = s.frame_current
    for f in range(f0, f1 + 1):
        s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); c = s.camera.evaluated_get(dg); M = c.matrix_world.inverted(); L = c.data.lens / 36
        for i in dg.object_instances:
            if not i.is_instance or not i.parent or not i.parent.name.startswith('RAIN_') or i.parent.name.split('_')[1].split('.')[0] not in ('near', 'mid', 'far'): continue
            q = M @ i.matrix_world.translation; d = -q.z
            if .02 < d < near and abs(q.x / d * L) < .72 and abs(q.y / d * L) < .60: kill.setdefault(i.parent.name, set()).add(i.persistent_id[0])
    s.frame_set(cur)
    for n, ids in kill.items():
        o = bpy.data.objects[n]; b = bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table(); k = len(b.verts); ids = [j for j in ids if 0 <= j < k]
        bmesh.ops.delete(b, geom=[b.verts[j] for j in ids], context='VERTS'); b.to_mesh(o.data); b.free(); print('S10 clean_lens', n, 'points', k, 'removed', len(ids))
    if not kill: S.warn('S10 clean_lens found nothing')

def build(S):
    lite = S.opt.get('lite')                                                       # lite=1: only water, mask, drops (quick tests of the fall)
    S.env(only=['COURT_WATERS'] if lite else ['COURT_WATERS', 'COURT_GROUND', 'COURT_GATE', 'COURT_TORO', 'COURT_PROPS', 'COURT_MARKERS', 'BACKDROP'])
    near = bpy.data.objects['COURT_WATER'];      # one water everywhere: ripples as normals, my rings as real waves
    fl, cn = [], None
    if not lite: sys.path.insert(0, P('work', 'COURT')); import near as cn; fl = cn.prepare(S)      # COURT: displacing near water, foam, needles, petals
    ppl = [] if lite else fighters(S)
    S.camera(); half = S.append('publish/MASK.blend', 'MASK_B_HALF'); e = S.place(half); e.rotation_mode = 'QUATERNION'; prev = None
    d = bpy.data.meshes.new('S10_eyeback'); d.from_pydata([(.0112 + .030 * math.cos(a), .026, .0275 + .026 * math.sin(a)) for a in [i * math.tau / 24 for i in range(24)]], [], [tuple(range(24))]); d.materials.append(S.mat('S10_black', (.0012, .0012, .0014), .95)); d = bpy.data.objects.new('S10_eyeback', d); S.scene.collection.objects.link(d); d.parent = e; d['wet'] = 'none'      # the eye hole stays black
    # the mask alone gets a shorter shutter (SH of the camera's): over each film frame's exposure it only makes SH of its real move, so the face stays readable in the air
    SH = float(S.opt.get('sh', .22)); K = {k[0]: k[1:] for k in FALL['keys']}; ks = sorted(K); half_ = S.shutter / 2; pos = S.scene.render.motion_blur_position
    def pose(f):
        f = min(max(f, ks[0]), ks[-1] - 1e-4); f0 = math.floor(f * 4) / 4; u = (f - f0) * 4; A, B = K[f0], K[f0 + .25]; qa, qb = Quaternion(A[3:]), Quaternion(B[3:]); return Vector(A[:3]).lerp(Vector(B[:3]), u), qa.slerp(qb, u)
    lo, hi = {'CENTER': (-half_, half_), 'START': (0, 2 * half_), 'END': (-2 * half_, 0)}[pos]
    for n in range(48, 97):
        for d in (lo, hi):
            p, q = pose(n + d * SH); q = -q if prev and prev.dot(q) < 0 else q; prev = q; e.location = p; e.rotation_quaternion = q; e.keyframe_insert('location', frame=n + d); e.keyframe_insert('rotation_quaternion', frame=n + d)
    from shot import fcurves
    for fc in fcurves(e):
        for k in fc.keyframe_points: k.interpolation = 'LINEAR'
    focus_pull(S, pose); rw = ring_water(S, near, P2, n=420 if lite else 560)
    if cn:
        cn.meniscus(rw)
        for f in fl: f.modifiers.new('R', 'NODES').node_group = rw.modifiers['R'].node_group
    import glob; foam = spray(S)
    if all(glob.glob(P('publish', 'splash', 'S10', d, 'm*.ply')) for d in 'ab'):      # SPLASH's crowns
        import splash
        for o in splash.mask(S):
            for sl in o.material_slots: sl.link = 'OBJECT'; sl.material = foam
            if not o.material_slots: o.data.materials.append(foam)
            for m in o.modifiers:
                if m.type == 'NODES' and m.node_group:
                    for nd in m.node_group.nodes:
                        if nd.type == 'SET_MATERIAL': nd.inputs['Material'].default_value = foam
    else: S.warn('SPLASH S10 crowns missing')
    to = (S.scene.camera.location - Vector(P1)) * Vector((1, 1, 0)); to.normalize()
    droplets(S, HIT, 420, (P1[0], P1[1], .004), 2.9, 1, lean=tuple(to * 1.3), size=(.0005, .0026), mat=foam); droplets(S, HIT2, 160, (P2[0], P2[1], .004), 1.4, 2, rad=.06, size=(.0005, .0022), mat=foam)
    if not S.opt.get('dry'): S.wet(S.objs(half), density=float(S.opt.get('bead', .4)), film=.6, rivulets=.3, drips=float(S.opt.get('mdrip', 0))); ppl and S.wet(S.objs(ppl))
    y = S.scene.camera.location.y; S.rain(splash=None if lite else (-5, 5, y + .15, 5), splash_density=.7, impact=ppl or None); clean_lens(S)
    import look; o = S.opt; ex = [list(e) for e in look.SHOTS.get('S10', {}).get('extras', [])]
    for e in ex:
        if e[0] == 'MASK': e[5] = float(o.get('front', .7))      # flat front light down: the face is read from its shadows
    ex += [('TEETH', (-2.50, -3.14, .16), (-2.62, -3.0, .04), .10, .24, float(o.get('teeth', 3.2)), 'warm'),      # a lantern beside the frame: rakes the face, gold teeth, cut edge
           ('SPLASH', (-2.34, -2.42, .55), (-2.56, -3.0, .06), .25, .35, float(o.get('back', 14)), 'cold', [(1, 0), (56, 0), (57, 1), (70, 1), (78, 0)])]      # behind the crown, only while it stands
    S.look(extras=ex, glint=.08)
