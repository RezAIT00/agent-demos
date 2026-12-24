p='work/WET/wet_p2.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
r("e2 = co[tr[:, 2]] - co[tr[:, 0]]; a0 = np.linalg.norm(np.cross(e1, e2), axis=1) / 2 *","e2 = co[tr[:, 2]] - co[tr[:, 0]]; cr = np.cross(e1, e2); flip = -1. if float(((co[tr[:, 0]] - (lo + hi) / 2) * cr).sum()) * np.linalg.det(M[:3, :3]) < 0 else 1.          # some meshes are wound inside out\n        a0 = np.linalg.norm(cr, axis=1) / 2 *")
r("; del e1, e2","; del e1, e2, cr")
r("fn = unit(np.cross(b - a, c3 - a)); keep","fn = unit(np.cross(b - a, c3 - a)) * flip; keep")
r("nn[tr[keep]].astype(np.float32), ki,","(lambda q, f: np.where((q * f[:, None]).sum(2, keepdims=True) < 0, -q, q))(nn[tr[keep]], fn[keep]).astype(np.float32), ki,")
# hero: way points, and always on the side the camera sees
r("start = world point on (or near) the surface at frame f0.","start = world point on (or near) the surface at frame f0, or a LIST of points to follow (e.g. the front line of a fang, last = where it hangs).")
r("axis=1) < .15]; bvh","axis=1) < .15]; eye = S.scene.camera.evaluated_get(dg).matrix_world.translation; bvh")
r("T = T[np.linalg.norm(T.mean(1) - np.array(start)","way = [Vector(q[:3]) for q in start] if hasattr(start[0], '__len__') else None; first = way[0] if way else Vector(start); T = T[np.linalg.norm(T.mean(1) - np.array(first)")
r("h = bvh.find_nearest(Vector(start)); p, nr = h[0], h[1].normalized();","""def snap(q):          # the skin in front of q as the camera sees it
            to = (eye - q).normalized(); h = bvh.ray_cast(q + to * .012, -to, .03); h = h if h[0] is not None else bvh.find_nearest(q); return h[0], (h[1] if h[1].dot(eye - h[0]) >= 0 else -h[1]).normalized()
        p, nr = snap(first);""")
i=s.index("        for _ in range(900 if way_mm"); j=s.index("        if len(pts) < 5: say(\"hero: no way")
body=s[i:j]
s=s[:i]+'''        if way:
            for u, v in zip(way[:-1], way[1:]):
                for k in range(1, 13): p, nr = snap(u.lerp(v, k / 12)); pts.append(p.copy()); ns.append(nr.copy())
        else:
'''+"".join("    "+l+"\n" for l in body.rstrip("\n").split("\n"))+s[j:]
r('say("hero: no way down from", tuple(start))','say("hero: no way down from", tuple(first))')
open(p,'w',encoding='utf-8').write(s)
