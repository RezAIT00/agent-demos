"""The denoiser cleans the colour of the land layer but not its coverage (alpha), so moving edges in front of the sky stay grainy. clean_alpha(a): the same denoiser (Open Image Denoise, the library that comes with Blender) for the coverage.
Only at partly covered edges; fully covered and empty pixels stay as they are. Works in Blender's Python and in any other. Test picture: python flight/clean_alpha.py"""
import os, ctypes as C, numpy as np
BL = r"D:\Blender\blender-5.2.0-windows-x64\blender.shared"; _d = {}
def _lib():
    if not _d:
        _d["dir"] = os.add_dll_directory(BL); _d["tbb"] = C.CDLL(os.path.join(BL, "tbb12.dll")); L = C.CDLL(next(os.path.join(BL, n) for n in sorted(os.listdir(BL)) if n.lower().startswith("openimagedenoise") and "_" not in n and n.endswith(".dll"))); V = C.c_void_p; S = C.c_size_t
        for n, r, *p in (("NewDevice", V, C.c_int), ("CommitDevice", None, V), ("SetDeviceInt", None, V, C.c_char_p, C.c_int), ("NewFilter", V, V, C.c_char_p), ("SetSharedFilterImage", None, V, C.c_char_p, V, C.c_int, S, S, S, S, S), ("SetFilterBool", None, V, C.c_char_p, C.c_bool), ("CommitFilter", None, V), ("ExecuteFilter", None, V), ("GetDeviceError", C.c_int, V, C.POINTER(C.c_char_p)), ("ReleaseFilter", None, V)): f = getattr(L, "oidn" + n); f.restype, f.argtypes = r, list(p)
        d = L.oidnNewDevice(1); L.oidnSetDeviceInt(d, b"numThreads", 4); L.oidnCommitDevice(d); _d.update(L=L, dev=d)      # 1 = CPU, the card stays free
    return _d["L"], _d["dev"]
def clean_alpha(a):
    a = np.ascontiguousarray(np.clip(a, 0, 1), np.float32); e = (a > .003) & (a < .997); h, w = a.shape
    if not e.any(): return a
    L, d = _lib(); x = np.repeat(a[..., None], 3, 2).copy(); y = np.zeros_like(x); f = L.oidnNewFilter(d, b"RT")
    for n, b in ((b"color", x), (b"output", y)): L.oidnSetSharedFilterImage(f, n, b.ctypes.data, 3, w, h, 0, 0, 0)
    L.oidnSetFilterBool(f, b"hdr", False); L.oidnCommitFilter(f); L.oidnExecuteFilter(f); m = C.c_char_p(); bad = L.oidnGetDeviceError(d, C.byref(m)); L.oidnReleaseFilter(f)
    if bad: raise RuntimeError(f"Open Image Denoise: {m.value}")
    n = e.astype(np.uint8); n = np.maximum.reduce([np.roll(np.roll(n, i, 0), j, 1) for i in (-1, 0, 1) for j in (-1, 0, 1)]) > 0; return np.where(n, np.clip(y[..., 1], 0, 1), a)
if __name__ == "__main__":
    import time, cv2
    def comp(rgb, a): x = rgb * 1.6 + np.array([.45, .6, .85]) * (1 - a[..., None]); x = np.clip(x / (1 + x * .4), 0, 1) ** (1 / 2.2); return (x[..., ::-1] * 255).clip(0, 255).astype(np.uint8)
    rows = []
    for n, (x, y) in (("n_0385_48", (160, 90)), ("n_0200_48", (1759, 536)), ("main_1260", (480, 664)), ("main_1240", (380, 90))):
        d = np.load(f"flight/work/flick/a_{n}.npy"); rgb, a = d[..., :3], np.clip(d[..., 3], 0, 1); t = time.time(); q = clean_alpha(a); t = time.time() - t; e = (a > .02) & (a < .98); R = lambda v: np.abs(v - cv2.blur(v.astype(np.float32), (3, 3)))[e].mean()
        print(n, f"{t:.1f} s | rough coverage {R(a):.3f} -> {R(q):.3f} | mean at the edges {a[e].mean():.4f} -> {q[e].mean():.4f} | largest shift of a 15 px area {np.abs(cv2.blur((q - a).astype(np.float32), (15, 15))).max():.3f}")
        h, w = a.shape; y0, x0 = max(0, min(h - 130, y - 65)), max(0, min(w - 320, x - 160)); s = np.s_[y0:y0 + 130, x0:x0 + 320]; rows.append(np.hstack([cv2.resize(cv2.putText(comp(rgb[s], v[s]), l, (4, 12), 0, .4, (0, 0, 255), 1), None, fx=3, fy=3, interpolation=cv2.INTER_NEAREST) for v, l in ((a, n + " now"), (q, "coverage denoised"))]))
    cv2.imwrite("flight/work/flick/clean.png", np.vstack(rows))
