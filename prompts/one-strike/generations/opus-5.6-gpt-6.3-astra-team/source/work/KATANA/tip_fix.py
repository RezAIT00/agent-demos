"""S08 f1-7: B's blade tip looked sawn off. fix() works on the opened render/scenes/S08.blend and saves nothing.
Why: the tip sweeps ~90 px sideways per frame. The camera looks up the blade from the grip side, so the 37 mm point is only ~32 px long on screen, while
the blur (shutter .5) smears it ~45 px sideways: the point becomes a slab, its small highlight a bright 'cap'. Mesh and normals were fine.
Fix: a stand-in blade KATANA_B_BLADE_TIP for f1-7: same place at every whole frame, longer point, one clean surface up to the tip, less blur (BLUR below).
The real blade is only hidden for f1-7 (stepped hide_render keys); from f8 on it renders as before, and nothing else is touched."""
import bpy, numpy as np
R0, YS, ZY, TIP = 3.94, .0155, .6775, .7145; LAST = 7
BLUR = {1: .3, 2: .3, 3: .3, 4: .3, 5: .3, 6: .45, 7: .75}          # share of the real blur, back up towards f8
def _curves(o):
    a = o.animation_data
    try: return a.action.fcurves
    except AttributeError:
        from bpy_extras import anim_utils; return anim_utils.action_get_channelbag_for_slot(a.action, a.action_slot).fcurves
def _hide(o, first, then):
    for f, v in ((0, first), (LAST + .5, then)):       # between the shutters: f8 opens at 7.75 and needs the real blade there, or it renders without blur
        o.hide_render = v; o.keyframe_insert('hide_render', frame=f)
    for c in _curves(o):
        if c.data_path == 'hide_render':
            for k in c.keyframe_points: k.interpolation = 'CONSTANT'
def _point(me, z1, p):
    m = 36; V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3).astype(float); assert len(V) == 440 * m
    G = V.reshape(-1, m, 3); G = [np.concatenate([G[a:a + 180], G[b:b + 40]]) for a, b in ((0, 360), (180, 400))]; out = []; nor = []
    for g in G:
        s = np.sign(g[0, 13, 0]); rho = np.hypot(YS + R0 - g[..., 1], g[..., 2]); z = np.arctan2(g[..., 2], YS + R0 - g[..., 1]) * R0; y = R0 - rho; x = g[..., 0] * s
        qb = np.clip((z - .0045) / (ZY - .0045), 0, 1); w = .0310 - .0095 * qb - .0005 * qb * qb; T = .0075 - .0025 * qb; hs = w * .335; mh = np.minimum(.0012, hs * .4); q = np.clip((z - z1) / (TIP - z1), 0, 1)
        wn = np.maximum(w * (1 - q ** p), 3e-5); k = wn / w; hn = hs * k; mn = np.minimum(mh, hn * .5)                    # ridge and back run into the tip with the edge
        t1 = np.linspace(0, 1, 9)[1:] ** 1.5; t = np.concatenate([np.zeros(6), t1, np.linspace(0, 1, 18), np.linspace(.03, 1, 4)])[None]; c = np.arange(m)[None]
        Y = np.where(c < 14, -wn + (wn - hn) * t, np.where(c < 32, -hn + (hn - mn) * t, -mn * (1 - t))); top = lambda yy: T / 2 - T * .1 * np.clip((-hs - yy) / (mh - hs), 0, 1); shut = np.minimum(1, k / .3) ** .8
        X = np.where(c < 14, top(-hn) * t, np.where(c < 32, top(Y), T * .4 * np.where(mn < mh, mn / mh, 1) * (1 - t)))
        use = z >= z1 - 1e-9; gr = np.where((c >= 14) & (c < 32), np.maximum(T / 2 - T * .1 * np.clip((-hs - y) / (mh - hs), 0, 1) - x, 0), 0) * np.clip((z1 - z) / .07, 0, 1)
        shut = np.where(use, shut, 1); base = np.where((c >= 14) & (c < 32), T / 2 - T * .1 * np.clip((-hs - y) / (mh - hs), 0, 1) - gr, x); X = np.where(use, X, base); Y = np.where(use, Y, y)
        th = z / R0; r = R0 - Y; P = np.stack([s * X, YS + R0 - r * np.cos(th), r * np.sin(th)], -1); N = np.zeros_like(P)
        for a, b in ((0, 6), (6, 14), (14, 32), (32, 36)):
            n = np.cross(np.gradient(P[:, a:b], axis=1), np.gradient(P[:, a:b], axis=0)); n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-15); d = (n[..., 0] * s).sum(1); n *= np.where(d < 0, -1, 1)[:, None, None]; N[:, a:b] = n
        N[:, :6] = N[:, 6:7]; bad = np.linalg.norm(N, axis=-1) < .5; N[bad] = (s, 0, 0); i0 = int(np.argmax(z[:, 0] >= z1)); N[i0:] = N[i0 - 1]; P[..., 0] *= shut; out.append(P); nor.append(N)          # normals from before the very end closes: no glint cap
    j = lambda A: np.concatenate([A[0][:180], A[1][:180], A[0][180:], A[1][180:]]).reshape(-1, 3).astype(np.float32); P = j(out)
    print('TIP body below the point moved max mm', round(float(np.linalg.norm(P - V, axis=1)[V[:, 2] < z1 - .075].max()) * 1000, 4))
    me.vertices.foreach_set('co', P.ravel()); me.update(); me.normals_split_custom_set_from_vertices(j(nor)); me.attributes['kis'].data.foreach_set('value', np.zeros(len(P), np.float32))
def fix(z1=.632, p=1.8, name='KATANA_B_BLADE', blur=BLUR, beads=True):
    s = bpy.context.scene; o = bpy.data.objects[name]; assert name + '_TIP' not in bpy.data.objects, 'fixed already'; cur = s.frame_current; keys = []
    for f in range(1, LAST + 1):                                     # shutter opens at f-.25, closes at f+.25
        for e in (-.25, 0., .25): t = f + e * blur[f]; s.frame_set(int(t // 1), subframe=t % 1); keys.append((f + e, o.matrix_world.copy()))
    n = o.copy(); n.data = o.data.copy(); n.name = name + '_TIP'; n.animation_data_clear(); n.parent = None
    if not beads: n.modifiers.clear()
    for c in bpy.data.collections:                                   # same places, same light links
        for i, q in enumerate(c.objects):
            if q == o:
                c.objects.link(n); st = c.collection_objects[i].light_linking.link_state
                for j, q2 in enumerate(c.objects):
                    if q2 == n: c.collection_objects[j].light_linking.link_state = st
                break
    if n.name not in s.objects: s.collection.objects.link(n)
    _point(n.data, z1, p); n.rotation_mode = 'QUATERNION'; last = None
    for f, M in keys:
        n.matrix_world = M
        if last and last.dot(n.rotation_quaternion) < 0: n.rotation_quaternion.negate()
        last = n.rotation_quaternion.copy()
        for q in ('location', 'rotation_quaternion', 'scale'): n.keyframe_insert(q, frame=f)
    for c in _curves(n):
        for k in c.keyframe_points: k.interpolation = 'LINEAR'
    _hide(n, False, True); _hide(o, True, False); s.frame_set(cur); print('TIP fixed: stand-in f1 to', LAST, [c.name for c in n.users_collection])
