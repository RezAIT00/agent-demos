"""Freezes the scene for the render. ASM owns this file.   python render/freeze.py v1
Makes render/scene_v1/, a small copy of the project root that holds everything the film is made of: core/, publish/ and every texture or cache the publishes point at, in the same relative places.
The render reads only from there, so owners can keep working. Refuses to finish if a file is missing or lies outside the copy. render/SCENE names the snapshot in use."""
import sys, os, shutil, json, subprocess, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); HERE = os.path.join(ROOT, "render")
if "bpy" in sys.modules or os.path.basename(sys.executable).lower().startswith("blender"):
    import bpy; snap = sys.argv[sys.argv.index("--") + 1]; sys.path.insert(0, os.path.join(snap, "core")); import assemble as A
    if os.path.normcase(os.path.realpath(A.ROOT)) != os.path.normcase(os.path.realpath(snap)): print("STOP: assembler is not the frozen one", A.ROOT); os._exit(3)
    def files(): return sorted({os.path.normpath(p) for p in bpy.utils.blend_paths(absolute=True, packed=False, local=False) if p} | {os.path.normpath(bpy.path.abspath(i.filepath, library=i.library)) for i in bpy.data.images if i.source in ("FILE", "SEQUENCE", "MOVIE", "TILED") and i.filepath and not i.packed_file})
    def inside(p): return os.path.normcase(p).startswith(os.path.normcase(os.path.normpath(snap)) + os.sep)
    A.build(); need = files(); size = n = 0; bad = []
    for p in need:
        if not inside(p): bad.append("outside the snapshot: " + p); continue
        rel = os.path.relpath(p, snap); src = os.path.join(ROOT, rel)
        if os.path.isfile(p): continue
        if any(t in rel for t in ("<UDIM>", "<UVTILE>")): bad.append("tiled image, copy by hand: " + rel); continue
        if not os.path.isfile(src):
            alt = os.path.join(ROOT, "assets", rel.replace("\\", "/").split("assets/", 1)[1]) if "assets/" in rel.replace("\\", "/") else ""
            if not os.path.isfile(alt): bad.append("missing: " + rel); continue
            rel = os.path.relpath(alt, ROOT); src = alt   # wrong folder depth: the assembler repairs the path, the file goes to its real place
        d = os.path.join(snap, rel)
        if not os.path.isfile(d): os.makedirs(os.path.dirname(d), exist_ok=True); shutil.copy2(src, d); n += 1; size += os.path.getsize(d)
    print(f"FREEZE copied {n} files, {size / 2**20:.0f} MB", flush=True); A.PROBLEMS.clear(); sc, _ = A.build(); fp = A.fingerprint(); lost = [p for p in files() if inside(p) and not os.path.isfile(p)]
    bad += ["still missing: " + os.path.relpath(p, snap) for p in lost if not any("repaired" in x for x in A.PROBLEMS)] + [x for x in A.PROBLEMS if "NOT USED" in x or "missing" in x] + ["read from outside: " + k for k in fp if k.startswith("..")]
    grey = [a for a in A.AREAS if a not in sc["have"].split()]
    if grey: bad.append("grey boxes: " + " ".join(grey))
    for x in A.PROBLEMS: print("FREEZE note", x)
    for x in sorted(set(bad)): print("FREEZE BAD", x)
    if not bad: json.dump(fp, open(os.path.join(snap, "FROZEN.json"), "w"), indent=0); print(f"FREEZE OK {len(fp)} files under watch", flush=True)
    sys.stdout.flush(); os._exit(1 if bad else 0)
v = sys.argv[1]; snap = os.path.join(HERE, "scene_" + v)
if os.path.exists(snap): sys.exit(snap + " exists already. Use the next number: a snapshot is never changed.")
os.makedirs(snap); t = time.time()
shutil.copytree(os.path.join(ROOT, "core"), os.path.join(snap, "core"), ignore=shutil.ignore_patterns("__pycache__", "*.tmp", "*.blend1")); os.makedirs(os.path.join(snap, "publish"))
for f in sorted(os.listdir(os.path.join(ROOT, "publish"))):
    if f.endswith(".blend") and f[0].isalpha(): shutil.copy2(os.path.join(ROOT, "publish", f), os.path.join(snap, "publish", f))
r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "q.py"), "cpu", "--max", "600", "--", "blender", "-b", "-Y", "--factory-startup", "--python", os.path.abspath(__file__), "--", snap], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace")
print("\n".join(l for l in r.stdout.splitlines() if l.startswith(("FREEZE", "STOP", "ASSEMBLED")) or "Error" in l or "Traceback" in l))
if os.path.isfile(os.path.join(snap, "FROZEN.json")):
    open(os.path.join(HERE, "SCENE"), "w").write("scene_" + v); mb = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(snap) for f in fs) / 2**20
    print(f"frozen as render/scene_{v}, {mb:.0f} MB, {time.time() - t:.0f}s. The render now reads from it.")
else: sys.exit(f"NOT frozen. render/scene_{v} is incomplete, delete it after fixing the lines above.")
