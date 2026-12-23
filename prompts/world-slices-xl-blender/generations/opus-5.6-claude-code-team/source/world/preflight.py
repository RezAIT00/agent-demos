"""Checks before a big render. Slow parts are kept per file date, so a second run takes seconds.
  python tools/ws.py cpu --mem 12 --max 900 -- <python with numpy> world/preflight.py [--quick]        --quick: only reads what is there, measures nothing
world space in materials (tools/spacecheck.py), materials too big for the renderer (world/matcheck.py), missing textures and libraries, empty openings while CUT is off, light copies, flight file, disk, credits.  Exit code 1 = something to fix.
world/render.py runs it before the whole film."""
import os, sys, json, re, subprocess, time, shutil
from concurrent.futures import ThreadPoolExecutor
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); sys.path.insert(0, H); BL = r"{{BLENDER}}"; KEEP = os.path.join(H, "cache", "preflight.json")
CC = ("jp", "eg", "is", "br", "us", "in", "au", "ke"); OWN = ("core", "under", "slice", "wisps", "around", "env"); src = lambda c: os.path.join(RT, "countries", c, c + ".blend"); quick = "--quick" in sys.argv
BLENDS = {c: src(c) for c in CC} | {f"world/{o}": os.path.join(H, o + ".blend") for o in OWN}
FIXED = {"WS_WISP": "stands still in the gaps, not on a wedge", "WS_SLICE_DUST": "in world space from the start, the light of slot and core is worked out in the material"}            # world space on purpose

FILES = r'''
import bpy, os, sys
for i in list(bpy.data.images) + list(bpy.data.libraries):
    if isinstance(i, bpy.types.Image) and (i.source not in ("FILE", "TILED", "SEQUENCE") or i.packed_file or not i.users): continue
    p = os.path.normpath(bpy.path.abspath(i.filepath, library=i.library)); q = p.replace("<UDIM>", "1001")
    if not os.path.exists(q): print("LOST", i.name, "|", q)
    elif q.lower()[:2] == "c:": print("ONC", i.name, "|", q)
'''


def run(cmd): return subprocess.run(cmd, cwd=RT, capture_output=True, text=True, errors="replace")


def scan(name, p):
    r = run([BL, "-b", "--factory-startup", "-t", "3", "--python", os.path.join(RT, "tools", "spacecheck.py"), "--", p]).stdout; m = re.search(r"(\d+) of (\d+) materials use world space", r)
    mats = [l.split()[0] for l in r.splitlines() if re.match(r"  \S.* on +\d+ objects", l)]; f = os.path.join(H, "cache", "preflight_files.py"); open(f, "w").write(FILES)
    r3 = run([BL, "-b", "--factory-startup", "-t", "3", "--python", os.path.join(H, "matcheck.py"), "--", p]); q3 = r3.stdout + "\n" + (r3.stderr or ""); black = sorted(set(re.findall(r'out of SVM stack space, shader "([^"]+)"', q3))) + [l[7:] for l in q3.splitlines() if l.startswith("IMGBAD ")] + ([] if re.search(r"^MATS \d+", q3, re.M) and "Error:" not in q3 else ["check did not run"])
    r2 = run([BL, "-b", "-t", "3", p, "--python", f]).stdout; pick = lambda k: [l[len(k) + 1:] for l in r2.splitlines() if l.startswith(k + " ")]
    return dict(date=os.path.getmtime(p), space=int(m[1]) if m else -1, of=int(m[2]) if m else 0, mats=mats, lost=pick("LOST"), onc=pick("ONC"), black=black)


SEEN = {("eg", "out", 560), ("us", "in", 1042), ("us", "rim", -380), ("us", "rim", 411), ("in", "in", 1089), ("in", "rim", -309), ("au", "in", 600)}      # 22 Dec, 07:00: cropped out of finished 1080p frames (world/tests/holeshots.py): lit content or land in front, nowhere a black hole


def main():
    bad = 0; K = json.load(open(KEEP)) if os.path.exists(KEEP) else {}; t0 = time.time()
    todo = [(n, p) for n, p in BLENDS.items() if not quick and (K.get(n, {}).get("date") != os.path.getmtime(p) or "black" not in K[n])]
    with ThreadPoolExecutor(2) as ex:                                                                      # two at a time, three threads each
        for (n, p), k in zip(todo, ex.map(lambda q: scan(*q), todo)): K[n] = k; json.dump(K, open(KEEP, "w"))
    F = json.load(open(os.path.join(RT, "flight", "flight.json"))); F = sorted(F["frames"] if isinstance(F, dict) else F, key=lambda e: e["f"]); need = ("cam", "wedges", "scene_frame", "core_pos", "core_scale", "gap", "folds", "white", "night"); gone = [k for k in need if any(k not in e for e in F)]
    ok = [e["f"] for e in F] == list(range(1, len(F) + 1)) and not gone and all(len(e["wedges"]) == 8 for e in F); bad += not ok; print(f"{'ok ' if ok else 'FIX'} flight: {len(F)} film frames, missing keys: {gone or 'none'}")
    print("WORLD SPACE in materials (must be 0 for every country):")
    for n, p in BLENDS.items():
        k = K.get(n)
        if not k: print(f"    ?   {n}: not scanned"); bad += 1; continue
        m = [x for x in k["mats"] if x not in FIXED]; num = 0 if k["space"] >= 0 and not m else k["space"]; bad += num != 0; print(f"    {'ok ' if num == 0 else 'FIX'} {n}: {num} of {k['of']}{' (older file)' if k['date'] != os.path.getmtime(p) else ''}{('  ' + ', '.join(m[:8]) + (' ...' if len(m) > 8 else '')) if m else ''}{'  (' + ', '.join(x + ' ' + FIXED[x] for x in k['mats'] if x in FIXED) + ')' if len(m) < len(k['mats']) else ''}")
    b_ = {n: k["black"] for n, k in K.items() if n in BLENDS and k.get("black")}; no = [n for n in BLENDS if "black" not in K.get(n, {})]; bad += len(b_) + bool(no)
    print(f"{'FIX' if b_ or no else 'ok '} materials Cycles cannot render with the texture cache on (they come out black): " + ("; ".join(n + ": " + ", ".join(l[:6]) for n, l in b_.items()) or "none") + (f"; not tested: {', '.join(no)}" if no else ""))
    for n, k in K.items():
        for t, l in (("missing file", k["lost"]), ("file on C:", k["onc"])):
            if l: bad += t[0] == "m"; print(f"{'FIX' if t[0] == 'm' else '!  '} {n}: {len(l)} x {t}: " + "; ".join(l[:3]))
    if all(n in K for n in BLENDS) and not any(k["lost"] for k in K.values()): print("ok  no missing textures or libraries")
    if not quick: run([sys.executable, os.path.join(H, "holes.py")])
    import holes, detail
    HO = holes.load(); old = [c for c in CC if HO.get(c, {}).get("src") != os.path.getmtime(src(c))]; bad += bool(old); v = [(c, b, h) for c, b, h in holes.visible(F, detail.states(F)[0], [e["f"] for e in F]) if b["depth"] > 20]; seen = [x for x in v if (x[0], x[1]["face"], x[1]["along"]) in SEEN]; v = [x for x in v if x not in seen]; bad += bool(v)
    print(f"{'FIX' if v or old else 'ok '} empty openings in view while CUT is off: {len(v)}" + (f" ({len(seen)} more were looked at in finished frames, nothing shows)" if seen else "") + (f"; not measured since the last update: {', '.join(old)}" if old else ""))
    for c, b, h in v: print(f"        {c} {b['face']} face at {b['along']} m, z {b['z']}, {b['w']} x {b['h']} m, frames {holes.runs(h)}")
    try: PA = json.load(open(os.path.join(RT, "flight", "passed.json")))                                       # written by flight/final_check.sh: {"jp": {"date": mtime of the country file it tested, "pass": true, "alive": true, "note": ""}, ...}
    except (OSError, ValueError): PA = {}
    no = [c + (": no result" if c not in PA else ": older file" if abs(PA[c].get("date", 0) - os.path.getmtime(src(c))) > 2 else ": " + ("stands still" if not PA[c].get("alive") else "failed") + " " + str(PA[c].get("note", ""))[:80]) for c in CC if not (PA.get(c, {}).get("pass") is True and PA[c].get("alive") is True and abs(PA[c].get("date", 0) - os.path.getmtime(src(c))) <= 2)]; bad += bool(no); print(f"{'FIX' if no else 'ok '} final check of every country by agent 6 (clearance, moving things, materials, still alive): " + ("; ".join(no) or "all passed"))
    lod = [c for c in CC if not os.path.exists(q := os.path.join(H, "cache", "lod", c + ".blend")) or os.path.getmtime(q) < os.path.getmtime(src(c))]; print(f"{'!  ' if lod else 'ok '} light copies: " + (f"older than the country, the full one is used (more memory): {', '.join(lod)}  -> world/lod.py" if lod else "up to date"))
    fr, want = shutil.disk_usage(RT).free / 2 ** 30, len(F) * .018 + 6; bad += fr < want; print(f"{'ok ' if fr >= want else 'FIX'} disk: {fr:.0f} GB free, the film needs about {want:.0f}")
    cr = [c for c in CC if not os.path.exists(q := os.path.join(RT, "countries", c, "handoff.json")) or not json.load(open(q, encoding="utf-8")).get("credits")]; print(f"{'!  ' if cr else 'ok '} credits: " + (f"none in the hand-off of {', '.join(cr)}" if cr else "every hand-off has them"))
    print(f"PREFLIGHT {'READY' if not bad else str(bad) + ' things to fix'} ({time.time() - t0:.0f} s)", flush=True); return bad


if __name__ == "__main__": sys.exit(1 if main() else 0)
