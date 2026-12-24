p='work/WET/wet_p2.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
r('''        c = cache[key]
        if c is None: continue
''','''        c = cache[key] if it.is_instance else cache.pop(key)
        if c is None: continue
''')
# thin before projecting: object-level pixel size
r('''p = co @ M[:3, :3].T + M[:3, 3]; nn =''','''mo = min(max(np.linalg.norm(v.pos - mid) - rad, .02) / v.k for v in vs); e1 = co[tr[:, 1]] - co[tr[:, 0]]; e2 = co[tr[:, 2]] - co[tr[:, 0]]; a0 = np.linalg.norm(np.cross(e1, e2), axis=1) / 2 * abs(np.linalg.det(M[:3, :3])) ** (2 / 3); del e1, e2
        kinds = [guess(own, (m.original if m else None)) for m in mats] or [guess(own, None)]; kid = np.array([list(KINDS).index(k) for k in kinds]); ki = kid[np.minimum(mi, len(kid) - 1)]
        pk = np.clip(a0 / (mo * mo) / np.where(SOFT[ki], 6, 1.5), np.where(SOFT[ki], .02, .06), 1); q = np.random.default_rng(len(tr)).random(len(tr)) < pk; tr, ki, pk = tr[q], ki[q], pk[q].astype(np.float32)
        if not len(tr): continue
        p = (co @ M[:3, :3].T + M[:3, 3]).astype(np.float32); nn =''')
i=s.index("        kinds = [guess(own, (m.original if m else None)) for m in mats] or [guess(own, None)]; kid = np.array([list(KINDS).index(k) for k in kinds]); ki = kid[np.minimum(mi, len(kid) - 1)]\n        ar = "); j=s.index("        out.append((np.stack([a[keep]")
s=s[:i]+"        ki = ki[keep]; wt = 1 / pk[keep]\n"+s[j:]
r("; best = np.full(len(tr), 1e3, np.float32)",""); r("; keep |= now; best = np.where(now, np.minimum(best, m), best)","; keep |= now")
r('    return out, used','''    k = sum(len(x[0]) for x in out); cap = 1.3e6
    if k > cap:          # hard limit on memory: thin everything evenly
        g = np.random.default_rng(3); q = cap / k; out = [(T[w], N[w], K[w], nm, W[w] / q) for T, N, K, nm, W in out for w in (g.random(len(T)) < q,)]; out = [x for x in out if len(x[0])]
    return out, used''')
open(p,'w',encoding='utf-8').write(s)
