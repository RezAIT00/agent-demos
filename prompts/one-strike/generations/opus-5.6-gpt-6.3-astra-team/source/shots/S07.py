"""S07 THE STEEL. Owner: KATANA.
Macro glide along the near flat of A's blade (held level, edge down, tip to +X). The lower flat (ji) stands exactly vertical, so it is a clean mirror:
B's mask stands in front of it (-Y side) on the mirrored view axis and walks in. Everything is a real reflection.  --set d0=,d1=,yaw=,lens=,fstop=,mask=0"""
import sys, os; sys.path.insert(0, 'core')
from common import *
import math
TILT = math.radians(9.3)          # angle of the ji to the blade's middle plane
G0, G1 = -.045, .100              # glide along the blade
def sm(a, b, x): t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def build(S):
    o_ = lambda k, d: float(S.opt.get(k, d)); n = S.n
    if o_('env', 1):
        for o in S.objs(S.env(court=False)): o.visible_glossy = False          # the flat mirrors darkness and the mask, nothing else
    lanterns(S)
    C = Vector((0, 0, 1.42))                                              # middle of the glide, on the ji
    kat = S.katana('A')
    # katana frame -> world: +Z (tip) -> +X, -Y (edge) -> down, then roll the ji upright and lean the whole blade a little
    M = Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))).to_4x4()
    pitch = math.radians(o_('pitch', 4)); R = Matrix.Rotation(-pitch, 4, 'Y') @ Matrix.Rotation(-TILT, 4, 'X') @ M
    zm = 0.180                                                              # widest clear mirror above the temper line at the end of the glide
    e = S.place(kat, (0, 0, 0)); q_ = (zm - .0045) / .673; w_ = .0310 - .0095 * q_ - .0005 * q_ * q_; T_ = .0075 - .0025 * q_; d_ = .0095   # d_ = aim point above the edge
    ji = Vector((-T_ / 2 * d_ / (w_ * .665) - .00008, .0155 + 3.94 - math.sqrt(3.94**2 - zm**2) - w_ + d_, zm))
    base = Matrix.Translation(C - (R @ ji)) @ R
    for f in range(0, n + 2):                                            # the hand is alive: sub-millimetre drift
        d = Matrix.Translation((.0008 * math.sin(f * .05), .0004 * math.sin(f * .083 + 1), .0007 * math.sin(f * .061 + 2)))
        e.matrix_world = d @ base; e.keyframe_insert('location', frame=f)
        e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = (d @ base).to_quaternion(); e.keyframe_insert('rotation_quaternion', frame=f)
    ax = (R @ Vector((0, 0, 1)) - Vector((0, 0, 0))).normalized(); nrm = (R.to_3x3() @ Vector((-math.cos(TILT), -math.sin(TILT), 0))).normalized(); up = nrm.cross(ax) * (1 if nrm.cross(ax).z > 0 else -1)
    print('S07 axis', ax, 'ji normal', nrm)
    # camera
    yaw = math.radians(o_('yaw', 34)); dist = o_('dist', .078); keys = []; path = {}
    for f in range(0, n + 2):
        t = (f - 1) / (n - 1); g = G0 + G1 * t; p = C + ax * g + up * (.0012 + .0014 * t)
        y = yaw + math.radians(6) * (t - .5); v = (ax * math.sin(y) - nrm * math.cos(y)).normalized(); dd = dist * (1 - .10 * sm(0, 1, t))
        path[f] = (p, v)
        # focus: steel first, then racks into the mirror world
        D = D_(o_, f); steel = dd; keys.append(dict(f=f, loc=list(p - v * dd), target=list(p), roll=o_('roll', -5), lens=o_('lens', 60), fstop=o_('fstop', 32), focus=1 / (1 / steel + (1 / (dd + D * .97) - 1 / steel) * o_('rack', 1) * sm(13, 31, f))))
    os.makedirs(P('work', 'KATANA'), exist_ok=True); json.dump(dict(sensor=36, keys=keys), open(P('work', 'KATANA', 'cam_S07.json'), 'w')); S.camera('work/KATANA/cam_S07.json')
    # the red mask, walking in along the mirrored axis
    face = bpy.data.objects.new('S07_FACE', None); S.scene.collection.objects.link(face); face.rotation_mode = 'QUATERNION'; got = 0
    if o_('mask', 1):
        for bl, cn in (('MASK', 'MASK_B'), ('KABUTO', 'KABUTO_B')):
            if not os.path.exists(P('publish', bl + '.blend')): S.warn(bl + ' missing'); continue
            try: c = S.append(f'publish/{bl}.blend', cn)
            except Exception as x: S.warn(f'{cn}: {x}'); continue
            if c is None: continue
            got += 1
            for o in c.all_objects:
                if o.parent is None: o.parent = face
        if o_('hair', 1):
            try:                                                          # the mane is stored in the rest pose of the head, like the mask
                hc = S.append('publish/HAIR.blend', 'HAIR_B_STANCE'); inside = set(hc.all_objects)
                for o in inside:
                    if o.parent not in inside: o.parent = face
            except Exception as x: S.warn(f'mane: {x!r}')
        if not got:
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.1, location=(0, -.03, 1.62)); o = bpy.context.object; o.data.materials.append(S.mat('S07_red', (.3, .02, .015), .3)); o.parent = face
            for x in (-.032, .032): bpy.ops.mesh.primitive_uv_sphere_add(radius=.016, location=(x, -.12, 1.65)); e2 = bpy.context.object; e2.data.materials.append(S.mat('S07_blk', (.0, .0, .0), .5)); e2.parent = face
        fc = Vector((0, -.115, 1.615))                                    # middle of the face in the rest pose, facing -Y
        for f in range(0, n + 2):
            p, v = path[f]; r = v - 2 * v.dot(nrm) * nrm; D = D_(o_, f); w = p + r * D + Vector((0, 0, o_('mz', .058) - .115 * (D - .98) + .003 * math.sin(f * .11)))   # far away the flat shows more height: keep brow to chin in it
            q = (-r).to_track_quat('-Y', 'Z') @ Euler((math.radians(4), math.radians(3 * math.sin(f * .045)), math.radians(o_('turn', 7) * (1 - f / n))), 'XYZ').to_quaternion()
            face.rotation_quaternion = q; face.location = w - q @ fc; face.keyframe_insert('location', frame=f); face.keyframe_insert('rotation_quaternion', frame=f)
        lit(S, face, o_)
    # the temper line only shows when something soft sits just off the mirror angle
    p, v = path[n // 2]; r = v - 2 * v.dot(nrm) * nrm; k = o_('steel', 1)
    # (never above it: the upper flat leans that way and would burn out)
    a = p + (r - up * 1.05 + ax * .15).normalized() * .9; S.area('S07_HAMON', a, p, .22, o_('ham', 7) * k, (.66, .80, 1), .5)
    a = p + (r - up * 1.0 - ax * .35).normalized() * .8; S.area('S07_HAMON2', a, p, .3, .04 * k, (1, .60, .28), .12)
    a = p + (r + up * .62 + ax * .9).normalized() * 1.1; S.area('S07_RIDGE', a, p, .16, .06 * k, (.75, .86, 1), .5)
    # the misty temper band: a big soft cold sheet beside the lens, for the steel only (it is outside what the flat mirrors)
    bl = bpy.data.collections.new('S07_BLADE')
    for o in S.objs(kat): bl.objects.link(o)
    p, v = path[n // 2]; side = Vector((0, 0, 1)).cross(v).normalized(); side = -side if side.dot(ax) > 0 else side
    l = S.area('S07_BAND', p + side * 1.23 - v * .33 + Vector((0, 0, .15)), p, .7, o_('band', .5), (.70, .83, 1)); l.light_linking.receiver_collection = bl
    if 1:                                                                 # the lamp is close to the blade at the start: even it out over the glide
        h = bpy.data.objects['S07_HAMON'].data
        for f, w in ((1, 7), (11, 8), (25, 13), (45, 22), (84, 24)): h.energy = w; h.keyframe_insert('energy', frame=f)
    # the first sparks of the clash, somewhere ahead near the tip: warm flicker in the last frames
    p, v = path[n]; r = v - 2 * v.dot(nrm) * nrm; L = S.area('S07_SPARK', p + (r + ax * .8 + up * .1).normalized() * .55, p, .014, 1, (1, .50, .16)); L.data.energy = 0; L.data.keyframe_insert('energy', frame=n - 6)
    for f, w in ((n - 5, .3), (n - 4, .1), (n - 3, 1.0), (n - 2, .5), (n - 1, 1.8), (n, 2.6), (n + 1, 3.)): L.data.energy = w * o_('spark', 1); L.data.keyframe_insert('energy', frame=f)
    if o_('beads', 1):
        sys.path.insert(0, 'work/KATANA'); import beads; bc = beads.build(S, e, n, zm - .115, zm + .125, count=int(o_('count', 130)), clean=(zm + G0 + G1 * .56, zm + G0 + G1 * 1.0), chin=zm + G0 + G1 * .23)
        for nme, off, sz, pw, col in (('COLD', nrm * .42 + up * .50 - ax * .30, .26, 9, (.66, .80, 1)), ('COLD2', nrm * .10 + up * .55 + ax * .35, .14, 5, (.72, .84, 1)), ('WARM', nrm * .40 - up * .12 + ax * .55, .09, .5, (1, .52, .2))):
            p0, _ = path[n // 2]; l = S.area('S07_DROP_' + nme, p0 + off, p0, sz, pw * o_('drops', 1), col); l.light_linking.receiver_collection = bc     # sparkle for the water only
    if o_('wet', 0): S.wet(kat, bead_mm=(.5, 3.2), flow=ax * .6 + Vector((0, 0, -.8)))
    if o_('rain', 1): S.rain(splash=None, clear=.35, density=o_('rd', .8))
    if o_('look', 1):
        S.look(silk=o_('silk', 0), top=o_('top', 0), warm_kick=o_('wk', 0), key=o_('key', .09), bounce=o_('bounce', .25), kick_l=.25, kick_r=.25)
        for o in bpy.data.objects:                                        # steel lamps: steel only (no white streaks in the water far below)
            if o.type == 'LIGHT' and o.name.startswith(('S07_HAMON', 'S07_RIDGE', 'S07_SPARK')): o.light_linking.receiver_collection = bl if 'SPARK' not in o.name else None
            if o.type == 'LIGHT' and o.name.startswith('LOOK_KEY_WATER'): o.data.energy = 0
            if o.type == 'LIGHT' and o.name.startswith('LOOK_LANTERN') and bpy.data.collections.get('LOOK_NOT_WATER'): o.light_linking.receiver_collection = bpy.data.collections['LOOK_NOT_WATER']     # lantern 3 burnt a white pool into the floor
        # LOOK's lamps leave the mask (its own lamps shape it) and the blade (its spine clipped) alone
        out = [o for o in face.children_recursive if o.type != 'LIGHT'] + [o for o in S.objs(kat) if 'BLADE' in o.name.upper()]; print('S07 off LOOK', len(out))
        for cn in ('LOOK_NOT_WATER', 'LOOK_NOT_HAIR'):
            c_ = bpy.data.collections.get(cn)
            if not c_ or not o_('own', 1): continue
            for o in out:
                if o.name not in c_.objects: c_.objects.link(o)
            for co in c_.collection_objects: co.light_linking.link_state = 'EXCLUDE'
    if o_('list', 0):
        for o in bpy.data.objects:
            if o.type == 'LIGHT': c_ = o.light_linking.receiver_collection; print('LAMP', o.name, o.data.type, round(o.data.energy, 3), tuple(round(x, 1) for x in o.matrix_world.translation), 'glossy', o.visible_glossy, 'cam', o.visible_camera, 'hide', o.hide_render, c_ and c_.name)

def lanterns(S):
    fl = S.mesh('S07_FLOOR', [(-90, -60, 0), (90, -60, 0), (90, 90, 0), (-90, 90, 0)], [(0, 1, 2, 3)], S.mat('S07_FLOOR', (.008, .010, .013), .24)); fl['water'] = 1; next(n for n in fl.data.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Specular IOR Level'].default_value = .2; fl.visible_glossy = False   # black water far below
    # the gate and its lanterns are far out of focus here: glowing paper drums are all the lens can tell
    import random; rnd = random.Random(5); m = S.mat('S07_LANTERN', (1, .42, .13), emit=9)
    me = bpy.data.meshes.new('S07_LANTERN'); import bmesh; b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=20, v_segments=12, radius=.17); b.to_mesh(me); b.free(); me.materials.append(m)
    for i, (x, y, z) in enumerate(((9.5, 17, 3.4), (12.4, 17.6, 3.3), (6.6, 16.5, 3.5), (15.8, 15.5, 1.2), (11.0, 13.0, 1.15), (4.2, 15, 1.1), (18.5, 19, 3.1), (2.0, 17, 3.6))):
        o = bpy.data.objects.new('S07_LANTERN', me); S.scene.collection.objects.link(o); o.location = (x + rnd.uniform(-.3, .3), y, z + rnd.uniform(-.1, .1)); o.scale = (1, 1, 1.35); o.visible_diffuse = False

def D_(o_, f):
    t = sm(-30, 84, f); a, b = o_('d0', 2.5), o_('d1', .98); return a * (b / a) ** t
def lit(S, face, o_):
    only = bpy.data.collections.new('S07_ONLYMASK')                      # these lamps never touch the steel
    for o in face.children_recursive:
        if o.type != 'LIGHT': only.objects.link(o)
    k = o_('face', 7)                                                     # lights travel with the mask: cold rim from behind/above, warm lantern kick, soft cold front
    for nme, loc, sz, pw, col in (('RIM', (-1.55, .75, 2.75), .4, 60, (.62, .78, 1)), ('RIM2', (1.35, .75, 1.95), .3, 30, (.55, .72, 1)), ('KEY', (1.70, -.42, 2.05), .22, 26, (.86, .92, 1)), ('WARM', (1.35, -1.0, 1.25), .25, 9, (1, .46, .16))):
        l = S.area('S07_M_' + nme, loc, (0, -.05, 1.62), sz, pw * k, col); l.parent = face; l.light_linking.receiver_collection = only
