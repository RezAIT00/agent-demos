"""flow of the town wall in the picture, px per frame at 1080 wide: whole / turning only / flying only (median over a 9x11 grid)"""
import sys; HERE = r"{{FOLDER}}\worlds\insideout"; sys.path.insert(0, HERE); sys.path.insert(0, r"{{FOLDER}}\shared")
import numpy as np, io_cam as C
A = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []; f0, f1, st = [int(x) for x in A] if A else (136, 420, 4)
F = list(range(f0, f1+2)); p, M, l = C.cam(F); R = C.R; W, H = 1080., 1350.; GX, GY = np.meshgrid(np.linspace(-.5, .5, 9)*W, np.linspace(-.5, .5, 11)*H); G = np.stack([GX.ravel(), GY.ravel()], 1)
fx = lambda L: L/36*H          # sensor fit AUTO: 36 mm on the long side
def proj(P, c, m, L): v = (P-c) @ m; z = -v[:, 2]; ok = z > .1; return np.where(ok[:, None], v[:, :2]/np.maximum(z, .1)[:, None]*fx(L), np.nan)
out = []
for i in range(len(F)-1):
    d = np.c_[G/fx(l[i]), -np.ones(len(G))] @ M[i].T; d /= np.linalg.norm(d, axis=1)[:, None]; b = d @ p[i]; t = -b+np.sqrt(np.maximum(0, b*b-(p[i] @ p[i])+R*R)); P = p[i]+d*t[:, None]
    sq = lambda f: np.array([C.squeeze(v, f) for v in P]); A0 = proj(sq(F[i]), p[i], M[i], l[i]); P1 = sq(F[i+1]); q = lambda c, m, L: np.nanmedian(np.linalg.norm(proj(P1, c, m, L)-A0, axis=1)); out.append((F[i], q(p[i+1], M[i+1], l[i+1]), q(p[i], M[i+1], l[i]), q(p[i+1], M[i], l[i]), np.linalg.norm(p[i+1]-p[i]), R-np.linalg.norm(p[i])))
for o in out[::st]: print("%d all %3.0f turn %3.0f fly %3.0f  speed %.1f alt %.0f" % o)
