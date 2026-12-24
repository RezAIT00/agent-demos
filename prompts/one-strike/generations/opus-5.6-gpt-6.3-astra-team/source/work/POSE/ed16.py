f='core/samurai.py'; s=open(f).read()
def sub(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
sub('''    p = Vector(c["p"]) - d * c["along"] - e * .014
    return p, d, e''','''    # the blade is curved: put its edge point at z = along exactly on the contact, its local edge line along d
    z = c["along"]; R = 3.94; y = .0155 + R - math.sqrt(R * R - z * z) - (.031 - .010 * z / .6775); sl = z / R + .010 / .6775; k = 1 / math.hypot(1, sl)
    Z = (d + e * sl) * k; Y = (d * sl - e) * k; p = Vector(c["p"]) + e * c.get("bite", .0004) - Y * y - Z * z
    return p, Z, -Y''')
open(f,'w').write(s)
