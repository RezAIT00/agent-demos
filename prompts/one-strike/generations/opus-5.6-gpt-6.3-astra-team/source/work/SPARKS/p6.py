p='core/sparks.py'; s=open(p,encoding='utf-8').read()
def R(a,b):
    global s; assert s.count(a)>=1,a; s=s.replace(a,b)
R("exposure=.0022","exposure=.0036"); R("count=3400","count=4600"); R("math.log(1.05e-4), .5, N","math.log(0.86e-4), .58, N")
R("r.random(N) < .085) & (d > 7e-5)","r.random(N) < .15) & (d > 7e-5)"); R("r.uniform(1.0, 5.0, C)","r.uniform(1.5, 7.5, C)"); R("burnA = np.concatenate([burn, r.uniform(.0012, .007, C)])","burnA = np.concatenate([burn, r.uniform(.002, .010, C)])")
R("cool = .006 + .060 * (d / 1.4e-4) ** 1.3","cool = .004 + .040 * (d / 1.4e-4) ** 1.3"); R("wa = r.uniform(20, 160, M) * (dA < 1.1e-4) + 12","wa = r.uniform(60, 900, M) * (dA < 1.0e-4) + 40")
open(p,'w',encoding='utf-8').write(s)
