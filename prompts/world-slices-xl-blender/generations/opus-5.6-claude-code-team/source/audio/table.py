"""python audio/table.py  every new candidate with its numbers"""
import json, os
H = os.path.dirname(os.path.abspath(__file__)); R = lambda n: json.load(open(os.path.join(H, n), encoding="utf-8")); M, C = R("measures.json"), R("candidates_more.json"); P = R("pages.json")
for k, v in C.items():
    print("##", k)
    for c in v:
        m = M.get(f"downloads/fs2/{k}/{c['id']}.mp3")
        if m and "err" not in m: p = P.get(str(c["id"]), {}); print("  ", c["id"], c["title"][:52].encode("ascii", "replace").decode(), "|", c["licence"][:5], "|", *[m[a] for a in ("dur", "lufs", "peak", "floor", "loud", "low", "high", "flat", "speech", "width")], "|", ",".join(p.get("synth", [])))
