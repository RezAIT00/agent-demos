p='work/CAM/shots.py'; s=open(p).read()
a=s.index("def s03():"); b=s.index("# ===== S04 DRAW")
s=s[:a]+'''def s03():
    N = 66; c = lin(N, 0., 1., .3, .3); q = lin(N, 0., 1., .1, .4); L = 150.; e, ce = lm("B", "STANCE", "eye"), lm("B", "STANCE", "centre")
    fang = json.load(open(os.path.join(R, "work/MASK/attach.json")))["B_fang_L"]; tip = (headM("B", "STANCE") @ V(*min(fang, key=lambda p: p[2])[:3], 1))[:3]; drop = tip - V(0, 0, .004)
    g = smooth(np.clip((np.arange(N + 2) - 4) / 52, 0, 1)); aimp = ce + (drop - ce) * g[:, None]
    H = geo(.30, .076, c); loc = aimp + hdir("B", "STANCE", 25 + 22 * q, -13 + 3 * c) * dist(H, L)[:, None]
    f = smooth(np.clip((np.arange(N + 2) - 20) / 20, 0, 1)); fp = e + (drop - e) * f[:, None]
    shot("S03", "HAIR", N, "STANCE", loc, aimp, np.stack([.02 - .13 * g, .01 - .075 * g], 1), L, 6.3 + 2.7 * c, fp, .0025,
         dict(lightning=9, lightning2=30, rack_tusk=24, tusk_drop=40), dict(face=B_FACE, eye=e, fang_tip=tip, drop=drop), "Below his chin looking up, mask 2/3 of the height; the slider arcs in and lands on the camera-side fang with its hanging drop, lower left third.", seed=33, handloc=.0006, shake=.0022)
'''+s[b:]
open(p,'w').write(s)
