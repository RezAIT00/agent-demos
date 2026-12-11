"""Plots for tools/hook-check.mjs: colour.png (hue bins and brightness) and luma.png."""
import json
import sys

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

src, out = sys.argv[1], sys.argv[2]
rep = json.load(open(src))
fr = rep["frames"]
t = np.array([f["t"] for f in fr])
bins = np.array([f["hueBins"] for f in fr])
val = np.array([f["meanValue"] for f in fr])
lum = np.array([f["meanLuma"] for f in fr])
share = np.array([f["shares"] for f in fr]).T

fig, ax = plt.subplots(3, 1, figsize=(13, 9), sharex=True)
ax[0].step(t, bins, where="post", color="k", lw=1)
ax[0].plot([0, 5, 5, 50], [4, 4, 3, 3], "r--", lw=1)
ax[0].set_ylabel("hue bins >= 3%")
ax[0].set_ylim(0, 12)
ax[1].plot(t, val, color="k", lw=1)
ax[1].plot([0, 5, 5, 50], [0.30, 0.30, 0.13, 0.13], "r--", lw=1)
ax[1].set_ylabel("mean value (HSV V)")
ax[1].set_ylim(0, 1)
bottom = np.zeros(len(t))
for i in range(12):
    ax[2].fill_between(t, bottom, bottom + share[i], color=plt.cm.hsv((i * 30 + 15) / 360), lw=0)
    bottom += share[i]
ax[2].set_ylabel("share of saturated pixels by hue")
ax[2].set_xlabel("film time, s")
ax[2].set_xlim(0, 50)
for a in ax[:2]:
    for f in fr:
        if not f["pass"]:
            a.axvspan(f["t"], f["t"] + 0.1, color="red", alpha=0.15, lw=0)
fig.suptitle(f"colour check, every 6th frame ({rep['source']})")
fig.tight_layout()
fig.savefig(f"{out}/colour.png", dpi=110)

fig, ax = plt.subplots(figsize=(13, 4))
ax.plot(t, lum, color="k", lw=1)
ax.set_xlim(0, 50)
ax.set_ylim(0, 1)
ax.set_xlabel("film time, s")
ax.set_ylabel("mean frame luminance")
ax.set_title(f"mean luminance; most opposing 0.1 swings in any second: {rep['largestSwingsInOneSecond']} (limit 3 flashes)")
fig.tight_layout()
fig.savefig(f"{out}/luma.png", dpi=110)
