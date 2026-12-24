p='work/CAM/shots.py'; s=open(p).read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("W = geo(sep / .53, sep / .625, c)","W = geo((sep + .24) / .71, sep / .66, c)"); r("(mid[2] * .5 + CROSS[2] * .5)","(mid[2] * .42 + CROSS[2] * .58)")
r("{1: -166, 22: -160,","{1: -164, 22: -159,"); r("134: -48, 156: -39}","134: -50, 156: -43}"); r("156: HA[0] * .72}, 8), keys(N, {1: -.08","156: HA[0] * .62}, 8), keys(N, {1: -.08")
open(p,'w').write(s)
