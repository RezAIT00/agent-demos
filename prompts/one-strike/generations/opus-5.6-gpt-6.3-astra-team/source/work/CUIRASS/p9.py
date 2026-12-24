import re
p='core/armour_kit.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s; assert a in s,a; s=s.replace(a,b)
r("Coat_Weight=wet * .5, Coat_Roughness=.22, Coat_IOR=1.33, Sheen_Weight=.10","Coat_Weight=wet * .28, Coat_Roughness=.36, Coat_IOR=1.33, Sheen_Weight=.06")
r("Roughness=k.m('ADD', .42, k.m('MULTIPLY', n2, .3)), Normal=k.bump(k.m('ADD', h, k.m('MULTIPLY', n2, .5)), .00035, .9)","Roughness=k.m('ADD', .50, k.m('MULTIPLY', n2, .35)), Normal=k.bump(k.m('ADD', h, k.m('MULTIPLY', n2, .8)), .00055, 1.)")
s=s.replace("h=.0021","h=.0017")
open(p,'w',encoding='utf-8').write(s)
p='work/CUIRASS/build.py'; s=open(p,encoding='utf-8').read()
i=s.index("    # -------------------------------------------------- waist sash"); j=s.index("    print('BUILT'")
new='''    # -------------------------------------------------- waist sash: four crossing windings of soaked hemp, square knot, two heavy ends
    mw = K.MB(); clm = K.cloth(suit, 'KIT_sash_' + suit, (.0150, .0140, .0130) if not isB else (.0190, .0145, .0115)); clm['wet'] = 'cloth'
    qa = np.linspace(0, 2 * np.pi, 2001); arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S(qa, 1.06 + 0 * qa), axis=0), axis=1))]; thw = np.interp(np.linspace(0, arc[-1], 300), arc, qa); L_ = arc[-1]; sa = np.linspace(0, 2 * np.pi, 300)
    for k, (zc_, wid, off, am, ph) in enumerate(((1.076, .030, .0050, .004, .3), (1.040, .031, .0056, .005, 2.1), (1.060, .036, .0084, .008, 4.0), (1.049, .027, .0112, .009, 5.3))):
        v = np.linspace(0, 1, 26); A, V_ = np.meshgrid(sa, v, indexing='ij'); per_ = lambda *t: sum(a * np.sin(n * A + m * V_ + R0[int(n * 7 + m) % 97]) for n, m, a in t); R0 = R.uniform(0, 6.28, 97)
        d = per_((1, 0, .22), (2, 1, .16), (5, 2, .10), (9, 1, .05)); warp = V_ + .16 * d; nf_ = 3.2 + .4 * k
        fo = np.abs(np.sin(np.pi * (warp * nf_ + .3 * k))) ** .5 * (.75 + .35 * per_((3, 4, .6), (7, 5, .4))); pf = np.clip(np.minimum(V_, 1 - V_) / .09, 0, 1) ** .5
        z = zc_ + am * np.sin(A + ph) + .0025 * np.sin(2 * A + ph * 2) + (.5 - V_) * (wid * (1 + .10 * per_((2, 0, 1.), (5, 0, .5)))); P = offs(S(thw[:, None], z), off + pf * (.0022 + .0052 * fo) + .0005 * per_((31, 9, 1.), (47, 5, .8))); P[-1] = P[0]
        K.solid(mw, clm, P, .0026, None, None, .2 + .2 * k, closed=True, back=False, uv=np.stack([A / 6.283 * L_, V_ * wid * 1.6], -1))
    ck_ = offs(S(rad(24), np.array(1.054)), .0215); nn = out(ck_); X = nz(np.cross([0, 0, 1.], nn)); Y = np.array([0, 0, 1.])
    def strip(m, path, side, w, seed, th_=.0024, n=60, folds=1., pleats=2.6, rag=0., nq=46):
        """bunched wet cloth: pleats really overlap (sideways shift), folds run along the strip"""
        c = K.resample(K.smooth(path, .004, 3), n=n); l = np.linspace(0, 1, n)[:, None]; side = np.broadcast_to(side, c.shape); q = np.linspace(-1, 1, nq)[None]; T1 = nz(np.gradient(c, axis=0)); sd = nz(side - T1 * (side * T1).sum(1, keepdims=True)); nr_ = np.cross(sd, T1)
        wv = np.interp(l[:, 0], np.linspace(0, 1, len(w)), w)[:, None]; am = np.interp(l[:, 0], [0, .12, 1], [.0035, .0062, .0072])[:, None] * folds; rs = np.random.RandomState(seed); a = rs.uniform(0, 6.28, 6)
        ph = np.pi * pleats * q + a[0] + .9 * np.sin(q * 1.9 + a[1] + 1.4 * l) + .5 * np.sin(l * 3.1 + a[2] + q); f = am * (np.sin(ph) + .28 * np.sin(2 * ph + a[3] + l * 3)) + .0007 * np.sin(l * 19 + q * 5 + a[4]) * np.sin(q * 4 + l * 7 + a[5]); lat = -am * 1.25 * np.sin(2 * ph) * .55
        dn_ = rag * sst(.82, 1., l) * (.5 * np.sin(q * 9 + a[1]) + .35 * np.sin(q * 23 + a[2]) + .25 * np.sin(q * 51 + a[3])); P = c[:, None] + sd[:, None] * (q * wv * (1 + .06 * np.sin(l * 9 + a[4])) + lat)[..., None] + nr_[:, None] * f[..., None] + T1[:, None] * (dn_ + 0 * q)[..., None]
        K.solid(m, clm, P, th_, None, None, .5, uv=np.stack([np.repeat(l * .3, nq, 1), np.repeat(q * wv.mean() * 1.8, n, 0)], -1))
        if rag:
            for i in rs.randint(2, nq - 2, 26): K.fray(m, clm, P[-1, i], T1[-1], 2, .016, r=.0002, spread=.35)
    g = lambda L_: np.array([ck_ + a * X + b * Y + d * nn for a, b, d in L_])
    # two strands cross and bulge, a tight band wraps over them, wet ears droop
    strip(mw, g([(-.060, .010, -.016), (-.036, .010, -.002), (-.012, .004, .007), (.012, -.006, .006), (.032, -.014, -.004), (.052, -.013, -.018)]), Y, [.016, .014, .0105, .0105, .014, .016], 11, folds=.75, pleats=2.)
    strip(mw, g([(.060, .012, -.017), (.036, .012, -.002), (.012, .006, .009), (-.012, -.005, .010), (-.030, -.014, .002), (-.040, -.030, .002)]), Y, [.015, .013, .0105, .0100, .012, .013], 12, folds=.75, pleats=2.)
    a = np.linspace(-.35, 2 * np.pi - .35, 13); strip(mw, np.array([ck_ + (Y * .97 + X * .22) * np.cos(x) * .0205 + nn * (np.sin(x) * .0145 + .004) + X * .004 * np.sin(x) for x in a]), nz(X - .22 * Y), [.0125, .0115, .012, .0125], 13, folds=.42, pleats=1.7)
    strip(mw, g([(-.006, .010, .006), (-.030, .022, .016), (-.052, .012, .015), (-.060, -.014, .010), (-.050, -.034, .006), (-.028, -.022, .004), (-.006, -.004, .002)]), Y * .55 + nn * .85, [.007, .013, .017, .018, .016, .011, .007], 14, folds=.6, pleats=1.8, n=70)
    objs.append(mw.object(T + 'sash', C, weights=Wt))
    for j, (dx, ln) in enumerate(((-.017, .19), (.013, .245))):
        mt = K.MB(); strip(mt, g([(dx * .3, .0, .008), (dx * .7, -.018, .017), (dx * 1.1, -.045, .018), (dx * 1.5 - .003, -.095, .022), (dx * 1.8 + .004, -ln * .75, .031), (dx * 1.9, -ln, .036)]), nz(X + .25 * (1 - 2 * j) * nn), [.0085, .0125, .017, .0205, .023, .025], 25 + j, n=80, folds=1.0, pleats=2.2 + .3 * j, rag=.007)
        objs.append(mt.object(T + 'sash_end_%d' % j, C, bone='pelvis', pivot=ck_))
'''
s=s[:i]+new+s[j:]
s=s.replace("h=.0024, gap","h=.0019, gap").replace(".0078, .0021, step",".0080, .0017, step")
open(p,'w',encoding='utf-8').write(s)
p='work/CUIRASS/bw.py'; s=open(p).read()
if "'knot'" not in s: s=s.replace("V={","V={'knot':((.42,-.72,1.08),(.075,-.16,1.0),75),'sback':((-.5,1.0,1.1),(0,.1,1.05),75),"); open(p,'w').write(s)
p='work/CUIRASS/bv.py'; s=open(p).read()
if "'knot'" not in s: s=s.replace("V={","V={'knot':((.42,-.72,1.08),(.075,-.16,1.0),75),'sback':((-.5,1.0,1.1),(0,.1,1.05),75),"); open(p,'w').write(s)
