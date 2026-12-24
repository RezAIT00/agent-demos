import re
f='core/samurai.py'; s=open(f).read()
def sub(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
def line(k,new):
    global s
    i=s.index(f' "{k}": dict('); j=s.index('hands=',i); j=s.index('),\n',j)+3; s=s[:i]+new+s[j:]
line("B_STANCE",''' "B_STANCE": dict(place=(1.9, 0, 180), pelvis=(0, 0, .78), pelvis_r=(-30, 5, 0), spine=(4, 3, 0), chest=(8, 7, 2), head=(3, 14, 3),
    footL=(.42, .08, 4, 0), footR=(-.40, -.19, -46, 8), kneeL=(1, .1, 0), kneeR=(1, -.6, 0),
    sword=dict(p=(.14, -.27, 1.30), d=(-.26, -.24, .93), e=(.94, -.10, .26)), hands="grip", elbowR=(-.2, -1, -.4), elbowL=(.3, .5, -1)),
''')
line("A_CLASH",''' "A_CLASH": dict(place=(-.76, 0, 0), pelvis=(0, 0, .62), pelvis_r=(26, 20, 0), spine=(-8, 10, 0), chest=(-14, 6, -4), head=(-22, -7, -5),
    footR=(.52, -.12, 0, 0), footL=(-.68, .17, 34, 36), kneeR=(1, -.20, 0), kneeL=(1, .30, 0), clash=1, hands="grip", elbowR=(-.2, -.7, -1), elbowL=(-.2, .7, -1)),
''')
line("B_CLASH",''' "B_CLASH": dict(place=(.76, 0, 180), pelvis=(0, 0, .65), pelvis_r=(20, 16, 0), spine=(-6, 10, 0), chest=(-8, 9, -3), head=(22, -6, -3),
    footR=(.47, -.13, -2, 0), footL=(-.64, .17, 30, 40), kneeR=(1, -.24, 0), kneeL=(1, .25, 0), clash=-1, hands="grip", elbowR=(-.2, -.7, -1), elbowL=(-.2, .7, -1)),
''')
sub('CONTACT = dict(p=(0, 0, 1.55)','CONTACT = dict(p=(0, 0, 1.42)')
i=s.index("natural = (W - fd * l2)"); j=s.index("        E, W2, hinge, gap = ik(S, W, l1, l2, pole)",i); a=s.rindex("; pole = pose.get(\"elbow\" + s)",0,i)
s=s[:a]+'''
        pole = elbow_pole(S, W, l1, l2, fd, V(pose["elbow" + s]) if "elbow" + s in pose else None, D, s)
'''+s[j:]
sub('def solve(pose, report=None):','''def elbow_pole(S, W, l1, l2, fd, want, D, s):
    """turn the elbow round the shoulder-wrist line: straight wrist first, then the wanted side, never into the ribs"""
    w = (W - S).normalized(); a = w.orthogonal().normalized(); b = w.cross(a); wn = None
    if want is not None: q = want - w * want.dot(w); wn = q.normalized()
    ca = D["pelvis"] @ Vector((0, 0, 1.0)); cb = D["chest"] @ Vector((0, 0, 1.36)); ab = cb - ca
    def cost(t):
        p = a * math.cos(t) + b * math.sin(t); E, W2, _, _ = ik(S, W, l1, l2, p); c = math.degrees((W2 - E).angle(fd)) / 30; c = c * c
        if wn is not None: c += .8 * (1 - p.dot(wn))
        for x, k in ((E, 1), ((E + W2) / 2, 1)):
            u = max(0, min(1, (x - ca).dot(ab) / ab.length_squared)); d = (x - ca - ab * u).length; c += (max(0, .215 - d) * 30) ** 2
        return c
    n = 48; t = min((2 * math.pi * i / n for i in range(n)), key=cost); lo, hi = t - 2 * math.pi / n, t + 2 * math.pi / n
    for _ in range(22):
        m1 = lo + (hi - lo) * .382; m2 = lo + (hi - lo) * .618
        if cost(m1) < cost(m2): hi = m2
        else: lo = m1
    t = (lo + hi) / 2; return a * math.cos(t) + b * math.sin(t)
def solve(pose, report=None):''')
sub('''                    c.objects.link(o); o["part"] = part''','''                    c.objects.link(o); o["part"] = part
                    if part == "KATANA" and not o.get("bone"): o["bone"] = "saya" if any(x in o.name.upper() for x in ("SAYA", "SAGEO", "KOIGUCHI", "KURIGATA")) else "sword"''')
sub('''        if not ok: proxy(part, w, c)''','''        if not ok: proxy(part, w, c)
        elif part == "KATANA" and not any(o.get("bone") == "saya" for o in c.objects):
            n0 = set(c.objects); proxy(part, w, c)
            for o in set(c.objects) - n0:
                if o.get("bone") != "saya": bpy.data.objects.remove(o)''')
open(f,'w').write(s)
