p='core/sparks.py'; s=open(p,encoding='utf-8').read()
def R(a,b,n=1):
    global s; assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
R("s = T - beat; return 0. if s < 0 else (1 - math.exp(-s / .0012)) * (.45 * math.exp(-s / .006) + .55 * math.exp(-s / .060))",
  "s = T - beat; a = .30 * math.exp(-T / .0025) if T >= 0 else 0.; return a if s < 0 else max(a, (1 - math.exp(-s / .00035)) * (1.15 * math.exp(-s / .0045) + .60 * math.exp(-s / .060)))")
R("beat=.0042","beat=.0032",s.count("beat=.0042"))
R("a = .35 * math.exp(-T / .0011)","a = .55 * math.exp(-T / .0018)")
R("l.energy = 34. * power * c","l.energy = 46. * power * c")
open(p,'w',encoding='utf-8').write(s)
