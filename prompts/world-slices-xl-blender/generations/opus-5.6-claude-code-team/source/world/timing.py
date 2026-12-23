"""Seconds per frame along the film, split into reading the scene and tracing.
python tools/ws.py gpu --exclusive --mem 46 --max 480 -- python world/timing.py <name> 72,73,74/250,251,252 [--spp 48] [--res 1920x1080] [--save renders/x] [--layer sky]
Every group (between slashes) is a scene of its own, like a chunk of the film. 72,73@72-145 loads what the whole chunk 72-145 needs, for the true memory. The first frame of a group loads meshes and textures; the table takes the ones after it. Result: world/cache/timing/<name>.json"""
import sys, os, re, json, subprocess, time
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); OUT = os.path.join(H, "cache", "timing")


def blender():
    sys.path[:0] = [H]; import assemble as A, bpy, wscommon as ws
    a = sys.argv[sys.argv.index("--") + 1:]; res = tuple(int(x) for x in a[2].split("x")); F = A.flight(None); spp = [int(x) for x in a[1].split(",")]
    for g in a[0].split("/"):
        g, _, us = g.partition("@"); fr = [int(x) for x in g.split(",")]; us = list(range(int(us.split("-")[0]), int(us.split("-")[1]) + 1)) if us else fr; t = time.time(); ws.fresh(); bpy.ops.outliner.orphans_purge(do_recursive=True); sc = bpy.context.scene
        (A.sky_layer(F) if a[4] == "sky" else A.main_layer(F, None, use=us)); A.camera(F); A.settings(a[4], res, spp[0]); sc.render.use_simplify = True; sc.cycles.texture_limit_render = "2048"
        bpy.context.preferences.filepaths.texture_cache_directory = os.path.join(H, "cache", "tx"); sc.render.use_texture_cache = sc.render.use_auto_generate_texture_cache = True; print("TG setup", round(time.time() - t, 1), flush=True)
        for i, f in enumerate(fr):
            s = spp[min(i, len(spp) - 1)]; sc.cycles.samples = s; t = time.time(); A.go(F[f - 1]); e = time.time() - t
            if a[3] != "-": sc.render.filepath = os.path.join(RT, a[3], f"{a[4]}_{f:04d}_{s}.exr")
            print("TG start", f, s, round(e, 2), flush=True); bpy.ops.render.render(write_still=a[3] != "-"); print("TG end", f, round(time.time() - t, 2), A.mem(), flush=True)


def parse(log):
    R, cur, w0 = [], None, None
    for l in open(log, encoding="utf-8", errors="replace"):
        if l.startswith("TG start"): p = l.split(); cur = dict(f=int(p[2]), spp=int(p[3]), eval=float(p[4]), first=not R or R[-1].get("new", False)); R.append(cur); t0 = None; continue
        if l.startswith("TG setup"): R.append(dict(new=True, setup=float(l.split()[2]))); cur = None; continue
        if l.startswith("TG end") and cur: cur["total"] = float(l.split()[3]); cur["mem"] = " ".join(l.split()[4:]); cur = None; continue
        m = re.match(r"(\d+):(\d+\.\d+)\s+\S+\s+\| (.*)", l)
        if m and cur is not None:
            t = int(m[1]) * 60 + float(m[2])
            if t0 is None: t0 = t
            if "Sample 0/" in m[3] and "read" not in cur: cur["read"] = round(t - t0 + cur["eval"], 2)
            if "Total time spent synchronizing" in m[3]: cur["sync"] = round(t - t0, 2)
            if "Synchronizing object | " in m[3]: cur["meshes"] = cur.get("meshes", 0) + 1
    return [r for r in R if "total" in r]


if __name__ == "__main__":
    if "--" in sys.argv: blender(); sys.exit()
    a = sys.argv[1:]; opt = lambda k, d: a[a.index(k) + 1] if k in a else d; os.makedirs(OUT, exist_ok=True); log = os.path.join(OUT, a[0] + ".log"); sv = opt("--save", "-"); sv != "-" and os.makedirs(os.path.join(RT, sv), exist_ok=True)
    with open(log, "w") as f: subprocess.run([r"{{BLENDER}}", "-b", "--factory-startup", "--log", "render,cycles,cycles.*", "--log-level", "debug", "--python", os.path.abspath(__file__), "--", a[1], "48" if re.match(r"tab\d", a[0]) else opt("--spp", "48"), opt("--res", "1920x1080"), sv, opt("--layer", "main")], stdout=f, stderr=subprocess.STDOUT)
    R = parse(log); json.dump(R, open(os.path.join(OUT, a[0] + ".json"), "w"), indent=1)
    for r in R: print("TIMING f %4d  %2d spp  read %5.1f  trace %5.1f  total %5.1f %s meshes %d | %s" % (r["f"], r["spp"], r.get("read", -1), r["total"] - r.get("read", 0), r["total"], "(first)" if r["first"] else "", r.get("meshes", 0), r["mem"]), flush=True)
    print("\n".join(l.strip()[:300] for l in open(log, encoding="utf-8", errors="replace") if "Error" in l or l.startswith(("  File", "FREEZE")))[:2500])
