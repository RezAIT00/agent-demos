p='work/WET/wet_p2.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)>=1,(a[:80]); s=s.replace(a,b)
r('bead_mm=(.6, 3.), film','bead_mm=(.6, 5.), film'); r('bead_mm=(0.6, 3) ','bead_mm=(0.6, 5) ')
r('def free(S, p, r, gap):\n        ok = np.ones(len(p), bool)','def free(S, p, r, gap, own=False):\n        """own: p are the beads in the grid themselves; of two that overlap the earlier one stays"""\n        ok = np.ones(len(p), bool); me = np.arange(len(p))')
r('q = idx[j]; ok &= ~(hit &','q = idx[j]; hit = hit & (q < me) if own else hit; ok &= ~(hit &')
a=s.index("        edges = np.geomspace(hi, lo, 8)"); b=s.index("            if tot >= max_beads: break")
s=s[:a]+'''        edges = np.geomspace(hi, lo, 8); cover = [.05, .09, .11, .10, .08, .065, .055]
        for a, b, cv in zip(np.repeat(edges[:-1], 2), np.repeat(edges[1:], 2), np.repeat(cover, 2)):
            rm = (a + b) / 2; wt = tab[K, 1]; A = (area * wt).sum(); k = min(A * cv * density / (np.pi * rm * rm) * 2.2, 60000, (max_beads - tot) * 4)
            s = sample(k, wt)
            if s is None: break
            P, Q, kk, o = s; r = rng.uniform(b, a, len(P)); cl = vnoise(P * 38, seed) * .6 + vnoise(P * 140, seed + 3) * .4; up = -(Q @ down); steep = 1 - np.abs(up)
            keep = (rng.random(len(P)) < sstep(.12, .5, cl) * (.72 + .28 * up)) & (r < hi * (1 - .5 * steep) * (.75 + .5 * cl)); P, Q, kk, o, r = P[keep], Q[keep], kk[keep], o[keep], r[keep]
            if not len(P): continue
            f = grid.free(P, r, .97); P, Q, kk, o, r = P[f], Q[f], kk[f], o[f], r[f]
            if not len(P): continue
            own = Grid(); own.add(P, r); f = own.free(P, r, .97, True); P, Q, kk, o, r = P[f], Q[f], kk[f], o[f], r[f]
            ok, mm = seen(P, Q); ok &= r > mm * 1.0
            if shelter and len(P):
                for j in np.nonzero(ok)[0]:
                    if bvh.ray_cast(Vector(P[j] + Q[j] * .003), Vector((.12, .1, 1)).normalized(), 1.5)[0] is not None and rng.random() > .3: ok[j] = False
            P, Q, kk, o, r, mm = P[ok], Q[ok], kk[ok], o[ok], r[ok], mm[ok]; grid.add(P, r); got.append((P, Q, kk, o, r, mm)); tot += len(P)
'''+s[b:]
open(p,'w',encoding='utf-8').write(s)
