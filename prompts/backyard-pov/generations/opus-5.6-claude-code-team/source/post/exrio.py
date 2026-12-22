"""EXR in, numpy out. Any codec (DWAA, PIZ, ZIP...), any multilayer naming. Runs on the project venv; the decoding is done by the OpenImageIO that ships with Blender,
in one small helper process that stays alive, so batches cost ~0.1 s per frame. No Blender is started and no GPU is used.
  rgb, extra = exrio.read("x.exr")      rgb float32 HxWx3 scene linear;  extra = {"meta":{...}, "channels":[...]}      exrio.write("x.exr", rgb, codec="dwaa:45")"""
import subprocess, os, sys, json, atexit, struct, threading
import numpy as np
BPY = r"{{BLENDER}}\5.2\python\bin\python.exe"
SERVER = r'''
import sys, json, struct, numpy as np, OpenImageIO as o
i, u = sys.stdin.buffer, sys.stdout.buffer
def say(h, *arr):
    b = json.dumps(h).encode(); u.write(struct.pack("<I", len(b)) + b)
    for a in arr: u.write(a.tobytes())
    u.flush()
while True:
    n = i.read(4)
    if len(n) < 4: break
    q = json.loads(i.read(struct.unpack("<I", n)[0]))
    try:
        if q["op"] == "read":
            f = o.ImageInput.open(q["path"])
            if not f: raise IOError(o.geterror())
            s = f.spec(); subs = [s]; k = 1; best = None
            while True:
                nm = list(s.channelnames)
                for r in nm:                                  # prefer Combined, then plain RGB, then whatever ends in .R
                    if r.split(".")[-1] not in ("R", "r"): continue
                    p = r[:-1]; g = p + ("G" if r[-1] == "R" else "g"); b = p + ("B" if r[-1] == "R" else "b")
                    if g in nm and b in nm:
                        sc = 0 if "combined" in p.lower() else 1 if p == "" else 9 if any(w in p.lower() for w in ("noisy", "normal", "albedo", "light")) else 4
                        if best is None or sc < best[0]: best = (sc, k - 1, [nm.index(x) for x in (r, g, b)], r)
                if not f.seek_subimage(k, 0): break
                s = f.spec(); subs.append(s); k += 1
            if best is None: raise IOError("no RGB in " + str([list(x.channelnames) for x in subs]))
            f.seek_subimage(best[1], 0); s = f.spec(); c = best[2]
            if c == [c[0], c[0] + 1, c[0] + 2]: a = f.read_image(best[1], 0, c[0], c[0] + 3, "float")
            else: a = f.read_image(best[1], 0, 0, s.nchannels, "float")[:, :, c]
            a = np.ascontiguousarray(np.asarray(a, np.float32)); f.close()
            say(dict(ok=1, h=a.shape[0], w=a.shape[1], layer=best[3], channels=[list(x.channelnames) for x in subs], meta={x.name: str(x.value) for x in subs[0].extra_attribs}), a)
        else:
            a = np.frombuffer(i.read(q["h"] * q["w"] * 12), np.float32).reshape(q["h"], q["w"], 3)
            s = o.ImageSpec(q["w"], q["h"], 3, "half"); s.attribute("compression", q["codec"]); f = o.ImageOutput.create(q["path"])
            if not f or not f.open(q["path"], s) or not f.write_image(a): raise IOError(o.geterror())
            f.close(); say(dict(ok=1))
    except Exception as e: say(dict(ok=0, err=str(e)))
'''
_p = None; _lock = threading.RLock()      # one helper, one question at a time: safe to call from several threads
def _proc():
    global _p
    if _p is None or _p.poll() is not None:
        _p = subprocess.Popen([BPY, "-I", "-c", SERVER], stdin=subprocess.PIPE, stdout=subprocess.PIPE, creationflags=0x4000 if os.name == "nt" else 0)
        atexit.register(close)
    return _p
def close():
    global _p
    if _p and _p.poll() is None:
        try: _p.stdin.close(); _p.wait(5)
        except Exception: _p.kill()
    _p = None
def _ask(h, body=None):
    p = _proc(); b = json.dumps(h).encode(); p.stdin.write(struct.pack("<I", len(b)) + b)
    if body is not None: p.stdin.write(body)
    p.stdin.flush(); n = p.stdout.read(4)
    if len(n) < 4: raise HelperDied("EXR helper died")
    r = json.loads(p.stdout.read(struct.unpack("<I", n)[0]))
    if not r["ok"]: raise IOError(f"{h['path']}: {r['err']}")
    return r, p
def _twice(job):
    """the helper can die when the machine runs out of memory for a moment: start a new one and ask once more. A second failure is a real error"""
    with _lock:
        try: return job()
        except (BrokenPipeError, HelperDied, OSError) as e:
            if not isinstance(e, HelperDied) and _p is not None and _p.poll() is None: raise      # helper alive: the file itself is bad
            try: rc = _p.wait(5)
            except Exception: rc = None
            print(f"   note: EXR helper restarted (exit code {rc if rc is None else hex(rc & 0xffffffff)}, {type(e).__name__})", flush=True); close(); return job()
class HelperDied(IOError): pass
def _read(path):
    r, p = _ask(dict(op="read", path=os.path.abspath(path))); n = r["h"] * r["w"] * 12; b = p.stdout.read(n)
    if len(b) < n: raise HelperDied("EXR helper died")
    return np.frombuffer(b, np.float32).reshape(r["h"], r["w"], 3).copy(), r
def read(path):
    a, r = _twice(lambda: _read(path)); bad = ~np.isfinite(a)
    if bad.any(): a[bad] = 0
    return np.maximum(a, 0), r
def write(path, rgb, codec="dwaa:45"):
    a = np.ascontiguousarray(rgb, np.float32); b = np.minimum(a, 65000).tobytes(); _twice(lambda: _ask(dict(op="write", path=os.path.abspath(path), h=a.shape[0], w=a.shape[1], codec=codec), b))
