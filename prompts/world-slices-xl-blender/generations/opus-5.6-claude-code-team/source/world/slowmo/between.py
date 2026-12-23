"""Real pictures between the film frames, for the slower 60 fps version (slow/need.json -> slow/exr). Uses world/assemble.py as it is; only the flight gets extra entries.
python tools/ws.py gpu --world --mem 56 -- blender -b --factory-startup --python world/slowmo/between.py -- --test 1030,1030.5,703,703.5 --until 22:28
Every stretch of the film is set up as in the final render (same detail rules, light copies, lamps, things in the air), then only the wanted positions are rendered."""
import sys, os, time, json, types, argparse, traceback
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.abspath(os.path.join(H, "..", "..")); os.chdir(RT); os.environ["WS_STRICT"] = "1"; sys.path[:0] = [H, os.path.join(RT, "world"), os.path.join(RT, "lib"), os.path.join(RT, "shared")]
A = argparse.ArgumentParser(); A.add_argument("--need", default="slow/need.json"); A.add_argument("--test", default=""); A.add_argument("--only", default=""); A.add_argument("--until", default="22:28"); A.add_argument("--out", default="slow/exr"); A.add_argument("--again", action="store_true"); A.add_argument("--chunk", default="")
a = A.parse_args(sys.argv[sys.argv.index("--") + 1:]); out = os.path.join(RT, a.out); tmp = os.path.join(out, "tmp"); os.makedirs(tmp, exist_ok=True); num = lambda s: [float(x) for x in s.split(",") if x]
end = time.mktime(time.strptime(time.strftime("%Y-%m-%d ") + a.until, "%Y-%m-%d %H:%M")); late = lambda s=0: time.time() + s > end
import numpy as np, entries as E
D = types.ModuleType("detail"); D.__file__ = os.path.join(RT, "world", "detail.py"); sys.modules["detail"] = D; exec(compile(open(os.path.join(RT, "world", "cache", "detail_before_cut.py"), encoding="utf8").read(), D.__file__, "exec"), D.__dict__)      # the rules the finished frames were made with
h = types.ModuleType("holes"); h.report = lambda *x: None; h.load = lambda: {}; h.src = lambda c: os.path.join(RT, "world", "holes.py"); sys.modules["holes"] = h
import bpy, assemble as S, around, wscommon as ws
W = E.whole(); N = len(W); own = {k: getattr(D, k) for k in ("states", "seen", "sees", "light", "smear")}; place = around.place(W); NOW = {}


def spread(v):
    """bool per whole frame -> bool per entry: the value of the nearer frame; half way, on if one of the two is on (both were found to look the same at every switch)."""
    v = np.asarray(v); i, t = NOW["i"], NOW["t"]; j = np.minimum(i + 1, N - 1); return np.where(t == .5, v[i] | v[j], np.where(t < .5, v[i], v[j]))


def states(F):
    st, sh, la, cu = own["states"](W)
    if len(F) == N: return st, sh, la, cu
    i = NOW["i"]; return {c: {t: spread(v) for t, v in d.items()} for c, d in st.items()}, sh[i], la[i], cu[i]


D.states = states; D.seen = lambda F, *x, **k: own["seen"](W, *x, **k) if len(F) == N else {c: spread(v) for c, v in own["seen"](W, *x, **k).items()}
D.sees = lambda F, pos, *x, **k: own["sees"](F, pos, *x, **k) if len(F) == N else spread(own["sees"](W, [p for p, t in zip(pos, NOW["t"]) if t == 0], *x, **k))
D.light = lambda F, use=None: own["light"](W, NOW["film"]); D.smear = lambda F, use: own["smear"](W, NOW["film"]); around.place = lambda F, *x: place


def setup(layer, c, pos):
    P = sorted({*range(1, N + 1), *pos}); F = [E.at(W, p) for p in P]; p = np.array(P, float); NOW.update(i=np.floor(p).astype(int) - 1, t=p - np.floor(p), film=list(range(c[0], c[1] + 1)))
    for e in F: e["scene_frame"] = float(e.get("scene_frame") or e["f"]); e["rate"] = float(e.get("rate") or 1.); e["night"] = float(e.get("night") or 0.)
    S.SF[:] = [e["scene_frame"] for e in F]; ix = {q: k for k, q in enumerate(P)}; t = time.time()
    ws.fresh(); bpy.ops.outliner.orphans_purge(do_recursive=True); sc = bpy.context.scene
    S.main_layer(F, None, False, True, [ix[q] + 1 for q in NOW["film"]]) if layer == "main" else S.sky_layer(F); S.camera(F); S.settings(layer, (1920, 1080) if layer == "main" else (1280, 720), 48 if layer == "main" else 12, True, .02, "OPENIMAGEDENOISE")
    if layer == "main": sc.render.use_simplify = True; sc.cycles.texture_limit_render = "2048"
    bpy.context.preferences.filepaths.texture_cache_directory = os.path.join(RT, "world", "cache", "tx"); sc.render.use_texture_cache = sc.render.use_auto_generate_texture_cache = True
    print("SETUP", layer, c, round(time.time() - t, 1), "MEM", S.mem(), flush=True); return {q: F[ix[q]] for q in pos}


need = json.load(open(os.path.join(RT, a.need))); test = num(a.test); want = num(a.only) or need; plan = E.plan(want, test); path = lambda l, p, d=out: os.path.join(d, f"{l}_{E.ident(p):04d}.exr")
fin = lambda p: not a.again and os.path.exists(os.path.join(RT, "slow", "real", f"film_{p:07.2f}.png")); miss = lambda l, p: not fin(p) and not os.path.exists(path(l, p)); json.dump(sorted({*test, *want}), open(os.path.join(out, "wanted.json"), "w"))
print("PLAN", [(c, len(q)) for c, q in plan], flush=True)
for c, pos in [q for q in plan if a.chunk in ("", f"{q[0][0]}-{q[0][1]}")]:
    pos = [p for p in pos if miss("main", p) or miss("sky", p)]
    if not pos: continue
    if late(100): print("STOP: no time for the stretch", c, len(pos), flush=True); continue
    for layer in ("sky", "main"):
        todo = [p for p in pos if miss(layer, p)]
        if not todo or late(20): continue
        e = setup(layer, c, todo)
        for p in todo:
            if late(20 if layer == "main" else 60): print("STOP: time is up", layer, p, flush=True); continue
            t = time.time(); q = path(layer, p, tmp); S.go(e[p]); bpy.context.scene.render.filepath = q; bpy.ops.render.render(write_still=True)
            if not S.whole(q): print("BAD", layer, p, flush=True); os.remove(q); continue
            os.replace(q, path(layer, p)); print(f"FRAME {layer} {p} total {time.time() - t:.1f} {time.strftime('%H:%M:%S')}", S.mem() if layer == "main" else "", flush=True)
print("STRETCH DONE", a.chunk, time.strftime("%H:%M:%S"), flush=True)
