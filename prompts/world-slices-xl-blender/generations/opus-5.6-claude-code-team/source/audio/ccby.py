"""python -I audio/ccby.py  Second round for thin sounds: Freesound, Attribution licence, credited. Appends to candidates_by.json and downloads the first 5 of each to downloads/by/<key>/."""
import json, os, sys, urllib.parse, importlib.util, concurrent.futures as cf
H = os.path.dirname(os.path.abspath(__file__)); sys.argv = ["x", "none"]; sp = importlib.util.spec_from_file_location("sources", os.path.join(H, "sources.py")); S = importlib.util.module_from_spec(sp); sp.loader.exec_module(S)
Q = dict(jp_train=(5, 60, "shinkansen"), stone_slice=(1.5, 20, "stone slab drag"), stone_groan=(4, 60, "rock fall quarry"), ke_grunt=(1, 120, "wildebeest"), ke_splash=(3, 90, "horses water river gallop"), is_geyser=(3, 120, "strokkur geyser"), is_birds=(5, 180, "arctic tern"), in_sitar=(5, 120, "sitar alap"), in_bansuri=(5, 120, "bansuri"), in_horn=(1, 40, "auto rickshaw"), br_samba=(8, 180, "batucada"), au_roo=(1, 40, "kangaroo hopping"), ke_burner=(2, 60, "hot air balloon burner"), eg_sail=(4, 90, "sail flapping wind"), whoosh_big=(1, 12, "helicopter rotor pass whoosh slow"), impact=(2, 20, "quarry blast"), ke_elephant=(2, 40, "elephant trumpeting"), jp_bell=(6, 60, "bonsho"))
J = os.path.join(H, "candidates_by.json"); C = json.load(open(J, encoding="utf-8")) if os.path.exists(J) else {}
real = urllib.parse.urlencode
def enc(d): d = dict(d); d["f"] = d["f"].replace("Creative Commons 0", "Attribution"); return real(d)
S.urllib.parse.urlencode = enc; S.D = os.path.join(H, "downloads", "by")
def dl(x): k, c = x; return S.fetch(k, c)
with cf.ThreadPoolExecutor(4) as ex:
    for k, (a, b, q) in Q.items():
        if k in C: continue
        C[k] = [dict(c, licence="CC BY (check page)", query=q) for c in S.parse(S.page(q, a, b)) if not S.SYN.search(c["title"])][:5]; print(k, [c["title"][:40].encode("ascii", "replace").decode() for c in C[k]], flush=True); json.dump(C, open(J, "w", encoding="utf-8"), indent=0); [ex.submit(dl, (k, c)) for c in C[k]]
