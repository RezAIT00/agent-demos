"""Poly Haven (all CC0) downloader with a shared cache, so nobody downloads twice.
  python tools/ph.py search models|textures|hdris word [word...]
  python tools/ph.py model ID [1k|2k|4k]      -> assets/ph/ID/ID_2k.blend + textures/
  python tools/ph.py texture ID [1k|2k|4k]    -> assets/ph/ID/*.jpg (diffuse, nor_gl, rough, disp, ao...)
  python tools/ph.py hdri ID [2k|4k|8k]       -> assets/hdri/ID_4k.exr
"""
import sys, os, json, time, urllib.request, hashlib, msvcrt
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.stdout.reconfigure(encoding="utf-8")
UA = {"User-Agent": "blender-asset-fetch/1.0"}
def get(u): return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40))
def catalog(t):
    p = os.path.join(ROOT, "assets", f"catalog_{t}.json")
    if not os.path.exists(p):
        j = get(f"https://api.polyhaven.com/assets?t={t}"); q = p + f".{os.getpid()}"; json.dump(j, open(q, "w")); os.replace(q, p)
    return json.load(open(p))
def fetch(f, dst):
    if os.path.exists(dst) and os.path.getsize(dst) == f["size"]: return
    os.makedirs(os.path.dirname(dst), exist_ok=True); tmp = dst + f".{os.getpid()}.part"
    for n in range(4):
        try:
            b = urllib.request.urlopen(urllib.request.Request(f["url"], headers=UA), timeout=120).read()
            if hashlib.md5(b).hexdigest() != f["md5"]: raise IOError("md5 mismatch")
            open(tmp, "wb").write(b); os.replace(tmp, dst); print("ok", os.path.relpath(dst, ROOT), f"{len(b)/1e6:.1f} MB", flush=True); return
        except Exception as e:
            print("retry", e, flush=True); time.sleep(2 * (n + 1))
    sys.exit("download failed: " + f["url"])
def main():
    c = sys.argv[1]
    if c == "search":
        for k, v in sorted(catalog(sys.argv[2]).items()):
            s = (k + " " + v["name"] + " " + " ".join(v.get("tags", []) + v.get("categories", []))).lower()
            if all(x.lower() in s for x in sys.argv[3:]): print(k, "|", v["name"], "|", ",".join(v.get("categories", [])))
        return
    id, res = sys.argv[2], (sys.argv[3] if len(sys.argv) > 3 else "2k")
    lock = open(os.path.join(ROOT, ".slots", f"ph_{id}.lock"), "a+"); lock.seek(0)
    while True:
        try: msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1); break
        except OSError: time.sleep(0.5)
    j = get(f"https://api.polyhaven.com/files/{id}")
    if c == "hdri": fetch(j["hdri"][res]["exr"], os.path.join(ROOT, "assets", "hdri", f"{id}_{res}.exr"))
    elif c == "model":
        b = j["blend"][res]["blend"]; d = os.path.join(ROOT, "assets", "ph", id)
        for r, f in b.get("include", {}).items(): fetch(f, os.path.join(d, r))
        fetch(b, os.path.join(d, f"{id}_{res}.blend"))
    elif c == "texture":
        for m, v in j.items():
            if isinstance(v, dict) and res in v and m not in ("blend", "gltf", "mtlx", "nor_dx", "arm", "usd", "fbx"):
                e = "jpg" if "jpg" in v[res] else ("png" if "png" in v[res] else None)
                if m in ("Displacement", "disp") and "png" in v[res]: e = "png"
                if e: fetch(v[res][e], os.path.join(ROOT, "assets", "ph", id, f"{id}_{m}_{res}.{e}"))
main()
