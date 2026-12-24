p='work/CAM/shots.py'; s=open(p).read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("W = geo(sep / .50, sep / .60, c)","W = geo(sep / .50, sep / .635, c)"); r("(mid[2] * .62 + CROSS[2] * .38)","(mid[2] * .5 + CROSS[2] * .5)")
r("L0 = V(-2.80, -3.30, .080)","L0 = V(-3.30, -3.15, .080)"); r("T = V(-.38, 0, 0)","T = V(.24, 0, 0)"); r("fh * .47 + rh * .125","fh * .51 + rh * .175"); r("11.0 - .8 * c","12.0 - 1.9 * c")
r("{0: 1 / 3.7, splash - 2: 1 / 3.7, splash + 8: 1 / .475, 97: 1 / .475}","{0: 1 / 3.7, splash - 2: 1 / 3.7, splash + 8: 1 / .49, 97: 1 / .49}")
open(p,'w').write(s)
