"""python audio/look.py id [id..]  loudness every half second and the biggest events of a clip, to choose where a cue starts"""
import sys, numpy as np; sys.path.insert(0, "audio"); from engine import *
for i in sys.argv[1:]:
    x = load(FILES[i], SR, 60).mean(1); w = SR // 2; r = 10 * np.log10((x[:len(x) // w * w].reshape(-1, w) ** 2).mean(1) + 1e-9); print(i, os.path.basename(os.path.dirname(FILES[i])), round(len(x) / SR, 1), "s", r.round().astype(int).tolist())
