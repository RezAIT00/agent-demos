"""Height of the summit against time, smoothed over 0.2 s of film -> lead/cache/peak.npz. The summit cloud rides on it; on the raw maps the highest point
jumps by 1 to 5 m from frame to frame while the summit is being cut down, and the cloud jumped with it. Blender's python.exe lead/peak_table.py (half a minute)"""
import sys, os, numpy as np; L = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [os.path.join(L, "pylib"), L, os.path.join(L, "..", "land"), os.path.join(L, "..", "shared")]
import api, cloudmarch as M, scipy.ndimage as ndi
from concurrent.futures import ThreadPoolExecutor as E
t = np.arange(int(4.8 * 30), int(18.6 * 30)) / 30
def one(x): h = np.asarray(api.grid("height", x)); s, _, top = M.summit(h); return float(h[::4, ::4].max()), top
with E(8) as ex: R = np.array(list(ex.map(one, t)))
S = ndi.gaussian_filter1d(R, 6.0, axis=0, mode="nearest"); np.savez(os.path.join(L, "cache", "peak.npz"), t=t, peak=S[:, 0], top=S[:, 1], raw=R)
a = np.abs(np.diff(S, 2, axis=0)).max(0); b = np.abs(np.diff(R, 2, axis=0)).max(0); print("largest kink, m per frame squared: raw", b.round(2), "smooth", a.round(2))
