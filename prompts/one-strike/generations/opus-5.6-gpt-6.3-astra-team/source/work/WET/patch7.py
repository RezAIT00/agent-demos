p='core/wet.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)>=1,(a[:80]); s=s.replace(a,b)
r('''        key = o.original.name
        if key not in cache:''','''        key = o.original.name
        if not it.is_instance or key not in cache:          # cheap test on the bounding box before touching the mesh
            bb = np.array([c[:] for c in o.bound_box]); M = np.array(it.matrix_world); mid = M[:3, :3] @ bb.mean(0) + M[:3, 3]; rad = np.linalg.norm(M[:3, :3] @ ((bb.max(0) - bb.min(0)) / 2)) * 1.01 + 1e-4
            if (rad > .006 or not it.is_instance) and not any(v.px(mid[None], rad)[4][0] or np.linalg.norm(v.pos - mid) < rad for v in views): continue
        if key not in cache:''')
a=s.index("            c = np.floor(p / cell).astype(np.int64)\n            for dx"); b=s.index("        return ok\n    @staticmethod")
s=s[:a]+'''            u = p / cell; c = np.floor(u).astype(np.int64); side = np.where(u - c < .5, -1, 1); live = np.nonzero(ok)[0]
            for dx in (0, 1):
                for dy in (0, 1):
                    for dz in (0, 1):
                        k = S.key(c[live] + side[live] * (dx, dy, dz)); a = np.searchsorted(keys, k); w = np.arange(len(live))
                        for e in range(9):
                            j = a[w] + e; w = w[j < len(keys)]; j = a[w] + e; w = w[keys[j] == k[w]]
                            if not len(w): break
                            i = live[w]; q = idx[a[w] + e]; hit = ((p[i] - P[q]) ** 2).sum(1) < ((r[i] + R[q]) * gap) ** 2
                            if own: hit &= q < me[i]
                            ok[i[hit]] = False
'''+s[b:]
r('cell = float(r.max()) * 2.05','cell = float(r.max()) * 4.05')
r('* 2.2, 60000, (max_beads - tot) * 4)','* 2.0, 40000, (max_beads - tot) * 4)')
open(p,'w',encoding='utf-8').write(s)
