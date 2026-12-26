"""the whale's skin marks, plain python: how far every point is from the black/white border (metres, smooth), a flat map of the body and one of the flukes,
and two pictures with single scars: parallel rake marks, faded straight scratches, barnacle rings. Input work/wm.npz (points of the two meshes) -> parts/marks.npz, parts/scars_body.png, parts/scars_fluke.png"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from swlib import *
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from scipy.sparse import coo_matrix, diags
from PIL import Image, ImageDraw
HD = os.path.dirname(os.path.abspath(__file__)); a = np.load(HD+r"\work\wm.npz"); rp, wh, kd, e = a["rp"].astype(float), a["wh"], a["kd"], a["e"]; n = len(rp); sk = kd < .5
# --- distance to the border: from the points where the mask crosses one half, then evened out along the skin
c = e[((wh[e[:, 0]] > .5) != (wh[e[:, 1]] > .5)) & sk[e].all(1)]; t = ((.5-wh[c[:, 0]])/(wh[c[:, 1]]-wh[c[:, 0]]))[:, None]; B = rp[c[:, 0]]*(1-t)+rp[c[:, 1]]*t
sd = np.minimum(cKDTree(B).query(rp, workers=6)[0], 8.)*np.where(wh > .5, 1, -1); A = coo_matrix((np.ones(2*len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A = diags(1/np.maximum(np.asarray(A.sum(1)).ravel(), 1))@A
for _ in range(14): sd = .4*sd+.6*(A@sd)
# --- flat maps in metres: along the body, and round it (0 = middle of the back)
ys = np.arange(0, 111.); zc, R = [], []
for y in ys: q = rp[(np.abs(rp[:, 1]-y) < 1.) & sk & (np.abs(rp[:, 0]) < 12)]; q = q if len(q) else rp[sk][-9:]; zc.append((np.percentile(q[:, 2], 2)+np.percentile(q[:, 2], 98))/2); R.append((np.percentile(q[:, 2], 98)-np.percentile(q[:, 2], 2))/4+np.percentile(np.abs(q[:, 0]), 98)/2)
zc, R = gauss(np.array(zc), 2.), gauss(np.array(R), 3.); ph = np.arctan2(rp[:, 0], rp[:, 2]-np.interp(rp[:, 1], ys, zc)); s = ph*np.interp(rp[:, 1], ys, R); hw = np.interp(rp[:, 1], ys, R)*1.12+1.; fk = smooth(93., 96., rp[:, 1]); mk = (1-smooth(2.35, 2.7, np.abs(ph)))*(1-smooth(hw, hw+1.5, np.abs(rp[:, 0])))*(1-fk)*sk
SX, SY = 112., 100.; FX, FY = 46., 19.; mu = np.c_[rp[:, 1]/SX, s/SY+.5]; fu = np.c_[rp[:, 0]/FX+.5, (rp[:, 1]-92.)/FY]
# --- the pictures
r = np.random.default_rng(1207)
class Pic:
    def __init__(s_, w, h, ppm): s_.p = ppm; s_.a = np.zeros((int(h*ppm), int(w*ppm)), np.float32); s_.nz = gaussian_filter(r.normal(0, 1, (1024, 1024)), 5., mode="wrap"); s_.nz /= s_.nz.std(); s_.n2 = gaussian_filter(r.normal(0, 1, (1024, 1024)), 1.3, mode="wrap"); s_.n2 /= s_.n2.std()
    def put(s_, P, W, k, soft, br=.55, ring=False):
        """a mark along the points P (metres), half width W at each point, strength k; soft = blur in metres; br = how much of it has healed away"""
        pp = s_.p; m = max(W.max()*2+soft*4, .2); lo = P.min(0)-m; hi = P.max(0)+m; i0 = np.floor(lo*pp).astype(int); sh = np.ceil((hi-lo)*pp).astype(int)+1; q = 3; im = Image.new("L", (int(sh[0])*q, int(sh[1])*q)); d = ImageDraw.Draw(im); X = (P*pp-i0)*q; w = W*pp*q
        for i in range(len(X)-1): d.line([tuple(X[i]), tuple(X[i+1])], 255, max(int(round(w[i]+w[i+1])), 1)); d.ellipse([X[i][0]-w[i], X[i][1]-w[i], X[i][0]+w[i], X[i][1]+w[i]], 255)
        t_ = np.asarray(im.resize((int(sh[0]), int(sh[1])), Image.BOX), np.float32)/255; t_ = gaussian_filter(t_, soft*pp); o = r.integers(0, 1024, 2); yy, xx = np.indices(t_.shape); f = np.clip(1-br*(.5+.75*s_.nz[(yy+o[0]) % 1024, (xx+o[1]) % 1024]), 0, 1)*np.clip(.86+.16*s_.n2[(yy+o[1]) % 1024, (xx+o[0]) % 1024], 0, 1); t_ = t_*f*k
        y0, x0 = max(i0[1], 0), max(i0[0], 0); y1, x1 = min(i0[1]+t_.shape[0], s_.a.shape[0]), min(i0[0]+t_.shape[1], s_.a.shape[1])
        if y1 > y0 and x1 > x0: s_.a[y0:y1, x0:x1] = np.maximum(s_.a[y0:y1, x0:x1], t_[y0-i0[1]:y1-i0[1], x0-i0[0]:x1-i0[0]])
    def line(s_, c_, an, L, w, k, bend=0., soft=.022, br=.55):
        u = np.linspace(-.5, .5, 40); D = np.array([math.cos(an), math.sin(an)]); N_ = np.array([-D[1], D[0]]); P = c_+D*(u*L)[:, None]+N_*(bend*L*(u**2-.08))[:, None]; pk = r.uniform(-.25, .25); W = w*np.clip(1-np.abs((u-pk)/(.5+np.abs(pk)))**2.2, .12, 1)*np.exp(.22*np.interp(u, np.linspace(-.5, .5, 9), r.normal(0, 1, 9))); s_.put(P, W, k, soft, br)
    def rake(s_, c_, an, L, k):
        """teeth: four to seven parallel lines, evenly spaced, one deeper than the other, each starting a little later"""
        m = r.integers(4, 8); gap = r.uniform(.17, .27); D = np.array([math.cos(an), math.sin(an)]); N_ = np.array([-D[1], D[0]]); b = r.normal(0, .05); sl = r.uniform(-.5, .5)
        for i in range(m):
            if r.random() < .12: continue
            q = (i-(m-1)/2); s_.line(c_+N_*q*gap*r.uniform(.94, 1.06)+D*(q*gap*sl+r.normal(0, .10)), an+r.normal(0, .012), L*r.uniform(.62, 1.)*(1-.10*abs(q)), r.uniform(.022, .052), k*r.uniform(.45, 1.), b)
    def ring(s_, c_, q, k):
        """where a barnacle sat: a soft irregular ring, a little paler inside"""
        an = np.linspace(0, 2*np.pi, 40); w = 1+.10*np.sin(an*2+r.uniform(0, 6))+.05*np.sin(an*3+r.uniform(0, 6)); P = c_+np.stack([np.cos(an)*q*w, np.sin(an)*q*w*r.uniform(.8, 1.1)], -1); s_.put(P, np.full(40, q*r.uniform(.13, .24)), k, .02, .5); s_.put(np.array([c_, c_+[.01, 0]]), np.full(2, q*.75), k*.30, q*.25, .4)
bd = Pic(SX, SY, 56.); at = lambda y, f: np.array([y, f*np.interp(y, ys, R)+SY/2]); side = lambda: 1 if r.random() < .5 else -1
for _ in range(17): y = 93-r.gamma(2., 13.) if r.random() < .75 else r.uniform(25, 90); bd.rake(at(np.clip(y, 14, 92), side()*r.uniform(.25, 2.1)), r.normal(0, .42), r.uniform(1.3, 3.4), r.uniform(.35, .85))
for _ in range(30): bd.line(at(r.uniform(10, 92), side()*r.uniform(.15, 2.1)), r.normal(0, .34), r.gamma(3., 1.1)+.6, r.uniform(.016, .050), r.uniform(.18, .55), r.normal(0, .07), r.uniform(.02, .05), .75)
for _ in range(22):      # rings sit in loose groups
    y0, f0 = r.uniform(8, 91), side()*r.uniform(.3, 2.1)
    for _ in range(r.integers(1, 9)): bd.ring(at(y0, f0)+r.normal(0, 1.1, 2), float(np.clip(.17*np.exp(r.normal(0, .35)), .08, .36)), r.uniform(.22, .7))
fl = Pic(FX, FY, 56.)
for _ in range(13): x = side()*r.uniform(3, 17); fl.rake(np.array([x+FX/2, r.uniform(5, 12)+.12*abs(x)]), math.pi/2+r.normal(0, .5), r.uniform(1., 2.8), r.uniform(.4, .9))
for _ in range(9): x = side()*r.uniform(1, 17); fl.line(np.array([x+FX/2, r.uniform(4, 13)]), r.uniform(0, 3.1), r.uniform(.8, 3.), r.uniform(.016, .04), r.uniform(.2, .5), r.normal(0, .06), .03, .7)
for _ in range(9):
    x0 = side()*r.uniform(4, 19)
    for _ in range(r.integers(2, 8)): fl.ring(np.array([x0+FX/2, 6.5+.16*abs(x0)])+r.normal(0, .9, 2), float(np.clip(.16*np.exp(r.normal(0, .35)), .08, .32)), r.uniform(.25, .75))
for nm, p_ in (("body", bd), ("fluke", fl)): Image.fromarray((np.clip(p_.a, 0, 1)*255).astype(np.uint8)[::-1]).save(HD+"/scars_%s.png" % nm, optimize=True); print("scars", nm, p_.a.shape, "covered %.2f %%" % (100*(p_.a > .1).mean()))
i2 = cKDTree(rp[sk]).query(a["rp2"], workers=6)[1]; j2 = np.flatnonzero(sk)[i2]; g = dict(sd=sd, mu=np.c_[mu, mk], fu=np.c_[fu, fk*sk]); np.savez(HD+"/marks.npz", **{k: q.astype(np.float32) for k, q in g.items()}, **{k+"2": q[j2].astype(np.float32) for k, q in g.items()}); print("border points", len(B), "R", R[::15].round(1))
