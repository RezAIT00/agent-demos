p='core/sparks.py'; s=open(p,encoding='utf-8').read()
def R(a,b):
    global s; assert s.count(a)==1,a; s=s.replace(a,b)
R("rgb[0] * 260 * glow * c ** .6","rgb[0] * 900 * glow * c ** .6")
R("m = K if burst else 5","m = K if burst else 9"); R("* (1 if burst else .7))","* (1 if burst else .95))")
open(p,'w',encoding='utf-8').write(s)
