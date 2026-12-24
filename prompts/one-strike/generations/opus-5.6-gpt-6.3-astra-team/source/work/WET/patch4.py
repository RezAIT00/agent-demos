p='core/wet.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s
    assert s.count(a)>=1,(a[:80]); s=s.replace(a,b)
r('"cloth under hakama fabric','"cloth under thread lining seam stitch _asa kikko hakama fabric')
r('own.name))\n    return out','own.name)); used.update((m.original, k) for m, k in zip(mats, kinds) if m)\n    return out, used')
r('out = []; cache = {}','out = []; cache = {}; used = set()')
r('parts = gather(','parts, seenmats = gather(')
r('''    if film > 0:
''','''    if film > 0:
        for m, k in seenmats: film_mat(m, k, film, float(sstep(.0004, .0012, near)))      # also materials of instanced meshes
''')
open(p,'w',encoding='utf-8').write(s)
