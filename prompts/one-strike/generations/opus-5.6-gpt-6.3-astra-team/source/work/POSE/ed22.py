f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('''    if hb:
        for o in by("kusazuri"):''','''    sb = _bvh([o for o in by("upperplates", "_cloth") if o.get("part") == "SLEEVES"], dg)
    for hb, pieces, top in ((hb, by("kusazuri"), 16), (sb, [o for o in by("_sode.") if o.get("hang_axis") is not None], 22)):
        for o in pieces if hb else ():''')
sub('for k in range(16, -1, -1):','for k in range(top, -1, -1):')
open(f,'w').write(s)
