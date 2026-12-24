p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
def r(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a[:70]); s=s.replace(a,b)
r("            low = a[a[:, 2] < pv[2] - .06] if 'chincord' in o.name else a      # chin cord: only its two tails hang, not the loop round the jaw\n            hd = low.mean(0) - pv;","            hd = a.mean(0) - pv;")
r("def settle(c, rig, pn=None):",'''def chin_cord(c, D):
    """the loop stays on helmet and jaw, only the two tails below the knot hang: gravity, then outwards until they lie on the throat lames"""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); lam = [o for o in c.objects if o.type == 'MESH' and "_yodare" in o.name and not o.hide_render]
    for o in [o for o in c.objects if "chincord" in o.name and o.type == 'MESH']:
        o["noswing"] = True; pv = np.array(list(o["pivot"])); n = len(o.data.vertices); a = np.empty(n * 3, np.float32); o.data.vertices.foreach_get("co", a); a = a.reshape(-1, 3).astype(float); d = pv[2] - a[:, 2]; k = np.clip(d / .035, 0, 1); k = k * k * (3 - 2 * k); k[a[:, 1] > pv[1] + .06] = 0
        low = d > .05; td = a[low].mean(0) - pv; g = D["head"].to_3x3().inverted() @ Vector((0, 0, -1)); th0 = math.atan2(g.y, -g.z) - math.atan2(td[1], -td[2]); b = _bvh(lam, dg) if lam else None; M = np.array(o.matrix_world)
        def bent(th): t = th * k; y, z = a[:, 1] - pv[1], a[:, 2] - pv[2]; return np.c_[a[:, 0], pv[1] + y * np.cos(t) - z * np.sin(t), pv[2] + y * np.sin(t) + z * np.cos(t)]
        pick = np.nonzero(d > .02)[0][::max(1, int((d > .02).sum() // 400))]
        for i in range(26):
            q = bent(th0 - math.radians(2 * i)); w = q[pick] @ M[:3, :3].T + M[:3, 3]
            if b is None or _deep(b, [Vector(x) for x in w], .03) > .0005: break
        me = o.data.copy(); me.name = o.name + "_hung"; me.vertices.foreach_set("co", q.astype(np.float32).ravel()); me.update(); o.data = me; print("POSE: chin cord", o.name, "gravity %.0f deg, pushed out %d deg" % (math.degrees(th0), 2 * i))
def settle(c, rig, pn=None):''')
r("apply(rig, D); hang(c, rig, D, pose);","apply(rig, D); chin_cord(c, D); hang(c, rig, D, pose);")
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
