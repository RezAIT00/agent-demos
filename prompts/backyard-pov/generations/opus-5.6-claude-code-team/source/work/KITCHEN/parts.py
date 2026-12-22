"""geometry shared by build.py and cloth.py"""
from kit import *
CT = .910                      # worktop top
CHAIR_BACK = dict(z=.925, y=.285, hw=.205)
RAIL = dict(x=3.708, z=.742, y0=-2.02, y1=-1.38)   # oven door handle bar (world), radius .011
def chair(mb, wood, M, seat=None, spind=6, top=.055):
    """spindle-back side chair. local: sitter faces -Y, floor z=0"""
    seat = seat or wood; n = 28; rings = []; M = M or Matrix()
    def out(k, z, dish=0):
        r = []
        for i in range(n):
            a = 2 * pi * i / n; c, s_ = cos(a), sin(a); e = 2 / 3.2; x = abs(c) ** e * (1 if c > 0 else -1) * .215; y = abs(s_) ** e * (1 if s_ > 0 else -1) * .205; x *= 1 - .10 * (y / .205)
            r.append((x * k, y * k, z - dish)); 
        return r
    mb.loft([out(.0, .418), out(.86, .418), out(.955, .424), out(.995, .436), out(1, .444), out(.985, .452), out(.95, .4555), out(.8, .449), out(.55, .443), out(.25, .441), out(.0, .4405)], seat, M, tint=.5)
    turn = [(.010, 0), (.0125, .004), (.0135, .05), (.0165, .12), (.0195, .20), (.0205, .235), (.015, .245), (.0205, .256), (.0215, .29), (.019, .34), (.0145, .385), (.0135, .43)]
    legs = {}
    for sx in (-1, 1):
        for sy in (-1, 1):
            a, b = Vector((sx * .205, sy * .205 - .005, 0)), Vector((sx * .155, sy * .15, .43)); d = b - a; q = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4(); mb.lathe(turn, wood, M @ Matrix.Translation(a) @ q @ S(1, 1, d.length / .43), 14, R.random()); legs[sx, sy] = (a, b)
    at = lambda k, t: legs[k][0].lerp(legs[k][1], t)
    def rung(p, q, r=.0095):
        P = [p.lerp(q, i / 8) for i in range(9)]; mb.tube(P, [r * (.72 + .5 * sin(pi * i / 8)) for i in range(9)], wood, M, 9)
    for sx in (-1, 1): rung(at((sx, -1), .42), at((sx, 1), .42)); rung(at((sx, -1), .62), at((sx, 1), .55), .008)
    rung((at((-1, -1), .42) + at((-1, 1), .42)) / 2, (at((1, -1), .42) + at((1, 1), .42)) / 2); rung(at((-1, -1), .5), at((1, -1), .5)); rung(at((-1, 1), .5), at((1, 1), .5), .008)
    B = CHAIR_BACK
    bow = lambda u: Vector((u * B["hw"], B["y"] + .032 * (1 - u * u) - .02, 0))
    for i in range(spind + 2):
        u = -1 + 2 * i / (spind + 1); o = abs(u) == 1; p0 = Vector((u * .168, .172 + .018 * (1 - u * u), .445)); p1 = bow(u * .93) + Vector((0, 0, B["z"] - .03)); m = p0.lerp(p1, .5) + Vector((0, -.012, 0)); r = .0125 if o else .0072
        P = smooth([p0, m, p1], 7); k = len(P); mb.tube(P, [r * (1.25 - .45 * abs(j / (k - 1) - .32) * 1.6) for j in range(k)], wood, M, 9)
    # steam-bent top rail
    N = 18; rg = []
    for i in range(N + 1):
        u = -1.06 + 2.12 * i / N; c = bow(u) + Vector((0, 0, B["z"] - .03 + top / 2 + .006 * (1 - u * u))); e = max(.35, 1 - max(0, abs(u) - .8) * 2.0); h = top / 2 * e; w = .0095
        tn = Vector((1, -.32 * u * .5, 0)).normalized(); nr = Vector((-tn.y, tn.x, 0)); rg.append([c + nr * (w * x) + Vector((0, 0, h * z)) for x, z in ((1, -.75), (1, .75), (.6, 1), (-.6, 1), (-1, .75), (-1, -.75), (-.6, -1), (.6, -1))])
    mb.loft(rg, wood, M, True, True, True, tint=.3)
