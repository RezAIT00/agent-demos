"""Night balance without its grain. grade.balance() weighs core light, starlight and lamps with the ratio of the separate light passes; Cycles does not denoise those, so their noise (57 % at 16 samples) came back into the clean picture.
clean_rgb(x): Open Image Denoise (the library that comes with Blender, on the CPU) for one such pass. Test: blender -b --factory-startup --python flight/clean_lights.py -- test"""
import os, sys, ctypes as C, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from clean_alpha import _lib
def clean_rgb(x):
    x = np.ascontiguousarray(np.minimum(np.nan_to_num(np.maximum(x, 0)), 60.), np.float32); h, w = x.shape[:2]
    if x.max() < 1e-5: return x
    L, d = _lib(); y = np.zeros_like(x); f = L.oidnNewFilter(d, b"RT")
    for n, b in ((b"color", x), (b"output", y)): L.oidnSetSharedFilterImage(f, n, b.ctypes.data, 3, w, h, 0, 0, 0)
    L.oidnSetFilterBool(f, b"hdr", True); L.oidnCommitFilter(f); L.oidnExecuteFilter(f); m = C.c_char_p(); bad = L.oidnGetDeviceError(d, C.byref(m)); L.oidnReleaseFilter(f)
    if bad: raise RuntimeError(f"Open Image Denoise: {m.value}")
    return np.maximum(y, 0)
if __name__ == "__main__":
    import json, time; RT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(RT, "world")); import grade as G
    old = G.balance; F = json.load(open(os.path.join(RT, "flight/flight.json"))); F = {e["f"]: e for e in (F["frames"] if isinstance(F, dict) else F)}; O = os.path.join(RT, "flight/work/flick/lights"); os.makedirs(O, exist_ok=True)
    def new(rgb, core, star, ball, n, L): return old(rgb, *((core, star, ball) if core is None else map(clean_rgb, (core, star, ball))), n, L)
    V = dict(now=old, off=lambda rgb, *a: rgb, clean=new); grain = lambda a: np.abs(a[1:-1, 1:-1] - (a[:-2, 1:-1] + a[2:, 1:-1] + a[1:-1, :-2] + a[1:-1, 2:]) / 4)
    for src, fr, tag in (("renders/scan/v_s256", [1700], "s256"), ("renders/scan/v_s48", [1700], "s48"), ("renders/scan/v_s32", [1700], "s32"), ("renders/pv8", [1641, 1642, 1643], "pv")):
        for f in fr:
            for k, fn in V.items():
                G.balance = fn; t = time.time(); m, s = G.load(os.path.join(RT, src), f); p = G.finish(m, s, F[f], dict(G.LOOK, grain=0.)); G.write(os.path.join(O, f"{tag}_{f}_{k}.png"), p); np.save(os.path.join(O, f"{tag}_{f}_{k}.npy"), p.astype(np.float32)); y = p.mean(-1) * 255; print(f"LG {tag} {f} {k:6} {time.time() - t:5.1f} s | mean {y.mean():6.2f} | grain {grain(y).mean():.3f} of 255", flush=True)
