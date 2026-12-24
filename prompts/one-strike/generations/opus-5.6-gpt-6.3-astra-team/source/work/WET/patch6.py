p='core/wet.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)>=1,(a[:80]); s=s.replace(a,b)
# thin out triangles that are smaller than a pixel, keep the area right with a weight
r('''keep = np.zeros(len(tr), bool)''','''keep = np.zeros(len(tr), bool); best = np.full(len(tr), 1e3, np.float32)''')
r('''keep |= ins & (((v.pos - cen) * fn).sum(1) > -.35 * d) & (d < maxd)''','''now = ins & (((v.pos - cen) * fn).sum(1) > -.35 * d) & (d < maxd); keep |= now; best = np.where(now, np.minimum(best, m), best)''')
r('''kid = np.array([list(KINDS).index(k) for k in kinds]); ki = kid[np.minimum(mi[keep], len(kid) - 1)]
''','''kid = np.array([list(KINDS).index(k) for k in kinds]); ki = kid[np.minimum(mi, len(kid) - 1)]
        ar = np.linalg.norm(np.cross(b - a, c3 - a), axis=1) / 2; pk = np.clip(ar / (best * best) / np.where(SOFT[ki], 6, 1.5), np.where(SOFT[ki], .02, .12), 1); keep &= _h(np.stack([np.arange(len(tr))] * 3, 1) * .37, 1) < pk; ki = ki[keep]; wt = (1 / pk[keep]).astype(np.float32)
''')
r('''nn[tr[keep]], ki, own.name))''','''nn[tr[keep]].astype(np.float32), ki, own.name, wt))''')
r('np.stack([a[keep], b[keep], c3[keep]], 1), nn','np.stack([a[keep], b[keep], c3[keep]], 1).astype(np.float32), nn')
r('def say(*a)','SOFT = np.array([k in ("lace", "cloth", "straw", "hair", "leather", "skin", "none") for k in KINDS])\ndef say(*a)')
r('bi = np.nonzero(~soft','bi = np.nonzero(~soft'); r('G_of = []\n','G_of = []; wgt = np.concatenate([p[4] for p in parts])\n')
r('axis=1) / 2\n    tab','axis=1) / 2 * wgt[O]\n    tab')
r('''        if h[0] is None: end = "edge"; break
            i = h[2]''','''        if h[0] is None: h = bvh.find_nearest(a, step * .9)
            if h[0] is None: end = "edge"; break
            i = h[2]''') if '''        if h[0] is None: end = "edge"; break
            i = h[2]''' in s else r('if h[0] is None: end = "edge"; break\n','if h[0] is None: h = bvh.find_nearest(a, step * .9)\n            if h[0] is None: end = "edge"; break\n')
open(p,'w',encoding='utf-8').write(s)
