"""Does each sound go by when its people do?   python -B passes.py SH010 262 440
For every cue of the shot between two frames: when the lens is nearest to the place (and how near, which side), when the sound is loudest as the camera hears it, and how it moves between the ears (-1 left, 1 right)."""
import sys

import numpy as np

import fx
from fx_kit import Ear, Kit, layers, place
from tempo import f2t

shot, a, b = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); ear = Ear(shot); fr = np.arange(ear.first, ear.last + 1)
for q, c in enumerate([c for c in fx.cues() if c["shot"] == shot]):
    n, f = c["name"], c["frame"]
    if not a <= f <= b or n in fx.CLOSE or n in ("train_chuff", "train_wheels", "skate", "sweep", "footstep_snow") or not fx.recipe(n):
        continue
    ls = fx.recipe(n)(Kit([sum(map(ord, n)), int(f * 10), q]), c, (c["until"] - f) / 24 if c.get("until") else None); t0, y = layers(*ls); y, _ = place(y, f2t(f) + t0, ear, c["pos"])
    m = y.shape[1] // 2000; e = np.sqrt((y[:, :m * 2000].reshape(2, m, 2000) ** 2).mean(2)) + 1e-9; s = np.sqrt((e ** 2).sum(0)); g = f + t0 * 24; w = np.flatnonzero(s > .12 * s.max()); p = (e[1] ** 2 - e[0] ** 2) / s ** 2
    d = np.linalg.norm(ear.pos - np.array(c["pos"]), axis=1); k = int(d[a - ear.first:].argmin()) + a - ear.first
    print(f"{n:15s} {'left ' if c['pos'][0] < 0 else 'right'} passes f{fr[k]} at {d[k]:.1f} m | sounds f{g + w[0]:.0f}-{g + w[-1]:.0f}, loudest f{g + s.argmax():.0f} at {20 * np.log10(s.max()) - 3:.0f} | ears " + " ".join(f"{p[i]:+.1f}" for i in np.linspace(w[0], w[-1], 5).astype(int)))
