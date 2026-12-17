# The same moment rendered alone (fresh browser) and in the middle of a run must give the same pixels; the delivered page must give the same pixels as the page the film was rendered from.
import subprocess, hashlib, sys, os, numpy as np
TS = [4.5, 12.4, 19.9, 33.6, 36.0, 37.6, 41.5, 49.2, 56.2, 64.0]; N = sys.argv[1] if len(sys.argv) > 1 else '32'
def cap(page, times, out): subprocess.run(['node', 'tools/cap.mjs', '--nobuild', '--page', page, '--times', ','.join(f'{t:.6f}' for t in times), '--n', N, '--out', out], check=True, capture_output=True)
def raw(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout, np.uint8).astype(int)
os.makedirs('out/det', exist_ok=True); bad = 0; seq = [t + k / 60 for t in TS for k in (-3, -2, -1, 0)]; cap('out/seg/page.html', seq, 'out/det/seq'); cap('index.html', TS, 'out/det/new')
for t in TS:
    cap('out/seg/page.html', [t], 'out/det/alone'); a, b, c = (raw(f'out/det/{k}_{t:.3f}.png') for k in ('alone', 'seq', 'new')); d, e = np.abs(a - b), np.abs(a - c)
    s, i = f'out/seg/s{int(t // 2 * 2):05.2f}.mp4'.replace('s0', 's0') if 0 else f'out/seg/s{t // 2 * 2:05.2f}.mp4', round((t % 2) * 60); v = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', s, '-vf', f'select=eq(n\\,{i}),scale=in_color_matrix=bt709:in_range=tv', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout, np.uint8).astype(int); p = 10 * np.log10(255 ** 2 / max(((a - v) ** 2).mean(), 1e-9))
    ok = d.max() == 0 and e.max() == 0; bad += not ok; print(f't={t:6.2f}  alone vs in sequence: max diff {d.max()}, pixels differing {(d > 0).mean() * 100:.4f} %   alone vs delivered index.html: max {e.max()}, {(e > 0).mean() * 100:.4f} %   alone vs the film\'s frame (through H.264): {p:.1f} dB')
print('DETERMINISM', 'PASS' if not bad else f'{bad} frames differ')
