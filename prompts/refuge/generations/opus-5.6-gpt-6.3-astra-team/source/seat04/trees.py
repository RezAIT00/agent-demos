"""Seat 04: birches. Each tree = one mesh object (wood + loose spray points) with one GN modifier driven by CTRL growth.
Growth formula per vertex: C(h*s0) + s1*d1 + s2*d2 + rn*rs, so every stage is continuous. Leaves are instanced twig sprays whose own leaves flutter."""
from s4lib import *
GA = math.radians(137.508)


def bend(P, h):
    """trunk centreline offset at height h, P = (ax,wx,px, ay,wy,py, lx,ly)"""
    ax, wx, px, ay, wy, py, lx, ly = P
    return Vector((ax * (math.sin(wx * h + px) - math.sin(px)) + lx * h, ay * (math.sin(wy * h + py) - math.sin(py)) + ly * h, h))


# ------------------------------------------------------------------ materials
def materials():
    lf, g = new_mat("S4_leaf"); out = g.n("ShaderNodeOutputMaterial")
    rnd = sh_attr(g, "rnd").outputs["Fac"]; ye = sh_attr(g, "yellow", "INSTANCER").outputs["Fac"]; ti = sh_attr(g, "tint", "INSTANCER").outputs["Fac"]; vein = sh_attr(g, "vein").outputs["Fac"]
    f = g.m("ADD", g.mul(rnd, 0.55), g.mul(ti, 0.45), clamp=True)
    gr = ramp(g, f, [(0.0, (0.030, 0.085, 0.012)), (0.5, (0.055, 0.135, 0.016)), (1.0, (0.105, 0.190, 0.022))])
    yl = ramp(g, f, [(0.0, (0.24, 0.18, 0.015)), (0.5, (0.50, 0.28, 0.015)), (1.0, (0.60, 0.36, 0.03))])
    yk = g.smooth(g.add(ye, g.mul(g.sub(rnd, 0.5), 0.5)), 0.35, 0.75)
    c = mixc(g, yk, gr, yl); c = mixc(g, g.mul(vein, 0.35), c, (0.20, 0.26, 0.07))
    p = g.n("ShaderNodeBsdfPrincipled"); g.set(p.inputs["Base Color"], c); p.inputs["Roughness"].default_value = 0.48; p.inputs["Specular IOR Level"].default_value = 0.4
    tr = g.n("ShaderNodeBsdfTranslucent"); g.set(tr.inputs["Color"], mixc(g, 1.0, c, (2.6, 2.7, 1.3), "MULTIPLY"))
    mx = g.n("ShaderNodeMixShader"); mx.inputs[0].default_value = 0.52
    g.t.links.new(p.outputs[0], mx.inputs[1]); g.t.links.new(tr.outputs[0], mx.inputs[2]); g.t.links.new(mx.outputs[0], out.inputs[0])

    sl, g = new_mat("S4_leaf_sapling"); out = g.n("ShaderNodeOutputMaterial"); rnd = sh_attr(g, "rnd").outputs["Fac"]; vein = sh_attr(g, "vein").outputs["Fac"]
    c = ramp(g, rnd, [(0.0, (0.13, 0.30, 0.020)), (0.5, (0.20, 0.40, 0.028)), (1.0, (0.32, 0.50, 0.05))]); c = mixc(g, g.mul(vein, 0.4), c, (0.42, 0.52, 0.16))
    p = g.n("ShaderNodeBsdfPrincipled"); g.set(p.inputs["Base Color"], c); p.inputs["Roughness"].default_value = 0.42
    g.set(p.inputs["Emission Color"], c); p.inputs["Emission Strength"].default_value = 0.50
    tr = g.n("ShaderNodeBsdfTranslucent"); g.set(tr.inputs["Color"], mixc(g, 1.0, c, (2.3, 1.9, 1.6), "MULTIPLY")); mx = g.n("ShaderNodeMixShader"); mx.inputs[0].default_value = 0.6
    g.t.links.new(p.outputs[0], mx.inputs[1]); g.t.links.new(tr.outputs[0], mx.inputs[2]); g.t.links.new(mx.outputs[0], out.inputs[0])

    bk, g = new_mat("S4_bark"); out = g.n("ShaderNodeOutputMaterial")
    rad = sh_attr(g, "rad").outputs["Fac"]; hh = sh_attr(g, "hgt").outputs["Fac"]; ang = sh_attr(g, "ang", "GEOMETRY").outputs["Fac"]; scar = sh_attr(g, "scar").outputs["Fac"]
    uv = sh_attr(g, "buv").outputs["Vector"]                                      # (cos a, sin a, h) * scale: seamless around the trunk
    def nz(scale, detail=3.0, rough=0.55, v=None):
        nd = g.n("ShaderNodeTexNoise"); g.set(nd.inputs["Vector"], v if v is not None else uv); g.set(nd.inputs["Scale"], scale); nd.inputs["Detail"].default_value = detail; nd.inputs["Roughness"].default_value = rough
        return nd.outputs[0]
    big = nz(2.2, 3); 
    flat = g.v("MULTIPLY", uv, (1.0, 1.0, 9.0)); len1 = nz(2.6, 2.5, 0.5, flat)                  # lenticels: thin horizontal dashes
    flat2 = g.v("MULTIPLY", uv, (0.7, 0.7, 26.0)); len2 = nz(3.0, 2.0, 0.5, flat2)
    fine = nz(30, 4, 0.6)
    age = g.smooth(rad, 0.0065, 0.016)                                           # radius decides thin red-brown -> white
    mid = g.smooth(rad, 0.0030, 0.0085)
    blot = g.smooth(nz(1.15, 3, 0.6, g.v("MULTIPLY", uv, (0.8, 0.8, 1.7))), 0.63, 0.70)
    dash = g.m("MAXIMUM", g.smooth(len1, 0.62, 0.68), g.mul(g.smooth(len2, 0.60, 0.68), 0.8))
    white = ramp(g, g.m("ADD", g.mul(big, 0.7), g.mul(fine, 0.35)), [(0.25, (0.36, 0.30, 0.25)), (0.45, (0.60, 0.55, 0.49)), (0.62, (0.74, 0.71, 0.66)), (0.8, (0.80, 0.78, 0.74))])
    peel = g.mul(g.smooth(nz(1.5, 4, 0.6, g.v("MULTIPLY", uv, (1.0, 1.0, 3.2))), 0.60, 0.66), 0.85)
    white = mixc(g, peel, white, (0.42, 0.24, 0.14))                              # fresh salmon under the peel
    white = mixc(g, dash, white, (0.035, 0.028, 0.024)); white = mixc(g, g.mul(blot, 0.88), white, (0.040, 0.032, 0.028))
    brown = ramp(g, fine, [(0.3, (0.055, 0.022, 0.013)), (0.7, (0.13, 0.055, 0.030))])
    twig = ramp(g, fine, [(0.3, (0.030, 0.012, 0.008)), (0.7, (0.060, 0.026, 0.015))])
    c = mixc(g, mid, twig, brown); c = mixc(g, age, c, white)
    foot = g.m("MULTIPLY", g.sub(1.0, g.smooth(g.add(hh, g.mul(g.sub(big, 0.5), 0.45)), 0.02, 0.38)), g.smooth(rad, 0.012, 0.022))       # dark furrowed base
    foot = g.mul(foot, g.smooth(g.m("ADD", g.mul(len1, 0.4), g.mul(nz(5, 4), 0.6)), 0.36, 0.52))
    sc = g.m("MAXIMUM", foot, g.smooth(g.add(scar, g.mul(g.sub(fine, 0.5), 0.5)), 0.35, 0.6), clamp=True)
    c = mixc(g, g.mul(sc, 0.94), c, (0.022, 0.018, 0.016))
    geo = g.n("ShaderNodeNewGeometry"); up = g.sep(geo.outputs["Normal"])[2]       # moss film on tops of roots
    root = sh_attr(g, "root").outputs["Fac"]
    ridge = nz(5.5, 5, 0.65, g.v("MULTIPLY", uv, (2.6, 2.6, 0.45))); pit = nz(16, 4, 0.65)
    rc_ = ramp(g, g.add(g.mul(ridge, 0.7), g.mul(pit, 0.3)), [(0.32, (0.012, 0.009, 0.007)), (0.46, (0.060, 0.043, 0.030)), (0.56, (0.150, 0.115, 0.084)), (0.70, (0.30, 0.255, 0.20))])
    root = g.m("MAXIMUM", root, g.mul(g.smooth(rad, 0.010, 0.018), g.sub(1.0, g.smooth(g.add(hh, g.mul(g.sub(nz(4, 4, 0.65, g.v("MULTIPLY", uv, (1.6, 1.6, 0.5))), 0.5), 0.55)), 0.10, 0.24)))); c = mixc(g, root, c, rc_)
    ms = g.m("MULTIPLY", g.m("MULTIPLY", g.smooth(up, 0.25, 0.85), g.smooth(nz(6, 3), 0.42, 0.56)), g.m("MAXIMUM", g.mul(root, 0.9), g.mul(foot, 0.5))); c = mixc(g, ms, c, (0.055, 0.12, 0.012))
    pl = sh_attr(g, "peel").outputs["Fac"]; c = mixc(g, g.mul(g.smooth(pl, 0.05, 0.4), 0.8), c, mixc(g, pl, (0.66, 0.58, 0.50), (0.52, 0.36, 0.25)))
    p = g.n("ShaderNodeBsdfPrincipled"); g.set(p.inputs["Base Color"], c); g.set(p.inputs["Roughness"], g.m("ADD", 0.55, g.mul(sc, 0.3)))
    bp = g.n("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.7; g.set(bp.inputs["Distance"], g.add(0.0015, g.mul(root, 0.005)))
    g.set(bp.inputs["Height"], g.add(g.mul(root, g.mul(ridge, 2.0)), g.m("ADD", g.m("SUBTRACT", g.mul(fine, 0.4), g.mul(dash, 0.5)), g.m("SUBTRACT", g.mul(nz(12, 4, 0.65), 0.9 ), g.mul(sc, 0.6)))))
    g.t.links.new(bp.outputs[0], p.inputs["Normal"]); g.t.links.new(p.outputs[0], out.inputs[0])
    return lf, bk


# ------------------------------------------------------------------ leaf + sprays
def birch_leaf(mb, piv, d, up, L, rnd, ph, W=0.40, pet=0.35, fine=False):
    """ovate pointed birch leaf with petiole and a toothed-looking outline. piv = where the petiole meets the twig"""
    side = d.cross(up)
    if side.length < 1e-3: side = d.cross(Vector((1, 0, 0)))
    side.normalize(); nr = side.cross(d).normalized(); ax = side
    at = dict(piv=piv, ax=ax, rnd=rnd, ph=ph)
    pl = L * pet; r = 0.00045
    a = [mb.vert(piv + side * r, vein=1.0, **at), mb.vert(piv - side * r, vein=1.0, **at)]; e = piv + d * pl - nr * (pl * 0.12)
    b = [mb.vert(e + side * r, vein=1.0, **at), mb.vert(e - side * r, vein=1.0, **at)]; mb.face(a[0], a[1], b[1], b[0], mat=0)
    prof = [(0.0, 0.10), (0.07, 0.56), (0.18, 0.90), (0.31, 1.0), (0.47, 0.87), (0.64, 0.60), (0.80, 0.32), (0.92, 0.12), (1.0, 0.0)]
    if fine:                                                # toothed edge for the sapling, seen larger
        q = []
        for i in range(17):
            x = i / 17; w = np.interp(x, [a for a, _ in prof], [b for _, b in prof]); q.append((x, w * (1.07 if i % 2 else 0.93) if i else w))
        prof = q + [(1.0, 0.0)]
    prev = None
    for t, w in prof:
        c = e + d * (L * t) - nr * (L * 0.22 * t * t); hw = L * W * w
        if w == 0.0:
            tip = mb.vert(c, vein=0.6, **at); mb.face(prev[0], prev[1], tip); mb.face(prev[1], prev[2], tip); break
        row = [mb.vert(c + side * hw + nr * (hw * 0.32) - d * (hw * 0.10), vein=0.0, **at), mb.vert(c, vein=0.9, **at), mb.vert(c - side * hw + nr * (hw * 0.32) - d * (hw * 0.10), vein=0.0, **at)]
        if prev:
            mb.face(prev[0], prev[1], row[1], row[0]); mb.face(prev[1], prev[2], row[2], row[1])
        prev = row


def flutter_group():
    """leaf flutter around each petiole"""
    ng = bpy.data.node_groups.new("S4_flutter", "GeometryNodeTree"); g = G(None, tree=ng); ng.is_modifier = True
    g.sock("Geometry", "OUTPUT", "NodeSocketGeometry"); g.sock("Geometry", "INPUT", "NodeSocketGeometry"); g.sock("Amp", default=1.0)
    gi = g.n("NodeGroupInput").outputs; go = g.n("NodeGroupOutput"); t = g.seconds(); ph = g.attr("ph")
    gust = g.add(0.55, g.mul(0.45, g.sin(g.add(g.mul(t, 1.1), g.mul(ph, 0.35)))))
    a = g.mul(g.mul(gi["Amp"], gust), g.add(g.mul(0.16, g.sin(g.add(g.mul(t, 7.3), g.mul(ph, 5.0)))), g.mul(0.10, g.sin(g.add(g.mul(t, 11.9), g.mul(ph, 9.0))))))
    vr = g.n("ShaderNodeVectorRotate", rotation_type="AXIS_ANGLE"); g.set(vr.inputs["Vector"], g.n("GeometryNodeInputPosition")); g.set(vr.inputs["Center"], g.attr("piv", "FLOAT_VECTOR"))
    g.set(vr.inputs["Axis"], g.attr("ax", "FLOAT_VECTOR")); g.set(vr.inputs["Angle"], a)
    g.t.links.new(g.setpos(gi["Geometry"], vr.outputs[0]), go.inputs[0])
    return ng


def spray(rng, L, n, leafL, droop):
    """thin twig starting along +X, hanging down, alternate leaves, 1-2 side twigs"""
    mb = MB()
    def twig(p0, d0, L, n, r0, ph0):
        pts = []; p = Vector(p0); d = Vector(d0).normalized(); m = 9
        for i in range(m + 1):
            pts.append(p.copy()); d = (d + Vector((rng.uniform(-.10, .10), rng.uniform(-.10, .10), -droop * (0.35 + 0.65 * i / m) * 0.42))).normalized(); p = p + d * (L / m)
        prev = None
        for i, q in enumerate(pts):
            t = i / m; r = r0 * (1 - 0.75 * t); dd = (pts[min(i + 1, m)] - pts[max(i - 1, 0)]); a, b = frame_from(dd, Vector((0.1, 1, 0.1)))
            ring = [mb.vert(q + (a * math.cos(k * 2.0944) + b * math.sin(k * 2.0944)) * r, piv=q, ax=a, ph=0.0, rnd=0.5, vein=0.0, rad=r, hgt=1.0, buv=Vector((math.cos(k * 2.09), math.sin(k * 2.09), L * t * 10))) for k in range(3)]
            if prev:
                for k in range(3): mb.face(prev[k], prev[(k + 1) % 3], ring[(k + 1) % 3], ring[k], mat=1)
            prev = ring
        for i in range(n):
            t = 0.10 + 0.90 * (i + 0.5) / n if n > 1 else 1.0; x = t * m; k = min(int(x), m - 1); q = pts[k].lerp(pts[k + 1], x - k); T = (pts[k + 1] - pts[k]).normalized()
            s1, s2 = frame_from(T); sg = 1 if i % 2 else -1; a = ph0 + (0 if sg > 0 else math.pi) + rng.uniform(-0.7, 0.7); o = s1 * math.cos(a) + s2 * math.sin(a)
            d = (T * 0.45 + o * 0.75 + Vector((0, 0, -0.62 + rng.uniform(-.25, .25)))).normalized(); up = (Vector((0, 0, 1)) + o * 0.5 + Vector((rng.uniform(-.7, .7), rng.uniform(-.7, .7), 0))).normalized()
            birch_leaf(mb, q, d, up, leafL * (0.72 + 0.38 * math.sin(math.pi * min(1, t * 0.85 + 0.1))) * rng.uniform(0.85, 1.15), rng.random(), rng.uniform(0, 6.28), W=rng.uniform(0.36, 0.43))
        return pts
    pts = twig((0, 0, 0), (1, 0, rng.uniform(-0.1, 0.3)), L, n, 0.0014, rng.uniform(0, 6))
    for j in range(2):
        k = 2 + 2 * j; s = 1 if j else -1; T = (pts[k + 1] - pts[k]).normalized(); d = (T * 0.8 + Vector((0, s * 0.7, 0.1)))
        twig(pts[k], d, L * rng.uniform(0.35, 0.5), max(3, n // 3), 0.0010, rng.uniform(0, 6))
    return mb


def sprays(lf, bk):
    rng = random.Random(11); ng = flutter_group(); obs = []
    for i, (L, n, l, d) in enumerate([(0.34, 11, 0.043, 1.0), (0.28, 9, 0.046, 0.8), (0.42, 13, 0.041, 1.25), (0.24, 8, 0.048, 0.6), (0.38, 12, 0.044, 1.1), (0.31, 10, 0.040, 0.9)]):
        o = spray(rng, L, n, l, d).obj("S4_spray_%02d" % i, [lf, bk]); add_mod(o, ng, drive_growth=False, Amp=0.67); obs.append(o)
    return src_collection("S4_SRC_sprays", obs), len(obs)


# ------------------------------------------------------------------ tree skeleton -> mesh
def tree_mesh(name, seed, H, R, P, bk, crown0=0.28, nprim=26, spread=1.0, sides=12, side_rule=None, bstart=(0.69, 0.80), roots=None, fine=1.0, blen=0.30, spray_density=1.0, curls=0, lod=0):
    """side_rule(world_offset_at_final) -> bool keep primary / length factor"""
    rng = random.Random(seed); mb = MB(); sp = []
    def ring_tube(pts, radii, n, ha_d1_d2, b1, b2, scars=None, root=0.0, hts=None, wsc=None):
        prev = None; m = len(pts); L = 0.0; pp = pts[0]
        for i in range(m):
            L += (pts[i] - pp).length; pp = pts[i]; dd = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]; a, b = frame_from(dd, Vector((0.07, 1, 0.05))); r = radii[i]
            ha, d1, d2 = ha_d1_d2[i]; ring = []
            for k in range(n):
                an = 2 * math.pi * k / n; e = a * math.cos(an) + b * math.sin(an); rr = r
                if hts is not None:                     # trunk: slight flutes, flare at the foot
                    rr = r * (1 + 0.035 * math.sin(3 * an + hts[i] * 1.3) + 0.42 * math.exp(-hts[i] / 0.09) * (0.55 + 0.45 * math.cos(4 * an + 0.6)))
                if root: rr = r * (1 + 0.13 * math.sin(3 * an + L * 22) + 0.08 * math.sin(5 * an - L * 41 + 1.3) + 0.05 * math.sin(8 * an + L * 60))
                hv = hts[i] if hts is not None else L; rk = max(r, 0.004)
                ring.append(mb.vert(pts[i], ha=ha, d1=d1, d2=d2, rn=e * rr, b1=b1, b2=b2, rfin=r, hgt=hv if hts is not None else 9.0, root=(root * min(1.0, 0.62 + 2.5 * i / m)),
                                    buv=Vector((math.cos(an) * rk * 14, math.sin(an) * rk * 14, hv * 5.0 + seed)), scar=(scars[i][k] if scars else 0.0), ph=(d1.length * 1.3 + b1 * 40)))
            if prev:
                for k in range(n): mb.face(prev[k], prev[(k + 1) % n], ring[(k + 1) % n], ring[k])
            prev = ring
        c = mb.vert(pts[-1], ha=ha_d1_d2[-1][0], d1=ha_d1_d2[-1][1], d2=ha_d1_d2[-1][2], rn=Vector((0, 0, 0)), b1=b1, b2=b2, rfin=radii[-1], hgt=9.0, root=root, buv=Vector((0, 0, L * 5)), ph=0.0)
        for k in range(n): mb.face(prev[k], prev[(k + 1) % n], c)
    Z = Vector((0, 0, 0))
    def rt(h): u = h / H; return R * ((1 - u) ** 0.85 * 0.93 + 0.07 * (1 - u) + 0.02)
    # primaries first (their scars mark the trunk)
    prim = []; az = rng.uniform(0, 6.28)
    for i in range(nprim):
        u = crown0 + (0.985 - crown0) * ((i + rng.uniform(-.3, .3)) / (nprim - 1)); u = min(max(u, crown0), 0.985); az += GA + rng.uniform(-.35, .35)
        prim.append((u, az % 6.283))
    # trunk
    m = int(46 * fine); pts = [bend(P, H * (i / m) ** 1.12) for i in range(m + 1)]; hs = [H * (i / m) ** 1.12 for i in range(m + 1)]
    scars = []
    for h in hs:
        row = []
        for k in range(sides):
            an = 2 * math.pi * k / sides; v = 0.0
            for u, a in prim:                           # black chevron under each branch
                dz = h - u * H; da = abs((an - a + math.pi) % (2 * math.pi) - math.pi)
                if -0.14 < dz + da * 0.06 < 0.07 and da < 1.25: v = max(v, 1.25 * (1 - da / 1.25) * (1 - abs(dz + da * 0.06 + 0.025) / 0.12))
            row.append(v)
        scars.append(row)
    ring_tube(pts, [rt(h) for h in hs], sides, [(h, Z, Z) for h in hs], 0.0, 0.0, scars, hts=hs)
    # crown
    for i, (u, a) in enumerate(prim):
        h = u * H; p0 = bend(P, h); s = (u - crown0) / (1 - crown0); L = H * blen * spread * (0.42 + 1.0 * math.sin(math.pi * min(1, 0.22 + 0.80 * s)) * (1 - 0.55 * s)) * rng.uniform(0.8, 1.15) * (1 - 0.35 * s)
        o = Vector((math.cos(a), math.sin(a), 0))
        if side_rule:
            k = side_rule(p0, o, L)
            if k <= 0.05: continue
            L *= k
        r0 = min(rt(h) * 0.42, 0.0030 + L * 0.0085); el = math.radians(rng.uniform(38, 56) - 18 * s)          # from vertical
        d = (o * math.sin(el) + Vector((0, 0, math.cos(el)))).normalized(); q = Z.copy(); m = 9; bp = [q.copy()]
        for k in range(m):
            t = k / m; d = (d + Vector((rng.uniform(-.09, .09), rng.uniform(-.09, .09), rng.uniform(-.05, .05) - 0.16 * t * t * (1.2 - s) * 2.2))).normalized(); q = q + d * (L / m); bp.append(q.copy())
        b1 = bstart[0] + (bstart[1] - bstart[0]) * (0.15 + 0.85 * s) * rng.uniform(0.85, 1.0)
        ring_tube([p0 + x for x in bp], [r0 * (1 - 0.80 * k / m) for k in range(m + 1)], 3 if lod else 5, [(h, x, Z) for x in bp], b1, 0.0)
        # secondaries
        ns = max(2, int(round(L * 6.5)))
        for j in range(ns):
            t = 0.22 + 0.72 * (j + rng.random() * 0.6) / ns; x = t * m; k = min(int(x), m - 1); q0 = bp[k].lerp(bp[k + 1], x - k); T = (bp[k + 1] - bp[k]).normalized(); s1, s2 = frame_from(T)
            sg = 1 if j % 2 else -1; e = (s1 * sg * rng.uniform(0.7, 1.0) + s2 * rng.uniform(-0.25, 0.5)); l2 = L * (0.46 * (1 - t) + 0.16) * rng.uniform(0.75, 1.2); d = (T * 0.75 + e * 0.75).normalized(); q = Z.copy(); m2 = 6; tp = [q.copy()]
            for kk in range(m2):
                d = (d + Vector((rng.uniform(-.13, .13), rng.uniform(-.13, .13), -0.17 * (kk / m2) - 0.03))).normalized(); q = q + d * (l2 / m2); tp.append(q.copy())
            b2 = b1 + 0.03 + 0.04 * t; r2 = max(0.0016, r0 * (1 - 0.8 * t) * 0.55)
            if not lod: ring_tube([p0 + q0 + x for x in tp], [r2 * (1 - 0.6 * kk / m2) for kk in range(m2 + 1)], 3, [(h, q0, x) for x in tp], b1, b2)
            nsp = max(1, int(round(l2 * 8.5 * spray_density + 0.4)))
            for z in range(nsp):
                tt = 1.0 if z == 0 else rng.uniform(0.25, 0.95); x2 = tt * m2; k2 = min(int(x2), m2 - 1); w = tp[k2].lerp(tp[k2 + 1], x2 - k2); T2 = (tp[k2 + 1] - tp[k2]).normalized(); an = math.atan2(T2.y, T2.x) + (0 if z == 0 else rng.choice((-1, 1)) * rng.uniform(0.4, 1.1))
                sp.append((p0 + q0 + w, h, q0.copy(), w.copy(), b1, b2, an, rng.uniform(0.75, 1.15), rng.random()))
        x = bp[-1]; sp.append((p0 + x, h, x.copy(), Z.copy(), b1, b1 + 0.05, a, 1.0, rng.random()))
    for c in range(curls):                              # papery bark curls, real geometry
        h = 0.10 + (0.60 * H) * rng.random() ** 1.3; a0 = rng.uniform(0, 6.28); sg = rng.choice((-1, 1)); span = rng.uniform(0.7, 2.4); hh_ = rng.uniform(0.004, 0.026) * rng.uniform(0.5, 1); r = rt(h) * 1.012; lift = rng.uniform(0.06, 0.42) * r; m = 7; prev = None
        for i in range(m + 1):
            t = i / m; an = a0 + sg * span * t; rr = r + lift * t ** 3; taper = (1 - 0.7 * t * t) * (0.75 + 0.25 * math.sin(9 * t + h * 50)); sag = -0.5 * hh_ * t * t; row = []
            for z in (-1, 0, 1):
                hv = h + z * hh_ * 0.5 * taper + sag; rad_ = rr + 0.0012 * abs(z) * t
                row.append(mb.vert(bend(P, hv), ha=hv, d1=Z, d2=Z, rn=Vector((math.cos(an) * rad_, math.sin(an) * rad_, 0)), b1=0.0, b2=0.0, rfin=max(rt(h), 0.017), hgt=max(hv, 0.5), root=0.0, buv=Vector((math.cos(an) * r * 14, math.sin(an) * r * 14, hv * 5.0 + seed + 3)), scar=0.0, ph=0.0, peel=0.35 + 0.65 * t))
            if prev:
                for k in range(2): mb.face(prev[k], prev[k + 1], row[k + 1], row[k])
            prev = row
    top = bend(P, H); sp.append((top, H, Z, Z, 0.72, 0.8, 1.0, 0.8, 0.5)); sp.append((top, H, Z, Z, 0.72, 0.8, 4.0, 0.7, 0.2))
    if roots: roots(mb, ring_tube, rng, sp)
    for kk, (p, h, d1, d2, b1, b2, an, sc, rn) in enumerate(sp):
        mb.vert(p, id=kk + 1, var=kk, ha=h, d1=d1, d2=d2, b1=b1, b2=b2, spr=1.0, yaw=an, ssz=sc, tint=rn, rfin=0.0, ph=rn * 6.28)
    return mb.mesh(name, [bk]), len(sp)


def stem_wind(g, h, t, sd, sway, sap, age):
    """sideways displacement of the main stem at height h. Trunk and sapling shoots BOTH use this, so attachments can never drift off."""
    hn = g.div(h, 4.5); lean = g.mul(g.mul(hn, hn), sway)
    wx = g.mul(lean, g.add(g.mul(0.030, g.sin(g.add(g.mul(t, 0.9), sd))), g.mul(0.012, g.sin(g.add(g.mul(t, 1.7), g.mul(sd, 2.3))))))
    wy = g.mul(lean, g.mul(0.022, g.sin(g.add(g.mul(t, 0.75), g.mul(sd, 1.7)))))
    hs = g.m("MINIMUM", h, 0.5); q = g.mul(g.mul(g.mul(hs, hs), g.mul(sap, g.sub(1.0, age))), g.add(g.mul(0.10, g.sin(g.mul(t, 3.1))), g.mul(0.06, g.sin(g.mul(t, 5.3)))))   # quiver of the thin young stem
    return g.xyz(g.add(wx, q), wy, 0.0)


def tree_group(nvar):
    ng = bpy.data.node_groups.new("S4_tree_grow", "GeometryNodeTree"); g = G(None, tree=ng); ng.is_modifier = True
    g.sock("Geometry", "OUTPUT", "NodeSocketGeometry"); g.sock("Geometry", "INPUT", "NodeSocketGeometry"); g.sock("Growth"); g.sock("Src", kind="NodeSocketCollection")
    for nm, d in (("H", 4.5), ("Start", 0.66), ("End", 1.0), ("Sapling", 0.0), ("Sway", 1.0), ("Yellow", 0.0), ("SpraySize", 1.0), ("ax", 0), ("wx", 1), ("px", 0), ("ay", 0), ("wy", 1), ("py", 0), ("lx", 0), ("ly", 0), ("Seed", 0.0)): g.sock(nm, default=float(d))
    gi = g.n("NodeGroupInput").outputs; go = g.n("NodeGroupOutput"); gr = gi["Growth"]; geo = gi["Geometry"]; t = g.seconds()
    # 0..1 tree age; the hero also has a sapling stage (length in metres from the growth number)
    age = g.smooth(gr, gi["Start"], gi["End"])
    fc = g.n("ShaderNodeFloatCurve"); cv = fc.mapping.curves[0]                  # sapling height 0..0.5 m over growth 0.42..0.66
    pts = [(0.0, 0.0), (0.10, 0.09), (0.22, 0.22), (0.50, 0.53), (0.75, 0.83), (1.0, 0.97)]
    while len(cv.points) < len(pts): cv.points.new(0.5, 0.5)
    for q, (x, y) in zip(cv.points, pts): q.location = (x, y)
    fc.mapping.update(); g.set(fc.inputs["Value"], g.smooth(gr, 0.42, 0.66, interp="LINEAR"))
    saplen = g.mul(g.mul(fc.outputs[0], 0.5), gi["Sapling"])
    Lh = g.m("MAXIMUM", g.add(g.mul(age, g.sub(gi["H"], g.mul(0.48, gi["Sapling"]))), saplen), 0.0005); s0 = g.div(Lh, gi["H"]); s0 = g.m("MINIMUM", s0, 1.0)
    h = g.mul(g.attr("ha"), s0)
    def comp(a, w, p, l): return g.add(g.mul(gi[a], g.sub(g.sin(g.add(g.mul(gi[w], h), gi[p])), g.sin(gi[p]))), g.mul(gi[l], h))
    C = g.xyz(comp("ax", "wx", "px", "lx"), comp("ay", "wy", "py", "ly"), h)
    gl = g.add(0.66, g.mul(g.div(g.sub(gr, gi["Start"]), g.sub(gi["End"], gi["Start"])), 0.34)); gl = g.m("MINIMUM", gl, g.m("MAXIMUM", 1.0, gr))
    b1, b2 = g.attr("b1"), g.attr("b2"); s1 = g.smooth(gl, b1, g.add(b1, 0.16)); s2 = g.smooth(gl, b2, g.add(b2, 0.12))
    late = g.smooth(gr, 1.0, 1.02, 1.0, 1.02, "LINEAR")
    # wind: whole tree leans slowly, branches add their own slower-than-leaf sway
    sd = gi["Seed"]; wind = stem_wind(g, h, t, sd, gi["Sway"], gi["Sapling"], age)
    d1, d2 = g.attr("d1", "FLOAT_VECTOR"), g.attr("d2", "FLOAT_VECTOR"); out = g.vadd(g.vscale(d1, g.mul(s1, late)), g.vscale(d2, g.mul(s2, late)))
    ph = g.attr("ph"); ln = g.m("MINIMUM", g.v("LENGTH", out), 1.6); bs = g.mul(g.mul(g.mul(ln, ln), gi["Sway"]), g.cmp("LESS_THAN", g.attr("root"), 0.01))
    bz = g.mul(bs, g.add(g.mul(0.030, g.sin(g.add(g.mul(t, 1.55), g.add(sd, g.mul(b1, 60.0))))), g.mul(0.012, g.sin(g.add(g.mul(t, 2.9), g.mul(b1, 95.0))))))
    pos = g.vsum(C, out, wind, g.xyz(0.0, 0.0, bz))
    # radius: follows the size of the plant; the thin sapling stem keeps a floor
    rs = g.m("MAXIMUM", g.m("POWER", s0, 1.15), g.mul(g.mul(gi["Sapling"], 0.072), g.smooth(saplen, 0.0, 0.12)))
    rk = g.mul(rs, g.switch(g.cmp("GREATER_THAN", b1, 0.001), 1.0, s1, "FLOAT"))
    wood = g.setpos(geo, g.vadd(pos, g.vscale(g.attr("rn", "FLOAT_VECTOR"), rk)))
    wood = g.store(wood, "rad", g.mul(g.attr("rfin"), rk))
    sepg = g.n("GeometryNodeSeparateGeometry", domain="POINT"); g.set(sepg.inputs[0], wood); g.set(sepg.inputs[1], g.cmp("GREATER_THAN", g.attr("spr"), 0.5))
    wood_only = sepg.outputs[1]; pts_ = g.setpos(sepg.outputs[0], pos)
    ls = g.smooth(gl, g.add(b2, 0.02), g.add(b2, 0.14)); ssz = g.mul(g.mul(g.attr("ssz"), gi["SpraySize"]), g.mul(ls, late))
    idx = g.n("GeometryNodeInputIndex").outputs[0]
    f1 = g.mul(gi["Sway"], g.add(g.mul(0.050, g.sin(g.add(g.mul(t, 2.3), g.mul(ph, 1.0)))), g.mul(0.027, g.sin(g.add(g.mul(t, 4.1), g.mul(ph, 3.1))))))
    f2 = g.mul(gi["Sway"], g.mul(0.057, g.sin(g.add(g.mul(t, 1.9), g.mul(ph, 2.2)))))
    er = g.n("FunctionNodeEulerToRotation"); g.set(er.inputs[0], g.xyz(f2, f1, g.attr("yaw")))
    ci = g.n("GeometryNodeCollectionInfo", transform_space="ORIGINAL"); g.set(ci.inputs["Collection"], gi["Src"]); ci.inputs["Separate Children"].default_value = True; ci.inputs["Reset Children"].default_value = True
    ip = g.n("GeometryNodeInstanceOnPoints"); g.set(ip.inputs["Points"], pts_); g.set(ip.inputs["Selection"], g.cmp("GREATER_THAN", ls, 0.003)); g.set(ip.inputs["Instance"], ci.outputs[0]); ip.inputs["Pick Instance"].default_value = True
    md = g.n("FunctionNodeIntegerMath", operation="MODULO") if hasattr(bpy.types, "FunctionNodeIntegerMath") else None
    g.set(md.inputs[0], g.attr("var", "INT")); md.inputs[1].default_value = nvar; g.set(ip.inputs["Instance Index"], md.outputs[0]); g.set(ip.inputs["Rotation"], er.outputs[0]); g.set(ip.inputs["Scale"], g.xyz(ssz, ssz, ssz))
    inst = g.store(ip.outputs[0], "yellow", gi["Yellow"], dom="INSTANCE")
    jn = g.n("GeometryNodeJoinGeometry"); g.t.links.new(wood_only, jn.inputs[0]); g.t.links.new(inst, jn.inputs[0])
    alive = g.m("MAXIMUM", g.sub(gr, gi["Start"]), g.mul(gi["Sapling"], g.sub(gr, 0.42)))
    g.t.links.new(g.switch(g.cmp("GREATER_THAN", alive, 0.0), None, jn.outputs[0]), go.inputs[0])
    return ng


def place(col, ng, src, me, name, loc, H, P, sway=1.0, yellow=0.0, start=0.66, end=1.0, sapling=0.0, seed=0.0, rot=0.0, scale=1.0, ssize=1.0):
    o = bpy.data.objects.new(name, me); o.location = loc; o.rotation_euler = (0, 0, rot); o.scale = (scale,) * 3; col.objects.link(o)
    kw = dict(zip(("ax", "wx", "px", "ay", "wy", "py", "lx", "ly"), P))
    add_mod(o, ng, Src=src, H=H, Start=start, End=end, Sapling=sapling, Sway=sway, Yellow=yellow, Seed=seed, SpraySize=ssize, **{k: float(v) for k, v in kw.items()})
    return o


# ------------------------------------------------------------------ sapling leaves + twigs (f200-f288), folded away inside the wire
def sapling(col, lf, bk, P):
    """leaves sit at fixed heights on the same stem curve, unfold one after the other, shrink away while the trunk shoots up"""
    rng = random.Random(21); mb = MB(); a = 0.4
    def leaf_at(hl, d1, az, tilt, L, birth, coty=0.0):
        d = Vector((math.cos(az) * math.sin(tilt), math.sin(az) * math.sin(tilt), math.cos(tilt))); side = Vector((-math.sin(az), math.cos(az), 0)); i0 = len(mb.v)
        birch_leaf(mb, Vector((0, 0, 0)), d, Vector((0, 0, 1)) if tilt > 0.5 else -Vector((math.cos(az), math.sin(az), 0)), L, rng.random(), rng.uniform(0, 6.28), W=0.46 if coty else 0.42, pet=0.25, fine=True)
        for i in range(i0, len(mb.v)):
            for k, v in dict(hl=hl, d1=d1, lp=Vector(mb.v[i]), side=side, birth=birth, isl=1.0, b1=birth - 0.02).items(): mb.a.setdefault(k, {})[i] = v
    leaf_at(0.052, Vector((0, 0, 0)), 3.5, 1.02, 0.064, 0.424, 1); leaf_at(0.053, Vector((0, 0, 0)), 0.36, 0.98, 0.064, 0.426, 1)      # first two leaves, open to the camera by f216
    n = 30
    for i in range(n):                                                                   # main stem leaves
        hl = 0.080 + 0.385 * (i / (n - 1)); a += GA + rng.uniform(-.3, .3); leaf_at(hl, Vector((0, 0, 0)), a, rng.uniform(0.95, 1.35) - 0.35 * i / n, 0.068 * (1 - 0.40 * abs(i / n - 0.40)) * rng.uniform(0.9, 1.1), 0.438 + 0.335 * hl)
    for j in range(9):                                                                   # side twigs
        hl = 0.10 + 0.036 * j; az = 0.2 + j * GA; L = 0.185 - 0.014 * j; b = 0.448 + 0.335 * hl; prev = None; tp = []
        for k in range(6):
            t = k / 5; q = Vector((math.cos(az) * L * t, math.sin(az) * L * t, L * (0.75 * t - 0.25 * t * t))); tp.append(q); s1, s2 = frame_from(Vector((math.cos(az), math.sin(az), 0.6)))
            ring = [mb.vert(q, hl=hl, d1=q, rn=(s1 * math.cos(c * 2.09) + s2 * math.sin(c * 2.09)) * (0.0015 * (1 - .6 * t)), rad=0.0013, b1=b, birth=b, isl=0.0, lp=Vector((0, 0, 0)), side=Vector((1, 0, 0)), rnd=.5, ph=0.0, hgt=1.0, buv=Vector((math.cos(c * 2.09), math.sin(c * 2.09), t * 2))) for c in range(3)]
            if prev:
                for c in range(3): mb.face(prev[c], prev[(c + 1) % 3], ring[(c + 1) % 3], ring[c], mat=1)
            prev = ring
        for k in range(10):
            t = 0.20 + 0.80 * k / 9; q = tp[min(5, int(round(t * 5)))]; leaf_at(hl, q, az + (0.95 if k % 2 else -0.95) * (1 if k < 9 else 0.0), 1.1 + rng.uniform(-.2, .3), 0.058 * rng.uniform(0.8, 1.08), b + 0.02 + 0.045 * t)
    o = mb.obj("BIRCH_hero_sapling", [lf, bk], col); o.location = rc.SEEDLING
    ng = bpy.data.node_groups.new("S4_sapling_grow", "GeometryNodeTree"); g = G(None, tree=ng); ng.is_modifier = True
    g.sock("Geometry", "OUTPUT", "NodeSocketGeometry"); g.sock("Geometry", "INPUT", "NodeSocketGeometry"); g.sock("Growth"); HH = 4.4
    for nm, d in zip(("ax", "wx", "px", "ay", "wy", "py", "lx", "ly"), P): g.sock(nm, default=float(d))
    gi = g.n("NodeGroupInput").outputs; go = g.n("NodeGroupOutput"); gr = gi["Growth"]; t = g.seconds()
    fc = g.n("ShaderNodeFloatCurve"); cv = fc.mapping.curves[0]; pts = [(0.0, 0.0), (0.10, 0.09), (0.22, 0.22), (0.50, 0.53), (0.75, 0.83), (1.0, 0.97)]
    while len(cv.points) < len(pts): cv.points.new(0.5, 0.5)
    for q, (x, y) in zip(cv.points, pts): q.location = (x, y)
    fc.mapping.update(); g.set(fc.inputs["Value"], g.smooth(gr, 0.42, 0.66, interp="LINEAR")); L = g.mul(fc.outputs[0], 0.5)
    age = g.smooth(gr, 0.66, 1.0); hl = g.attr("hl"); die = g.sub(1.0, g.mul(age, 0.42))
    h = g.add(g.mul(g.m("MINIMUM", hl, L), g.sub(1.0, age)), g.mul(age, g.mul(HH, g.add(0.55, g.mul(hl, 0.43 / 0.48)))))
    def comp(a, w, p, l): return g.add(g.mul(gi[a], g.sub(g.sin(g.add(g.mul(gi[w], h), gi[p])), g.sin(gi[p]))), g.mul(gi[l], h))
    C = g.xyz(comp("ax", "wx", "px", "lx"), comp("ay", "wy", "py", "ly"), h); b1 = g.attr("b1"); s1 = g.mul(g.smooth(gr, b1, g.add(b1, 0.09)), die)
    b = g.attr("birth"); k = g.smooth(gr, b, g.add(b, 0.075)); sz = g.mul(g.mul(g.smooth(gr, b, g.add(b, 0.06)), g.smooth(gr, b, g.add(b, 0.2), 0.82, 1.0)), die)
    fold = g.mul(g.sub(1.0, k), -1.25)                                                      # leaves start folded up along the stem, then open
    ph = g.attr("ph"); fl = g.add(g.mul(0.10, g.sin(g.add(g.mul(t, 8.7), g.mul(ph, 3.0)))), g.mul(0.07, g.sin(g.add(g.mul(t, 5.1), g.mul(ph, 1.7)))))
    vr = g.n("ShaderNodeVectorRotate", rotation_type="AXIS_ANGLE"); g.set(vr.inputs["Vector"], g.attr("lp", "FLOAT_VECTOR")); g.set(vr.inputs["Axis"], g.attr("side", "FLOAT_VECTOR")); g.set(vr.inputs["Angle"], g.add(fold, fl))
    wind = stem_wind(g, h, t, 1.0, 1.0, 1.0, age)          # same seed, sway and sapling values as BIRCH_hero
    pos = g.vsum(C, g.vscale(g.attr("d1", "FLOAT_VECTOR"), s1), g.vscale(g.attr("rn", "FLOAT_VECTOR"), s1), g.vscale(vr.outputs[0], sz), wind)
    alive = g.cmp("GREATER_THAN", gr, 0.42)
    g.t.links.new(g.switch(g.cmp("GREATER_THAN", alive, 0.5), None, g.setpos(gi["Geometry"], pos)), go.inputs[0])
    add_mod(o, ng); return o


# ------------------------------------------------------------------ composition
def hero_side(p0, o, L):
    """hero crown: nothing toward the head or the bird lane below the golden frame's top"""
    z = p0.z + rc.SEEDLING.z; lf = -o.x; near = -o.y
    if z < 2.55 and lf > 0.25: return 0.0
    if z < 2.0 and near > 0.35: return 0.0
    if z < 2.0: return 0.75
    return 1.0


def root_paths():
    """hand-placed root centrelines in world space, hugging heap, hoses and pelvis metal (snapped to real geometry when it exists)"""
    b = rc.SEEDLING
    return [([(0.0, 0.0), (-0.055, -0.045), (-0.105, -0.085), (-0.150, -0.105), (-0.205, -0.10), (-0.250, -0.12)], 0.025), ([(0.0, 0.0), (-0.06, 0.03), (-0.12, 0.065), (-0.18, 0.075), (-0.235, 0.11), (-0.27, 0.15)], 0.021),
            ([(0.0, 0.0), (0.015, -0.07), (0.05, -0.125), (0.06, -0.17), (0.09, -0.215), (0.10, -0.25)], 0.024), ([(0.0, 0.0), (0.07, -0.03), (0.13, -0.045), (0.19, -0.03), (0.25, -0.05), (0.31, -0.04)], 0.021),
            ([(0.0, 0.0), (0.05, 0.07), (0.08, 0.13), (0.13, 0.18), (0.16, 0.24)], 0.016), ([(0.0, 0.0), (-0.03, -0.075), (-0.075, -0.14), (-0.085, -0.19), (-0.12, -0.23)], 0.014), ([(0.0, 0.0), (-0.075, -0.008), (-0.13, -0.02), (-0.185, 0.0), (-0.24, -0.025)], 0.0125)]


def heap_z(x, y):
    """stand-in heap height"""
    dx, dy = (x - rc.SEEDLING.x - 0.03) / 0.24, (y - 0.02) / 0.25; return rc.SEEDLING.z + 0.004 - 0.20 * (dx * dx + dy * dy) ** 1.0


def make_roots(surface):
    def fn(mb, ring_tube, rng, sp):
        for path, r0 in root_paths():
            pts = []
            for i in range(len(path) - 1):
                for k in range(4):
                    t = k / 4; pts.append((path[i][0] * (1 - t) + path[i + 1][0] * t, path[i][1] * (1 - t) + path[i + 1][1] * t))
            pts.append(path[-1]); q = []
            for i, (x, y) in enumerate(pts):
                t = i / (len(pts) - 1); x += 0.010 * math.sin(i * 1.7 + r0 * 900) * min(1, t * 4); y += 0.010 * math.cos(i * 1.3 + r0 * 700) * min(1, t * 4); r = r0 * (1 - 0.72 * t)
                z = surface(rc.SEEDLING.x + x, rc.SEEDLING.y + y) - rc.SEEDLING.z; q.append(Vector((x, y, z + r * 0.25 + 0.115 * math.exp(-t * 10))))
            for _ in range(3): q = [q[0]] + [(q[i - 1] + q[i] * 2 + q[i + 1]) / 4 for i in range(1, len(q) - 1)] + [q[-1]]
            for _ in range(3):                              # rootlets splitting off
                i0 = rng.randrange(5, len(q) - 4); D = (q[i0 + 1] - q[i0]); D.z = 0; D.normalize(); sg = rng.choice((-1, 1)); D = Vector((D.x * .7 - D.y * sg * .7, D.y * .7 + D.x * sg * .7, 0)); w = []; m3 = 9; l3 = rng.uniform(0.07, 0.14)
                for i in range(m3 + 1):
                    v = q[i0] + D * (l3 * i / m3) + Vector((rng.uniform(-.004, .004), rng.uniform(-.004, .004), 0)); v.z = (q[i0].z if i == 0 else surface(rc.SEEDLING.x + v.x, rc.SEEDLING.y + v.y) - rc.SEEDLING.z + 0.002); w.append(v)
                for _k in range(2): w = [w[0]] + [(w[i - 1] + w[i] * 2 + w[i + 1]) / 4 for i in range(1, len(w) - 1)] + [w[-1]]
                r3 = r0 * rng.uniform(0.22, 0.36); ring_tube(w, [r3 * (1 - 0.8 * i / m3) for i in range(m3 + 1)], 6, [(0.0, v, Vector((0, 0, 0))) for v in w], 0.76, 0.0, root=1.0)
            rad = [r0 * min(1.0, 0.50 + 0.17 * i) * (1 - 0.72 * i / (len(q) - 1)) * (1 + 0.13 * math.sin(i * 1.4 + r0 * 500) + 0.07 * math.sin(i * 3.3 + r0 * 900)) for i in range(len(q))]
            ring_tube(q, rad, 16, [(0.0, v, Vector((0, 0, 0))) for v in q], 0.70, 0.0, root=1.0)
    return fn


def build_trees(col, surface=heap_z, ground=lambda x, y: 0.0):
    lf, bk = materials(); src, nv = sprays(lf, bk); ng = tree_group(nv); info = []
    PH = (0.055, 1.7, 0.4, 0.05, 1.3, 1.1, 0.035, 0.012); H = 4.4
    me, n = tree_mesh("BIRCH_hero", 5, H, 0.028, PH, bk, crown0=0.20, nprim=32, sides=20, curls=52, side_rule=hero_side, roots=make_roots(surface), fine=1.6, blen=0.27)
    place(col, ng, src, me, "BIRCH_hero", rc.SEEDLING, H, PH, sapling=1.0, seed=1.0); info.append(("hero", n))
    sapling(col, bpy.data.materials['S4_leaf_sapling'], bk, PH)
    P2 = (0.07, 1.4, 2.0, 0.05, 1.6, 0.3, 0.03, 0.02); me, n = tree_mesh("BIRCH_2", 9, 4.9, 0.031, P2, bk, crown0=0.26, nprim=30, sides=16, curls=40, fine=1.3, blen=0.27, side_rule=lambda p, o, L: 0.0 if (o.x < -0.55 and p.z < 2.4) else 1.0)
    place(col, ng, src, me, "BIRCH_2", (0.95, 0.75, ground(0.95, 0.75) - 0.02), 4.9, P2, start=0.672, seed=2.6); info.append(("2", n))
    var = []                                             # background variants share meshes
    for i, (sd, H, R, c0, npr, bl) in enumerate([(31, 5.4, 0.036, 0.30, 28, 0.26), (47, 4.6, 0.027, 0.24, 26, 0.28), (58, 6.2, 0.045, 0.34, 30, 0.25), (66, 3.4, 0.019, 0.16, 22, 0.30), (83, 3.9, 0.0135, 0.30, 17, 0.20)]):
        rr = random.Random(sd); P = (rr.uniform(.04, .10), rr.uniform(1, 1.8), rr.uniform(0, 6), rr.uniform(.03, .08), rr.uniform(1, 1.8), rr.uniform(0, 6), rr.uniform(-.05, .05), rr.uniform(-.03, .03))
        me, n = tree_mesh("S4_birch_v%d" % i, sd, H, R, P, bk, crown0=c0, nprim=npr, sides=10, blen=bl, spray_density=0.85, curls=14); var.append((me, H, P)); info.append((i, n))
    for i, (sd, H, R, c0, npr, bl) in enumerate([(101, 5.6, 0.042, 0.30, 22, 0.26), (102, 4.4, 0.030, 0.24, 20, 0.28)]):       # cheap ones for the far hills
        rr = random.Random(sd); P = (rr.uniform(.04, .10), rr.uniform(1, 1.8), rr.uniform(0, 6), rr.uniform(.03, .08), rr.uniform(1, 1.8), rr.uniform(0, 6), rr.uniform(-.05, .05), rr.uniform(-.03, .03))
        me, n = tree_mesh('S4_birch_far%d' % i, sd, H, R, P, bk, crown0=c0, nprim=npr, sides=6, blen=bl, spray_density=0.55, fine=0.5, lod=1); var.append((me, H, P)); info.append(('far%d' % i, n, len(me.polygons)))
    # x, y, z, variant, scale, yellow   (camera about (-0.28,-6.03,1.42); clear wedge behind the head)
    T = [(-3.25, 2.6, 0, 1, 1.0, 1.0), (-2.75, 1.0, 0, 3, 1.05, 0.62), (-4.6, 5.2, 0, 0, 1.0, 0.25), (-3.9, 8.0, 0, 2, 1.0, 0.0), (-6.4, 10.5, 0, 0, 1.1, 0.0), (-5.0, 14.0, 0, 1, 1.2, 0.1), (-8.5, 16.0, 0, 2, 1.1, 0.0),
         (1.95, 2.3, 0, 0, 0.95, 0.0), (1.45, 4.4, 0, 1, 1.05, 0.0), (2.95, 5.4, 0, 2, 0.95, 0.1), (2.1, 8.6, 0, 0, 1.0, 0.0), (4.3, 9.5, 0, 1, 1.2, 0.0), (3.2, 13.0, 0, 2, 1.0, 0.0), (6.2, 14.5, 0, 0, 1.2, 0.15), (2.6, 18.0, 0, 1, 1.3, 0.0), (8.5, 20.0, 0, 2, 1.1, 0.0),
         (2.55, 0.9, 0, 3, 1.0, 0.0), (1.30, 2.7, 0, 4, 0.9, 0.15), (-2.35, 4.0, 0, 4, 1.05, 0.2), (0.80, 7.6, 0, 4, 1.1, 0.0), (1.62, 6.4, 0, 4, 1.0, 0.0), (-10.0, 24.0, 0, 0, 1.2, 0.0)]
    fr = random.Random(77)
    for k in range(26):
        y = fr.uniform(18, 62); X0 = fr.uniform(-2.7, 2.2)
        if -1.35 < X0 < 0.05: X0 = X0 - 1.4 if X0 < -0.65 else X0 + 1.4
        T.append((-0.28 + (X0 + 0.28) * (6.03 + y) / 6.03, y, 0, 5 + k % 2, fr.uniform(0.75, 1.3), 0.25 if k % 9 == 4 else 0.0))
    for i, (x, y, z, v, sc, ye) in enumerate(T):
        me, H, P = var[v]; rr = random.Random(i * 7 + 1); st = 0.665 + 0.10 * rr.random(); near = y < 6
        place(col, ng, src, me, "BIRCH_bg_%02d" % i, (x, y, ground(x, y) - 0.03), H, P, sway=1.0 if near else (0.6 if y < 17 else 0.3), yellow=ye, start=st, end=min(1.0, st + 0.30), seed=i * 1.37, rot=rr.uniform(0, 6.28), scale=sc, ssize=1.0 if near else (1.2 if y < 17 else 1.5))
    print("TREES sprays", info); return ng
