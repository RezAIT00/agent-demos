"""Finishes test EXRs the way the film will look.
  venv/Scripts/python.exe post/still.py stills/X/f0420.exr [more.exr or folders]     film frame: number read from fNNNN, state from core/*.json
options:  --settled      ignore the time course, eyes fully used to this very picture (default for names without fNNNN and for cam_* shots)
  --ev -3.2      force exposure      --ev +0.5r  relative to what the eye would choose      --out DIR      --png     --blink 0.6
  --compare      also writes NAME_ba.jpg: left plain sRGB at the same exposure, right finished      --sheet FILE.jpg   contact sheet of everything finished      --set glare=.5,noise=0   try other settings"""
import sys, os, re, math, time, glob
from concurrent.futures import ThreadPoolExecutor
import numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import eye, adapt, exrio
def free_gb():
    import ctypes; from ctypes import wintypes as w
    class M(ctypes.Structure): _fields_ = [("l", w.DWORD), ("load", w.DWORD)] + [(n, ctypes.c_ulonglong) for n in ("tp", "ap", "tpf", "apf", "tv", "av", "ae")]
    m = M(); m.l = ctypes.sizeof(M); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)); return min(m.ap, m.apf) / 2 ** 30      # free RAM or free commit, whichever is tighter
def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= .0031308, a * 12.92, 1.055 * np.power(a, 1 / 2.4) - .055)
def to8(y): return np.clip(np.rint(y[:, :, ::-1] * 255), 0, 255).astype(np.uint8)
def yawpitch(y, p): y, p = math.radians(y) / 2, math.radians(90 + p) / 2; return (math.cos(y) * math.cos(p), math.cos(y) * math.sin(p), math.sin(y) * math.sin(p), math.sin(y) * math.cos(p))
def state_for(path, rgb, a):
    n = os.path.basename(path); m = re.search(r"(?:^|_)f(\d{4})", n); fr = int(m.group(1)) if m else 1; rel = 0; ev = a.get("ev")
    if ev and ev.endswith("r"): rel, ev = float(ev[:-1]), None
    if n.startswith("cam_") or not m or a.get("settled"):
        view, hf, y = None, 78.0, 9.0
        if n.startswith("cam_"):
            v = [float(x) for x in re.findall(r"-?\d+\.?\d*", n[4:].split("_f")[0])]; view = yawpitch(v[3], v[4]) if len(v) >= 5 else None; hf = v[5] if len(v) > 5 else 78.0; y = v[1] if len(v) > 1 else 9.0
        elif m: c = adapt.track()["cam"][fr - 1]; view, hf, y = tuple(c[3:7]), float(c[7]), c[1]
        s = adapt.still_state(rgb, hf, float(ev) if ev else None, view, fr, float(a.get("blink", 0)), y < -.2)
    else:
        s = adapt.state(fr); off = adapt.stale(rgb, fr)
        if abs(off) > .8 and not ev: s["ev"] += adapt.corrected(rgb, fr); s["amb"] *= 2 ** -off; print(f"   note: f{fr:04d} core/luminance.json is {off:+.1f} stops off this picture (scene changed since LIGHT measured), exposure taken from the picture", flush=True)
        if ev: s["ev"] = float(ev)
        if a.get("blink"): s["blink"] = [float(a["blink"])]
    s["ev"] += rel; return s
def save(p, im, png=False): ok, b = cv2.imencode(".png" if png else ".jpg", im, [] if png else [cv2.IMWRITE_JPEG_QUALITY, 95, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444]); b.tofile(p)
def main():
    av = sys.argv[1:]; a, files = {}, []; flags = ("settled", "png", "compare"); i = 0
    while i < len(av):
        if av[i].startswith("--"):
            if av[i][2:] in flags: a[av[i][2:]] = True
            else: a[av[i][2:]] = av[i + 1]; i += 1
        elif os.path.isdir(av[i]): files += sorted(glob.glob(os.path.join(av[i], "*.exr")))
        else: files += sorted(glob.glob(av[i])) or [av[i]]
        i += 1
    for kv in a.get("set", "").split(","):
        if kv: k, v = kv.split("="); eye.P[k] = float(v)
    if a.get("out"): os.makedirs(a["out"], exist_ok=True)
    def one(j):
        p, rgb = j; t = time.time(); s = state_for(p, rgb, a); y = eye.finish(rgb, s); im = to8(y); keep = im if a.get('sheet') else None; q = os.path.join(a.get("out") or os.path.dirname(p), os.path.splitext(os.path.basename(p))[0] + (".png" if a.get("png") else ".jpg")); save(q, im, a.get("png"))
        if a.get("compare"): save(q[:-4] + "_ba.jpg", np.hstack([to8(srgb(rgb * 2.0 ** s["ev"]).astype(np.float32)), im]))
        print(f"{q}  ev {s['ev']:+.2f}  over {s['over']:.2f} dark {s['dark']:.2f}  {time.time() - t:.1f}s", flush=True); return os.path.basename(p), None if keep is None else cv2.resize(keep, (960, 540), interpolation=cv2.INTER_AREA)
    adapt.refresh(); adapt.track()
    r, n = [], min(len(files), max(1, min(3, int((free_gb() - 4) / 1.2)))); print(f"{len(files)} pictures, {n} at a time", flush=True) if len(files) > 1 else None      # about 0.8 GB each at 1080p, never crowd the machine
    for i in range(0, len(files), n):       # read only what is being worked on
        with ThreadPoolExecutor(n) as ex: r += list(ex.map(one, [(p, exrio.read(p)[0]) for p in files[i:i + n]]))
    if a.get("sheet"):
        t = [cv2.putText(im, n, (10, 22), 0, .5, (60, 60, 255), 1, cv2.LINE_AA) for n, im in r]; t += [np.zeros_like(t[0])] * (len(t) % 2); save(a["sheet"], np.vstack([np.hstack(t[i:i + 2]) for i in range(0, len(t), 2)])); print("sheet", a["sheet"])
if __name__ == "__main__": main()
