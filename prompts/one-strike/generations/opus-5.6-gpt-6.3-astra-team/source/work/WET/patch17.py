p='work/WET/wet_p2.py'; s=open(p,encoding='utf-8').read()
i=s.index("            v = v + at; V.append(v); tf = a * per; z = .5"); j=s.index("        put(g, V, revF); put(g, D, revF)")
new='''            v = v + at; V.append(v); zz = np.cos(np.pi * tt); rr = np.sin(np.pi * tt)
            for m in (0, 1):          # two falling drops take turns: each goes back to the tip only while it has no size, so motion blur never draws the way back
                km = k - (int(k) - m) % 2; tf = (c - km) * per; back = tf > 1.7 * per; tf = 0 if back else tf; z = .5 * 9.81 * tf * tf; r = 0 if back or tf > min(1.4 * per, .78) else R * .92; wob = 1 + .16 * math.exp(-tf * 9) * math.cos(tf * 260)
                D[m].append(np.stack([np.outer(rr, np.cos(ph)) * r / math.sqrt(wob), np.outer(rr, np.sin(ph)) * r / math.sqrt(wob), np.outer(zz, np.ones(SG)) * r * wob], 2).reshape(-1, 3) + at + np.array([0, 0, -R * 1.7 - z]))
'''
s=s[:i]+new+s[j:]
a='V = []; D = []; fall0 = None'; assert s.count(a)==1; s=s.replace(a,'V = []; D = [], []')
a="        put(g, V, revF); put(g, D, revF)"; assert s.count(a)==1; s=s.replace(a,"        put(g, V, revF); put(g, D[0], revF); put(g, D[1], revF)")
open(p,'w',encoding='utf-8').write(s)
