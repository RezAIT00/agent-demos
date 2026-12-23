"""try.py module frames(cs) [scale] [cols] -> work/v/<module>.jpg : my frame over the reference frame"""
import sys, os; sys.path[:0] = ['src', 'src/shots']
from film import *
m, fr = sys.argv[1], [int(x) for x in sys.argv[2].split(',')]; sc = float(sys.argv[3]) if len(sys.argv) > 3 else .5; cols = int(sys.argv[4]) if len(sys.argv) > 4 else 2; p_ = f'work/v/{m}.jpg'; os.path.exists(p_) and os.remove(p_)
W = int(2560 * sc); H = int(1072 * sc); e = Eng(W, H); s = shot(e, m); T = []; tw = int(1900 / cols)
for f in fr:
    t0 = time.time(); t = s.linear(f); im = e.post(t, seed=f, **s.post(f))[..., ::-1]; dt = time.time() - t0
    if sc == 1: cv2.imwrite(f'work/v/{m}_{f}.png', im)
    im = cv2.resize(im, (tw, int(tw * .41875)), interpolation=cv2.INTER_AREA); r = cv2.resize(cv2.imread(f'work/ref/a/{f:05d}.jpg'), (tw, int(tw * .41875)), interpolation=cv2.INTER_AREA)
    rb = cv2.resize(cv2.imread(f'work/ref/b/{f+110:05d}.jpg'), (tw, int(tw * .41875)))
    im = im.copy(); cv2.putText(im, f'{f} {f/24:.2f}s {dt:.2f}s', (6, 18), 0, .5, (0, 255, 255), 1); T.append(np.vstack([im, r] + ([rb] if '-b' in sys.argv else [])))
while len(T) % cols: T.append(T[0] * 0)
cv2.imwrite(f'work/v/{m}.jpg', np.vstack([np.hstack(T[i:i + cols]) for i in range(0, len(T), cols)]), [1, 90])
