"""Sode inertia (owner SLEEVES).  import sleeves_motion; sleeves_motion.apply(collection, 'S08')   AFTER samurai.animate().
Lunge: the shields trail behind, then swing forward past the stop and flare; S09 carries on from S08. Pure function of scene time,
one linear key per frame. Other shots: a tiny breathing sway. Shape keys 'bend_out' / 'bend_fore' let the lames fan (0..1, may be negative)."""
import bpy, math, sys, os
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
W = 2 * math.pi * 2.1
def state(t, who, side):
    """t = seconds from contact -> (fore angle, flare angle, bend_fore, bend_out); radians and key values"""
    k = {('A', 'L'): (1., 1.), ('A', 'R'): (.82, 1.25), ('B', 'L'): (.88, 1.15), ('B', 'R'): (1.08, .9)}[(who, side)]
    lag = -.17 * k[0]; v = 9. * k[0]
    if t < 0: q = min(1., -t / .06); fore = lag - .03 * q; bf = -.55 * k[0]; fl = .10 * k[1]; bo = .30
    else:
        d = math.exp(-t / .20); fore = lag * math.cos(W * t) * d + v / W * math.sin(W * t) * d
        t2 = max(0., t - .012); d2 = math.exp(-t2 / .22); bf = (-.55 * math.cos(W * 1.25 * t2) + 1.6 * math.sin(W * 1.25 * t2)) * d2 * k[0]
        fl = k[1] * (.10 + .10 * (1 - math.exp(-t / .045)) * math.exp(-t / .5)); bo = .30 + .45 * k[1] * (1 - math.exp(-t2 / .05)) * math.exp(-t2 / .5)
    return fore, fl, bf, bo
def scene_t(shot, f):
    import cam
    c = cam.time('S08', cam.event('S08', 'contact'))[0]; T = cam.time(shot, f)[0]
    return T - c if shot == 'S08' else cam.time('S08', cam.shots()['S08']['frames'])[0] - c + T
def apply(c, shot, gain=1.):
    if shot in ('S05', 'S10'): return 0          # POSE keys the hanging there
    import cam
    rig = next(o for o in c.all_objects if o.type == 'ARMATURE' and 'who' in o); who = rig['who']; N = cam.shots()[shot]['frames']; s = bpy.context.scene; f0 = s.frame_current; s.frame_set(1); n = 0
    for o in c.all_objects:                                                    # ring end of the cords follows the shield
        if '_sodecords.' in o.name:
            for m in o.modifiers:
                if m.type == 'HOOK': m.object = next((x for x in c.all_objects if '_sode.' in x.name and x.name.split('_sode.')[1][0] == o.name.split('_sodecords.')[1][0]), None); m.matrix_inverse = Matrix.Identity(4)
    pr = bpy.context.preferences.edit; old = pr.keyframe_new_interpolation_type; pr.keyframe_new_interpolation_type = 'LINEAR'
    for o in c.all_objects:
        if '_sode.' not in o.name or o.type != 'MESH' or o.get('pivot') is None or o.get('sode_motion'): continue
        side = o.name.split('_sode.')[1][0]; pb = rig.pose.bones['clav.' + side]; Q = (rig.matrix_world @ pb.matrix @ pb.bone.matrix_local.inverted()).to_3x3().normalized(); pv = Vector(o['pivot']); base = o.matrix_basis.copy(); o.rotation_mode = 'QUATERNION'
        face = Vector((1. if who == 'A' else -1., 0, 0)); lat = Vector((0, 0, 1)).cross(face)            # + rotation about -lat swings the bottom edge towards the enemy
        out = (Q @ Vector((1. if side == 'L' else -1., 0, .35))); out.z = 0; out.normalize(); hinge = out.cross(Vector((0, 0, -1)))   # + about -hinge lifts the bottom outwards
        ks = o.data.shape_keys.key_blocks if o.data.shape_keys else {}; prev = None
        for f in range(0, N + 2):
            if shot in ('S08', 'S09'): fo, fl, bf, bo = state(scene_t(shot, f), who, side)
            else: T = cam.time(shot, f)[0]; a = math.sin(2 * math.pi * .9 * T + (1.3 if side == 'L' else 2.9)); fo, fl, bf, bo = .012 * a, .02 + .008 * a, .08 * a, .15
            Rw = Matrix.Rotation(-fo * gain, 3, lat) @ Matrix.Rotation(-fl * gain, 3, hinge); R = (Q.transposed() @ Rw @ Q).to_4x4()
            o.matrix_basis = Matrix.Translation(pv) @ R @ Matrix.Translation(-pv) @ base; q = o.rotation_quaternion.copy()
            if prev and prev.dot(q) < 0: o.rotation_quaternion = -q
            prev = o.rotation_quaternion.copy(); o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
            for nm, v in (('bend_fore', bf), ('bend_out', bo)):
                if nm in ks: ks[nm].value = v; ks[nm].keyframe_insert('value', frame=f)
        o['sode_motion'] = shot; n += 1
    pr.keyframe_new_interpolation_type = old; s.frame_set(f0); print('SLEEVES motion', who, shot, n, 'sode'); return n
