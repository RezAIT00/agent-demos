"""08. Brightness of a movie frame by frame: jumps that nobody ordered.  python assets/08/tools/steps.py renders/playblast/SH020_08.mp4 FIRST [OUT.png] [cuts=481,...]
Mean of the picture in display values (0..1) and the step to the next frame in per cent of it; prints every step above 3 %, and flicker (steps that go up and down again at once)."""
import subprocess
import sys

import numpy as np

src, first = sys.argv[1], int(sys.argv[2])
W, H = 240, 100
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-vf", f"scale={W}:{H}:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
V = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).astype(float) / 255
V = V[:, : int(H * 0.92)]                                          # without the burnt-in frame number at the bottom
Y = (V @ (0.2126, 0.7152, 0.0722)).mean((1, 2))
S = np.diff(Y) / np.maximum(Y[:-1], 0.02) * 100
F = first + np.arange(len(Y))
print(f"{len(Y)} frames, mean {Y.mean():.3f}, lowest {Y.min():.3f} on f{F[Y.argmin()]}, highest {Y.max():.3f} on f{F[Y.argmax()]}, largest step {np.abs(S).max():.1f} % on f{F[np.abs(S).argmax() + 1]}")
for i in np.flatnonzero(np.abs(S) > 3):
    print(f"  f{F[i]} -> f{F[i + 1]}: {S[i]:+.1f} %")
z = [i for i in range(len(S) - 1) if S[i] * S[i + 1] < 0 and min(abs(S[i]), abs(S[i + 1])) > 1.0]
print("flicker (up and down again, more than 1 %):", [int(F[i + 1]) for i in z] or "none")
if len(sys.argv) > 3:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig, a = plt.subplots(2, 1, figsize=(16, 6), sharex=True)
    a[0].plot(F, Y, color="#C2571A")
    a[0].set_ylabel("mean brightness")
    a[1].plot(F[1:], S, color="#2B5C8A")
    a[1].axhspan(-3, 3, color="#2B5C8A", alpha=0.12)
    a[1].set_ylabel("step to next frame, %")
    a[1].set_xlabel("frame")
    for x in a:
        x.grid(alpha=0.25)
    fig.tight_layout()
    fig.savefig(sys.argv[3], dpi=100)
