"""python audio/rank.py [keys]  Table of every measured candidate per sound, ascii safe."""
import json, sys, os
H = os.path.dirname(os.path.abspath(__file__)); R = lambda n: json.load(open(os.path.join(H, n), encoding="utf-8")) if os.path.exists(os.path.join(H, n)) else {}
M, C, P = R("measures.json"), R("candidates.json"), R("pages.json"); T = {str(c["id"]): c for v in C.values() for c in v}
for k in sys.argv[1:] or C:
    print("##", k, "id | title | dur lufs peak clip floor loud sub low high top flat speech width | synth")
    for p, m in M.items():
        if f"/{k}/" not in p or "err" in m: continue
        i = os.path.basename(p).rsplit(".", 1)[0]; print("  ", i[:42], T.get(i, {}).get("title", "").encode("ascii", "replace").decode()[:44], "|", *[m[a] for a in ("dur", "lufs", "peak", "clip", "floor", "loud", "sub", "low", "high", "top", "flat", "speech", "width")], "|", ",".join(P.get(i, {}).get("synth", ["?"])))
