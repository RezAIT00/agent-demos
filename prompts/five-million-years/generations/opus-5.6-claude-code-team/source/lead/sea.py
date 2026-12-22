"""The sea: one opaque sheet at z = 0 whose colour is computed from depth and what lies below, with real wave slopes,
refracted swell that breaks on the reef, foam that ages into lace, and glitter from slope statistics."""
import os, math, time, sys
import numpy as np
import bpy
import common as C, seafield as F, plume
T = C.T
S = {}
W0 = 2 * math.pi / T.SWELL_PERIOD
K0 = W0 * W0 / 9.81
BANDS = [dict(L=1733.0, n=1024, lo=24, hi=200, seed=11, rot=0.0), dict(L=439.0, n=1024, lo=7, hi=24, seed=12, rot=31.0),
         dict(L=113.0, n=512, lo=1.6, hi=7, seed=13, rot=-17.0)]


# The land changes in geological time, the waves run in real time. A refraction pattern that followed the land would sweep the
# crests along the shore at many times their own speed, so the pattern is solved on the coast at these moments and held;
# from one to the next it dissolves in patches (centre times below), never during the breath.
KEYS = [1.0, 3.0, 5.0, 6.5, 7.8, 9.2, 10.6, 12.8, 16.0, 19.0, 22.5]
TURN = [2.0, 4.0, 5.8, 7.2, 8.5, 9.9, 11.2, 14.9, 17.6, 20.8]
TURN_W = 1.1


def phase_pair(t):
    """(key before, key after, blend 0..1)"""
    for i, c in enumerate(TURN):
        if t < c + TURN_W / 2:
            return i, i + 1, float(T.smoothstep(c - TURN_W / 2, c + TURN_W / 2, t))
    return len(KEYS) - 1, len(KEYS) - 1, 0.0


def phase_map(i):
    P = S.setdefault("phase", {})
    if i not in P:
        for k in [k for k in P if k < i - 1 or k > i + 1]:
            del P[k]
        h = fields(KEYS[i])[0]
        h = 0.25 * (h[::2, ::2] + h[1::2, ::2] + h[::2, 1::2] + h[1::2, 1::2]) if h.shape[0] == 2048 else h
        ph, plane = F.swell_phase(-h)
        gy, gx = np.gradient(ph, 2 * F.EXT / 1024)
        m = np.maximum(np.hypot(gx, gy) / (6.0 * K0), 1)
        P[i] = np.stack([ph - plane, gx / m / K0, gy / m / K0, np.zeros_like(ph)], -1).astype(np.float32)
    return P[i]


def land_api():
    try:
        import importlib
        p = os.path.join(C.ROOT, "land")
        if p not in sys.path:
            sys.path.append(p)
        import api
        api.meta()
        return api
    except Exception as e:
        print("sea: stand-in island (", e, ")")
        return None


def build(scene, quality):
    col = C.collection(scene, "Lead_sea")
    S["api"] = None if C.OPT.get("standin") else land_api()
    S["bands"] = [F.Band(b["L"], b["n"], b["lo"], b["hi"], b["seed"], to=T.WIND_TO - b["rot"], chop=1.25) for b in BANDS]
    S["tiles"] = [C.data_image(f"lead_wave{i}", b["n"], b["n"]) for i, b in enumerate(BANDS)]
    S["A"] = C.data_image("lead_seaA", 2048, 2048)      # height, swell energy, sand, reef
    S["B"] = C.data_image("lead_seaB", 1024, 1024)      # phase excess, kx/k0, ky/k0, exp(-distance to land)
    S["B2"] = C.data_image("lead_seaB2", 1024, 1024)    # the same for the next key coast
    # sheet: rings, fine near the island so that coordinates stay exact
    rs = [0, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6500, 9000, 13000, 20000, 32000, 52000, 90000, 160000, 400000, 1500000, 6000000]
    ns = 96
    v = [(0, 0, 0)]; f = []
    for r in rs[1:]:
        for i in range(ns):
            a = 2 * math.pi * i / ns; v.append((r * math.cos(a), r * math.sin(a), 0))
    for i in range(ns):
        f.append((0, 1 + i, 1 + (i + 1) % ns))
    for j in range(len(rs) - 2):
        p, q = 1 + j * ns, 1 + (j + 1) * ns
        for i in range(ns):
            k = (i + 1) % ns
            f.append((p + i, q + i, q + k, p + k))
    me = bpy.data.meshes.new("lead_sea"); me.from_pydata(v, [], f)
    o = bpy.data.objects.new("lead_sea", me); col.objects.link(o)
    S["obj"] = o
    m = bpy.data.materials.new("lead_sea"); me.materials.append(m); S["mat"] = m
    shader(m)


def shader(m):
    nt = m.node_tree; nt.nodes.clear(); g = C.G(nt)
    geo = g.node("ShaderNodeNewGeometry"); P = geo.outputs["Position"]; I = geo.outputs["Incoming"]
    px, py, _ = g.xyz(P)
    ix, iy, iz = g.xyz(I)
    dist = g.node("ShaderNodeLightPath").outputs["Ray Length"]
    cam = g.node("ShaderNodeLightPath").outputs["Is Camera Ray"]
    iz = g.mx(iz, 0.02)
    # size of a pixel on the water, across and along the view (m); non-camera rays count as coarse
    pix = g.add(g.mul(g.mul(dist, g.value("pixrad", 0.0006)), 1.0), g.mul(g.one_minus(cam), 6.0))
    foot = g.mul(pix, g.pw(iz, -0.6))

    # ------------------------------------------------ maps of the island
    uvd = g.vec(g.add(g.div(px, 2 * F.EXT), 0.5), g.add(g.div(py, 2 * F.EXT), 0.5), 0)
    nA = g.node("ShaderNodeTexImage", image=S["A"], interpolation="Cubic", extension="EXTEND"); g.put(nA.inputs[0], uvd)
    height, energy, sand = g.rgb(nA.outputs[0]); reef = nA.outputs[1]
    nB = g.node("ShaderNodeTexImage", image=S["B"], interpolation="Cubic", extension="EXTEND"); g.put(nB.inputs[0], uvd)
    dS1, kx1, ky1 = g.rgb(nB.outputs[0]); shore40 = nB.outputs[1]                  # exp(-metres to land / 40)
    shore = g.pw(shore40, 2.5)
    nB2 = g.node("ShaderNodeTexImage", image=S["B2"], interpolation="Cubic", extension="EXTEND"); g.put(nB2.inputs[0], uvd)
    dS2, kx2, ky2 = g.rgb(nB2.outputs[0]); plume_ = nB2.outputs[1]
    dn = g.noise(P, 1 / 260.0, 2.0, 0.5, dims="2D")
    pick = g.step(g.sub(dn, 0.16), g.add(dn, 0.16), g.lin(0.0, 1.0, g.value("pblend"), 0.0, 1.0))
    kx, ky = g.mixf(pick, kx1, kx2), g.mixf(pick, ky1, ky2)
    edge = g.mx(g.abs(px), g.abs(py))
    inside = g.one_minus(g.step(3500.0, 4080.0, edge))
    depth0 = g.mul(height, -1.0)
    # the wave climate: full outside, quiet in the lagoon
    calm = g.mul(inside, g.one_minus(g.step(0.03, 0.55, energy)))
    seaway = g.one_minus(g.mul(calm, 0.62))

    # ------------------------------------------------ wind sea from the FFT tiles
    slx, sly, press = [], [], []
    fades = [(9.0, 55.0), (3.0, 16.0), (0.9, 5.0)]
    lost = []
    for i, b in enumerate(BANDS):
        c, s = math.cos(math.radians(b["rot"])), math.sin(math.radians(b["rot"]))
        u = g.div(g.add(g.mul(px, c), g.mul(py, s)), b["L"]); v = g.div(g.sub(g.mul(py, c), g.mul(px, s)), b["L"])
        im = g.node("ShaderNodeTexImage", image=S["tiles"][i], interpolation="Cubic" if i < 2 else "Linear", extension="REPEAT")
        g.put(im.inputs[0], g.vec(u, v, 0))
        r, gg, hgt = g.rgb(im.outputs[0]); comp = im.outputs[1]
        w = g.one_minus(g.step(fades[i][0], fades[i][1], foot))
        amp = g.mul(w, seaway if i < 2 else g.one_minus(g.mul(calm, 0.15)))
        if i == 0:
            amp = g.mul(amp, seaway)
        slx.append(g.mul(g.sub(g.mul(r, c), g.mul(gg, s)), amp)); sly.append(g.mul(g.add(g.mul(r, s), g.mul(gg, c)), amp))
        press.append(comp)
        lost.append(g.mul(g.one_minus(g.mul(w, w)), S["bands"][i].mss))
    # ------------------------------------------------ gusts: patches of rougher and smoother water
    tt = g.value("time")
    wd = T.wind(0)
    adv = g.vsub(P, g.vec(g.mul(tt, float(wd[0])), g.mul(tt, float(wd[1])), 0))
    gust = g.noise(adv, 1 / 900.0, 3.0, 0.55, dims="2D")
    gustk = g.lin(0.30, 0.70, gust, 0.70, 1.25)
    wa = math.radians(T.WIND_TO); al = g.add(g.mul(px, math.cos(wa)), g.mul(py, math.sin(wa))); ac = g.sub(g.mul(py, math.cos(wa)), g.mul(px, math.sin(wa)))
    sl_ = g.noise(g.vec(g.div(al, 2600.0), g.div(ac, 620.0), 0), 1.0, 4.0, 0.55, dist=0.5, dims="2D")
    lane = g.mul(g.one_minus(g.step(0.004, 0.055, g.abs(g.sub(sl_, 0.5)))), g.step(0.40, 0.62, g.noise(P, 1 / 3100.0, 1.0, 0.5, dims="2D")))
    gustk = g.mul(gustk, g.one_minus(g.mul(g.mul(lane, 0.30), g.one_minus(g.step(6.0, 22.0, foot)))))

    # ------------------------------------------------ main swell: phase = plane wave + excess from the eikonal solve
    d = T.swell()["dir"]
    plane = g.add(g.mul(px, float(K0 * d[0])), g.mul(py, float(K0 * d[1])))
    wob = g.mul(g.sub(g.noise(P, 1 / 420.0, 2.0, 0.5, dims="2D"), 0.5), 3.2)
    ph0 = g.total(plane, wob, g.value("wt"))                             # wt = -omega t (mod 2 pi)
    phi1, phi2 = g.add(ph0, g.mul(dS1, inside)), g.add(ph0, g.mul(dS2, inside))
    cg = 0.5 * 9.81 / W0
    env = g.lin(0.25, 0.75, g.noise(g.vsub(P, g.vec(g.mul(tt, float(cg * d[0])), g.mul(tt, float(cg * d[1])), 0)), 1 / 800.0, 1.0, 0.5, dims="2D"), 0.35, 1.25)
    kr = g.mx(g.v("LENGTH", g.vec(kx, ky, 0)), 0.3)
    steep = g.mn(g.mx(g.div(3.0, g.mx(depth0, 0.8)), 0.0), 1.0)          # 1 where the wave stands up
    a_sw = g.mul(g.mul(env, T.SWELL_HEIGHT / 2), g.mixf(inside, 1.0, g.mul(energy, g.value("young", 1.0))))
    crest = lambda f: g.add(g.cos(f), g.mul(g.mul(steep, 0.45), g.cos(g.mul(f, 2.0))))
    sl = g.mul(g.mul(a_sw, K0), g.mixf(pick, crest(phi1), crest(phi2)))
    slx.append(g.mul(sl, g.mixf(inside, float(d[0]), kx))); sly.append(g.mul(sl, g.mixf(inside, float(d[1]), ky)))
    d2 = np.array([math.cos(math.radians(T.SWELL2_TO)), math.sin(math.radians(T.SWELL2_TO))])
    k2 = (2 * math.pi / T.SWELL2_PERIOD) ** 2 / 9.81
    ph2 = g.total(g.mul(px, float(k2 * d2[0])), g.mul(py, float(k2 * d2[1])), g.mul(wob, 1.7), g.value("wt2"))
    s2 = g.mul(g.mul(g.cos(ph2), T.SWELL2_HEIGHT / 2 * k2), g.mul(g.one_minus(calm), g.one_minus(g.step(9.0, 40.0, foot))))
    slx.append(g.mul(s2, float(d2[0]))); sly.append(g.mul(s2, float(d2[1])))
    sx, sy = g.total(*slx), g.total(*sly)
    N = g.v("NORMALIZE", g.vec(g.mul(g.mul(sx, -1.0), gustk), g.mul(g.mul(sy, -1.0), gustk), 1.0))
    mss = g.mul(g.add(g.total(*lost), g.mixf(calm, 0.0125, 0.0075)), g.mul(gustk, gustk))
    rough = g.pw(mss, 0.25)

    # ------------------------------------------------ what lies below
    # breaking waves lift and lower the sheet: depth follows
    depth = g.mx(g.add(depth0, g.mul(g.mul(a_sw, 0.5), g.mul(g.mixf(pick, g.sin(phi1), g.sin(phi2)), inside))), 0.0)
    pn = g.vadd(P, g.vscale(g.vsub(g.noise(P, 1 / 60.0, 2.0, 0.5, dims="2D", color=True), (0.5, 0.5, 0.5)), 45.0))
    fine = g.noise(P, 1 / 14.0, 5.0, 0.62, dims="2D")
    mid = g.noise(P, 1 / 110.0, 4.0, 0.55, dims="2D")
    # coral heads: dark soft-edged thickets, from house-size bommies to fields hundreds of metres wide
    clus = g.noise(P, 1 / 420.0, 3.0, 0.6, dims="2D")
    big = g.noise(pn, 1 / 70.0, 4.0, 0.60, dims="2D"); small = g.noise(P, 1 / 17.0, 4.0, 0.62, dims="2D")
    cth = g.lin(0.36, 0.66, clus, 0.80, 0.50)
    heads = g.mx(g.step(cth, g.add(cth, 0.09), g.add(g.mul(big, 0.72), g.mul(small, 0.28))),
                 g.mul(g.step(g.add(cth, 0.07), g.add(cth, 0.13), small), 0.85))
    heads = g.mul(heads, g.mul(g.step(0.6, 1.8, depth0), g.one_minus(g.step(14.0, 26.0, depth0))))
    sandc = g.mix(mid, (0.70, 0.64, 0.50), (0.84, 0.79, 0.65))
    reefc = g.mix(fine, (0.070, 0.052, 0.020), (0.40, 0.300, 0.130))
    reefc = g.mix(g.mul(g.step(0.42, 0.66, g.noise(pn, 1 / 150.0, 3.0, 0.55, dims="2D")), 0.55), reefc, (0.17, 0.150, 0.045))
    rockc = g.mix(fine, (0.018, 0.017, 0.016), (0.075, 0.068, 0.056))
    # spur and groove: coral ribs and sand channels running down the fore reef, along the swell's own direction
    along = g.add(g.mul(px, g.mul(ky, -1.0)), g.mul(py, kx))
    sg = g.sin(g.add(g.div(along, 5.2), g.mul(g.noise(P, 1 / 55.0, 2.0, 0.5, dims="2D"), 13.0)))
    spur = g.mul(g.mul(g.step(-0.2, 0.7, sg), g.mul(g.step(1.6, 4.0, depth0), g.one_minus(g.step(16.0, 30.0, depth0)))), g.step(0.35, 0.8, energy))
    bot = g.mix(g.sat(sand), rockc, sandc)
    bot = g.mix(g.sat(g.mul(g.mul(reef, g.lin(0.25, 0.6, fine, 0.55, 1.15)), 1.0)), bot, reefc)
    bot = g.mix(g.mul(spur, g.mul(reef, 0.8)), bot, (0.022, 0.030, 0.022))
    bot = g.mix(g.mul(heads, g.mul(g.sat(g.mul(sand, 1.5)), 0.9)), bot, (0.040, 0.046, 0.024))
    # ------------------------------------------------ colour of the water body (Lee-type shallow water model)
    muv = g.m("SQRT", g.sub(1.0, g.div(g.sub(1.0, g.mul(iz, iz)), 1.769)))
    path = g.mul(g.add(g.div(1.0, muv), g.value("musun", 1.1)), 0.5)
    z = g.mul(depth, path)
    kd = (0.40, 0.108, 0.074)                       # two-way attenuation per metre, clear lagoon water
    deep = (0.0013, 0.0095, 0.036)                  # reflectance of bottomless tropical sea
    # muddy, ash-laden water round the young volcano, thinning out to sea in tongues
    far = g.mul(g.m("LOGARITHM", g.mx(shore40, 1e-7), 2.718282), -40.0)
    tong = g.noise(P, 1 / 520.0, 4.0, 0.55, dist=0.8, dims="2D")
    mk = g.mul(g.mul(g.value("murk"), inside), g.exp(g.mul(g.mx(g.sub(far, g.lin(0.3, 0.7, tong, -120.0, 380.0)), 0.0), -1 / 90.0)))
    # brown fresh water from the valleys after the rain: sharp torn edge, green where it thins out
    ptn = g.add(g.mul(g.noise(g.vadd(P, g.vec(g.mul(tt, 0.4), g.mul(tt, -0.6), 0)), 1 / 240.0, 6.0, 0.60, dist=1.1, dims="2D"), 0.75), g.mul(tong, 0.25))
    pm = g.mul(g.mul(g.step(0.06, 0.50, g.add(plume_, g.mul(g.sub(ptn, 0.52), 0.95))), g.step(0.015, 0.16, plume_)), g.mul(g.value("plume"), inside))
    br, bg_, bb = g.rgb(bot)
    ch = []
    mkc = (0.115, 0.095, 0.055)
    for i, bb_ in enumerate((br, bg_, bb)):
        a = g.add(kd[i], g.mul(g.mx(mk, g.mul(pm, 0.6)), (0.9, 0.75, 0.95)[i]))
        e = g.exp(g.mul(g.mul(z, a), -1.0))
        inf = g.mixf(mk, deep[i], mkc[i])
        inf = g.mixf(g.step(0.45, 1.0, g.mul(pm, g.add(0.35, g.mul(plume_, 1.5)))), g.mixf(g.step(0.0, 0.55, pm), inf, (0.016, 0.075, 0.085)[i]), (0.120, 0.105, 0.060)[i])
        ch.append(g.add(g.mul(g.mul(bb_, 0.60), e), g.mul(inf, g.one_minus(e))))
    body = g.col(*ch)

    # ------------------------------------------------ foam
    # lace: thin walls between holes, at three sizes, stretched a little across the wind
    q = g.vadd(P, g.vscale(g.vsub(g.noise(P, 1 / 11.0, 4.0, 0.62, dims="2D", color=True), (0.5, 0.5, 0.5)), 13.0))
    c1 = g.voronoi(q, 1 / 7.5, feature="DISTANCE_TO_EDGE", dims="2D"); c2 = g.voronoi(q, 1 / 2.3, feature="DISTANCE_TO_EDGE", dims="2D")
    cell = g.one_minus(g.sat(g.add(g.mul(c1, 1.1), g.mul(c2, 0.6))))
    vein = lambda sc, d: g.pw(g.one_minus(g.abs(g.sub(g.mul(g.noise(q, sc, d, 0.60, dims="2D"), 2.0), 1.0))), 3.0)
    fine_ = g.noise(q, 1 / 3.2, 4.0, 0.66, dims="2D")
    lace = g.total(g.mul(cell, 0.26), g.mul(vein(1 / 8.0, 3.0), 0.30), g.mul(vein(1 / 21.0, 3.0), 0.16), g.mul(fine_, 0.34))
    # surf: time since the last crest passed here
    shal = g.mul(g.one_minus(g.step(1.2, 4.6, g.div(depth0, g.mx(g.mul(env, 1.0), 0.4)))), inside)
    hit = g.mul(g.sat(g.mul(energy, 1.6)), shal)

    lump = g.mul(g.sub(g.noise(P, 1 / 26.0, 4.0, 0.62, dims="2D"), 0.5), 1.25)      # the front of a bore is lumpy, not a clean line
    def breaker(phi):
        turns = g.div(g.mul(g.add(phi, lump), -1.0), 2 * math.pi)
        since = g.mul(g.fract(turns), T.SWELL_PERIOD)
        wid = g.add(g.floor(turns), g.value("wcount"))
        rnd = g.noise(g.vscale(P, 1 / 95.0), 1.0, 2.0, 0.55, dims="4D", w=g.mul(wid, 3.7))
        go = g.step(0.56, 0.34, g.add(g.mul(rnd, 0.75), g.mul(g.one_minus(hit), 0.42)))
        front = g.mul(g.step(0.0, 0.25, since), g.exp(g.mul(since, -1 / 1.5)))
        trail = g.exp(g.mul(since, -1 / 6.5))
        return since, g.mul(go, g.add(g.mul(front, 1.25), g.mul(trail, 0.62))), g.mul(g.exp(g.mul(since, -1 / 3.0)), g.lin(0.3, 0.7, rnd, 0.2, 0.9))
    since, br1, wash1 = breaker(phi1); _, br2, wash2 = breaker(phi2)
    brk, wash = g.mixf(pick, br1, br2), g.mixf(pick, wash1, wash2)
    old = 0.30
    surge = g.mul(g.mul(shore, inside), g.mul(g.step(0.12, 0.6, energy), g.add(0.55, wash)))
    # spent foam and milky, bubble-filled water that the backwash carries off a rocky shore
    belt = g.noise(g.vadd(P, g.vec(g.mul(tt, 0.35), g.mul(tt, -0.2), 0)), 1 / 75.0, 4.0, 0.60, dist=0.6, dims="2D")
    spent = g.mul(g.mul(g.step(0.02, 0.75, shore40), inside), g.mul(g.step(0.10, 0.55, energy), g.step(0.44, 0.68, belt)))
    surf = g.mul(hit, g.add(brk, old))
    # open-sea whitecaps
    pc = g.total(g.mul(press[0], 0.6), press[1], g.mul(press[2], 0.38))
    caps = g.mul(g.step(0.175, 0.42, g.mul(g.mul(pc, g.value("churn", 1.0)), g.mul(gustk, g.pw(gustk, 0.25)))), g.mul(seaway, seaway))
    capn = g.noise(P, 1 / 2.1, 4.0, 0.68, dims="2D")
    caps = g.mul(g.mul(g.step(0.60, 0.95, g.add(g.mul(caps, 0.75), g.mul(capn, 0.75))), g.step(0.0, 0.25, caps)), 0.70)
    capfar = g.one_minus(g.step(8.0, 34.0, foot))
    cov = g.sat(g.mx(g.mx(surf, surge), g.mul(spent, 0.42)))
    milk = g.sat(g.mul(g.add(g.mul(spent, 0.55), g.mul(g.mx(surf, surge), 0.55)), 0.62))
    body = g.mix(milk, body, (0.115, 0.285, 0.300))
    thr = g.one_minus(cov)
    sharp = g.lin(0.4, 3.0, foot, 0.10, 0.30)
    foam = g.step(g.sub(thr, sharp), g.add(thr, sharp), g.add(lace, g.mul(cov, 0.25)))
    foam = g.mul(g.mul(foam, g.step(0.02, 0.14, cov)), g.lin(0.1, 0.75, cov, 0.55, 1.0))
    foam = g.mx(foam, g.mul(caps, capfar))
    foamc = g.mix(foam, g.mix(0.5, body, (0.55, 0.62, 0.62)), g.mix(g.lin(0.28, 0.66, g.add(g.mul(fine_, 0.6), g.mul(g.noise(P, 1 / 13.0, 3.0, 0.55, dims="2D"), 0.4))), (0.52, 0.60, 0.62), (0.86, 0.87, 0.86)))
    # at dusk the eye (and any grader) holds on to the pale lagoon: shallow water and surf keep more of the sky's light than they strictly get
    dusk = g.value("dusk"); dk = g.mul(g.mul(dusk, inside), g.exp(g.mul(depth, -0.075)))
    body = g.v("MINIMUM", g.vscale(body, g.add(1.0, dk)), (0.92, 0.92, 0.92)); foamc = g.v("MINIMUM", g.vmul(foamc, g.col(g.add(1.0, g.mul(dusk, 0.95)), g.add(1.0, g.mul(dusk, 0.42)), g.add(1.0, g.mul(dusk, 0.36)))), (0.97, 0.97, 0.97))
    base = g.mix(foam, body, foamc)

    # sea slopes are normally distributed (Cox and Munk): a Beckmann mirror, not GGX, whose long tails lay a milky veil under a low sun
    df = g.node("ShaderNodeBsdfDiffuse"); g.put(df.inputs["Color"], base); g.put(df.inputs["Normal"], N)
    gl = g.node("ShaderNodeBsdfAnisotropic", distribution="BECKMANN"); far_ = g.one_minus(g.mul(g.step(25e3, 85e3, dist), 0.85)); g.put(gl.inputs["Color"], g.col(far_, far_, far_));      # what glitters beyond is lost in the haze
    g.put(gl.inputs["Roughness"], rough); g.put(gl.inputs["Normal"], N)
    # reflectance of water (Schlick, 2 %) at the angle of the average facet: roughness keeps the far sea from turning into a mirror
    cs = g.mx(g.dot(N, I), 0.0); cs = g.m("SQRT", g.add(g.mul(cs, cs), g.mul(mss, 0.6)))
    fr = g.add(0.0204, g.mul(0.9796, g.pw(g.one_minus(g.mn(cs, 1.0)), 5.0)))
    p = g.node("ShaderNodeMixShader"); g.put(p.inputs[0], g.mul(fr, g.one_minus(foam))); nt.links.new(df.outputs[0], p.inputs[1]); nt.links.new(gl.outputs[0], p.inputs[2])
    out = g.node("ShaderNodeOutputMaterial"); nt.links.new(p.outputs[0], out.inputs[0])
    dbg = C.OPT.get("dbg")
    if dbg:
        e = g.node("ShaderNodeEmission"); g.put(e.inputs[0], {"cov": cov, "foam": foam, "energy": energy, "since": g.div(since, 12), "body": body, "bot": bot, "rough": rough, "depth": g.div(depth, 30), "lace": lace, "caps": caps}[dbg])
        nt.links.new(e.outputs[0], out.inputs[0])


def pool(h17):
    """soft mask over one stray deep hole in the reef flat beside the south-west pass (it looks like a blot, not like a reef)"""
    import scipy.ndimage as ndi
    c = 2 * F.EXT / h17.shape[0]
    l, _ = ndi.label(h17 < -2.2)
    j, i = int((-1812 + F.EXT) / c), int((-1328 + F.EXT) / c)
    m = l == l[j, i]
    if l[j, i] == 0 or m.sum() * c * c > 60000:                    # not a closed hole: leave the maps alone
        j0, i0 = np.mgrid[0:m.shape[0], 0:m.shape[1]]
        m = (h17 < -2.2) & (np.hypot((i0 - i) * c, (j0 - j) * c) < 62.0)
    wide = ndi.gaussian_filter(ndi.binary_dilation(m, iterations=int(56 / c)).astype(np.float32), 8.0 / c)
    return ndi.gaussian_filter(ndi.binary_dilation(m, iterations=int(20 / c)).astype(np.float32), 9.0 / c), wide


def heal(a, w):
    """what lies on the ground there comes from the ground around it"""
    import scipy.ndimage as ndi
    if a.shape != w.shape:
        w = w.reshape(a.shape[0], w.shape[0] // a.shape[0], a.shape[1], -1).mean((1, 3))
    j, i = np.nonzero(w > 0.002); k = 60
    b = slice(j.min() - k, j.max() + k), slice(i.min() - k, i.max() + k)
    o = (w[b] < 0.01).astype(np.float32); f = lambda x: ndi.gaussian_filter(x, 70.0 * a.shape[0] / (2 * F.EXT))
    a = a.copy(); a[b] += w[b] * (f(a[b] * o) / np.maximum(f(o), 1e-4) - a[b])
    return a


def fields(t, plain=False):
    api = S["api"]
    if api:
        get = getattr(api, "raw", api.grid) if plain else api.grid
        h = np.asarray(get("height", t), np.float32)
        sand, reef = (np.asarray(get(k, t), np.float32) for k in ("sand", "reef"))
        flow = np.asarray(get("flow", t), np.float32)
        if "pool" not in S:
            S["pool"] = pool(np.asarray(getattr(api, "raw", api.grid)("height", 17.0), np.float32))
        m, wide = S["pool"]
        around = np.percentile(h[(wide > 0.02) & (wide < 0.3)], 70)                   # as deep as the flat around it at this moment
        h = h + m * (np.maximum(h, min(around, -1.1)) - h); sand, reef = heal(sand, wide), heal(reef, wide)
    else:
        h, sand, reef = F.standin(t, full=True); flow = np.zeros_like(h)
    return h, sand, reef, flow


GROW = (8.9, 9.7, 11.35)
FLOOR = 10.0


def grow_reef(t, h, sand, reef):
    """In Land's maps the reef crest climbs 25 m in 0.3 s (9.2 to 9.5 s) and the lagoon floor does the same at 10.6 to 10.9 s: on the water that is
    a pop. Only the sea shows ground below z = 0, so here the same reef comes up in patches: crest from 8.9 to 10.6 s, lagoon from 9.6 to 11.35 s."""
    import scipy.ndimage as ndi
    if "grow" not in S:
        (h0, s0, r0, _), (hm, *_), (h1, s1, r1, _) = (fields(x) for x in GROW)
        n = h.shape[0]; rng = np.random.default_rng(5); big = ndi.gaussian_filter(rng.standard_normal((n // 8, n // 8)), 130 / (16 * F.EXT / n)); fin = ndi.gaussian_filter(rng.standard_normal((n // 8, n // 8)), 45 / (16 * F.EXT / n))
        u = big / big.std() + 0.5 * fin / fin.std(); u = np.clip(0.5 + 0.25 * u, 0, 1); u = ndi.zoom(u, 8, order=1).astype(np.float32)
        up = np.clip((h1 - h0 - 2.0) / 3.0, 0, 1) * np.clip((-h0 - 3.0) / 3.0, 0, 1)
        c = ndi.minimum_filter1d(ndi.minimum_filter1d(ndi.maximum_filter1d(ndi.maximum_filter1d(hm, 8, 0), 8, 1), 8, 0), 8, 1)       # crest without its grooves
        d = ndi.distance_transform_edt(ndi.gaussian_filter((c > -4.0).astype(np.float32), 2.5) < 0.5).astype(np.float32) * (2 * F.EXT / n)
        lag = np.clip((d - 25.0) / 150.0, 0, 1); lag = ndi.gaussian_filter(lag * lag * (3 - 2 * lag), 2.0)                     # outer slope and grooves come with the crest, the lagoon floor later
        S["grow"] = np.log(np.clip(-h0, 0.6, 45.0)).astype(np.float32), np.log(np.clip(-h1, 0.6, 45.0)).astype(np.float32), up.astype(np.float32), (8.88 + 0.45 * u + 0.72 * lag).astype(np.float32), s0, s1, r0, r1
        # the floor of the lagoon: white sand covers it within 0.2 s of film (10.7 to 10.9 s) in the maps; here it spreads in patches from 10.0 to 11.35 s
        ha, sa, ra, _ = fields(FLOOR); q = h.shape[0] // s1.shape[0]; big_ = lambda a: np.repeat(np.repeat(a, q, 0), q, 1)
        f = ((ha < -2) & (h1 < -1.5) & ((np.abs(big_(s1 - sa)) > 0.15) | (np.abs(big_(r1 - ra)) > 0.15) | (np.abs(h1 - ha) > 1.5))).astype(np.float32)
        f = np.clip(ndi.gaussian_filter(ndi.maximum_filter(f, 5), 3.0) * 1.3 - 0.1, 0, 1) * np.clip((-ha - 0.6) / 1.0, 0, 1) * np.clip((-h1 - 0.6) / 0.5, 0, 1)
        S["floor"] = (f * (1 - up)).astype(np.float32), np.log(np.clip(-ha, 0.6, 90.0)).astype(np.float32), np.log(np.clip(-h1, 0.6, 90.0)).astype(np.float32), (FLOOR + 0.42 * u).astype(np.float32), sa, ra
    l0, l1, up, ta, s0, s1, r0, r1 = S["grow"]
    p = np.clip((t - ta) / 1.30, 0, 1); p = p * p * (3 - 2 * p)
    hg = -np.exp(l0 + (l1 - l0) * p)
    def small(a, like): k = a.shape[0] // like.shape[0]; return a[::k, ::k]
    us, ur = small(up, sand), small(up, reef); ps, pr = small(p, sand) ** 0.6, small(p, reef)
    h, sand, reef = h + up * (hg - h), sand + us * (s0 + (s1 - s0) * ps - sand), reef + ur * (r0 + (r1 - r0) * pr - reef)
    if t > FLOOR:
        f, la, lb, tb, sa, ra = S["floor"]; p = np.clip((t - tb) / 0.93, 0, 1); p = p * p * (3 - 2 * p)
        h = h + f * (-np.exp(la + (lb - la) * p) - h); fs, ps, pr = small(f, sand), small(p, sand), small(p, reef)
        sand = sand + fs * (sa + (s1 - sa) * ps - sand); reef = reef + fs * (ra + (r1 - ra) * pr - reef)
    return h, sand, reef


def drowning(t, h, sand, reef):
    """While the island sinks 150 m in a second of film, a flat shoal passes through the pale shallows in 0.1 s: it blinked. What one sees of the bottom
    is therefore averaged over about 0.7 s, most weight in the middle (14.4 to 20.6 s); shoreline, surf and waves keep the maps of the moment."""
    B = S.setdefault("bottom", {}); H = 0.36; ks = range(int(math.ceil((t - H) * 20)), int((t + H) * 20) + 1); e = ss = rr = w = 0.0
    for k in ks:
        if k not in B:
            hk, sk, rk, _ = fields(k / 20, plain=True); q = hk.shape[0] // sk.shape[0]; wet = np.clip(-hk / 0.5, 0, 1); wet = wet.reshape(sk.shape[0], q, sk.shape[1], q).mean((1, 3)) if q > 1 else wet
            B[k] = np.exp(np.clip(hk, -120.0, -0.3) / 7.0).astype(np.float32), (wet + 1e-3).astype(np.float32), sk.copy(), rk.copy()
        c = np.float32(math.cos((k / 20 - t) / H * math.pi / 2) ** 2); ek, wk, sk, rk = B[k]
        e = e + c * ek; w = w + c * wk; ss = ss + c * wk * sk; rr = rr + c * wk * rk
    n = np.float32(sum(math.cos((k / 20 - t) / H * math.pi / 2) ** 2 for k in ks))
    for k in [k for k in B if k < ks[0] - 2 or k > ks[-1] + 2]: B.pop(k, None)
    a = np.float32(min(1.0, (t - 14.4) / 0.4, (20.6 - t) / 0.4)); a = a * a * (3 - 2 * a)
    under = np.clip(-h / 0.3, 0, 1); q = h.shape[0] // sand.shape[0]; us = under.reshape(sand.shape[0], q, sand.shape[1], q).mean((1, 3)) if q > 1 else under
    under = under * np.clip((60.0 + h) / 20.0, 0, 1)                     # deep water needs nothing
    return h + a * under * (7.0 * np.log(e / n) - h), sand + a * us * (ss / w - sand), reef + a * us * (rr / w - reef)


def compute(t):
    """everything that needs no Blender"""
    h, sand, reef, flow = fields(t)
    if S["api"] and GROW[0] < t < GROW[2]:
        h, sand, reef = grow_reef(t, h, sand, reef)
    k = float(T.smoothstep(8.3, 9.2, t) * (1 - T.smoothstep(10.9, 11.9, t)))
    if k > 0:                                                             # the young reef: close its narrow grooves, they cut the surf like scissors
        import scipy.ndimage as ndi
        c_ = ndi.minimum_filter1d(ndi.minimum_filter1d(ndi.maximum_filter1d(ndi.maximum_filter1d(h, 8, 0), 8, 1), 8, 0), 8, 1)
        c_ = ndi.gaussian_filter(np.maximum(np.minimum(c_, -0.9), h), 1.6)
        h = np.where(h < -1.0, h + k * np.clip((-1.0 - h) / 1.0, 0, 1) * np.clip((6.0 + c_) / 3.0, 0, 1) * np.maximum(c_ - h, 0), h).astype(np.float32)
    main, allr, shal = F.exposure(h)
    en = np.clip(main * 0.92 + allr * 0.22, 0, 1.1)
    en = en ** (1.0 - 0.45 * float(T.smoothstep(16.0, 19.5, t)))             # a groundswell gets up at the end: surf along the whole weather side of the atoll
    hs = h
    if S["api"] and 14.4 < t < 20.6: hs, sand, reef = drowning(t, h, sand, reef)
    A = np.stack([hs, en, sand, reef], -1)
    h2 = 0.25 * (h[::2, ::2] + h[1::2, ::2] + h[::2, 1::2] + h[1::2, 1::2])
    c = 2 * F.EXT / 1024
    import scipy.ndimage as ndi
    dsh = ndi.distance_transform_edt(h2 < 0.1) * c                       # m from the waterline
    near = np.exp(-dsh / 40.0).astype(np.float32)
    i, j, w = phase_pair(t)
    B = phase_map(i).copy(); B[..., 3] = near; B2 = phase_map(j)
    pl = plume.strength(t)
    if pl > 0:
        B2 = B2.copy(); B2[..., 3] = plume.field(h2, flow, F.EXT)
    return dict(t=t, h=h, A=A, B=B, B2=B2, j=j, w=w, plume=pl, tiles=[b.eval(t + 40.0) for b in S["bands"]])


def prepare(t):
    S["next"] = compute(t)


def update(scene, t, quality):
    R = S.pop("next", None)
    if R is None or R["t"] != t:
        R = compute(t)
    S["height"], j, w = R["h"], R["j"], R["w"]
    C.fill_image(S["A"], R["A"]); C.fill_image(S["B"], R["B"])
    if S.get("B2_is") != j or R["plume"] > 0:
        C.fill_image(S["B2"], R["B2"]); S["B2_is"] = j
    for a, im in zip(R["tiles"], S["tiles"]):
        C.fill_image(im, a)
    n = S["mat"].node_tree.nodes
    n["time"].outputs[0].default_value = t
    n["dusk"].outputs[0].default_value = 1.7 * float(T.smoothstep(21.8, 23.4, t))
    n["plume"].outputs[0].default_value = R["plume"]
    n["pblend"].outputs[0].default_value = w
    n["young"].outputs[0].default_value = 0.35 + 0.65 * float(T.smoothstep(2.5, 6.0, t))      # no neat rings round a vent that has just opened
    n["churn"].outputs[0].default_value = 1.0 + 0.28 * float(1 - T.smoothstep(1.0, 5.0, t))    # blasts keep the sea rough, more foam to catch the fire
    n["murk"].outputs[0].default_value = float(0.75 * (1 - T.smoothstep(3.5, 9.0, t)))
    wt = W0 * t; k = math.floor(wt / (2 * math.pi))
    n["wt"].outputs[0].default_value = -(wt - 2 * math.pi * k); n["wcount"].outputs[0].default_value = k
    n["wt2"].outputs[0].default_value = -((2 * math.pi / T.SWELL2_PERIOD * t) % (2 * math.pi))
    el = max(T.sun(t)["elevation"], 5.0)
    n["musun"].outputs[0].default_value = 1 / math.sqrt(1 - math.cos(math.radians(el)) ** 2 / 1.769)
    f = T.camera(t)[2]
    n["pixrad"].outputs[0].default_value = T.SENSOR / f / (scene.render.resolution_y * scene.render.resolution_percentage / 100)
