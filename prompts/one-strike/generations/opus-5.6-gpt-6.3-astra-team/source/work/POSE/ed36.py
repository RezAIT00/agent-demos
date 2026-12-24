p='core/samurai.py'; s=open(p,encoding='utf-8',newline='').read().replace('\r\n','\n')
a="""        for i in range(26):
            q = bent(th0 - math.radians(2 * i)); w = q[pick] @ M[:3, :3].T + M[:3, 3]
            if b is None or _deep(b, [Vector(x) for x in w], .03) > .0005: break
"""; assert s.count(a)==1
s=s.replace(a,"""        best = None
        for i in range(10):                                       # at most 18 deg, else the tails stand out stiffly: then take the least deep one
            w = bent(th0 - math.radians(2 * i))[pick] @ M[:3, :3].T + M[:3, 3]; dp = _deep(b, [Vector(x) for x in w], .03) if b else 1.
            if best is None or dp > best[0] + .0004: best = (dp, i)
            if dp > .0005: break
        i = best[1]; q = bent(th0 - math.radians(2 * i))
""")
open(p,'w',encoding='utf-8',newline='').write(s.replace('\n','\r\n'))
