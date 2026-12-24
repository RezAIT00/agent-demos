"""motion QA: python work/SLEEVES/mqa.py S09 DIR [first]   reads numbered frames, warps frame n-1 and n+1 onto n with optical flow,
reports frames whose residual spikes (pop/flicker), where, and writes a sheet of the worst places: prev | this | next | residual"""
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
import sys, glob, re, numpy as np, cv2
cv2.setNumThreads(2); cv2.ocl.setUseOpenCL(False)
def rd(f):
    if not f.endswith('.exr'): i=cv2.imread(f)[...,:3]
    else:
        sys.path.insert(0,'post'); import grade; a=grade.read(f); a=(a[0] if isinstance(a,(tuple,list)) else a)[...,:3].astype('f'); i=(np.clip(1-np.exp(-np.maximum(a,0)*2.2),0,1)**(1/2.2)*255).astype('uint8')[...,::-1].copy()      # plain tone curve, highlights kept
    return cv2.resize(i,(960,540),interpolation=cv2.INTER_AREA) if i.shape[1]>1000 else i
sid, d = sys.argv[1:3]; fs = {}
for f in sorted(glob.glob(os.path.join(d, '*.png'))+glob.glob(os.path.join(d,'[0-9]*.exr'))):
    m = re.search(r'(\d{2,4})\.(?:png|exr)$', f) or re.search(r'_f?(\d+)[^\d]*\.png$', f)
    if m and 'sheet' not in f: fs[int(m.group(1))] = f
if len(sys.argv)>3: lo,hi=map(int,sys.argv[3].split('-')); fs={k:v for k,v in fs.items() if lo<=k<=hi}
ks = sorted(fs); im = {}
for k in ks: im[k] = rd(fs[k])
g = {k: cv2.cvtColor(im[k], cv2.COLOR_BGR2GRAY) for k in ks}; H, W = g[ks[0]].shape; yy, xx = np.mgrid[:H, :W].astype('f'); dis = cv2.DISOpticalFlow_create(1)
def warp(a, b):
    """image b seen from a"""
    F = dis.calc(g[a], g[b], None); return cv2.remap(im[b], xx + F[..., 0], yy + F[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype('f'), F
B = 12; bh, bw = H // B, W // B; blk = lambda q: q[:bh*B, :bw*B].reshape(bh, B, bw, B).mean((1, 3))
R = {}; ks_ = []; Sb = []; Jb = []; Br = []; Fl = []
for i in range(1, len(ks) - 1):
    a, k, b = ks[i-1:i+2]
    if k - a != 1 or b - k != 1: continue
    p, F1 = warp(k, a); n, F2 = warp(k, b); c = im[k].astype('f')
    dp, dn = c - p, c - n; same = (np.sign(dp) == np.sign(dn)); r = (np.minimum(np.abs(dp), np.abs(dn)) * same).mean(-1)      # off from BOTH neighbours in the same direction = one-frame fault
    j = np.abs(p - n).mean(-1); R[k] = r; ks_.append(k); Sb.append(blk(r)); Jb.append(blk(j)); Br.append(c.mean()); mv = np.linalg.norm(F2, axis=-1); Fl.append((np.median(mv), np.percentile(mv, 99)))
Sb, Jb, Br, Fl = map(np.array, (Sb, Jb, Br, Fl)); N = len(ks_)
def z(V, w=6):
    """each block against its own neighbours in time"""
    o = np.empty_like(V)
    for i in range(N): q = np.concatenate([V[max(0, i-w):max(0, i-1)], V[i+2:i+w+1]]); m = np.median(q, 0); d = np.median(np.abs(q - m), 0); o[i] = (V[i] - m) / (1.2 + 3 * d + .25 * m)
    return o
Zs, Zj = z(Sb), z(Jb); dB = np.zeros(N); 
for i in range(1, N - 1): dB[i] = Br[i] - (Br[i-1] + Br[i+1]) / 2
TH = 4.0; ev = []
print(' frame  one-frame z at(x,y) blocks | jump z at(x,y) blocks | bright  dBright  flow50 flow99')
for i, k in enumerate(ks_):
    a, b = Zs[i], Zj[i]; ya, xa = np.unravel_index(a.argmax(), a.shape); yb, xb = np.unravel_index(b.argmax(), b.shape); na, nb = int((a > TH).sum()), int((b > TH).sum()); tag = ('FLICK ' if na else '') + ('JUMP ' if nb else '') + ('BRIGHT ' if abs(dB[i]) > 1.5 else '') + ('BOIL ' if np.median(Sb[i]) > 2.5 else '')
    print(f"{k:5d}  {a.max():6.1f} ({(xa+.5)/bw:.2f},{(ya+.5)/bh:.2f}) {na:4d} | {b.max():6.1f} ({(xb+.5)/bw:.2f},{(yb+.5)/bh:.2f}) {nb:4d} | {Br[i]:6.1f} {dB[i]:6.2f} {Fl[i][0]:7.2f} {Fl[i][1]:7.1f}   {tag}")
    ev += [(a.max(), k, (xa+.5)/bw, (ya+.5)/bh, 'one-frame'), (b.max(), k, (xb+.5)/bw, (yb+.5)/bh, 'jump')]
ev.sort(reverse=True); out = []; used = []
for sc, k, x_, y_, t in ev:
    if any(abs(k-q[0]) < 2 and abs(x_-q[1]) < .1 and abs(y_-q[2]) < .1 for q in used): continue
    used.append((k, x_, y_)); s = max(50, W // 9); x = min(max(int(x_ * W), s), W - s); y = min(max(int(y_ * H), s), H - s); c = lambda I: cv2.resize(I[y-s:y+s, x-s:x+s], (300, 300), interpolation=cv2.INTER_CUBIC)
    row = np.concatenate([c(im[k-1]), c(im[k]), c(im[k+1]), cv2.applyColorMap(np.clip(c(R[k]) * 6, 0, 255).astype('uint8'), cv2.COLORMAP_INFERNO)], 1); cv2.putText(row, f'{sid} f{k} {t} z{sc:.1f} ({x_:.2f},{y_:.2f})', (8, 22), 0, .6, (255, 255, 255), 1); out.append(row)
    if len(out) == 6: break
os.makedirs('stills/SLEEVES/qa', exist_ok=True); cv2.imwrite(f'stills/SLEEVES/qa/{sid}_worst.png', np.concatenate(out)); print('sheet', f'stills/SLEEVES/qa/{sid}_worst.png')
