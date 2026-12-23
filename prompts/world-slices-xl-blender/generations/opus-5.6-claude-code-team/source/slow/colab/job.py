"""Renders film positions of one stretch, set up like the final render, on Colab (OptiX) or, without --render, only builds the scene and lists every file it needs.
blender -b --factory-startup --python slow/colab/job.py -- --film 640-677 --list slow/colab/list.json --out slow/exact_exr [--render] [--layer both]
list.json: [{"id": "pic_02200" | "film_0672", "pos": 667.94, "seed": 2200, "fix": 1}]"""
import sys, os, time, json, types, argparse
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.abspath(os.path.join(H, "..", "..")); os.chdir(RT); os.environ.update(WS_STRICT="1") if os.name == "nt" else os.environ.pop("WS_STRICT", None); sys.path[:0] = [H, os.path.join(RT, "world", "slowmo"), os.path.join(RT, "world"), os.path.join(RT, "lib"), os.path.join(RT, "shared")]
A = argparse.ArgumentParser(); A.add_argument("--film", default="640-677"); A.add_argument("--list", default="slow/colab/list.json"); A.add_argument("--out", default="slow/exact_exr"); A.add_argument("--render", action="store_true"); A.add_argument("--layer", default="both"); A.add_argument("--deps", default=""); A.add_argument("--stop", type=float, default=0); A.add_argument("--part", default="0/1"); A.add_argument("--cpu", type=int, default=0, help="small trial on the processor: picture size in percent")
a = A.parse_args(sys.argv[sys.argv.index("--") + 1:]); out = os.path.join(RT, a.out); os.makedirs(out, exist_ok=True); T0 = time.time(); READ = set()
if a.deps: sys.addaudithook(lambda ev, x: READ.add(str(x[0])) if ev == "open" and isinstance(x[0], (str, bytes, os.PathLike)) and str(x[1]).startswith("r") else None)
import numpy as np, entries as E
D = types.ModuleType("detail"); D.__file__ = os.path.join(RT, "world", "detail.py"); sys.modules["detail"] = D; exec(compile(open(os.path.join(RT, "world", os.environ.get("WS_RULES", "cache/detail_before_cut.py")), encoding="utf8").read(), D.__file__, "exec"), D.__dict__)      # the rules the finished frames were made with
h = types.ModuleType("holes"); h.report = lambda *x: None; h.load = lambda: {}; h.src = lambda c: os.path.join(RT, "world", "holes.py"); sys.modules["holes"] = h
import bpy, assemble as S, around, wscommon as ws
def cpu(sc, spp=64, res=(1920, 1080), noise=0.03):
    r, c = sc.render, sc.cycles; r.engine = "CYCLES"; c.device = "CPU"; c.samples, c.use_adaptive_sampling, c.adaptive_threshold = 12, True, .05; c.use_denoising, c.denoiser, c.denoising_input_passes, c.denoising_use_gpu = True, "OPENIMAGEDENOISE", "RGB_ALBEDO_NORMAL", False
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 6, 2, 3; c.transmission_bounces, c.transparent_max_bounces, c.volume_bounces = 5, 12, 1; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 6.; r.use_persistent_data = True; r.resolution_x, r.resolution_y, r.resolution_percentage = res[0], res[1], a.cpu or 25
if a.cpu or not a.render: ws.gpu = cpu                                        # this PC: never touch the graphics card
W = E.whole(); N = len(W); own = {k: getattr(D, k) for k in ("states", "seen", "sees", "light", "smear")}; place = around.place(W); NOW = {}


def spread(v): v = np.asarray(v); i, t = NOW["i"], NOW["t"]; j = np.minimum(i + 1, N - 1); return np.where(t == .5, v[i] | v[j], np.where(t < .5, v[i], v[j]))


def states(F):
    st, sh, la, cu = own["states"](W)
    if len(F) == N: return st, sh, la, cu
    i = NOW["i"]; return {c: {t: spread(v) for t, v in d.items()} for c, d in st.items()}, sh[i], la[i], cu[i]


D.states = states; D.seen = lambda F, *x, **k: own["seen"](W, *x, **k) if len(F) == N else {c: spread(v) for c, v in own["seen"](W, *x, **k).items()}
D.sees = lambda F, pos, *x, **k: own["sees"](F, pos, *x, **k) if len(F) == N else spread(own["sees"](W, [p for p, t in zip(pos, NOW["t"]) if t == 0], *x, **k))
D.light = lambda F, use=None: own["light"](W, NOW["film"]); D.smear = lambda F, use: own["smear"](W, NOW["film"]); around.place = lambda F, *x: place


def setup(layer, film, pos):
    P = sorted({*range(1, N + 1), *pos}); F = [E.at(W, p) for p in P]; p = np.array(P, float); NOW.update(i=np.floor(p).astype(int) - 1, t=p - np.floor(p), film=list(range(film[0], film[1] + 1)))
    for e in F: e["scene_frame"] = float(e.get("scene_frame") or e["f"]); e["rate"] = float(e.get("rate") or 1.); e["night"] = float(e.get("night") or 0.)
    S.SF[:] = [e["scene_frame"] for e in F]; ix = {q: k for k, q in enumerate(P)}; t = time.time()
    ws.fresh(); bpy.ops.outliner.orphans_purge(do_recursive=True); sc = bpy.context.scene
    S.main_layer(F, None, False, True, [ix[q] + 1 for q in NOW["film"]]) if layer == "main" else S.sky_layer(F); S.camera(F); S.settings(layer, (1920, 1080) if layer == "main" else (1280, 720), 48 if layer == "main" else 12, True, .02, "OPENIMAGEDENOISE")
    if layer == "main": sc.render.use_simplify = True; sc.cycles.texture_limit_render = "512" if a.cpu else "2048"
    if a.render and not a.cpu: os.makedirs(os.path.join(RT, "world", "cache", "tx"), exist_ok=True); bpy.context.preferences.filepaths.texture_cache_directory = os.path.join(RT, "world", "cache", "tx"); sc.render.use_texture_cache = sc.render.use_auto_generate_texture_cache = True
    print("SETUP", layer, film, round(time.time() - t, 1), flush=True); return {q: F[ix[q]] for q in pos}


def loc(p, lib=None):
    p = bpy.path.abspath(p, library=lib)
    if os.name != "nt": p = os.path.normpath((p[2:] if p[1:2] == ":" else p).replace("\\", "/"))       # Blender itself drops the drive letter on Linux
    return p


def missing():
    """Files Blender knows of but cannot find: on another computer nothing may be silently missing."""
    m = [("lib", loc(l.filepath)) for l in bpy.data.libraries if not os.path.exists(loc(l.filepath))] + [("volume", v.name) for v in bpy.data.volumes if not os.path.exists(loc(v.filepath, v.library))]
    for i in bpy.data.images:
        if i.source in ("FILE", "SEQUENCE", "TILED") and not i.packed_file and i.users and not os.path.exists(loc(i.filepath, i.library)): m.append(("image", i.name, loc(i.filepath, i.library)))
    return m + [("placeholder", o.name) for d in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.collections, bpy.data.node_groups, bpy.data.images) for o in d if o.is_missing]


L = json.load(open(os.path.join(RT, a.list))); film = tuple(map(int, a.film.split("-"))); k_, n_ = map(int, a.part.split("/")); L = L[k_::n_]; DEP = {}
try: import fix
except ImportError: fix = None
for layer in ("sky", "main") if a.layer == "both" else (a.layer,):
    todo = [q for q in L if not os.path.exists(os.path.join(out, f"{layer}_{q['id']}.exr"))]
    if not todo and a.render: continue
    e = setup(layer, film, [q["pos"] for q in todo]); m = missing(); print("MISSING", layer, len(m), m[:12], flush=True)
    if a.deps:
        lib = sorted({os.path.normpath(bpy.path.abspath(l.filepath)) for l in bpy.data.libraries}); im = {}
        for i in bpy.data.images:
            if i.source in ("FILE", "SEQUENCE", "TILED"): im[i.name + "|" + (i.library.filepath if i.library else "")] = dict(path=os.path.normpath(bpy.path.abspath(i.filepath, library=i.library)), raw=i.filepath, packed=len(i.packed_files), size=list(i.size) if False else None, users=i.users, source=i.source)
        DEP[layer] = dict(libs=lib, raw=sorted({l.filepath for l in bpy.data.libraries}), images=im, volumes=[bpy.path.abspath(v.filepath, library=v.library) for v in bpy.data.volumes], fonts=[f.filepath for f in bpy.data.fonts], caches=[c.filepath for c in bpy.data.cache_files], sounds=[s.filepath for s in bpy.data.sounds])
    if m and a.render: print("STOP: files are missing"); os._exit(4)
    if fix and layer == "main" and any(q.get("fix") for q in todo): fix.ready()
    if not a.render: continue
    from bpy import context as C
    for q in todo:
        if a.stop and time.time() - T0 > a.stop or os.path.exists(os.path.join(out, "stop.txt")): print("STOP: time is up", layer, q["id"], flush=True); break
        for again in range(2):                                                          # a broken file (memory full while writing) gets one more try
            t = time.time(); x = dict(e[q["pos"]]); x["f"] = q["seed"]; S.go(x); fix and layer == "main" and fix.set(q["pos"] if q.get("fix") else None); p = os.path.join(out, "tmp_" + f"{layer}_{q['id']}.exr"); C.scene.render.filepath = p; bpy.ops.render.render(write_still=True)
            if S.whole(p): os.replace(p, os.path.join(out, f"{layer}_{q['id']}.exr")); print(f"FRAME {layer} {q['id']} {q['pos']} total {time.time() - t:.1f}", flush=True); break
            print("BAD", layer, q["id"], "try", again + 1, flush=True); os.remove(p)
if a.deps: DEP["read"] = sorted(READ); json.dump(DEP, open(os.path.join(RT, a.deps), "w"), indent=1)
print("JOB DONE", round(time.time() - T0), flush=True)
