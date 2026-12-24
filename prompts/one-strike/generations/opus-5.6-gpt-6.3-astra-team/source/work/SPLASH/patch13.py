p='shots/S05.py';s=open(p).read();a='q["wet"] = "none"\n    S.camera('
assert s.count(a)==1
s=s.replace(a,'''q["wet"] = "none"
    if not o.get("nogrit"):                                                          # dirt from between the stones and tiny air bubbles, carried by the lower sheet
        g1 = S.mat("SPLASH_grit", (.035, .026, .018), .6, 0.); g2 = S.mat("SPLASH_bubble", (1, 1, 1), 0., 0., IOR=1.18, **{'Transmission Weight': 1.})
        for nm, mt_ in (("grit", g1), ("bub", g2)): q = mist(S, "SPLASH_" + nm, P("work", "SPLASH", nm + "05.npz"), mt_, 4); q.location = sp.location; q["wet"] = "none"
    S.camera(''');open(p,'w').write(s)
