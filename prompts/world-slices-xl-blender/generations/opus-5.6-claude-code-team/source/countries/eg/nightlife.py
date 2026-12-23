"""Night life in Egypt's quiet corners: strings of bulbs at the oasis, camps between the chalk rocks, lit arch and whale dig, candle windows in the monastery, road markers, lamps in the tomb fields and on the farmland."""
from common import *
from stagekit import *
import people as pp
from fill_desert import free
from flora import dcam
def build(C):
    M_ = C["MAIN"]; rng = np.random.default_rng(701); H = lambda x, y: L.height(np.asarray(x, float), np.asarray(y, float)); h1 = lambda x, y: float(H(x, y)); warm = (1., .62, .28)
    mt = [glow("eg_nl_bulb", (1., .66, .30), .25, 42.), flat("eg_nl_dark", (.05, .042, .035), .6), glow("eg_nl_amber", (1., .42, .06), .15, 9.), flat("eg_nl_wood", (.20, .13, .07), .85), glow("eg_nl_window", (1., .52, .18), .10, 16.), flat("eg_nl_tentA", (.42, .30, .17), .95), flat("eg_nl_tentB", (.30, .06, .045), .95), flat("eg_nl_rug", (.26, .05, .06), .95), glow("eg_nl_tent", (1., .50, .20), .0, 2.2)]; BU, DK, AM, WD, WI, TA, TB, RU, TG = range(9); b = Build()
    def string(p, q, sag, step=.75): p, q = np.array(p, float), np.array(q, float); l = np.linalg.norm(q - p); n = max(4, int(l / step)); t = np.linspace(0, 1, n + 1); P = p + (q - p) * t[:, None]; P[:, 2] -= sag * 4 * t * (1 - t); b.tube(P, .012, 3, DK); [b.cyl(tuple(c - (0, 0, .15)), tuple(c - (0, 0, .02)), .05, .025, 6, BU) for c in P[1:-1]]
    # oasis: posts round the water with strings of bulbs, rugs with low tables, evening guests
    cx, cy, rx, ry = L.OASIS; R = []
    for t in np.linspace(0, 2 * np.pi, 15)[:-1]:
        for k in np.arange(1., 2.2, .03):
            x, y = cx + rx * k * math.cos(t), cy + ry * k * math.sin(t)
            if float(L.oasis_d(np.array([x]), np.array([y]))[0]) > 2.4: break
        R.append((x, y, h1(x, y)))
    for i, (x, y, z) in enumerate(R):
        b.cyl((x, y, z - .5), (x, y, z + 3.9), .055, .04, 7, WD); q = R[(i + 1) % 14]; string((x, y, z + 3.8), (q[0], q[1], q[2] + 3.8), .7)
        if i % 3 == 0: f = R[(i + 7) % 14]; string((x, y, z + 3.8), (f[0], f[1], f[2] + 3.8), 2.1, 1.1)
    S = []
    for i in range(0, 14, 2):
        a = math.atan2(R[i][1] - cy, R[i][0] - cx); x, y = R[i][0] + 3.4 * math.cos(a), R[i][1] + 3.4 * math.sin(a); z = h1(x, y); b.box((x, y, z + .05), (3.2, 2.2, .05), RU if i % 4 else TB, rz=a); b.cyl((x, y, z), (x, y, z + .36), .42, .42, 14, WD); b.box((x, y, z + .47), (.14, .14, .20), BU); S += [(x + 1.05 * math.cos(q), y + 1.05 * math.sin(q), z + .07, math.degrees(q) + 90) for q in (a + .7, a + 2.3, a + 3.9)]
    pp.crowd([s[:3] for s in S], [s[3] for s in S], kind="eg", seed=77, action={"squat": 1}, lod=2, coll=M_, name="eg_oasisguests")
    [lamp(f"eg_nl_oasis{i}", M_, (R[i][0], R[i][1], R[i][2] + 3.4), 2600, warm, soft=.6) for i in (0, 5, 9)]
    # camps between the chalk rocks: ridge tents that glow from inside, lanterns on the ground, soft light up the towers
    G = poisson(rng, 400, (-80, 180, 95, 295), 17., lambda x, y: free(x, y, 3.) & ((np.hypot((x + 40) / 34, (y - 246) / 44) < 1.1) | (np.hypot((x - 66) / 22, (y - 212) / 30) < 1.1)), 60)[:9]
    for i, (x, y) in enumerate(G):
        z = h1(x, y); M = rotz(rng.random() * 6.28, (x, y, z)); u, v = np.meshgrid(np.linspace(-1, 1, 5), np.linspace(-1, 1, 9), indexing="ij"); Z = 1.75 * (1 - np.abs(v) ** 1.3) - .10 * (1 - u * u) * (1 - np.abs(v)); b.grid(np.stack([u * 1.7, v * 1.35, Z], -1), TA if i % 2 else TB, M=M); b.grid(np.stack([u * 1.62, v * 1.27, Z - .06], -1), TG, M=M); b.cyl((1.7, 0, -.2), (1.7, 0, 1.85), .025, .025, 6, WD, M=M); b.box((2.9, .9, .13), (.16, .16, .26), BU, M=M); b.box((3.2, -.4, .03), (1.9, 1.5, .04), RU, M=M)
        if i < 6: lamp(f"eg_nl_chalk{i}", M_, (x + 2., y - 1., z + .5), 9500, (1., .70, .42), (x - 3. + 2 * (i % 3), y + 9., z + 5.), 105, .4)
    # arch, whale dig: lamps on stands
    def stand(x, y, tgt, e, col=(1., .74, .46), h=1.5): z = h1(x, y); [b.cyl((x, y, z + h), (x + .5 * math.cos(a), y + .5 * math.sin(a), z), .02, .02, 5, DK) for a in (.3, 2.4, 4.5)]; b.box((x, y, z + h + .12), (.34, .20, .26), BU); lamp(f"eg_nl_st{int(x)}_{int(y)}", M_, (x, y, z + h + .3), e, col, tgt, 95, .3)
    stand(-49., 169., (-44, 178, 9), 17000); stand(-37., 188., (-44, 178, 8), 12000); stand(-20., 111., (-13, 118, 1.5), 4200, (.92, .95, 1.), 2.2); stand(-5., 125., (-12, 118, 1.5), 4200, (.92, .95, 1.), 2.2)
    # monastery: candle windows, lantern over the gate, light up the walls
    n_, mx, my, hx, hy, ma, zp, _ = L.PADS[2]; M = rotz(ma, (mx, my, float(L.wide(np.array([mx]), np.array([my]))[0]))); W, D = 32., 26.
    for k in range(4):
        w, d = (W, D) if k % 2 == 0 else (D, W); Mk = M @ rotz(k * math.pi / 2)
        for x in np.arange(-w / 2 + 4, w / 2 - 3, 3.6): zz = 5.1 + .5 * rng.random(); b.box((x, -d / 2 - .36, zz), (.62, .36, 1.0), WI, M=Mk); b.box((x, -d / 2 - .56, zz), (.06, .06, 1.0), DK, M=Mk); b.box((x, -d / 2 - .56, zz), (.62, .06, .06), DK, M=Mk); b.box((x, -d / 2 - .60, zz - .58), (.86, .30, .12), WD, M=Mk)
        p = (Mk @ np.array([0, -d / 2 - 8, 1., 1]))[:2]; t = (Mk @ np.array([0, -d / 2, 5., 1]))[:3]; lamp(f"eg_nl_mon{k}", M_, (*p, h1(*p) + .7), 7000, warm, tuple(t), 110, .5)
    # road markers: amber studs on both edges of the desert roads
    n = 0
    for Rd in L.ROADS:
        if Rd["n"] == "corniche": continue
        p, a = Rd["p"], Rd["a"]
        for t in np.arange(6, a[-1] - 4, 11.):
            c = np.array([np.interp(t, a, p[:, k]) for k in (0, 1)]); e = np.array([np.interp(t + 1, a, p[:, k]) for k in (0, 1)]) - c; e /= np.linalg.norm(e) + 1e-9
            for s in (-1, 1):
                x, y = c + s * np.array([-e[1], e[0]]) * (Rd["hw"] + .55)
                if float(edge(x, y)) < 1.5 or np.hypot(x, y) > 1188 or float(L.road_d(np.array([x]), np.array([y]))[0]) < .3 or dcam(np.array([x]), np.array([y]))[0] < 4: continue
                z = h1(x, y); b.box((x, y, z + .35), (.12, .12, .95), DK); b.box((x, y, z + .72), (.15, .15, .16), AM); n += 1
    # tomb fields, diggers' and workers' town: low lamps along their edges and lanes
    P = []
    for nm, x0, y0, hx, hy, a, *_ in L.PADS:
        if nm not in ("mastaba", "mastaba2", "workers", "dig", "bedouin"): continue
        c, s = math.cos(a), math.sin(a)
        for v in np.linspace(-hy, hy, max(2, int(hy / 14) + 1)): P += [(x0 + u * c - v * s, y0 + u * s + v * c) for u in np.arange(-hx, hx + 1, 13.)]
    P = np.array(P); ok = free(P[:, 0], P[:, 1], .5); P = P[ok]
    for x, y in P: z = h1(x, y); b.cyl((x, y, z - .3), (x, y, z + 2.6), .04, .03, 6, WD); b.box((x + .18, y, z + 2.45), (.16, .16, .24), BU); b.cyl((x, y, z + 2.58), (x + .2, y, z + 2.58), .015, .015, 4, DK)
    # farmland: single bulbs on crooked poles beside the ditches
    x0, y0, x1, y1 = -225., 372., 262., 575.; Q = poisson(rng, 300, (x0, y0, x1, y1), 23., lambda x, y: (L.zone_d(x, y) > 1.5) & (L.road_d(x, y) > 1.) & (edge(x, y) > 5) & (L.river_d(x, y)[0] > 40) & (L.wide(x, y, "z") > .5), 60)
    for x, y in Q: z = h1(x, y); q = rng.normal(0, .25, 2); b.tube([(x, y, z - .3), (x + q[0] * .4, y + q[1] * .4, z + 1.8), (x + q[0], y + q[1], z + 3.5)], [.06, .05, .035], 6, WD); b.cyl((x + q[0], y + q[1], z + 3.05), (x + q[0], y + q[1], z + 3.2), .06, .06, 7, BU); b.cyl((x + q[0], y + q[1], z + 3.2), (x + q[0], y + q[1], z + 3.36), .22, .04, 10, DK)
    b.out("eg_nightlife", mt, M_); pools("eg_nl_pools", M_, np.vstack([P, Q, np.array([s[:2] for s in S[::3]])]), 5.2, H, (1., .55, .22), .5); print("[eg] night life: camps", len(G), "road studs", n, "tomb lamps", len(P), "farm bulbs", len(Q))
