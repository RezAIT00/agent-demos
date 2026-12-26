"""humpback: rest skeleton, skin weights and the pose at any frame. numpy only. Rest pose: head y=0, tail y=WL, dorsal +z, metres"""
import numpy as np, math
from swlib import nrm, smooth, pchip
import cam as C
WL = C.WL; NB = 20; YB = np.linspace(0, WL, NB)
BONES = ["s%02d" % i for i in range(NB)]+["fl1", "fl2", "fr1", "fr2", "kl", "kr"]
ROOT = np.array([.135, .335, .0])*WL; MID = np.array([.265, .395, -.15])*WL; KR = np.array([.03, .885, -.10])*WL
HW = lambda y: np.interp(y/WL, [.24, .30, .40, .52], [.147, .152, .158, .145])*WL
def weights(v):
    """N x len(BONES)"""
    y = v[:, 1]; t = np.clip(y/WL*(NB-1), 0, NB-1-1e-6); i = np.floor(t).astype(int); f = t-i; W = np.zeros((len(v), len(BONES))); r = np.arange(len(v))
    B = [(1-f)**3/6, (3*f**3-6*f**2+4)/6, (-3*f**3+3*f**2+3*f+1)/6, f**3/6]   # cubic B-spline: no creases
    for k in range(4): np.add.at(W, (r, np.clip(i-1+k, 0, NB-1)), B[k])
    ax = np.abs(v[:, 0]); fl = smooth(-.012*WL, .045*WL, ax-HW(y))*((y > .26*WL) & (y < .53*WL)); d = MID-ROOT; s = ((np.c_[ax, v[:, 1:]]-ROOT)@d)/(d@d); g = smooth(.55, 1.45, s)
    kl = smooth(.02*WL, .15*WL, ax)*smooth(.845*WL, .90*WL, y); W *= (1-fl-kl)[:, None]; L = v[:, 0] > 0
    W[:, NB] = fl*(1-g)*L; W[:, NB+1] = fl*g*L; W[:, NB+2] = fl*(1-g)*~L; W[:, NB+3] = fl*g*~L; W[:, NB+4] = kl*L; W[:, NB+5] = kl*~L; return W
UA, CU = C.whale_curve()
smp = lambda u: np.stack([np.interp(u, UA, CU[:, k]) for k in range(3)], -1)
def rot(ax, a): ax = nrm(ax); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3)+math.sin(a)*K+(1-math.cos(a))*K@K
def m4(R, t): M = np.eye(4); M[:3, :3] = R; M[:3, 3] = t; return M
def about(R, p): return m4(R, p-R@p)
OPEN = lambda f: float(pchip([540, 556, 574, 592, 612, 640, 690], [.10, .12, .50, .92, .80, .62, .72], np.array([f]))[0])
def pose(f):
    """len(BONES) x 4 x 4: rest point -> world"""
    f = float(f); uh = float(C.whale_u(np.array([f]))[0]); ph = f/30*2*math.pi*.40; A = 9.5*smooth(545, 590, f)+3.5
    am = lambda y: A*max(y/WL, 0)**2.1*math.sin(ph-y/WL*3.0)-.25*A*(1-min(y/WL, 1))**3*math.sin(ph+.6)
    roll = float(pchip([540, 556, 575, 596, 615, 690], [.95, .8, .42, .06, -.1, .15], np.array([f]))[0]); D = []
    for i in range(NB):
        y = YB[i]; u = uh-y; p = smp(u); fw = nrm(smp(u+4)-smp(u-4)); up = nrm(np.array([-1., 0, 0])+fw*fw[0]); da = (am(y+1)-am(y-1))/2
        f2 = nrm(fw-up*(-da)*-1); sd = nrm(np.cross(fw, up)); up2 = np.cross(sd, f2); z = up2*math.cos(roll)-sd*math.sin(roll); R = np.stack([np.cross(-f2, z), -f2, z], -1); c = p+up*am(y); D.append(m4(R, c-R@np.array([0, y, 0])))
    j = int(round(.345*(NB-1))); k = int(round(.90*(NB-1))); o = OPEN(f); beat = .20*math.sin(ph-1.2)*smooth(575, 600, f)
    for s in (1, -1):
        P = ROOT*[s, 1, 1]; Q = MID*[s, 1, 1]; R1 = rot([0, 1, 0], -s*(o+beat))@rot([0, 0, 1], s*(.10-.32*o)); D.append(D[j]@about(R1, P)); R2 = rot([0, 1, 0], -s*(.10*o+.24*math.sin(ph-2.1)*smooth(575, 600, f))); D.append(D[-1]@about(R2, Q))
    lag = .30*math.cos(ph-.93*3.0-.5)*smooth(545, 590, f)
    for s in (1, -1): D.append(D[k+1 if k+1 < NB else k]@about(rot([0, 1, 0], -s*lag), KR*[s, 1, 1]))
    return np.array(D)
def skin(v, W, f):
    D = pose(f); h = np.c_[v, np.ones(len(v))]; return np.einsum("ni,ijk,nk->nj", W, D[:, :3], h)
