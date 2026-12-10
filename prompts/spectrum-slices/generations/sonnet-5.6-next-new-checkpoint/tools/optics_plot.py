"""optics/dispersion.png: deviation against wavelength with the band edges, from optics/data.json."""
import json, pathlib
import numpy as np
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

ROOT = pathlib.Path(__file__).resolve().parent.parent
d = json.loads((ROOT / "optics" / "data.json").read_text(encoding="utf-8"))
curve = np.array(d["curve"])
colours = {"red": "#d81e1e", "orange": "#f07814", "yellow": "#e6c200", "green": "#28a03c",
           "blue": "#1e78dc", "indigo": "#46329b", "violet": "#8c3cc8"}
fig, (ax, bx) = plt.subplots(2, 1, figsize=(11, 8.6), dpi=130, gridspec_kw={"height_ratios": [4, 1.1]})
for b in d["bands"]:
    m = (curve[:, 0] >= b["lo"]) & (curve[:, 0] <= b["hi"])
    ax.axvspan(b["lo"], b["hi"], color=colours[b["key"]], alpha=0.13, lw=0)
    ax.plot(curve[m, 0], curve[m, 1], color=colours[b["key"]], lw=3.2)
    ax.text((b["lo"] + b["hi"]) / 2, curve[:, 1].max() + 0.35, f'{b["key"]}\n{b["width"]:.2f}°', ha="center", va="bottom", fontsize=8)
for nm, dev in d["edges"]:
    ax.axvline(nm, color="#555", lw=0.7, ls=":")
    ax.plot([nm], [dev], "k.", ms=5)
    ax.annotate(f"{dev:.2f}°", (nm, dev), textcoords="offset points", xytext=(4, 4), fontsize=7.5)
ax.set_xlim(380, 700)
ax.set_ylim(curve[:, 1].min() - 0.8, curve[:, 1].max() + 2.4)
ax.set_xlabel("wavelength (nm)")
ax.set_ylabel("deviation δ (degrees)")
ax.set_title("SF11, 60° prism, sun 12° high, set at minimum deviation for 500 nm")
ax.grid(alpha=0.25)
for b in d["bands"]:
    bx.barh(0, b["width"], left=b["azFrom"], color=colours[b["key"]], height=0.8)
    bx.text(b["azFrom"] + b["width"] / 2, 0, f'{b["width"]:.2f}°', ha="center", va="center", color="w", fontsize=7)
bx.set_xlim(d["bands"][0]["azFrom"] - 0.1, d["bands"][-1]["azTo"] + 0.1)
bx.set_yticks([])
bx.set_xlabel("azimuth over the lands, seen from the prism (degrees); each land is exactly this wide")
fig.tight_layout()
fig.savefig(ROOT / "optics" / "dispersion.png")
print("wrote optics/dispersion.png")
