"""S02 BLACK. Owner: MASK."""
import sys, os; sys.path.insert(0, 'core'); sys.path.insert(0, 'work/MASK')
from common import *

def face_parts(S, col, w='A'):
    """newest head parts. Takes the head transform from the posed fighter; swaps in what is missing there (or everything with --set newmask=1)"""
    objs = S.objs(col); rig = next(o for o in objs if o.type == 'ARMATURE'); bpy.context.view_layer.update()
    M = rig.matrix_world @ rig.pose.bones['head'].matrix @ rig.data.bones['head'].matrix_local.inverted(); out = []
    for part in ('MASK', 'KABUTO', 'HAIR'):
        old = [o for o in S.objs(col) if o.name.startswith(part + '_')]
        if old and part != 'MASK' and not S.opt.get('newmask'): out += old; continue      # the mask is always the macro version
        for o in old: bpy.data.objects.remove(o)
        if part == 'MASK':
            for o in [o for o in S.objs(col) if 'BODY_eye' in o.name]: bpy.data.objects.remove(o)
        c = S.append('publish/MASK_HERO.blend' if part == 'MASK' else f'publish/{part}.blend', f'{part}_{w}')
        for o in (c.all_objects if c else []):
            if o.parent is None: o.matrix_world = M @ o.matrix_world
            out.append(o)
    return out, M

def cull(S, col, zmin):
    """drop everything of the fighter that is never in frame (memory)"""
    bpy.context.view_layer.update(); n = 0
    for o in S.objs(col):
        if o.type in ('MESH', 'CURVES', 'CURVE') and max((o.matrix_world @ Vector(b)).z for b in o.bound_box) < zmin: bpy.data.objects.remove(o); n += 1
    print('S02 culled', n)

def build(S):
    import breath
    S.env(only=['BACKDROP', 'COURT_GATE', 'COURT_TORO', 'COURT_MARKERS'])
    a = S.samurai('A', 'STANCE'); m, M = face_parts(S, a); cull(S, a, .80)
    S.camera()
    breath.breath(S, M @ Vector((0, -.178, 1.561)), (M.to_3x3() @ Vector((.16, -1, .06))), start=20)
    eye(S, m, M)
    face = [o for o in m if o.name.startswith(('MASK_A_shell', 'MASK_A_teeth'))]; fn = {o.name for o in face}
    S.wet([o for o in {o.name: o for o in S.objs(a) + m}.values() if o.name not in fn])
    S.wet(face, shelter=False, density=1.0, rivulets=1.3, drips=1.0, bead_mm=(.35, 4.2))
    shell = [o for o in m if o.name.startswith('MASK_A_shell')]
    import wet
    for (p, f0, f1, dr, mm) in (((-.003, -.193, 1.622), 1, 30, 60, 3.8), ((-.044, -.166, 1.604), 6, 70, None, 2.6), ((-.012, -.186, 1.5405), 1, 22, 40, 3.8)):
        try: wet.hero(S, shell, tuple(M @ Vector(p)), f0, f1, mm=mm, drop=dr)
        except Exception as e: S.warn(f'hero {e!r}')
    # no blurred drop may cross the eye, nose or mouth: keep the line of sight clear, rain stays at the edges and behind
    cam = S.scene.camera; av = []
    for f in (1, 24, 48, 72):
        S.scene.frame_set(f); q = cam.matrix_world.translation.copy(); t = M @ Vector((-.018, -.17, 1.605))
        av += [(tuple(q.lerp(t, k)), .016 + .062 * k) for k in (.08, .16, .25, .34, .44, .54, .64, .74, .84, .94)]
    S.rain(avoid=av, splash=None)
    # rev 2 (DIRECTOR 12:44): one-frame blobs near the lens in f17, f30, f68. These points are deleted, not re-seeded, so every other drop stays put
    import bmesh
    for nm, ids in (('RAIN_mid', (5662,)), ('RAIN_near', (47, 357, 164))):
        me = bpy.data.objects[nm].data; b = bmesh.new(); b.from_mesh(me); b.verts.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.verts[i] for i in ids], context='VERTS'); b.to_mesh(me); b.free()
    S.look(key=.55, hair=.40, kick_r=.28)      # last: it looks for lanterns and the camera. LOOK owns the rig; 1/2 stop less on the lit cheek and moustache
    glint(S, m)
    old = S.finish
    def fin(): old(); no_blobs(S)
    S.finish = fin

def no_blobs(S, spots=((-1.302, .025, 1.191), (-1.308, .018, 1.183)), r=.012):
    """DIRECTOR 11:06: two beads hang 7 cm in front of the cheek, out of focus, and pull the look off the eye. Hide those runs (mask modifier after the baked water)."""
    import numpy as np
    s = S.scene; bad = {}
    for f in (43, 72):
        s.frame_set(f); d = bpy.context.evaluated_depsgraph_get()
        for o in [o for o in s.objects if o.type == 'MESH' and o.name.startswith('WET_')]:
            e = o.evaluated_get(d); me = e.data; n = len(me.vertices)
            if n != len(o.data.vertices) or not n: continue
            co = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', co); W = np.array(e.matrix_world); co = co.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]
            for p in spots: bad.setdefault(o.name, set()).update(np.nonzero(np.linalg.norm(co - np.array(p), axis=1) < r)[0].tolist())
    for nm, hit in bad.items():
        if not hit: continue
        o = s.objects[nm]; n = len(o.data.vertices); E = np.empty(len(o.data.edges) * 2, np.int32); o.data.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); k = np.zeros(n, bool); k[list(hit)] = True
        while True:      # grow to the whole run
            t = k[E[:, 0]] | k[E[:, 1]]; q = k.copy(); q[E[t].ravel()] = True
            if (q == k).all(): break
            k = q
        g = o.vertex_groups.new(name='hide'); g.add(np.nonzero(k)[0].tolist(), 1., 'REPLACE'); md = o.modifiers.new('hide', 'MASK'); md.vertex_group = 'hide'; md.invert_vertex_group = True
        print('S02 blob hidden', nm, int(k.sum()), 'of', n, 'verts')

def glint(S, m):
    """One small wet highlight on the near cornea, aimed by reflection at f52, seen by the eyes only; plus a breath of light on iris and lids."""
    E = [o for o in m if '_eye.' in o.name]; sk = [o for o in m if o.name.startswith('MASK_A_skin')]; S.scene.frame_set(52); bpy.context.view_layer.update()
    cam = S.scene.camera.matrix_world.translation; o = min(E, key=lambda q: (q.matrix_world.translation - cam).length); p = o.matrix_world.translation.copy()
    v = (cam - p).normalized(); g = (o.matrix_world.to_3x3() @ Vector((0, -1, 0))).normalized()
    t = (v - g * v.dot(g)).normalized(); n = (g * math.cos(.23) + t * math.sin(.23) + Vector((0, 0, -.10))).normalized()
    l = (2 * n.dot(v) * n - v).normalized(); print('S02 glint: gaze to camera', round(math.degrees(g.angle(v))), 'deg, lamp dir', [round(x, 2) for x in l])
    ey = area('MASK_GLINT', p + l * .6, p, .042, 1., (.82, .91, 1), .058); link(ey, E, E); ey.visible_diffuse = False
    lf = area('MASK_IRIS', p + (v + Vector((0, 0, .9))).normalized() * .7, p, .12, 1., (.70, .84, 1)); link(lf, E + sk, sk + E); lf.visible_glossy = False
    for f, x in ((1, .40), (38, .45), (42, .85), (50, 1.1), (60, 1.2), (73, 1.3)):
        ey.data.energy = x * float(S.opt.get('glint', 8)); ey.data.keyframe_insert('energy', frame=f); lf.data.energy = x * float(S.opt.get('iris', 9.5)); lf.data.keyframe_insert('energy', frame=f)

def link(l, recv, block):
    for nm, objs, attr in (('R', recv, 'receiver_collection'), ('B', block, 'blocker_collection')):
        c = bpy.data.collections.new(l.name + nm)
        for o in objs: c.objects.link(o)
        setattr(l.light_linking, attr, c)

def eye(S, m, M):
    """f39-41 the eyes snap onto the enemy (tiny overshoot), then the lids close a little and hold"""
    import math, json
    A = json.load(open(P('core', 'anchors.json'))); foe = Vector(A['B_STANCE']['eyes']); R = M.to_3x3().normalized()
    for o in [o for o in m if '_eye.' in o.name]:
        p = Vector(o['pivot']); o.data.transform(Matrix.Translation(-p)); o.parent = None; o.rotation_mode = 'QUATERNION'; w = M @ p
        g = (R.inverted() @ (foe - w)).normalized(); yaw = max(-.30, min(.30, math.atan2(g.x, -g.y))); pit = max(-.16, min(.16, math.asin(g.z)))
        for f in range(0, S.n + 3):
            t = f - 39; k = 0 if t <= 0 else .82 if t == 1 else 1.06 if t == 2 else 1.02 if t == 3 else 1.0
            k += .012 * math.sin(f * .35)      # the eye is never quite still
            y = (yaw - .24) * (1 - k) + yaw * k; q = (pit - .10) * (1 - k) + pit * k
            o.matrix_world = Matrix.Translation(w) @ (R @ Matrix.Rotation(y, 3, 'Z') @ Matrix.Rotation(-q, 3, 'X')).to_4x4()
            o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
    sk = next((o for o in m if o.name.startswith('MASK_A_skin')), None)
    if sk and sk.data.shape_keys:
        for nm, v in (('narrow.L', .42), ('narrow.R', .48)):
            k = sk.data.shape_keys.key_blocks.get(nm)
            if k:
                for f, x in ((1, .04), (41, .06), (47, v * .8), (55, v), (72, v * 1.04)): k.value = x; k.keyframe_insert('value', frame=f)
