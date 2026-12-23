"""The Giza group as real courses of separate, weathered blocks."""
from common import *
def m_block():
    g = mat("eg_block"); u = g.uv(); r = g.attr("rnd"); p = g.pos(); k = g.attr("casing"); fr = g.attr("fresh")
    A, B = g.tex("worn_rock_natural_01", u, 3.1), g.tex("old_sandstone_02", u, 2.3); n1, n2, n3 = g.noise(p, .035, 5, .6), g.noise(p, .55, 6, .65), g.noise(p, 4.5, 5, .65); n0 = g.noise(p * (1., 1., 1.5), .0115, 4, .6)
    crs = g.attr("crs"); base = g.ramp(r * .20 + crs * .52 + n1 * .30, [(.24, (.27, .185, .105)), (.38, (.44, .315, .18)), (.50, (.52, .395, .24)), (.60, (.37, .27, .165)), (.70, (.58, .47, .315)), (.84, (.45, .35, .225))]); base = g.mix(base, g.hsv(base, .508, .86, 1.24), n0.ss(.52, .66) * .75); base = g.mix(base, g.hsv(base, .492, 1.08, .66), n0.ss(.47, .34) * .80); d = g.hsv(g.mix(A["col"], B["col"], .45), .5, .55, 2.35); col = g.mix(base, d, .60, "MULTIPLY")
    dark = (n2 * .6 + n3 * .4).ss(.52, .70); col = g.mix(col, g.hsv(col, .5, .9, .55), dark * .34); up = g.nrm().z; dust = (up - .25).ss(0, .6) * n2.ss(.3, .6); col = g.mix(col, (.60, .45, .28), dust * .75)
    # rain and soot: dark tongues running down from the ledges, pale washes between them, whole patches of an older dark skin
    tg = g.noise(p * (1., 1., .085), .23, 6, .62, .4); t2 = g.noise(p * (1., 1., .16), .75, 5, .6); skin = g.noise(p, .021, 5, .62, .6)
    col = g.mix(col, g.hsv(col, .497, 1.02, .46), tg.ss(.55, .70) * t2.ss(.36, .60) * .85); col = g.mix(col, g.hsv(col, .505, .80, 1.30), (1. - tg).ss(.58, .72) * .45); col = g.mix(col, g.hsv(col, .495, 1.05, .62), skin.ss(.54, .63) * n2.ss(.34, .56) * .75)
    smooth = g.mix((.60, .52, .41), (.46, .385, .29), (n2 * .7 + n1 * .4).ss(.4, .68)); smooth = g.mix(smooth, (.36, .22, .12), g.noise(p * (1., 1., .35), .12, 5, .65).ss(.58, .72) * .6); col = g.mix(col, smooth, k * .85); red = g.mix(g.mix((.330, .225, .145), (.215, .150, .100), n3.ss(.4, .6)), (.42, .32, .20), n2.ss(.42, .62) * .75); col = g.mix(col, red, fr)
    nor = g.nmap(g.mix(A["nor"], B["nor"], .5), g.mixf(1.6, .5, k)); return g.out(g.bsdf(col, .9, g.bump(n2 * .5 + n3 * .35, .09, g.mixf(.9, .3, k), nor), Specular_IOR_Level=.2))
STEPS = {}
def scars(seed, B, HT, n):
    """places where stone robbers and falling blocks have eaten into the face, some as long chutes"""
    r = np.random.default_rng(seed); o = []
    for _ in range(n):
        z = HT * r.uniform(.04, .74) ** 1.15; w = B / 2 * (1 - z / HT) * .82; ch = r.random() < .35; o.append((int(r.integers(4)), r.uniform(-w, w), z, r.uniform(2., 4.) if ch else r.uniform(3.5, 9.), r.uniform(9., 20.) if ch else r.uniform(2.4, 6.5), r.uniform(1.3, 2.6)))
    return tuple(o)
def pyramid(name, cx, cy, B, HT, z0, bw, ch, coll, m, rng, casing=None, casing_low=None, wear=1., dents=()):
    """courses of blocks. bw: mean block width, ch(i) course height"""
    hs = []; z = 0.
    while z < HT - 1.4: h = ch(len(hs), z / HT); hs.append(h); z += h
    hs = np.array(hs) * ((HT - 1.2) / sum(hs)); zb = np.r_[0, np.cumsum(hs)]; tanh = (B / 2) / HT; V, Q, R, K, F, UV, CR = [], [], [], [], [], [], []; n = 0; cv = .5; sd_ = int(B * 7) % 97
    for i, h in enumerate(hs):
        cv = cv * .45 + .55 * rng.random(); cut = np.clip(wear * (.35 + 3.6 * fbm(np.full(4, zb[i] / 7.5), np.arange(4) * 13.3, 4, sd_) + rng.uniform(-.35, .45, 4)), 0, 2.3) * np.clip((HT - zb[i]) / 14, .25, 1)      # corner stones that have gone, one value per corner
        s0 = B / 2 - zb[i] * tanh; s1 = B / 2 - (zb[i] + h) * tanh; dep = max(1.6, (s0 - s1) * 1.9)
        for side in range(4):
            m_ = max(3, int(2 * s0 / (bw * rng.uniform(.85, 1.15)))); w = rng.uniform(.6, 1.5, m_); e = np.r_[0, np.cumsum(w)]; e = e / e[-1] * 2 * s0 - s0; a, b = e[:-1].copy(), e[1:].copy(); mid = (a + b) / 2; k = len(a); lim_ = casing if casing is not None else 1e9
            if zb[i] < lim_ - 6 and (casing_low is None or zb[i] > casing_low * 1.3): a, b = np.clip(a, -s0 + cut[side], s0 - cut[(side + 1) % 4] - .05), np.clip(b, -s0 + cut[side] + .05, s0 - cut[(side + 1) % 4])
            ax = mid * [1, 1, 1, 1][side]; lf = fbm(mid / 26 + side * 31, np.full(k, zb[i] / 17), 4, 7 + int(B)); hf = rng.normal(0, .034, k); off = (.62 * lf - .1 + 1.1 * np.maximum(fbm(mid / 9 + side * 17, np.full(k, zb[i] / 7), 4, 8 + int(B)) - .12, 0) * 2.) * wear + hf * wear + sum(D_ * np.exp(-((mid - m0) / w0) ** 2 - ((zb[i] - z_) / h0) ** 2) for sd0, m0, z_, w0, h0, D_ in dents if sd0 == side); gone = (rng.random(k) < .020 * wear * (1 + 4 * np.clip(lf, 0, 1) + 9 * np.exp(-(s0 - np.abs(mid)) / 2.2))); off = np.minimum(np.where(gone, off + rng.uniform(.5, 1.1, k), off), dep + .5); cs = np.zeros(k)
            if casing is not None:
                lim = casing + 5.5 * fbm(mid / 15 + side * 9, np.zeros(k), 4, 51) + 2.2 * fbm(mid / 3.1 + side * 9, np.zeros(k), 3, 52); cs = ((zb[i] > lim) & (rng.random(k) > .012)).astype(float)
            fr = np.zeros(k)
            if casing_low is not None: lim = casing_low * (.75 + .9 * fbm(mid / 21 + side * 5, np.zeros(k), 3, 61)); fr = (zb[i] < lim).astype(float)
            c2 = np.maximum(cs, fr); o0 = s0 - np.where(c2 > 0, -1.15 + .04 * rng.normal(size=k), off); o1 = np.where(c2 > 0, o0 - (s0 - s1), o0 - rng.uniform(.0, .10, k) * wear); inn = np.full(k, s0 - dep - 1.2); g_ = np.where(c2 > 0, .008, rng.uniform(.008, .034, k) * wear); a, b = a + g_, b - g_
            jz = np.where(c2 > 0, 0, rng.uniform(-.05, .02, k) * wear); zt = z0 + zb[i] + h + jz; zz = np.full(k, z0 + zb[i] - (.02 if i else .6)); al, ar = a + np.where(c2 > 0, 0, rng.uniform(0, .09, k) * wear), b - np.where(c2 > 0, 0, rng.uniform(0, .09, k) * wear); tl, tr = rng.uniform(0, .13, k) * wear * (c2 == 0), rng.uniform(0, .13, k) * wear * (c2 == 0)
            P = np.stack([np.stack([a, o0, zz], 1), np.stack([b, o0, zz], 1), np.stack([ar, o1 - tr, zt - tr * .8], 1), np.stack([al, o1 - tl, zt - tl * .8], 1), np.stack([a, inn, zz], 1), np.stack([b, inn, zz], 1), np.stack([ar, inn, zt], 1), np.stack([al, inn, zt], 1)], 1)
            c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][side]; X = P[..., 0] * -c + P[..., 1] * s * -1; Y = P[..., 0] * -s * -1 * -1 + P[..., 1] * c * 1 if False else None
            q_ = np.flatnonzero(c2 == 0); q_ = q_[rng.random(len(q_)) < .05]; e_ = s0 - (s0 - s1) * .45; STEPS.setdefault(name, []).extend((*[(mid[w], -e_), (e_, mid[w]), (-mid[w], e_), (-e_, -mid[w])][side], z0 + zb[i] + h, zb[i], side, mid[w] / s0, cx, cy) for w in q_)          # places to stand
            X, Y = [(P[..., 0], -P[..., 1]), (P[..., 1], P[..., 0]), (-P[..., 0], P[..., 1]), (-P[..., 1], -P[..., 0])][side]
            V.append(np.stack([X + cx, Y + cy, P[..., 2]], -1).reshape(-1, 3)); b0 = np.arange(k)[:, None, None] * 8 + n; Q.append((b0 + np.array([[0, 1, 2, 3], [3, 2, 6, 7], [1, 5, 6, 2], [4, 0, 3, 7]])).reshape(-1, 4)); ro = rng.random((k, 1, 2)) * 40
            uv = np.stack([P[..., 0], P[..., 2] + (P[..., 1] - o0[:, None])], -1) + ro; UV.append(uv.reshape(-1, 2)); R.append(np.repeat(rng.random(k), 8)); CR.append(np.repeat(np.clip(.50 + .26 * (cv - .5) + 1.25 * fbm(mid / 44 + side * 7.3 + cx, np.full(k, zb[i] / 23 + side * 3.1), 4, 19) + .45 * fbm(mid / 9 + side * 5.7, np.full(k, zb[i] / 5.), 3, 20), 0, 1), 8)); K.append(np.repeat(cs, 8)); F.append(np.repeat(fr, 8)); n += k * 8
    ob = mesh(name, np.vstack(V), None, np.vstack(Q), np.vstack(UV), dict(rnd=np.concatenate(R), crs=np.concatenate(CR), casing=np.concatenate(K), fresh=np.concatenate(F)), None, [m], coll=coll, smooth=False); print(name, len(hs), "courses", len(ob.data.polygons) // 4, "blocks", flush=True); return ob
def skirt(M):
    g = mat("eg_talus"); p = g.pos(); A, B_ = g.tex("sandstone_cracks", p, 4.3, box=True), g.tex("worn_rock_natural_01", p, 2.1, box=True); q, w = g.noise(p, .5, 6, .68), g.noise(p, 2.6, 5, .65); e = g.voro(p, 1.7, "DISTANCE_TO_EDGE"); id_ = g.voro(p, 1.7, "F1", out="Color").x
    col = g.mix(g.ramp(id_ * .6 + q * .4, [(.25, (.30, .215, .13)), (.5, (.47, .355, .22)), (.75, (.57, .455, .30))]), g.hsv(g.mix(A["col"], B_["col"], .5), .5, .5, 2.3), .6, "MULTIPLY"); col = g.mix(g.hsv(col, .5, .9, .45), col, e.ss(.0, .09)); sand = (g.nrm().z.ss(.86, .97) * q.ss(.38, .58)); col = g.mix(col, (.56, .42, .255), sand * .9); g.out(g.bsdf(col, .95, g.bump(e.ss(0, .14) * (1. - sand) + w * .25, .22, .95), Specular_IOR_Level=.15))
    b = Build()
    for j, (cx, cy, B, HT, _, z) in enumerate(L.PYR):
        n = int(B * 4 / 1.1); a = np.linspace(0, 4, n + 1); side = np.minimum(a.astype(int), 3); f = a - side; h = B / 2; D = np.linspace(-1.6, 6.5, 13)
        nx, ny = np.array([0, 1, 0, -1])[side], np.array([-1, 0, 1, 0])[side]; tx, ty = -ny, nx; t = (f * 2 - 1); crn = np.clip((np.abs(t) - .97) / .03, 0, 1)
        amp = np.clip(.45 + 2.2 * fbm(a * B / 24, a * 0 + j * 9, 4, 83), .05, 1.5) * (1.6 if j < 3 else 1.1); P = []
        for d in D:
            x, y = cx + nx * (h + d) + tx * t * (h + np.maximum(d, 0)), cy + ny * (h + d) + ty * t * (h + np.maximum(d, 0)); zz = L.height(x, y); reach = 2.0 + 2.6 * np.minimum(amp, 1.4); hh = amp * 1.55 * np.clip(1 - np.maximum(d, 0) / reach, 0, 1) ** 1.4 * (1 + .55 * fbm(x / 1.7, y / 1.7, 4, 85)) - .30 * ss(reach * .7, reach * 1.1, d) - .1; P.append(np.stack([x, y, zz + hh], -1))
        P = np.stack(P, 1); q_ = np.arange(P.shape[0] * P.shape[1]).reshape(P.shape[:2]); Q = np.stack([q_[:-1, :-1], q_[:-1, 1:], q_[1:, 1:], q_[1:, :-1]], -1).reshape(-1, 4); c = P.reshape(-1, 3); Q = Q[(edge(c[:, 0], c[:, 1]) > 3)[Q].all(1) & (np.hypot(c[:, 0], c[:, 1]) < 1190)[Q].all(1)]; b.add(c, quads=Q, uv=c[:, :2], smooth=False)
    b.out("eg_talus", [g.m], M)
def build(C):
    m = m_block(); rng = np.random.default_rng(4); M = C["MAIN"]
    kh = lambda i, t: (1.35 if i == 0 else 1.05 - .35 * t + (.35 if i in (35, 36, 90, 118) else 0)) * rng.uniform(.82, 1.12)
    cx, cy, B, HT, _, z = L.KHUFU; pyramid("eg_khufu", cx, cy, B, HT, z, 1.55, kh, M, m, rng, wear=1.15, dents=((0, 6., B * .30, 7., 9., 2.2), (0, -31., 17., 5., 6., 2.), (1, 14., 44., 6., 5., 2.2), (1, -38., 9., 9., 5., 1.7), (2, -9., 28., 8., 7., 2.), (3, 22., 12., 7., 8., 2.1), (3, -12., 52., 5., 7., 2.)) + scars(71, B, HT, 26))
    cx, cy, B, HT, _, z = L.KHAFRE; pyramid("eg_khafre", cx, cy, B, HT, z, 1.6, lambda i, t: (1.15 - .3 * t) * rng.uniform(.8, 1.12), M, m, rng, casing=101., wear=1.25, dents=((0, 24., 34., 9., 8., 2.1), (1, -20., 20., 7., 9., 2.), (3, 8., 58., 7., 7., 2.)) + scars(72, B, 100., 20))
    cx, cy, B, HT, _, z = L.MENK; pyramid("eg_menkaure", cx, cy, B, HT, z, 1.5, lambda i, t: (1.15 - .3 * t) * rng.uniform(.8, 1.12), M, m, rng, casing_low=15.)
    for j, (cx, cy, B, HT, _, z) in enumerate(L.QUEENS): pyramid(f"eg_queen{j}", cx, cy, B, HT * (.86 if j > 2 else .93), z, 1.4, lambda i, t: (1.5 if j > 2 else 1.0) * rng.uniform(.8, 1.15), M, m, rng, wear=1.9)
    # fallen blocks around the feet, one clump mesh scattered
    b = Build(); r2 = np.random.default_rng(9)
    for _ in range(26):
        s = r2.uniform(.35, 1.5) * np.array([1.3, .9, .8]) * r2.uniform(.6, 1.2, 3); a = r2.random(2) * 6.28; q = r2.normal(0, 3.2, 2); c, k = math.cos(a[0]), math.sin(a[0]); t = r2.normal(0, .35); Mx = np.array([[c, -k, 0, q[0]], [k, c, 0, q[1]], [0, 0, 1, s[2] * .3], [0, 0, 0, 1.]]) @ np.array([[1, 0, 0, 0], [0, math.cos(t), -math.sin(t), 0], [0, math.sin(t), math.cos(t), 0], [0, 0, 0, 1.]]); b.box((0, 0, 0), s, bev=.09, M=Mx, uvs=1.)
    src = bpy.data.collections.new("eg_src_rubble"); o = b.out("eg_rubble", [m], src); P = []
    for cx, cy, B, HT, _, z in L.PYR:
        n = int(B * 4.2); t = r2.uniform(-1.03, 1.03, n) * B / 2; s = r2.integers(0, 4, n); keep = fbm(t / 13 + s * 7.7, s * 0. + B, 4, 71) > r2.uniform(-.55, .35, n); t, s = t[keep], s[keep]; n = len(t); d = B / 2 + .3 + r2.exponential(2.6, n); x = np.choose(s, [t, d, t, -d]) + cx; y = np.choose(s, [-d, t, d, t]) + cy; P.append(np.stack([x, y], 1))
    P = np.vstack(P); P = P[edge(P[:, 0], P[:, 1]) > 4]; P = P[np.hypot(P[:, 0], P[:, 1]) < 1188]; scatter("eg_rubble_scatter", src, np.c_[P, L.height(P[:, 0], P[:, 1]) - .1], scl=r2.uniform(.18, 1.05, len(P)) ** 1.35, coll=M); skirt(M)
    climbers(C)
def climbers(C):
    """people on the great pyramid: visitors on the lowest steps, a rope party on the south-east edge, guards, a few on the top"""
    import people as pp; r = np.random.default_rng(77); P, H_ = [], []
    S = np.array(STEPS["eg_khufu"]); K_ = np.array(STEPS["eg_khafre"]); az = lambda side: math.degrees([math.pi, math.pi / 2, 0., -math.pi / 2][int(side)])
    def take(S, m, n):
        i = np.flatnonzero(m); i = r.permutation(i)[:n]
        for v in S[i]: P.append((v[0] + v[6], v[1] + v[7], v[2] + .02)); H_.append(az(v[4]) + r.choice([0, 180]) + r.normal(0, 35))
    take(S, (S[:, 3] < 9) & (np.abs(S[:, 5]) < .75), 52); take(S, (S[:, 3] > 9) & (S[:, 3] < 40) & (np.abs(S[:, 5]) < .6), 14); take(S, (S[:, 3] > 8) & (S[:, 3] < 118) & (S[:, 5] > .93) & (S[:, 4] == 0), 15); take(S, (S[:, 3] > 8) & (S[:, 3] < 118) & (S[:, 5] < -.93) & (S[:, 4] == 0), 9); take(S, S[:, 3] > 128, 4); take(K_, (K_[:, 3] < 8) & (np.abs(K_[:, 5]) < .8), 20)
    pp.crowd(P, H_, kind="us", seed=271, action={"stand": 3, "photo": 2, "talk": 1}, lod=2, coll=C["MAIN"], name="eg_crowd_climbers"); print("[eg] climbers", len(P))
