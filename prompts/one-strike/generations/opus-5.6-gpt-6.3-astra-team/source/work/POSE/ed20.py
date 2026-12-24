f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('for k in range(26, -1, -1):','sz = max((base @ q - pv).length for q in loc); low = [q for q in loc if (base @ q - pv).length > .5 * sz]\n            for k in range(16, -1, -1):')
sub('if _deep(hb, [M @ q for q in loc if (base @ q - pv).length > .07]) < .004: break','if sum(_deep(hb, [M @ q], .022) < .0 for q in low) > len(low) * .04: break')
sub('o["hang_off"] = best if best is not None else math.radians(52)','o["hang_off"] = best if best is not None else math.radians(12)')
open(f,'w').write(s)
