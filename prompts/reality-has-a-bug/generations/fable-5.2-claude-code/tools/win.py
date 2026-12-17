"""short-window stem levels: python tools/win.py t0 t1 step"""
import sys, os, numpy as np
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); SR = 48000; a, b, s = map(float, sys.argv[1:4]); g = np.load('out/stems/_gain.npy')
import scipy.signal as S; kw = lambda x: S.lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], S.lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=0), axis=0)
print(' ' * 8, ' '.join(f'{t:.2f}'.rjust(6) for t in np.arange(a, b, s)))
for k in ['music', 'glueM', 'keys', 'world', 'glue', 'cursor', 'goats', 'amb']: z = kw(np.load(f'out/stems/{k}.npy') * g[:, None]); print(k.ljust(8), ' '.join(('%.0f' % (-.7 + 10 * np.log10((z[int(t * SR):int((t + s) * SR)] ** 2).mean(0).sum() + 1e-9))).rjust(6) for t in np.arange(a, b, s)))
