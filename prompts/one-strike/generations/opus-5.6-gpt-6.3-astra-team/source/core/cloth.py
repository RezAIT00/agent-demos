"""CLOTH motion. In a shot, after S.samurai(...):   import cloth; cloth.drive(S)
Keys the baked cloth (absolute shape keys, real simulated milliseconds) with the shot's own slow motion from core/shots.json.
CLASH: 0 ms = blades touch (keys from -60 to +110 ms). STANCE: slow sway. AFTER: real time from the first frame of S10. offset_ms / speed to taste."""
import bpy, re
def ms(S, pose, f):
    t = S.time(f)[0]
    if pose == 'CLASH':
        ev = S.info.get('events', {})
        if S.id == 'S09':
            try:
                import cam; t8 = cam.time('S08', cam.shots()['S08']['frames'])[0] - cam.time('S08', cam.event('S08', 'contact'))[0]
            except Exception as e: S.warn(f'cloth S09 timing: {e}'); t8 = .02
            return (t8 + t) * 1000
        z = ev.get('contact', ev.get('foot_hit', 1)); return (t - S.time(z)[0]) * 1000
    return t * 1000
def drive(S, coll=None, offset_ms=0., speed=1.):
    n = 0
    for o in (coll.all_objects if coll else bpy.data.objects):
        m = re.match(r'CLOTH_([AB])_(STANCE|CLASH|AFTER)', o.name); sk = getattr(o.data, 'shape_keys', None) if o.type == 'MESH' else None
        if not (m and sk) or sk.use_relative: continue
        T = list(o.data.get('keys_ms') or []); K = [k.frame for k in sk.key_blocks]
        if len(T) != len(K): S.warn(f'{o.name}: no key times'); continue
        def ev(x):
            x = min(max(x, T[0]), T[-1])
            for i in range(len(T) - 1):
                if x <= T[i + 1]: return K[i] + (K[i + 1] - K[i]) * (x - T[i]) / (T[i + 1] - T[i])
            return K[-1]
        sk.animation_data_clear()
        for f in range(0, S.n + 2): sk.eval_time = ev(ms(S, m[2], f) * speed + offset_ms); sk.keyframe_insert('eval_time', frame=f)
        for lay in sk.animation_data.action.layers:
            for st in lay.strips:
                for cb in st.channelbags:
                    for fc in cb.fcurves:
                        for k in fc.keyframe_points: k.interpolation = 'LINEAR'
        n += 1
    return n
