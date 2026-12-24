"""Poly Haven (CC0).  python tools/ph.py search textures|hdris|models WORD   |   python tools/ph.py get ID [2k]  -> assets/ph/ID/"""
import sys, os, requests
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "ph"); H = {"User-Agent": "asset-fetch/1.0"}
if sys.argv[1] == "search":
    d = requests.get("https://api.polyhaven.com/assets", params={"t": sys.argv[2]}, headers=H, timeout=30).json(); w = sys.argv[3].lower()
    for k, v in d.items():
        if w in k.lower() or any(w in t.lower() for t in v.get("tags", []) + v.get("categories", [])): print(k, "|", v["name"], "|", ",".join(v.get("tags", [])[:6]))
else:
    i = sys.argv[2]; res = sys.argv[3] if len(sys.argv) > 3 else "2k"; f = requests.get(f"https://api.polyhaven.com/files/{i}", headers=H, timeout=30).json()
    out = os.path.join(R, i); os.makedirs(out, exist_ok=True); jobs = []
    if "hdri" in f: jobs.append((f["hdri"][res]["exr" if "exr" in f["hdri"][res] else "hdr"]["url"], ""))
    elif "gltf" in f or "blend" in f:
        b = f["blend"][res]["blend"]; jobs.append((b["url"], "")); jobs += [(v["url"], k) for k, v in b.get("include", {}).items()]
    for u, rel in jobs:
        p = os.path.join(out, rel or os.path.basename(u)); os.makedirs(os.path.dirname(p), exist_ok=True)
        if not os.path.exists(p): open(p, "wb").write(requests.get(u, headers=H, timeout=300).content)
        print(p)
