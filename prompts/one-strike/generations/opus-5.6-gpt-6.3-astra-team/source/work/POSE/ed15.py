f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('or "cord" in o.name.lower(); R','or "cord" in o.name.lower() or "sageo" in o.name.lower(); R')
sub('if swing and (shot in ("S05", "S10") or f == 0):','if swing and (shot in ("S05", "S10") and (f % 4 == 0 or f in (1, 2, 6, 10) or f >= N) or f == 0):')
open(f,'w').write(s)
