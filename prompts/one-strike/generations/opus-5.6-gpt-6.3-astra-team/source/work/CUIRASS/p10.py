p='core/skirt.py'; s=open(p,encoding='utf-8').read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("def settle(c, back=14., gap=.007,","def settle(c, back=14., gap=.007, give=.034,")
r("""        need = np.zeros((nu, nv))
        for u in range(nu):
            for v in range(nv):
                b = p0 + s_ * (s0 + (s1 - s0) * u / (nu - 1)) + hd * (t0 + (t1 - t0) * v / (nv - 1)); h = tree.ray_cast(Vector(b + n * .30), Vector(-n), .60)
                if h[0] is not None: need[u, v] = max(0., (np.array(h[0]) - b) @ n + gap - low[u, v]) 
""","""        def press(hd, n, su=1):
            need = np.zeros((nu, nv))
            for u in range(0, nu, su):
                for v in range(0, nv, su):
                    b = p0 + s_ * (s0 + (s1 - s0) * u / (nu - 1)) + hd * (t0 + (t1 - t0) * v / (nv - 1)); h = tree.ray_cast(Vector(b + n * .30), Vector(-n), .60)
                    if h[0] is not None: need[u, v] = max(0., (np.array(h[0]) - b) @ n + gap - low[u, v])
            return need
        nh = piv[i] - ctr; nh[2] = 0; nh /= np.linalg.norm(nh); laid = 0
        if nh @ fwd > .45:                                                       # front panels: lower them until they really rest on the thigh; the lames give up to `give`
            turn = lambda f: (hd * math.cos(f) + n * math.sin(f), n * math.cos(f) - hd * math.sin(f)); best = None
            for deg in range(48, -91, -3):
                h2, n2 = turn(math.radians(deg))
                if press(h2, n2, 2).max() > give or (deg < 48 and h2 @ nh < -.05): break           # touches, or hangs straight down
                best = deg
            if best is not None and best != 0:
                laid = best; f = math.radians(best); M = np.array(Matrix.Rotation(f, 3, Vector(np.cross(hd, n)))); a = (a - p0) @ M.T + p0; hd, n = turn(f)
        need = press(hd, n)
""")
r("        if need.max() < .001: continue\n","        if need.max() < .001 and not laid: continue\n")
r('''print("SKIRT", o.name, "laid over the apron, up to %.0f mm" % (D.max() * 1000))''','''print("SKIRT", o.name, "turned %d deg, lames give up to %.0f mm" % (laid, D.max() * 1000))''')
open(p,'w',encoding='utf-8').write(s)
