p='core/sparks.py'; s=open(p,encoding='utf-8').read()
def R(a,b):
    global s; assert s.count(a)>=1,a; s=s.replace(a,b)
R("rgb * (I * 900 * glow)","rgb * (I * 34 * glow)"); R("rgb[0] * 1500 * glow","rgb[0] * 260 * glow")
R("exposure=.0014","exposure=.0022"); R("r.random(N) < .30","r.random(N) < .17"); R("R = d * .5 * 1.7 *","R = d * .5 * 1.25 *")
R("m = dist * px * .42","m = dist * px * .36")
open(p,'w',encoding='utf-8').write(s)
