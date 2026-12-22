"""White water where the rivers cross the cliffs: ribbons that hug the rock, and mist at their feet."""
import json, os
import numpy as np
import bpy
import api
from nodes import N
import timeline as T
Q = {}


def smooth_path(p, step=5.0):
    p = np.asarray(p, float); k = np.array([.25, .5, .25])
    for _ in range(3):
        q = p.copy()
        for c in (0, 1): q[1:-1, c] = np.convolve(p[:, c], k, "valid")
        p = q
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    u = np.linspace(0, s[-1], max(6, int(s[-1] / step)))
    return np.stack([np.interp(u, s, p[:, c]) for c in range(3)], 1), u


def build(col):
    f = os.path.join(api.MAPS, "falls" + api.meta().get("tag", "") + ".json")
    Q.clear()
    if not os.path.exists(f): print("no waterfalls for this map set"); return
    F = json.load(open(f)); V, UV, FA, ID = [], [], [], []; base = 0; feet = []; rows = []
    rng = np.random.default_rng(7)
    for i, a in enumerate(F):
        p, s = smooth_path(a["pts"], 3.5); n = len(p); L = s[-1]
        d = np.gradient(p, axis=0); g = -d[:, 2] / (np.hypot(d[:, 0], d[:, 1]) + 1e-3)                                  # steepness: 1 = 45 degrees
        g = np.convolve(np.pad(g, 4, "edge"), np.ones(9) / 9, "valid"); d = d[:, :2] / (np.hypot(d[:, 0], d[:, 1])[:, None] + 1e-6); side = np.stack([-d[:, 1], d[:, 0]], 1)
        w0 = np.clip(1.0 + (a["area"] / 1e4) ** .45 * 1.15, 1.7, 5.0); f = s / L
        nz = lambda k, amp: amp * np.interp(s, np.linspace(0, L, max(4, int(L / k))), rng.normal(0, 1, max(4, int(L / k))))
        spread = np.clip(1.75 - .42 * g, .7, 1.6)                                                                         # a thin jet where it plunges, a wide veil where it slides
        w = w0 * (.7 + .6 * f ** .8) * spread * np.clip(1 + nz(16, .30) + nz(45, .25), .4, 2.0)
        mid = nz(28, 1.5) + nz(9, .5); mid *= np.minimum(1, np.minimum(s, L - s) / 12)
        strands = [(0, n, mid, w)]
        for _ in range(int(rng.integers(1, 4)) if n > 24 else 0):                                                         # side strands leave over a ledge and come back
            m = int(rng.uniform(.18, .45) * n); b = int(rng.uniform(.05, .95 - m / n) * n); u = np.linspace(0, 1, m)
            off = rng.choice([-1, 1]) * rng.uniform(1.0, 2.3) * w0 * np.sin(np.pi * u) ** .7
            strands.append((b, b + m, mid[b:b + m] + off + nz(12, .4)[b:b + m], w[b:b + m] * rng.uniform(.3, .6) * np.sin(np.pi * np.clip(u, .04, .96)) ** .4))
        for q0, q1, mo, ww in strands:
            P, D, S_, m = p[q0:q1], side[q0:q1], s[q0:q1], q1 - q0
            for q in range(5):
                u = q / 4 - .5
                V.append(np.column_stack([P[:, :2] + D * (mo + u * ww)[:, None], np.full(m, .55 + .5 * (1 - 4 * u * u))]))
                UV.append(np.column_stack([np.full(m, u + .5), S_])); ID.append(np.column_stack([np.full(m, i + .37 * len(feet) + q0 * .013), S_ / L, ww]))
            k = base + np.arange(5 * m).reshape(5, m)
            FA.append(np.stack([k[:-1, :-1], k[1:, :-1], k[1:, 1:], k[:-1, 1:]], -1).reshape(-1, 4)); base += 5 * m
        feet.append((p[-1], w[-1], a["drop"]))
    V = np.concatenate(V); UV = np.concatenate(UV); ID = np.concatenate(ID); FA = np.concatenate(FA)
    me = bpy.data.meshes.new("waterfalls"); me.from_pydata(V.tolist(), [], FA.tolist()); me.shade_smooth()
    for nm, D in (("fall", np.column_stack([UV, ID[:, :1], ID[:, 1:2]])),):
        at = me.attributes.new(nm, "FLOAT_COLOR", "POINT"); at.data.foreach_set("color", D.astype(np.float32).ravel())
    me.materials.append(water_material())
    ob = bpy.data.objects.new("waterfalls", me); col.objects.link(ob); ob.visible_shadow = False
    Q.update(me=me, ob=ob, V=V.astype(np.float32), lift=V[:, 2].astype(np.float32).copy(), mist=[])
    mat = mist_material(); Q["mistmat"] = mat
    for i, (p, w, drop) in enumerate(feet):
        bm = bpy.data.meshes.new(f"mist{i}"); c = np.array([(x, y, z) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)], float)
        bm.from_pydata(c.tolist(), [], [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]); bm.materials.append(mat)
        o = bpy.data.objects.new(f"mist{i}", bm); col.objects.link(o); o.visible_shadow = False
        r = np.clip(10 + drop * .11 + 2 * w, 18, 46); o.scale = (r, r, r * .8); o.pass_index = i
        Q["mist"].append((o, p, r))


def amount(t):
    """0 none .. 1 full: water arrives with the valleys and goes when the feet drown."""
    return float(T.smoothstep(9.6, 11.0, t) * (1 - T.smoothstep(14.8, 16.2, t)))


def update(t):
    if not Q: return
    k = amount(t); on = k > .01
    Q["ob"].hide_render = not on
    for o, p, r in Q["mist"]: o.hide_render = not on
    if not on: return
    V = Q["V"]; V[:, 2] = api.ground(V[:, 0], V[:, 1], t) + Q["lift"]
    Q["me"].vertices.foreach_set("co", V.ravel()); Q["me"].update()
    for m in (Q["me"].materials[0], Q["mistmat"]):
        m.node_tree.nodes["time"].outputs[0].default_value = t; m.node_tree.nodes["amount"].outputs[0].default_value = k
    wv = T.wind(t, 60.0)
    for o, p, r in Q["mist"]:
        z = float(api.ground(np.array([p[0]]), np.array([p[1]]), t)[0])
        o.location = (p[0] + wv[0] * .6, p[1] + wv[1] * .6, max(z, 0) + r * .45)


def water_material():
    mat = bpy.data.materials.new("land_waterfall"); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear(); g = N(nt)
    tm = g.new("ShaderNodeValue"); tm.name = "time"; am = g.new("ShaderNodeValue"); am.name = "amount"; tm, am = tm.outputs[0], am.outputs[0]
    a = g.attr("fall"); u, s, i = g.rgb(a.outputs["Color"]); f = a.outputs["Alpha"]
    fall = g.sub(s, g.mul(tm, g.add(15.0, g.mul(f, 9.0))))                      # 15 to 24 m/s: real falling water, in real time
    p = g.vec(g.add(g.mul(u, 5.0), g.mul(i, 17.0)), g.mul(fall, .075), g.mul(i, 3.1))
    q = g.vec(g.add(g.mul(u, 11.0), g.mul(i, 5.0)), g.mul(fall, .21), g.add(4.0, g.mul(tm, .35)))
    n = g.add(g.mul(g.noise(p, 1.0, 3, .6), .65), g.mul(g.noise(q, 1.0, 3, .6), .35))
    rim = g.mul(g.step(0, .28, u), g.step(1, .72, u))
    al = g.mul(g.step(.26, .60, g.add(g.mul(n, .95), g.mul(rim, .34), -.19)), g.step(0, .12, g.add(rim, 0.0)))
    al = g.mul(al, g.step(0, .14, f), am, g.mixf(f, .88, .66))
    b = g.new("ShaderNodeBsdfDiffuse"); g.put(b.inputs[0], g.mix(n, (.42, .48, .51), (.80, .83, .85)))
    tl = g.new("ShaderNodeBsdfTranslucent"); g.put(tl.inputs[0], (.55, .60, .63))
    m1 = g.new("ShaderNodeMixShader"); m1.inputs[0].default_value = .35; nt.links.new(b.outputs[0], m1.inputs[1]); nt.links.new(tl.outputs[0], m1.inputs[2])
    tr = g.new("ShaderNodeBsdfTransparent"); m2 = g.new("ShaderNodeMixShader"); g.put(m2.inputs[0], al)
    nt.links.new(tr.outputs[0], m2.inputs[1]); nt.links.new(m1.outputs[0], m2.inputs[2])
    o = g.new("ShaderNodeOutputMaterial"); nt.links.new(m2.outputs[0], o.inputs["Surface"])
    return mat


def mist_material():
    mat = bpy.data.materials.new("land_mist"); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear(); g = N(nt)
    tm = g.new("ShaderNodeValue"); tm.name = "time"; am = g.new("ShaderNodeValue"); am.name = "amount"; tm, am = tm.outputs[0], am.outputs[0]
    c = g.new("ShaderNodeTexCoord"); pos = c.outputs["Object"]; x, y, z = g.xyz(pos)
    oi = g.new("ShaderNodeObjectInfo").outputs["Random"]
    r = g.v("LENGTH", g.vec(x, y, g.mul(g.add(z, .35), .85)))
    p = g.vec(g.add(x, g.mul(oi, 50.0), g.mul(tm, .10)), g.sub(y, g.mul(tm, .16)), g.sub(z, g.mul(tm, .10)))
    n = g.noise(p, .75, 4, .62)
    d = g.mul(g.step(.98, .15, g.add(r, g.mul(g.sub(n, .5), 1.1))), g.step(-1.0, -.7, z), am, .020)
    v = g.new("ShaderNodeVolumeScatter"); g.put(v.inputs["Color"], (.97, .98, 1.0)); g.put(v.inputs["Density"], d); v.inputs["Anisotropy"].default_value = .35
    o = g.new("ShaderNodeOutputMaterial"); nt.links.new(v.outputs[0], o.inputs["Volume"])
    return mat
