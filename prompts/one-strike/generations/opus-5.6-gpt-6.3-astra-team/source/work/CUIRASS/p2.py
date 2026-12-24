p='work/CUIRASS/build.py'; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s; assert s.count(a)>=1,a; s=s.replace(a,b)
r("tate(0, 1.380, .058, .139, .143, 1), tate(0, 1.336, .058, .143, .158, 2)","tate(0, 1.374, .062, .139, .145, 1), tate(0, 1.322, .072, .145, .160, 2)")
r("tate(1, 1.314, .058, .166, .175, 3)","tate(1, 1.314, .064, .166, .175, 3)")
r("s = .062; rc = .0042","s = .088; rc = .0050"); r(".085, .0095, seed=q + 3)",".10, .0125, seed=q + 3)")
r("L = Bk[2]; pr, nr = L.at(L.L / 2, .020)","L = Bk[1]; pr, nr = L.at(L.L / 2, .026)")
r("angs = np.radians([0, 48, 93, 140, 186, 226, 268 + 3]) if False else np.radians([0., 49, 97, 152, 208, 263, 311])","q_ = np.linspace(0, 2 * np.pi, 721); ar = np.r_[0, np.cumsum(np.linalg.norm(np.diff(KP(q_, .90), axis=0), axis=1))]; angs = np.interp(np.arange(7) / 7 * ar[-1], ar, q_)")
r("w = .0655 + .0155","w = ar[-1] / 14 * .955 - .004 + .0175")
r("ys = np.array([.128,","ys = np.array([.114,"); r("top = np.array([1.448,","top = np.array([1.436,")
r("[.085, .5, .915], t_out=.36","[.085, .36, .64, .915], t_out=.36")
r("K.lace_sugake(ml, lace, u, l, (np.arange(n) + .5) / n,","K.lace_sugake(ml, lace, u, l, (np.arange(n) + .5) / n, w=.0084, h=.0024, gap=.0098,")
r("K.lace_sugake(mk, lace, rows[i], rows[i + 1],","K.lace_sugake(mk, lace, rows[i], rows[i + 1], w=.0084, h=.0024, gap=.0098, cols=")
# cloth strips: uneven pleats instead of even waves
r("f = am * (np.sin(q[None] * 6.5 + seed + l * 1.2) * .6 + np.sin(q[None] * 13 + seed * 2 - l * 2) * .28) + .0012 * np.sin(l * 40 + q[None] * 5 + seed)",
  "ph = q[None] * 5.2 + seed + l * 1.1 + .7 * np.sin(q[None] * 2.3 + seed * 3 + l * 2.6) + .35 * np.sin(l * 7 + seed); f = am * (np.abs(np.sin(ph)) ** .6 * 1.1 - .6 + .16 * np.sin(q[None] * 17 + seed * 2 - l * 5) * np.sin(l * 9 + seed)) + .0011 * np.sin(l * 23 + q[None] * 6 + seed) * np.sin(q[None] * 3 + l * 11)")
open(p,'w',encoding='utf-8').write(s)
