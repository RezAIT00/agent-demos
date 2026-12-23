"""python world/slowmo/match.py 703 1030 | 703.5 1030.5: whole frames made again against renders/frames_png; positions in between against both neighbours (brightness, sharpness, blur length)"""
import sys, subprocess, numpy as np
def im(p): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True).stdout, np.uint8).reshape(1080, 1920, 3).astype(np.float32)
def num(a): y = a.mean(2); g = lambda k: float(np.abs(y[:, k:] - y[:, :-k]).mean()); return "mean %s  spread %.2f  detail 1px %.2f 3px %.2f, down %.2f" % ([round(float(x), 2) for x in a.mean((0, 1))], a.std(), g(1), g(3), float(np.abs(y[1:] - y[:-1]).mean()))
for s in sys.argv[1:]:
    p = float(s); f = int(p)
    if p == f:
        a, b = im(f"slow/test/film_{p:07.2f}.png"), im(f"renders/frames_png/film_{f:04d}.png"); d = np.abs(a - b); B = d.reshape(27, 40, 48, 40, 3).mean((1, 3, 4)); m = np.abs((a - b).reshape(27, 40, 48, 40, 3).mean((1, 3))).max(-1); print(f, "difference mean %.2f of 255, 99 %% %.0f, max %.0f; worst tile %.1f, worst tile brightness step %.2f" % (d.mean(), np.percentile(d, 99), d.max(), B.max(), m.max())); print("   new ", num(a)); print("   film", num(b))
    else: print(p); [print("  ", n, num(im(q))) for n, q in ((f, f"renders/frames_png/film_{f:04d}.png"), (p, f"slow/real/film_{p:07.2f}.png"), (f + 1, f"renders/frames_png/film_{f + 1:04d}.png"))]
