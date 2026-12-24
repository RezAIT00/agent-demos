"""Backlit breath steam on camera-facing slices. Density is a pure function of position and one keyed value (seconds since the breath began)."""
import bpy, math
from mathutils import Vector, Matrix
import armour_kit as K
def breath(S, p, d, start=10, n=5, size=.42, strength=1.0, speed=1.0):
    sc = S.scene; d = Vector(d).normalized(); up = Vector((0, 0, 1)); sx = d.cross(up).normalized(); sz = sx.cross(d)
    m = bpy.data.materials.new('MASK_breath'); m['wet'] = 'none'; k = K.NT(m)
    geo = k.n('ShaderNodeAttribute'); geo.attribute_name = 'bco'; P = geo.outputs['Vector']      # breath frame: x along the jet, metres from the lips
    tv = k.n('ShaderNodeValue'); tv.name = 'T'; T = tv.outputs[0]
    for f in range(0, S.n + 2):
        t = max(0., S.time(f)[0] - S.time(start)[0]) * speed; tv.outputs[0].default_value = t; tv.outputs[0].keyframe_insert('default_value', frame=f)
    for fc in [fc for la in m.node_tree.animation_data.action.layers for st in la.strips for cb in st.channelbags for fc in cb.fcurves]:
        for q in fc.keyframe_points: q.interpolation = 'LINEAR'
    # front of the puff: decelerating jet
    L = k.m('MULTIPLY', .30, k.m('SUBTRACT', 1., k.m('EXPONENT', k.m('MULTIPLY', T, -9.))))
    s = k.n('ShaderNodeSeparateXYZ'); k.set(s.inputs[0], P); x, y, z = s.outputs
    adv = k.n('ShaderNodeCombineXYZ'); k.set(adv.inputs[0], k.m('SUBTRACT', x, k.m('MULTIPLY', L, .82))); k.set(adv.inputs[1], y); k.set(adv.inputs[2], k.m('SUBTRACT', z, k.m('MULTIPLY', T, .10)))
    w = k.n('ShaderNodeTexNoise'); k.set(w.inputs['Vector'], adv.outputs[0]); w.inputs['Scale'].default_value = 16; w.inputs['Detail'].default_value = 3
    off = k.vm('SCALE', k.vm('SUBTRACT', w.outputs[1], (.5, .5, .5))); off.node.inputs['Scale'].default_value = .055; Q = k.vm('ADD', adv.outputs[0], off)
    n1 = k.noise(Q, 34, 6, .62); n2 = k.noise(Q, 12, 2, .5)
    dz = k.m('SUBTRACT', z, k.m('MULTIPLY', k.m('MULTIPLY', x, x), 1.5)); r = k.m('SQRT', k.m('ADD', k.m('MULTIPLY', y, y), k.m('MULTIPLY', dz, dz)))
    R = k.m('ADD', .012, k.m('MULTIPLY', k.m('MAXIMUM', x, 0.), .33)); rr = k.m('DIVIDE', r, R)
    body = k.ss(k.m('ADD', rr, k.m('MULTIPLY', k.m('SUBTRACT', n2, .5), 1.4)), 1.15, .25)
    fr = k.ss(k.m('SUBTRACT', x, k.m('ADD', L, k.m('MULTIPLY', k.m('SUBTRACT', n2, .5), .10))), .0, -.045); nose = k.ss(x, -.004, .012)
    wisp = k.m('POWER', k.ss(n1, .36, .74), 1.4); dilute = k.m('DIVIDE', .035, k.m('ADD', .035, k.m('MAXIMUM', x, 0.)))
    den = k.m('MULTIPLY', k.m('MULTIPLY', k.m('MULTIPLY', body, fr), nose), k.m('MULTIPLY', wisp, k.m('POWER', dilute, .55)))
    a = k.m('MULTIPLY', den, .42 * strength * 11 / n * .9, clamp=True)
    em = k.n('ShaderNodeEmission'); k.set(em.inputs[0], (.62, .78, 1.0)); k.set(em.inputs[1], k.m('MULTIPLY', .80, k.m('ADD', .55, k.m('MULTIPLY', k.ss(z, -.05, .09), .9)))); em.name = 'GLOW'
    tr = k.n('ShaderNodeBsdfTransparent'); mx = k.n('ShaderNodeMixShader'); o = k.n('ShaderNodeOutputMaterial')
    k.set(mx.inputs[0], a); k.t.links.new(tr.outputs[0], mx.inputs[1]); k.t.links.new(em.outputs[0], mx.inputs[2]); k.t.links.new(mx.outputs[0], o.inputs[0])
    m.cycles.emission_sampling = 'NONE'
    # slices face the camera at mid shot
    cam = sc.camera; sc.frame_set(S.n // 2); c = cam.matrix_world.translation.copy(); mid = p + d * .13; v = (mid - c).normalized(); a1 = v.cross(up).normalized(); a2 = a1.cross(v)
    V = []; F = []; B = []; inv = Matrix((d, sx, sz))
    for i in range(n):
        o_ = mid + v * ((n - 1) / 2 - i) / (n - 1) * .20
        for u, w_ in ((-1, -1), (1, -1), (1, 1), (-1, 1)): q = o_ + a1 * u * size / 2 + a2 * w_ * size / 2; V.append(q); B.append(inv @ (q - p))
        F.append((4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3))
    me = bpy.data.meshes.new('MASK_breath'); me.from_pydata(V, [], F); at = me.attributes.new('bco', 'FLOAT_VECTOR', 'POINT')
    for i, b in enumerate(B): at.data[i].vector = b
    me.materials.append(m); ob = bpy.data.objects.new('MASK_breath', me); ob['wet'] = 'none'; sc.collection.objects.link(ob)
    for f in ('visible_diffuse', 'visible_shadow', 'visible_glossy', 'visible_transmission'): setattr(ob, f, False)
    return ob
