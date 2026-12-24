p='work/SPLASH/sheet.py';s=open(p).read()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a);s=s.replace(a,b)
r("(1+.012*w+.0035*w2)","(1+.0065*w+.0011*w2)");r("np.radians(16)*u+.012*w;","np.radians(16)*u+.0065*w;")
r("+.022*N3(s)","+.013*N3(s)")
r("x=np.interp(q,L,cx);","x=np.interp(q,L,cx)+.030;")
r("'work/SPLASH/mist05.npz'","a.dst or 'work/SPLASH/mist05.npz'")
open(p,'w').write(s)
p='work/SPLASH/grit.py';s=open(p).read();r("f'work/SPLASH/{nm}05.npz'","f'{OUT}/{nm}05.npz'");r("import sys,re,numpy as np\n","import sys,re,numpy as np\nOUT=sys.argv[1]\n");open(p,'w').write(s)
