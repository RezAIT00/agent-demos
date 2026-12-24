p='core/armour_kit.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s; assert a in s,a; s=s.replace(a,b)
r("edge=1., var=1.):","edge=1., var=1., nick=1.):")
r("        h = curl * sst(.0065, 0, T) +","        h = curl * (1 + .45 * wob(S, seed + 8.1, 60)) * sst(.0065, 0, T) +")
r("        lift = wob(S, seed + 5, 35) * .0005 * edge\n","""        lift = wob(S, seed + 5, 35) * .0005 * edge; Rn = np.random.RandomState(int(abs(seed)) * 7 + 11); hurt = np.zeros(S.shape)
        for q in range(Rn.poisson(nick * s.L / .11)):                    # battle nicks in the top edge, some bent outwards
            g = np.exp(-np.abs((S - Rn.uniform(0, s.L)) / Rn.uniform(.0015, .0042)) ** 1.6); dp = Rn.uniform(.0006, .0022); lift = lift - g * dp; h = h + g * sst(.008, 0, T) * Rn.uniform(-.0006, .0016); hurt = np.maximum(hurt, g * sst(.011, .001, T))
""")
r("        s.W = ew;","        ew = np.maximum(ew, hurt); s.W = ew;")
open(p,'w',encoding='utf-8').write(s)
