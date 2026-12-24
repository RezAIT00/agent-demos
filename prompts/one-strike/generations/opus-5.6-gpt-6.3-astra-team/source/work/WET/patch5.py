p='core/wet.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)>=1,(a[:80]); s=s.replace(a,b)
r('''        vs = [v for v in views if v.px(mid''','''        if it.is_instance and rad < .006:          # mail rings, stitches: shading only
            if key not in small: small.add(key); used.update((m.original, guess(own, m.original)) for m in mats if m)
            continue
        vs = [v for v in views if v.px(mid''')
r('cache = {}; used = set()','cache = {}; used = set(); small = set()')
r('tl = T.reshape(-1, 3); bvh','''bi = np.arange(len(T))
    if len(T) > 1.4e6:          # thin out laces and cloth in the ray-test tree
        soft = np.isin(K, [list(KINDS).index(k) for k in ("lace", "cloth", "straw", "hair", "leather")]); pk = max(.2, min(1, (1.4e6 - (~soft).sum()) / max(1, soft.sum()))); bi = np.nonzero(~soft | (rng.random(len(T)) < pk))[0]
    tl = T[bi].reshape(-1, 3); bvh''')
r('Ko, Oo = K, O.copy();','Ko, Oo = K[bi], O[bi];')
open(p,'w',encoding='utf-8').write(s)
