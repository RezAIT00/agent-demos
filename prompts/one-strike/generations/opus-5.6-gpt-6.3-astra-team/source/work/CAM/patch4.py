import re
p='work/CAM/shots.py'; s=open(p).read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("loc = T + np.stack([lin(N, .40, .46, .3, .3), lin(N, -.44, -.40, .3, .3), lin(N, .13, .09, .3, .3)], 1)",
"az = lin(N, -106, -91, .3, .25); el = lin(N, 13, 6, .3, .25); d = lin(N, .56, .47, .3, .25)\n    loc = T + np.stack([d * np.cos(np.radians(az)) * np.cos(np.radians(el)), d * np.sin(np.radians(az)) * np.cos(np.radians(el)), d * np.sin(np.radians(el))], 1)")
r("(-.02, .0), 100, 7.1, T + V(.0, -.015, .0)","(.0, .0), 80, 6.3, T + V(.0, -.03, .0)")
r("d = lin(N, .150, .118, .2, .25)","d = lin(N, .135, .104, .2, .25)")
r("100: -74, 135: -37, 156: -24}","100: -77, 135: -44, 156: -31}"); r("{1: -163, 24: -154,","{1: -165, 24: -155,")
open(p,'w').write(s)
