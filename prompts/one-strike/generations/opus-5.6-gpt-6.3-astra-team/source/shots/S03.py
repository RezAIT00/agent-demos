"""S03 RED. Owner: HAIR. Three-quarter close-up of the oni; lightning; a drop slides down a gold fang and hangs."""
import sys, os; sys.path[:0] = ['core', 'work/HAIR']
from common import *
import numpy as np, json

def fang(S, key='B_fang'):
    """world polyline base->tip of the hero fang on the camera side"""
    A = json.load(open(P('work/MASK/attach.json')))
    c = [A[k] for k in (key + '_R', key + '_L') if k in A]
    if not c: return None
    rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE' and 'B' in o.name)
    pb = rig.pose.bones['head']; M = rig.matrix_world @ pb.matrix @ pb.bone.matrix_local.inverted()
    L = [[M @ Vector(p[:3]) for p in q] for q in c]; cam = S.cam.matrix_world.translation if S.cam else Vector((0, -1.3, 1.1))
    L.sort(key=lambda q: (q[-1] - cam).length); return L[0]

def build(S):
    import hairlib as H
    S.env()
    b = S.samurai('B', 'STANCE')
    S.camera()
    for o in [o for o in S.objs(b) if o.name.startswith('HAIR_B')]: bpy.data.objects.remove(o)   # always the newest mane, straight from HAIR.blend
    if True:
        c = S.append('publish/HAIR.blend', 'HAIR_B_STANCE'); rig = next(o for o in S.objs(b) if o.type == 'ARMATURE')
        pb = rig.pose.bones['head']; M = rig.matrix_world @ pb.matrix @ pb.bone.matrix_local.inverted()
        
        for o in S.objs(c): o.matrix_world = M
    t1 = S.time(S.n)[0] / .5
    for o in bpy.data.objects:
        if 'HAIR_motion' in o.modifiers: H.set_time(o, 0, 1); H.set_time(o, t1, S.n)
        if '_px_KABUTO_mane' in o.name: o.hide_render = True
    S.wet([o for o in S.objs(b) if 'HAIR' not in o.name])
    try:
        import tuskdrop; f = fang(S)
        if f: tuskdrop.make(S, f, R1=.0046)
    except Exception as e: S.warn(f'tusk drop: {e!r}')
    try:
        import edge_drops as drips; bo = S.objs(b)
        brim = [o for o in bo if o.name.startswith('KABUTO_B_visor') and 'stud' not in o.name][:1]; horn = [o for o in bo if o.name.startswith('KABUTO_B_horn_') and 'socket' not in o.name]
        pts = [drips.edge(S, brim, 11), drips.edge(S, horn, 7, axis=2), drips.tips(S, next(o for o in S.objs(c) if 'drops' in o.name), 40)]
        drips.make(S, np.concatenate(pts))
        for o in S.objs(c):
            if 'drops' in o.name: o.name = 'WETBEADS'      # water keeps the full key light, only fibres get LOOK's hair dimmer
    except Exception as e: S.warn(f'drips: {e!r}')
    S.rain(clear=1.3)      # no white out-of-focus blobs in front of the lens
    calm(S)
    try: clean_lens(S)
    except Exception as e: S.warn(f'clean_lens: {e!r}')
    q = float(S.opt.get('hair', 1)); H.recolor(tuple(q * x for x in (.100, .076, .046)), tuple(q * x for x in (.175, .143, .095)))     # below clipping: single ropes must read
    kw = dict(key=.9, hair=.105, flashes=[(8, 4.5), (12, 1.3), (16, .4)]); kw.update({k[2:]: float(v) for k, v in S.opt.items() if k.startswith('l_')}); S.look(**kw)
    flash2(S, [(30, 3.5), (33, 1.2), (38, .4)])

def clean_lens(S, near=1.3):
    """delete exactly those rain points that pass through the picture closer than `near` metres at any frame (white blobs at f1, f4, f9, f10)"""
    import bmesh
    s = S.scene; kill = {}; cur = s.frame_current
    for f in range(0, S.n + 2):
        s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); c = s.camera.evaluated_get(dg); M = c.matrix_world.inverted(); L = c.data.lens / 36
        for i in dg.object_instances:
            if not i.is_instance or not i.parent or not i.parent.name.startswith('RAIN_') or i.parent.name.split('_')[1].split('.')[0] not in ('near', 'mid', 'far'): continue
            q = M @ i.matrix_world.translation; d = -q.z
            if .02 < d < near and abs(q.x / d * L) < .72 and abs(q.y / d * L) < .50: kill.setdefault(i.parent.name, set()).add(i.persistent_id[0])
    s.frame_set(cur)
    for n, ids in kill.items():
        o = bpy.data.objects[n]; b = bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table(); k = len(b.verts); ids = [j for j in ids if 0 <= j < k]
        bmesh.ops.delete(b, geom=[b.verts[j] for j in ids], context='VERTS'); b.to_mesh(o.data); b.free(); print('HAIR clean_lens', n, 'points', k, 'removed', len(ids))

def calm(S):
    """S03 only: banner1 (red patch left of the mane) out; the lacquer's crack network keeps its dark lines but loses 80 % of its groove depth, so the edges stop glinting like white scratches"""
    n = [o for o in bpy.data.objects if o.name.startswith('COURT_banner1_')]; [setattr(o, 'hide_render', True) for o in n]; k = 0
    for m in bpy.data.materials:
        if 'MASK' not in m.name or not m.node_tree: continue
        for q in m.node_tree.nodes:
            if q.type == 'MATH' and q.operation == 'MULTIPLY' and abs(q.inputs[1].default_value - .30) < 1e-4 and not q.inputs[1].is_linked and any(l.to_node.type == 'MATH' and l.to_node.operation == 'SUBTRACT' for l in q.outputs[0].links): q.inputs[1].default_value = .06; k += 1
    print('HAIR calm: banner parts', [o.name for o in n], 'crack grooves', k)
    if not n or not k: S.warn('calm: banner or crack node not found')

def flash2(S, flashes, az=180):
    """second lightning stroke from the other side, so the shadows jump"""
    fl = next((o for o in bpy.data.objects if o.name.startswith('LOOK_') and 'LIGHTNING' in o.name), None)
    if not fl: return S.warn('no LOOK flash to copy')
    look = S._lib['look']; c = Vector(json.load(open(P('core', 'anchors.json')))['B_STANCE']['face']); d = fl.location - c
    o = fl.copy(); o.data = fl.data.copy(); o.name = 'HAIR_FLASH2'; o.data.animation_data_clear(); S.scene.collection.objects.link(o)
    o.location = c + Matrix.Rotation(math.radians(-az), 3, 'Z') @ d; o.rotation_euler = (c - o.location).to_track_quat('-Z', 'Y').to_euler()
    look._key(o.data, 'energy', [(f, 42000 * .8 * look.flash_curve(flashes, f)) for f in range(-1, S.n + 2)])
