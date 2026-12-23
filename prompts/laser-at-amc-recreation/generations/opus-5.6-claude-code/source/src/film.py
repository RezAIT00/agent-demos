"""The timeline.  Film frame n (24 fps) == main reference time n/24.

film.py sheet  <frames> [scale] [cols] [-n]          work/v/film.jpg, mine over the reference (-n: mine only)
film.py rough  <first> <last> <scale> <out.mp4>      quick silent version for checking timing
film.py render [first last]                          full size, resumable, lossless chunks in work/seg; run again until it prints ALL DONE.
                                                     With two frame numbers the chunks that hold them are rendered again.
                                                     SECS=300 stops starting chunks after that time; SKIP=456-527,624-863 leaves those frames for later.
"""
import sys, os, importlib, time, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots'))
from engine import *
import cv2
N, NT = 1068, 1056            # 44.5 s in all; picture ends at 1056 (44.0 s), black while the last chord rings out
REG = {}
def shot(e, name):
    if name not in REG: REG[name] = importlib.import_module(name).Shot(e)
    return REG[name]
POST0 = dict(expo=1., bloom=.09, streak=0., vig=.22, ca=.0012, grain=.018, fade=1., sat=1., hot=.16, tint=(1, 1, 1), stint=(.35, .6, 1.), wide=.62)
def mixpost(a, b, w):
    a, b = dict(POST0, **a), dict(POST0, **b); return {k: (tuple(np.array(a[k], float) * (1 - w) + np.array(b[k], float) * w) if isinstance(a[k], tuple) else a[k] * (1 - w) + b[k] * w) for k in a}
#            first last  module
CUTS = [(56, 139, 's01_lens'), (139, 192, 's02_xenon'), (203, 276, 's04_burst'), (276, 313, 's05_green'), (313, 343, 's06_magenta'), (343, 470, 's07_world'),
        (470, 572, 's08_garden'), (572, 635, 's09_crystal'), (635, 680, 's10_shards'), (680, 728, 's11_storm'), (728, 850, 's12_leaf'), (850, 1056, 's15_earth')]
#  overlaps: first, last, outgoing, incoming
XF = [(846, 850, 's12_leaf', 's15_earth')]
class Film:
    def __init__(s, w, h, text=True):
        s.e = Eng(w, h); s.o = s.e.fbo(key='film', dt='f4'); s.text = text; import captions; s.cap = captions.Captions(s.e)
    def add(s, name, f, a, how='add'):
        t = shot(s.e, name).linear(f); s.e.add() if how == 'add' else s.e.opaque(); s.e.copy(s.o, dict(t=t), g=(a,) * 3); s.e.opaque()
    def linear(s, f):
        """-> HDR texture with captions, post parameters"""
        e = s.e; s.o.clear(); K = lambda *k: float(keys(f, *k)); P = {}
        if f >= NT: return s.o.t, dict(fade=0., grain=0.)
        if s.text: shot(e, 's11_storm').text = s.cap.stun
        if 125 <= f < 139:                                                  # the whip from lens to arc
            a = K((125, 1.), (130, 1.), (133, .75), (137, .0)); b = K((125, .0), (127, .45), (130, .55), (134, .95), (137, 1.))
            if a > 0: s.add('s01_lens', f, a)
            s.add('s02_xenon', f, b); P = mixpost(shot(e, 's01_lens').post(f), shot(e, 's02_xenon').post(f), K((127, 0), (138, 1)))
        else:
            x = next((x for x in XF if x[0] <= f < x[1]), None)
            if x:
                w = (f - x[0] + .5) / (x[1] - x[0]); w = w * w * (3 - 2 * w); s.add(x[2], f, 1 - w); s.add(x[3], f, w); P = mixpost(shot(e, x[2]).post(f), shot(e, x[3]).post(f), w)
            else:
                n = next((c[2] for c in CUTS if c[0] <= f < c[1]), None)
                if n: s.add(n, f, 1.); P = shot(e, n).post(f)
        if s.text: s.cap.at(s.o, f); e.opaque()
        return s.o.t, P
    def frame(s, f):
        t, P = s.linear(f); return s.e.post(t, seed=f, **P)[..., ::-1]       # BGR
def frames(a):
    o = []
    for p in a.split(','):
        q = p.split(':'); r = q[0].split('-'); o += list(range(int(r[0]), int(r[-1]) + 1, int(q[1]) if len(q) > 1 else 1))
    return o
PLATES = dict(lens=(56, 138, 128), garden=(487, 572, 112), crystal=(572, 634, 128), prism=(680, 728, 100), shards=(635, 690, 300), leaf=(706, 849, 128), letters=(922, 1055, 128))
def need(fr):                                                               # stop early, and say what to run, if a Blender plate is missing
    m = [k for k, (lo, hi, _) in PLATES.items() if any(lo <= f <= hi and not os.path.exists(f'{ROOT}/work/bl/{k}/{f:04d}.exr') for f in fr)]
    if m: sys.exit('Blender plates missing; run these first (README, step 2):\n' + '\n'.join(f'  src/bl/{k}.py -- {PLATES[k][0]}-{PLATES[k][1]} 100 {PLATES[k][2]}' for k in m))
def pipe(out, w, h, args): return subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}', '-r', '24', '-i', '-', *args, out], stdin=subprocess.PIPE)
if __name__ == '__main__':
    sys.modules['film'] = sys.modules['__main__']; os.makedirs(ROOT + '/work/v', exist_ok=True); cmd, a = sys.argv[1], [x for x in sys.argv[2:] if not x.startswith('-')]
    if cmd == 'sheet':
        fr = frames(a[0]); need(fr); sc = float(a[1]) if len(a) > 1 else .5; cols = int(a[2]) if len(a) > 2 else 2; W = int(1280 * sc) * 2; F = Film(W, int(round(W * .41875 / 2)) * 2); tw = 1900 // cols; T = []; th = int(tw * .41875); t0 = time.time()
        for f in fr:
            im = cv2.resize(F.frame(f), (tw, th), interpolation=cv2.INTER_AREA).copy(); cv2.putText(im, f'{f} {f/24:.2f}', (5, 15), 0, .45, (0, 255, 255), 1)
            if '-n' not in sys.argv: im = np.vstack([im, cv2.resize(cv2.imread(f'{ROOT}/work/ref/a/{f:05d}.jpg'), (tw, th), interpolation=cv2.INTER_AREA)])
            T.append(im)
        while len(T) % cols: T.append(T[0] * 0)
        cv2.imwrite(ROOT + '/work/v/film.jpg', np.vstack([np.hstack(T[i:i + cols]) for i in range(0, len(T), cols)]), [1, 90]); print(f'{(time.time()-t0)/len(fr):.2f} s/frame')
    if cmd == 'rough':
        f0, f1, sc, out = int(a[0]), int(a[1]), float(a[2]), a[3]; need(range(f0, f1 + 1)); W = int(1280 * sc) * 2; H = int(round(W * .41875 / 2)) * 2; F = Film(W, H); p = pipe(out, W, H, ['-threads', '8', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-pix_fmt', 'yuv420p']); t0 = time.time()
        for f in range(f0, f1 + 1): p.stdin.write(np.ascontiguousarray(F.frame(f)).tobytes())
        p.stdin.close(); p.wait(); print(f'{(time.time()-t0)/(f1-f0+1):.2f} s/frame', out)
    if cmd == 'render':                                                     # film.py render [first last]: only redo the chunks that touch these frames
        CH = 24; os.makedirs(ROOT + '/work/seg', exist_ok=True); seg = lambda c: f'{ROOT}/work/seg/{c:04d}.mkv'; t0 = time.time(); F = None; left = 0; SECS = float(os.environ.get('SECS', 420)); SK = set(frames(os.environ['SKIP'])) if os.environ.get('SKIP') else set(); skip = lambda c: any(f in SK for f in range(c, c + CH))
        need([f for c in range(0, N, CH) if not skip(c) if (len(a) < 2 and not os.path.exists(seg(c))) or (len(a) == 2 and c + CH > int(a[0]) and c <= int(a[1])) for f in range(c, min(c + CH, N))])
        if len(a) == 2:
            for c0 in range(0, N, CH):
                if c0 + CH > int(a[0]) and c0 <= int(a[1]) and os.path.exists(seg(c0)): os.remove(seg(c0))
        for c0 in range(0, N, CH):
            out = seg(c0)
            if os.path.exists(out): continue
            if skip(c0) or time.time() - t0 > SECS: left += 1; continue
            F = F or Film(2560, 1072); p = pipe(out + '.part.mkv', 2560, 1072, ['-threads', '8', '-c:v', 'ffv1', '-level', '3', '-slices', '16', '-pix_fmt', 'gbrp'])
            for f in range(c0, min(N, c0 + CH)): p.stdin.write(np.ascontiguousarray(F.frame(f)).tobytes())
            p.stdin.close()
            if p.wait() == 0: os.replace(out + '.part.mkv', out); print(c0, f'{time.time()-t0:.0f}s', flush=True)
        print('ALL DONE' if not left else f'{left} chunks left, run again')
