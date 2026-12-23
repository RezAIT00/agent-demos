"""The whole film in one scene. Nothing is saved: every run links what exists now and renders.
python tools/ws.py gpu -- blender -b --factory-startup --python world/assemble.py -- --layer main --frames 1,45,700 --res 960x540 --spp 48 --out renders/tests
  --layer main  countries, core, embers, slice, debris on a transparent film (rgba + mist depth)
  --layer sky   cloud sea, cirrus, the disc's shadow on the clouds
  --frames 1-1800x30 | 1,2,3      --only jp,eg  --standins (ignore real countries)  --no-mb  --near off
world/grade.py puts both layers together (haze, bloom, AgX, grain)."""
import sys, os, json, math, time, argparse
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); sys.path[:0] = [H, os.path.join(RT, "lib"), os.path.join(RT, "shared")]
import bpy, numpy as np
from mathutils import Matrix, Vector
import wscommon as ws, envlib, detail, around, stamp, water as W, wedge as wd
from ntree import NT, material
HALF = ws.HALF
MIST = 8000.                                                         # mist pass = distance / 8000 m, sky = 1


FTXT = {}                                                            # a job reads the flight once: it may be published anew while the job runs, and sky and lands must see the same camera


def flight(path=None):
    path = path or os.path.join(RT, "flight", "flight.json"); FTXT[path] = FTXT.get(path) or open(path).read(); d = json.loads(FTXT[path])
    d = sorted(d["frames"] if isinstance(d, dict) else d, key=lambda e: e["f"])
    for e in d: e["scene_frame"] = float(e.get("scene_frame") or e["f"]); e["rate"] = float(e.get("rate") or 1.); e["night"] = float(e.get("night") or 0.)
    SF[:] = [e["scene_frame"] for e in d]; return d


SF = []                                                              # scene frame of every film frame: all keys sit on it, so speed ramps slow the whole world down


def by_scene(F, n=1800):
    """gap, folds, lift at whole scene frames 1..n (for things that are baked in scene time)."""
    x = [e["scene_frame"] for e in F]; q = np.arange(1, n + 1); g_ = lambda v: np.interp(q, x, v); fo = np.array([g_([e.get("folds", [e["fold"]] * 8)[k] for e in F]) for k in range(8)]).T
    return [dict(f=int(f), gap=a, lift=b, folds=list(c)) for f, a, b, c in zip(q, g_([e["gap"] for e in F]), g_([e["lift"] for e in F]), fo)]


def col(F, k, default=0.):
    return np.array([e.get(k, default) for e in F], float)


STILL = []                                                                                # film frames of this run (set by main_layer)


def key(idb, path, vals, sub=None):
    """One linear key per film frame at its scene frame, so object, camera and light motion blur are exact. Switches (hide_render) are stepped."""
    v = np.asarray(vals, float); v = v[:, None] if v.ndim == 1 else v
    if STILL and len(v) == len(SF) and not idb.animation_data:                          # nothing moves in the frames of this run: set it, don't animate it. An animated parent makes Cycles read every mesh below it again for each frame, and rebuild its ray tree
        w = v[sorted({min(max(f - 1 + d, 0), len(v) - 1) for f in STILL for d in range(-3, 4)})]
        if np.ptp(w, axis=0).max() < 1e-9:
            left, _, name = path.rpartition("."); left, name = (path, None) if path.endswith("]") else (left, name)
            if name is None: idb[left[2:-2]] = float(w[0, 0]); return
            t = idb.path_resolve(left) if left else idb; now = getattr(t, name)
            if hasattr(now, "__len__"): now = list(now); now[:] = [float(x) for x in w[0]] if w.shape[1] == len(now) else [float(w[0, 0]) if j == (sub or 0) else y for j, y in enumerate(now)]; setattr(t, name, now)
            else: setattr(t, name, type(now)(w[0, 0]))
            return
    ad = idb.animation_data or idb.animation_data_create()
    if not ad.action: ad.action = bpy.data.actions.new("WS_" + idb.name)
    fr = np.array(SF, float) if len(SF) == len(v) else np.arange(1, len(v) + 1, dtype=float); step = path.startswith("hide")
    for i in range(v.shape[1]):
        c = v[:, i]
        ix = i if (v.shape[1] > 1 or sub is None) else sub
        if np.ptp(c) < 1e-9: x, y = fr[:1], c[:1]
        else:                                                                    # drop keys on straight runs
            k = np.ones(len(c), bool); sl = np.diff(c) / np.maximum(np.diff(fr), 1e-6); k[1:-1] = (np.diff(c)[:-1] != 0) if step else np.abs(np.diff(sl)) > 1e-9; x, y = fr[k], c[k]
        fc = ad.action.fcurve_ensure_for_datablock(idb, path, index=ix) if (v.shape[1] > 1 or sub is not None) else ad.action.fcurve_ensure_for_datablock(idb, path)
        fc.keyframe_points.clear(); fc.keyframe_points.add(len(x)); fc.keyframe_points.foreach_set("co", np.column_stack([x, y]).ravel().astype(np.float32))
        fc.keyframe_points.foreach_set("interpolation", np.full(len(x), 0 if step else 1, np.int32)); fc.update()


def land(e, k):
    """World matrix of land k: straight from flight.json."""
    M, o = detail.wedge(e, k); return Matrix.Translation(o.tolist()) @ Matrix(M.tolist()).to_4x4()


def pose(ob, M):
    ob.rotation_mode = "QUATERNION"; L, Q, S = [], [], []
    for m in M:
        l, q, s = m.decompose()
        if Q and q.dot(Q[-1]) < 0: q = -q
        L.append(l[:]); Q.append(q); S.append(s[:])
    key(ob, "location", L); key(ob, "rotation_quaternion", [q[:] for q in Q])


def link_cols(path, names):
    with bpy.data.libraries.load(path, link=True) as (a, b): b.collections = [n for n in names if n in a.collections]
    return {c.name: c for c in b.collections if c}


def country(cc, standins=False, tags=("MAIN", "FAR", "NEAR", "CUT"), light=False):
    """MAIN is always on, FAR holds the light twins shown while NEAR is off, NEAR and CUT are loaded only for the runs that need them."""
    p = os.path.join(RT, "countries", cc, cc + ".blend"); q = os.path.join(H, "cache", os.environ.get("WS_LOD_DIR", "lod"), cc + ".blend")
    old = os.path.exists(q) and os.path.getmtime(q) < os.path.getmtime(p)
    if light and old and not os.environ.get("WS_STRICT"): print("LOD", cc, "light copy is %.0f min older than the country, good enough for a test (the film render sets WS_STRICT)" % ((os.path.getmtime(p) - os.path.getmtime(q)) / 60), flush=True); old = False
    if light and os.path.exists(q) and not old: p = q                 # far away in this whole run: a third of the triangles (world/lod.py)
    elif light: print("LOD", cc, "has no light copy newer than the country, taking the full one", flush=True)
    if not standins and os.path.exists(p):
        try:
            c = link_cols(p, [f"{cc}_{n}" for n in tags])
            if c.get(cc + "_MAIN") and len(c[cc + "_MAIN"].all_objects): return c, True
        except Exception as e: print("BAD COUNTRY FILE", cc, e, flush=True)
    return link_cols(os.path.join(H, "standins", cc + ".blend"), [f"{cc}_{n}" for n in ("MAIN", "NEAR", "CUT")]), False


def world_of(F, transparent):
    envlib.load(); w = next(w for w in bpy.data.worlds if w.node_tree and w.node_tree.nodes.get("WS_CIRRUS")); sc = bpy.context.scene; sc.world = w; n = w.node_tree.nodes
    if transparent and n.get("WS_NIGHTSKY"): n["WS_NIGHTSKY"].image = None                                        # only the sky layer shows stars
    if transparent and n.get("WS_BG_NIGHT"): n["WS_BG_NIGHT"].inputs[1].default_value = NC["star"]
    envlib.set_sky(w, 285, 14, .07); nt = w.node_tree; az, el = np.radians(np.unwrap(col(F, "sun_az"), period=360)), col(F, "sun_el")
    key(nt, 'nodes["WS_SKYTEX"].sun_elevation', np.radians([envlib.sky_el(e) for e in el])); key(nt, 'nodes["WS_SKYTEX"].sun_rotation', az)
    key(nt, 'nodes["WS_BG"].inputs[1].default_value', [s * envlib.sky_gain(e) for s, e in zip(col(F, "sky"), el)])
    D = np.array([envlib.sun_dir(math.degrees(a), e)[:] for a, e in zip(az, el)])
    for i in range(3): key(nt, f'nodes["WS_SUNDIR"].inputs[{i}].default_value', D[:, i])
    key(nt, 'nodes["WS_NIGHT"].outputs[0].default_value', col(F, "night")); f = np.array(SF); key(nt, 'nodes["WS_CIRRUS_ROT"].inputs[3].default_value', np.where(f <= 1622, f, f - 1800) * 2.2e-5)     # high cloud drifts; the reset sits in the white-out
    ob = bpy.data.objects.new("WS_SUN", bpy.data.lights.new("WS_SUN", "SUN")); sc.collection.objects.link(ob); ob.rotation_mode = "QUATERNION"; ob.data.angle = math.radians(.6)
    Q = [];
    for d in D:
        q = Vector(d).to_track_quat("Z", "Y")
        if Q and q.dot(Q[-1]) < 0: q = -q
        Q.append(q)
    key(ob, "rotation_quaternion", [q[:] for q in Q]); key(ob.data, "energy", col(F, "sun") * np.clip((el + 1) / 3, 0, 1) * (1 - (.88 * dark(F) if transparent else 0.))); key(ob.data, "color", [envlib.sun_color(e) for e in el])
    return w


def camera(F):
    cd = bpy.data.cameras.new("FILM"); cam = bpy.data.objects.new("FILM", cd); sc = bpy.context.scene; sc.collection.objects.link(cam); sc.camera = cam; cam.rotation_mode = "QUATERNION"
    C = np.array([e["cam"] for e in F]); q = C[:, 3:7].copy()
    for i in range(1, len(q)):
        if (q[i] * q[i - 1]).sum() < 0: q[i] *= -1
    key(cam, "location", C[:, :3]); key(cam, "rotation_quaternion", q); key(cd, "lens", C[:, 7]); cd.clip_start, cd.clip_end = .15, 250000; cd.sensor_width = 36
    return cam


def fold_drop(F):
    """The cloud deck sinks while the world folds, so the tips hang clear of it."""
    return -col(F, "cloud_drop") if "cloud_drop" in F[0] else -420. * np.sin(np.clip(np.radians(col(F, "fold")), 0, np.pi / 2)) ** 1.5


def cloud_fade(F):
    """The cloud sea dissolves as night falls: inside the closed world there are stars on every side."""
    x = np.clip((col(F, "night") - .06) / .50, 0, 1); return 1 - x * x * (3 - 2 * x)


NC = dict(stops=2.8, soft=18., fall=1., star=5., group=1.)          # the core at night as the only sun: stops darker on the lands (grade.py gives one stop back with n_gain, so the lights of the countries gain one), lamp radius in metres (small = real shadows, the ball itself would give none), 0..1 towards 1/d2, starlight as cool fill, light groups in the EXR


def dark(F):
    """0 day .. 1 night for the light on the lands: full at night = .5, so the core is the only sun when the lands tip over (same curve in grade.py)."""
    x = np.clip(col(F, "night") / .5, 0, 1); return x * x * (3 - 2 * x)


def core_light(F, sky=False):
    L = bpy.data.lights.get("WS_CORE_LIGHT") or bpy.data.lights.new("WS_CORE_LIGHT", "POINT"); P, S = col(F, "core_power", 1.), col(F, "core_scale", 1.); heat = np.clip((P - 1) / 1.3, 0, 1); lh = np.clip((P - 1) / 3, 0, 1); N = np.zeros(len(F)) if sky else dark(F)      # a full star before the fold closes: half way, the old crust shows through as a drawn crack net
    if not L.use_nodes or not L.node_tree.nodes.get("WS_FALL"):                              # gentler than 1/d2: the near faces keep their colour and the far rim still gets light
        L.use_nodes = True; t = NT(L.node_tree); q = t.n("LightFalloff", name="WS_FALL"); q.inputs["Smooth"].default_value = 130. ** 2 if sky else 200. ** 2; e = t.n("Emission"); q.inputs["Strength"].default_value = 2.1 if sky else 1 / 430.; nf = t.val("WS_NF", 0.); t.l(q.outputs["Quadratic"] if sky else t.add(t.mul(q.outputs["Linear"], t.m("SUBTRACT", 1., nf)), t.mul(q.outputs["Quadratic"], nf, 550.)), e.inputs[1]); t.l(e.outputs[0], t.n("OutputLight").inputs[0])
    key(L, "energy", (1.9e7 if sky else 2.05e7) * P ** .6 * 2. ** (-NC["stops"] * N)); key(L, "shadow_soft_size", 41. * S * (1 - N) + NC["soft"] * N); key(L, "color", np.array([1., .54, .22])[None] * (1 - lh[:, None]) + np.array([1., .70, .42])[None] * lh[:, None] if sky else (np.array([1., .54, .22])[None] * (1 - lh[:, None]) + np.array([1., .70, .42])[None] * lh[:, None]) * (1 - N[:, None]) + np.array([1., .75, .53])[None] * N[:, None]);      # whiter at night: greens and blues of the lands stay apart
    L.node_tree.nodes.get("WS_NF") and key(L.node_tree, 'nodes["WS_NF"].outputs[0].default_value', N * NC["fall"])
    return L, heat


def main_layer(F, only=None, standins=False, near=True, use=None):
    """use = the film frames of this run: NEAR and CUT of a country are loaded only if one of them needs it (world/detail.py)."""
    STILL[:] = list(use or []) if not os.environ.get("WS_ANIMATE_ALL") else []
    sc = bpy.context.scene; env = envlib.load(); world_of(F, True); lib = []
    for o in list(env.objects):
        if o.name.startswith("WS_CLOUD"): env.objects.unlink(o)                              # the sea is its own layer; here only its bounce light
    key(bpy.data.materials["WS_BOUNCE"].node_tree, 'nodes["WS_BOUNCE_EM"].inputs[1].default_value', .55 * (1 - .97 * col(F, "night")) * np.maximum(cloud_fade(F), .02))
    with bpy.data.libraries.load(os.path.join(H, "core.blend"), link=False) as (a, b): b.collections = ["WS_CORE", "WS_EMBERS"]
    core, emb = b.collections; rig = bpy.data.objects.new("RIG_CORE", None); sc.collection.objects.link(rig)
    for c in (core, emb): sc.collection.children.link(c)
    for o in [q for q in (*core.all_objects, *emb.all_objects) if q.type == "MESH"]: o.visible_diffuse = o.visible_volume_scatter = False          # its lamp does the lighting: bounce rays that find the glowing ball by chance light it twice and never get clean
    for o in core.objects:
        if not o.parent: o.parent = rig
    key(rig, "location", [e["core_pos"] for e in F]); key(rig, "scale", np.repeat(col(F, "core_scale", 1.)[:, None], 3, 1))
    for o in emb.objects: key(o, "location", [e["core_pos"] for e in F]); key(o, "hide_render", (~detail.sees(F, [e["core_pos"] for e in F], 420., 2600.)).astype(float))      # 5,200 sparks, only while the core can be in the picture
    _, heat = core_light(F)
    for m in bpy.data.materials:
        if not m.library and m.node_tree and m.node_tree.nodes.get("HEAT"): key(m.node_tree, 'nodes["HEAT"].outputs[0].default_value', heat)
    for sk in bpy.data.shape_keys:
        if sk.name.startswith("WS_CORE_KEYS"): key(sk, 'key_blocks["calm"].value', np.round(np.clip(heat * 1.25, 0, 1), 3))
    up = os.path.join(H, "under.blend"); under = link_cols(up, ["WS_UNDER_A", "WS_UNDER_B"])
    with bpy.data.libraries.load(up, link=True) as (a, b): b.materials = ["WS_UNDERSIDE_REAL"]
    rock = b.materials[0]; info = {}; rigs = {}; st = detail.states(F)[0]; thin = detail.light(F, use) if near else {}
    vis = detail.seen(F) if near else {}                                                         # lands out of the picture: only their big shapes
    for k, cc in sorted(enumerate(ws.CODES), key=lambda x: x[1] == "au"):                 # au last: its breakers change their number of triangles in every frame, and OptiX then rebuilds the ray tree of every mesh that comes after them
        M = [land(e, k) for e in F]
        r = bpy.data.objects.new("RIG_" + cc, None); sc.collection.objects.link(r); pose(r, M); rigs[cc] = r
        def inst(c, tag):
            e = bpy.data.objects.new(f"I_{cc}_{tag}", None); e.instance_type = "COLLECTION"; e.instance_collection = c; e.parent = r; sc.collection.objects.link(e); return e
        if only and cc not in only: continue
        tc = time.time(); on = {t: v if near else v & False for t, v in st[cc].items()}; on["FAR"] = ~on["NEAR"]; ix = [f - 1 for f in use] if use else slice(None)
        v = vis.get(cc, np.ones(len(F), bool)); sp = os.path.join(H, "cache", os.environ.get("WS_LOD_DIR", "lod"), cc + ".blend"); sh = link_cols(sp, [cc + "_SHADE"]) if near and not standins and not v[ix].all() and os.path.exists(sp) else {}
        if sh: e = inst(sh[cc + "_SHADE"], "SHADE"); key(e, "hide_render", v.astype(float)); on = {t: q & v for t, q in on.items()}
        else: v = np.ones(len(F), bool)
        if not v[ix].any(): info[cc] = "out of view"; print("T link", cc, "out of view", round(time.time() - tc, 1), len(sh[cc + "_SHADE"].objects), "shadow casters", flush=True); continue
        cols, real = country(cc, standins, ["MAIN"] + [t for t in ("FAR", "NEAR", "CUT") if on[t][ix].any()], thin.get(cc, False)); print("T link", cc, round(time.time() - tc, 1), {n[3:]: len(c.all_objects) for n, c in cols.items()}, flush=True); info[cc] = ("light" if thin.get(cc) else "real") if real else "stand-in"
        for n, c in cols.items():
            e = inst(c, n[3:])
            if n[3:] in on: key(e, "hide_render", (~on[n[3:]]).astype(float))
            elif not v.all(): key(e, "hide_render", (~v).astype(float))
            for o in list(c.all_objects):
                if o.type == "MESH":
                    for i, m in enumerate(o.data.materials):
                        if m and m.name.startswith("WS_UNDERSIDE"): o.data.materials[i] = rock
        e = inst(under["WS_UNDER_" + "AB"[k % 2]], "UNDER")
        if not v.all(): key(e, "hide_render", (~v).astype(float))
    fx = os.environ.get("WS_SLICE_FX") or os.path.join(H, "slice.blend")
    if os.path.exists(fx):
        with bpy.data.libraries.load(fx, link=False) as (a, b): b.collections = [c for c in a.collections if c in ("WS_SLICE_DEBRIS", "WS_SLICE_DUST")]
        for c in b.collections: sc.collection.children.link(c)
    wp = os.path.join(H, "wisps.blend")
    if os.path.exists(wp):
        with bpy.data.libraries.load(wp, link=False) as (a, b): b.collections = ["WS_WISPS"]
        sc.collection.children.link(b.collections[0]); amt = np.clip((col(F, "gap") - 40) / 90, 0, 1) * np.clip(1 - col(F, "fold") / 25, 0, 1)
        key(bpy.data.materials["WS_WISP"].node_tree, 'nodes["AMT"].outputs[0].default_value', amt); [key(o, "hide_render", (amt < .01).astype(float)) for o in b.collections[0].objects]
    surroundings(F, rigs, only)
    keep_poses()                                                                                # before freeze(): it finds the pose meshes by the Scene Time nodes, which freeze() takes out
    os.environ.get("WS_NO_FREEZE") or freeze(not near or any(st[c]["NEAR"][ix_].any() for c in ws.CODES for ix_ in [[f - 1 for f in use] if use else slice(None)]))
    for m in bpy.data.materials: m.cycles.emission_sampling = "NONE"                       # thousands of small glowing meshes cost 19 s of light tree per frame; they still glow, real lamps do the lighting
    slice_light(F)
    os.environ.get("WS_LAND_BLUR") or (use and land_blur(F, use))
    os.environ.get("WS_ALL_LAMPS") or (use and lamps(F, use))
    print("COUNTRIES", info, flush=True)
    try:
        import holes; holes.report(F, st, use or [e["f"] for e in F]); old = [c for c in ws.CODES if holes.load().get(c, {}).get("src") != os.path.getmtime(holes.src(c))]; old and print("EMPTY OPENINGS not measured since the last update:", ",".join(old), "(python world/holes.py)", flush=True)
    except Exception as e: print("EMPTY OPENINGS check failed:", e, flush=True)


LIVELY = ("walk", "run", "dance", "cheer", "wave", "clap", "march", "swim", "surf", "play", "ride", "jump", "row", "work")


TICK = []                                                            # (value node, factor): scene time of the seas, crowds and plants, set by go() once per film frame
OWN_TIME = ("WS_FALL", "A4_Traffic", "WS_SLICE")                     # quick and cheap: these keep the real clock and with it their own motion blur


def freeze(close):
    """Scene Time makes a node tree run again for each of the five poses of a frame (two for motion blur), and Cycles reads what it made again each time: Rio's sea alone took 1.5 s a pose. So
    everything in the countries gets its time from a value that go() sets once per film frame: it moves as before, only without a blur of its own (3 cm for a walker);
    people who only stand, sit, talk or take photos, wind in leaves and the seas of far lands keep still when no land is near in this run.
    The clock is changed inside the linked node groups: Blender ignores a new node group on a linked object without a word. A group shared by several objects is therefore changed for all of them."""
    n = [0, 0, 0]; T = {}; use = {}; TICK.clear(); GN = "GeometryNodeInputSceneTime"
    def reach(g):
        """this group and all groups inside it that lead to a Scene Time node"""
        if g not in T:
            T[g] = set(); inner = [q for x in g.nodes for q in [getattr(x, "node_tree", None)] if q]
            for q in inner: T[g] |= reach(q)
            if T[g] or any(x.bl_idname == GN for x in g.nodes): T[g] = T[g] | {g}
        return T[g]
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type != "NODES" or not m.node_group or not o.library or not reach(m.node_group): continue
            g, nm = m.node_group.name.split(".")[0], o.name.lower(); lively = any(w in nm for w in LIVELY); lib = o.library.filepath.replace("\\", "/").split("/"); far = not close or "lod" in lib
            if g.startswith(OWN_TIME) or not {"countries", "lod", "shared"} & set(lib): k = 2
            elif g.startswith("PPL_Play"): k = int(lively or not far)
            elif g.startswith("PPL_Crowd"): k = int(lively or not far or bool(getattr(getattr(m.properties.inputs, "Socket_3", None), "value", False)))
            elif g.startswith("WS_Wind"): k = int(not far)
            else: k = int(not ("lod" in lib and o.type == "MESH" and len(o.data.polygons) > 40000))              # the seas of far lands: up to 0.7 M faces; what glitters is in the material
            if k == 1 and os.environ.get("WS_NO_TICK"): k = 2
            n[k] += 1
            for q in reach(m.node_group): use[q] = max(use.get(q, 0), k)                              # the liveliest user of a shared group decides
    for q, k in use.items():
        if k == 2: continue
        for x in [x for x in q.nodes if x.bl_idname == GN]:
            for o in x.outputs:
                L = [l.to_socket for l in o.links]
                if not L: continue
                v = q.nodes.new("ShaderNodeValue"); fac = 1. if o.name == "Frame" else 1 / 30.; v.outputs[0].default_value = 700. * fac; k and TICK.append((v, fac))
                for l in L: q.links.new(v.outputs[0], l)
            q.nodes.remove(x)
    left = [q.name for q, k in use.items() if k < 2 and any(x.bl_idname == GN for x in q.nodes)]
    print("FREEZE users: still", n[0], "once per film frame", n[1], "real clock", n[2], "| groups:", [sum(k == i for k in use.values()) for i in range(3)], "" if close else "(no land is near)", "NOT CHANGED: " + ", ".join(left[:5]) if left else "", flush=True)


def land_blur(F, use, limit=4.):
    """While the lands move, each of 100,000 things on them carries a motion of its own through the ray tracer: 3 s to set up and twice the tracing time at film frame 111, for less than one pixel. Under limit px
    in every frame of the run they keep only the blur of the camera. A mesh that is used once would then be moved into world space and read again for every frame, so each gets a second user, a speck far below."""
    m = np.sort(detail.smear(F, use)); top = m[-2] if len(m) > 20 else m[-1]                   # one frame of a long run may be more: the jump back to the start behind the white-out
    if not top > 0 or top > limit * 1.1: print("LAND BLUR", "lands stand still" if not top > 0 else f"on, up to {m[-1]:.1f} px", flush=True); return
    I = [o for o in bpy.data.objects if o.name[:2] == "I_" and o.instance_type == "COLLECTION"]; n = {}
    for o in I: o.cycles.use_motion_blur = False
    for c in {o.instance_collection for o in I}:
        for o in c.all_objects:
            if o.type == "MESH" and o.data and len(o.data.polygons) and not len(o.modifiers) and not o.data.shape_keys: n[o.data] = n.get(o.data, 0) + 1
    K = bpy.data.collections.new("WS_KEEP2"); bpy.context.scene.collection.children.link(K); one = [d for d, k in n.items() if k == 1]
    for d in one: k = bpy.data.objects.new("KEEP2", d); k.location = (0, 0, -9000); k.scale = (1e-4,) * 3; K.objects.link(k)
    print("LAND BLUR off, it would be", round(float(top), 2), "px at most;", len(one), "meshes got a second user", flush=True)


def lamps(F, use, day=(.08, .008), night=.0008, n=6):
    """Hide lamps whose light nobody can see in the frames of this run: over Iceland the renderer weighed 25 lamps at every hit, over the open disc 426, nearly all of them in lands far away.
    A lamp stays when the ball it lights with at least so many W/m2 reaches into the picture and is not tiny there; by day (day = far off, near by) next to the sun, by night next to nothing."""
    sc = bpy.context.scene; t0 = time.time(); use = sorted(use); S = sorted({use[int(round(i))] for i in np.linspace(0, len(use) - 1, min(n, len(use)))}); keep, seen = set(), {}
    C = np.array([F[f - 1]["cam"] for f in use]); q = C[:, 3:7] / np.linalg.norm(C[:, 3:7], axis=1, keepdims=True); w, x, y, z = q.T
    R = np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], -1).reshape(-1, 3, 3); U = np.array(use)
    for f in S:
        go(F[f - 1], True); L, P, E = [], [], []
        for i in bpy.context.evaluated_depsgraph_get().object_instances:
            if i.object.type != "LIGHT" or i.object.data.type == "SUN" or not i.object.original.library: continue
            L.append(i.object.original); P.append(i.matrix_world.translation[:]); E.append(i.object.data.energy * max(i.object.data.color) * (i.object.data.energy > 0))
        if not L: continue
        P, E = np.array(P), np.array(E); W = np.nonzero(np.abs(U - f) <= max(1, (use[-1] - use[0]) / max(1, len(S) - 1)))[0]; nt = max(F[use[k] - 1]["night"] for k in W); far_ = day[0] ** (1 - nt) * night ** nt; near_ = min(day[1], far_)
        rf, rn = np.sqrt(E / (4 * np.pi * far_)), np.sqrt(E / (4 * np.pi * near_)); ok = np.zeros(len(L), bool)
        for k in W:
            v = (P - C[k, :3]) @ R[k]; D = np.linalg.norm(v, axis=1); t = 18. / C[k, 7]
            sees = lambda r: (-v[:, 2] > -r) & (np.abs(v[:, 0]) < t * np.maximum(-v[:, 2], 0) + r) & (np.abs(v[:, 1]) < t * 9 / 16 * np.maximum(-v[:, 2], 0) + r)
            ok |= (E > 0) & ((sees(rn * 1.1 + 25) & (D < 350 + rn)) | (sees(rf * 1.1 + 25) & (rf / np.maximum(D, 1) * 960 / t > 12)))
        for o, k in zip(L, ok): seen[o] = seen.get(o, False) or bool(k)
    for o, k in seen.items():
        if not k: o.hide_render = True
    print("LAMPS", sum(seen.values()), "of", len(seen), "kinds of lamps light something in the picture,", round(time.time() - t0, 1), "s", flush=True)


def keep_poses():
    """One speck of every pose mesh (birds, herds, walkers) far below the clouds, always there. A pose nobody shows in a frame would drop out of Cycles' list of meshes; the ones behind it move up, and OptiX rebuilds the ray tree of each of them, thousands per frame."""
    sc = bpy.context.scene; K = bpy.data.collections.new("WS_KEEP"); sc.collection.children.link(K); C, seen = set(), set()
    timed = {g for g in bpy.data.node_groups if g.bl_idname == "GeometryNodeTree" and any(n.bl_idname == "GeometryNodeInputSceneTime" for n in g.nodes)}
    for _ in range(4): timed |= {g for g in bpy.data.node_groups if g.bl_idname == "GeometryNodeTree" and any(getattr(n, "node_tree", None) in timed for n in g.nodes)}
    for g in timed: C |= {i.default_value for n in g.nodes for i in n.inputs if i.type in ("COLLECTION", "OBJECT") and i.default_value}
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type == "NODES" and m.node_group in timed: C |= {getattr(getattr(m.properties.inputs, i.identifier, None), "value", None) for i in m.node_group.interface.items_tree if i.item_type == "SOCKET" and i.in_out == "INPUT" and i.socket_type in ("NodeSocketCollection", "NodeSocketObject")}
    for c in C:
        for o in (c.all_objects if isinstance(c, bpy.types.Collection) else [c] if isinstance(c, bpy.types.Object) else ()):
            if o.type != "MESH" or not o.data or o.data in seen or len(o.modifiers) or o.data.shape_keys or not len(o.data.polygons): continue
            seen.add(o.data); k = bpy.data.objects.new("KEEP", o.data); k.location = (0, 0, -9000); k.scale = (1e-4,) * 3; K.objects.link(k)
    print("KEEP", len(seen), "pose meshes from", len(C), "collections,", round(sum(len(m.polygons) for m in seen) / 1e6, 2), "M faces", flush=True)


def surroundings(F, rigs, only=None):
    """Islets, balloons, birds, airliner (world space) and the water and vines on the rims (wedge space)."""
    sc = bpy.context.scene; p = os.path.join(H, "around.blend")
    if not os.path.exists(p): return
    C = link_cols(p, [n for n in lib_names(p) if n.startswith(("WS_ISLET_", "WS_BALLOON", "WS_AIRLINER", "WS_RIM"))]); f = np.array(SF); t = np.where(f <= 1622, f, f - 1800.) / 30.; fold = col(F, "fold"); dr = around.push(fold) * around.DRIFT; P = around.place(F)
    def put(c, name): e = bpy.data.objects.new(name, None); e.instance_type = "COLLECTION"; e.instance_collection = c; sc.collection.objects.link(e); return e
    def float_(e, b, spin, bob, sway, wind=(0, 0)):
        h = np.array(b[:2]) / np.hypot(*b[:2]); w = 2 * np.pi / 60; ph = spin * 3; x = np.column_stack([b[0] + h[0] * dr + wind[0] * t, b[1] + h[1] * dr + wind[1] * t, b[2] + bob * np.sin(t * w * 4 + ph)]); key(e, "location", x); key(e, "rotation_euler", np.column_stack([sway * np.sin(t * w * 3 + ph), sway * np.cos(t * w * 2 + ph), spin + sway * 2 * np.sin(t * w * 2 + ph * 2)]))
    for n, b, R, spin in P["islets"]:
        if C.get("WS_ISLET_" + n): float_(put(C["WS_ISLET_" + n], "ISLET_" + n), b, spin, .035 * R, .012)
    for k, b, spin in P["balloons"]:
        if C.get(f"WS_BALLOON{k % 6}"): float_(put(C[f"WS_BALLOON{k % 6}"], f"BALLOON_{k}"), b, spin, 5., .02, (.9, .35))
    fl = link_cols(os.path.join(RT, "shared", "birds.blend"), sorted({"FLOCK_" + b[0] for b in P["birds"]}))
    for i, (n, b, spin) in enumerate(P["birds"]):
        if fl.get("FLOCK_" + n): e = put(fl["FLOCK_" + n], f"BIRDS_{i}_{n}"); e.location = b - np.array([0, 0, 15.]); e.rotation_euler[2] = spin; key(e, "hide_render", ((fold > 6) | (col(F, "gap") < 100)).astype(float))
    if C.get("WS_AIRLINER"): e = put(C["WS_AIRLINER"], "AIRLINER"); a = math.radians(205); d = np.array([math.sin(a), math.cos(a)]); s0 = np.array([5200., 2600.]); x = np.column_stack([s0[0] + d[0] * 235 * (t - 25), s0[1] + d[1] * 235 * (t - 25), 0 * t + 2650]); key(e, "location", x); e.rotation_mode = "XYZ"; e.rotation_euler = (math.radians(1.5), 0, -a); e["day"] = 1.; key(e, '["day"]', 1 - .95 * dark(F))                  # its contrail glows by itself: no bright line in the night
    for cc, r in rigs.items():
        for tag in ("RIMFALL_", "RIMVINE_"):
            c = C.get("WS_" + tag + cc)
            if not c or not len(c.all_objects) or (only and cc not in only): continue
            e = put(c, "I_" + tag + cc); e.parent = r
            if tag == "RIMFALL_": k = np.clip(1 - fold / 14, 0, 1); key(e, "scale", np.column_stack([1 + 0 * k, 1 + 0 * k, np.maximum(k, .01)])); key(e, "hide_render", (k < .02).astype(float))       # the springs run dry as the world tips up


def lib_names(p):
    with bpy.data.libraries.load(p, link=True) as (a, b): return list(a.collections)


LIMIT = {"MAIN+FAR": 50000, "NEAR+CUT": 80000}


def census():
    """Objects Cycles sees per country and layer, with a warning over the agreed limits."""
    n = {}
    for i in bpy.context.evaluated_depsgraph_get().object_instances:
        if i.is_instance and i.parent and i.parent.name[:2] == "I_" and i.object.type != "EMPTY": k = i.parent.name[2:]
        else: k = "world"
        if i.object.type not in ("EMPTY", "LIGHT", "CAMERA"): n[k] = n.get(k, 0) + 1
    for cc in ws.CODES:
        q = {t: n.get(f"{cc}_{t}", 0) for t in ("MAIN", "FAR", "NEAR", "CUT")}
        if sum(q.values()): over = [f"{a} {q[a[:a.index('+')]] + q[a[a.index('+') + 1:]]:,} > {l:,}" for a, l in LIMIT.items() if q[a[:a.index("+")]] + q[a[a.index("+") + 1:]] > l]; print("OBJECTS", cc, "  ".join(f"{a} {b:,}" for a, b in q.items() if b), "  WARNING over the limit: " + ", ".join(over) if over else "", flush=True)
    print("OBJECTS all", f"{sum(n.values()):,}", "of which the world around", f"{sum(v for k, v in n.items() if k[:2] not in ws.CODES):,}", flush=True)


def weigh():
    """Where the memory goes: unique meshes per part of the world, evaluated copy and original counted apart (--weigh)."""
    from collections import defaultdict
    SZ = {"FLOAT": 4, "INT": 4, "FLOAT_VECTOR": 12, "FLOAT_COLOR": 16, "BYTE_COLOR": 4, "FLOAT2": 8, "BOOLEAN": 1, "INT8": 1, "QUATERNION": 16, "INT32_2D": 8, "INT16_2D": 4}; mb = lambda me: sum(SZ.get(x.data_type, 4) * len(x.data) for x in me.attributes) / 1e6 + len(me.polygons) * 4e-6
    U, G, T = {}, defaultdict(lambda: np.zeros(5)), []
    for i in bpy.context.evaluated_depsgraph_get().object_instances:
        o = i.object; k = i.parent.name[2:] if i.is_instance and i.parent and i.parent.name[:2] == "I_" else "world"
        if o.type != "MESH" or not o.data: G[k + " " + o.type][0] += 1; continue
        q = o.data.as_pointer(); G[k][0] += 1
        if q in U: continue
        U[q] = 1; me = o.data; t = len(me.loops) - 2 * len(me.polygons); og = o.original.data; dup = mb(og) if og and og.as_pointer() != q and hasattr(og, "loops") else 0.; a = mb(me); G[k] += (0, 1, t / 1e6, a, dup); T.append((a + dup, o.name, k, round(t / 1e6, 2), round(a), round(dup), len(o.modifiers)))
    for k, v in sorted(G.items(), key=lambda x: -x[1][3]): print("WEIGHT %-14s instances %7d  meshes %5d  Mtris %6.2f  evaluated %6.0f MB  original %6.0f MB" % (k, *v))
    for x in sorted(T, reverse=True)[:40]: print("WEIGHT  ", x)
    for d in (bpy.data.meshes, bpy.data.objects, bpy.data.images, bpy.data.materials, bpy.data.volumes): print("WEIGHT data", d.rna_type.identifier, len(d), end="  ")
    print("\nWEIGHT meshes in the file", round(sum(mb(m) for m in bpy.data.meshes)), "MB", flush=True)


def slice_light(F):
    """Eight thin sheets of white-hot light race from the core to the rim: before the cut opens (31), and from the moment the lands touch (1752, film 2173, where the boom sits)."""
    sc = bpy.context.scene; f = np.array(SF); front = np.zeros(len(F)); amt = np.zeros(len(F)); fall = np.full(len(F), 3.2); X = dict(kv.split("=") for kv in os.environ.get("WS_SLAM", "").split(",") if kv); x = lambda k, d: float(X.get(k, d))
    def out(a): u = np.clip((f[on] - a) / 14, 0, 1); return 1 - u * u * (3 - 2 * u)          # the last 14 scene frames down to nothing: where the eight sheets lie behind each other even 1 % is seen going out (film 56 -> 57)
    h = 31.; t = (f - (h - 7)) / 7; on = (f > h - 8) & (f < h + 26); front[on] = 40 + 1500 * np.clip(t[on], 0, 1) ** .8; amt[on] = np.where(f[on] <= h, 1., np.exp(-(f[on] - h) / 5.5)) * out(h + 12)
    # the slam: nothing before 1751.5, brightest at the centre on contact, the front at the rim 7 frames later, then the same fade, gone by 1785 (film 2206), long before the loop closes
    h = 1751.5; t = (f - h) / 7; on = (f >= h) & (f < h + 7 + 26); front[on] = 40 + 1170 * np.clip(t[on], 0, 1.6) ** .8; amt[on] = x("amt", .8) * (1 + x("flash", .6) * np.exp(-(f[on] - h) / 1.5)) * np.where(t[on] <= 1, 1., np.exp(-(f[on] - h - 7) / 5.5)) * out(h + 19); fall[f > 1000] = x("fall", 8.)
    m, t = material("WS_SLICE"); p = t.sep(t.n("UVMap").outputs[0]); A, Fr, Fa = t.val("AMT", 0.), t.val("FRONT", 0.), t.val("FALL", 3.2)
    s = t.m("SUBTRACT", Fr, p[0]); on = t.ramp(s, 0., 14.); head = t.m("EXPONENT", t.mul(t.m("ABSOLUTE", s), -1 / 45.)); body = t.m("EXPONENT", t.mul(t.m("MAXIMUM", s, 0.), -1 / 700.))
    up = t.mul(t.m("EXPONENT", t.m("DIVIDE", t.m("MAXIMUM", p[1], 0.), t.mul(Fa, -1.))), t.ramp(p[1], -260., -20., .15, 1.)); fl = t.noise(t.xyz(t.mul(p[0], .05), t.mul(p[1], .4), t.time()), 1., 3)
    g = t.mul(A, on, up, t.add(t.mul(body, t.add(.5, fl)), t.mul(head, 3.)))
    em = t.n("Emission"); t.l(t.mix(up, (1., .42, .12), (1., .80, .55)), em.inputs[0]); t.l(t.mul(g, 26.), em.inputs[1]); t.out(t.adds(t.n("BsdfTransparent").outputs[0], em.outputs[0])); m.cycles.emission_sampling = "NONE"
    key(m.node_tree, 'nodes["AMT"].outputs[0].default_value', amt); key(m.node_tree, 'nodes["FRONT"].outputs[0].default_value', front); key(m.node_tree, 'nodes["FALL"].outputs[0].default_value', fall)
    r = np.linspace(40, 1206, 160); z = np.array([-430, -200, -60, -12, -2, 0, 3, 7, 12, 20, 34., 52., 76.]); R_, Z_ = np.meshgrid(r, z, indexing="ij"); Z_ = np.maximum(Z_, -.8 * wd.depth(R_)); V, Q, U = [], [], []
    for k in range(8):
        a = math.radians(45 * k + 22.5); V.append(np.stack([R_ * math.sin(a), R_ * math.cos(a), Z_], -1).reshape(-1, 3)); Q.append(W._grid(len(r), len(z)) + k * R_.size); U.append(np.stack([R_, Z_], -1).reshape(-1, 2))
    ob = W._mesh("WS_SLICE", np.vstack(V), np.vstack(Q), sc.collection, [m], uv=np.vstack(U)); ob.visible_shadow = ob.visible_diffuse = False; key(ob, "hide_render", (amt < 1e-5).astype(float))
    for k in range(8):
        a = math.radians(45 * k + 22.5); L = bpy.data.lights.new(f"WS_SLICE_L{k}", "POINT"); L.color = (1., .72, .45); L.shadow_soft_size = 6; o = bpy.data.objects.new(L.name, L); o.visible_camera = o.visible_glossy = o.visible_transmission = False; sc.collection.objects.link(o)          # they only light the lands: mirrored in the water they were white balls (film 28-50 and the slam)
        rr = np.clip(front, 0, 1230); key(o, "location", np.column_stack([rr * math.sin(a), rr * math.cos(a), np.full(len(f), 16.)])); key(L, "energy", 2.4e6 * amt); key(o, "hide_render", (amt < 1e-5).astype(float))


def sky_layer(F):
    STILL.clear(); sc = bpy.context.scene; envlib.load(); world_of(F, False); f = np.array(SF); t = np.where(f <= 1622, f, f - 1800.); dz = fold_drop(F)
    fade = cloud_fade(F)
    for o in bpy.data.collections["WS_ENV"].objects:
        if o.name.startswith("WS_CLOUD"): key(o, "hide_render", (fade < .004).astype(float)); l = o.location[:]; key(o, "location", np.column_stack([l[0] + t * .11, l[1] + t * .05, l[2] + dz])); o.visible_shadow = True
        else: key(o, "location", dz, 2); o.hide_render = True
    for m in bpy.data.materials:
        if m.node_tree and m.node_tree.nodes.get("WS_CLOUD_W"): key(m.node_tree, 'nodes["WS_CLOUD_W"].outputs[0].default_value', t / 30 * .012); m.node_tree.nodes.get("WS_CLOUD_FADE") and key(m.node_tree, 'nodes["WS_CLOUD_FADE"].outputs[0].default_value', fade); key(m.node_tree, 'nodes["WS_CLOUD_AMBS"].outputs[0].default_value', .03 * (1 - .95 * col(F, "night")))
    bpy.data.lights["WS_SUN"].angle = math.radians(4.5)                                    # the disc's shadow falls 900 m deep: a soft edge, as haze would give it
    L, _ = core_light(F, True); key(L, "color", np.repeat([[1., .47, .17]], len(F), 0)); o = bpy.data.objects.new("WS_CORE_LIGHT", L); sc.collection.objects.link(o); key(o, "location", [e["core_pos"] for e in F]); o.visible_camera = False
    A_ = bpy.data.lights.new("WS_AFTER", "SUN"); A_.angle = .7; A_.color = (.62, .50, 1.); o = bpy.data.objects.new("WS_AFTER", A_); sc.collection.objects.link(o); o.rotation_mode = "QUATERNION"      # last violet light from the sun's side: gives the night clouds their shape
    Q = [];
    for a in np.radians(np.unwrap(col(F, "sun_az"), period=360)):
        q = Vector(envlib.sun_dir(math.degrees(a), 9)).to_track_quat("Z", "Y"); Q.append(-q if Q and q.dot(Q[-1]) < 0 else q)
    key(o, "rotation_quaternion", [q[:] for q in Q]); key(A_, "energy", .16 * col(F, "night")); key(o, "hide_render", (col(F, "night") < .01).astype(float))
    # the disc is not drawn here, but its shadow lies on the clouds
    ring = list(range(7)) + [7 * i + 6 for i in range(1, 6)] + [35 + j for j in range(5, -1, -1)] + [7 * i for i in range(4, 0, -1)]
    def slab(name, r, b, u, top):
        R_, A_ = np.meshgrid(r, u, indexing="ij"); A_ = A_ if name == "WS_SHADE" else np.sign(A_) * np.maximum(np.abs(A_) - 14. / R_, 0); a = np.stack([R_ * np.sin(A_), R_ * np.cos(A_), 0 * R_ + top], -1).reshape(-1, 3); z = a.copy(); z[:, 2] = -np.repeat(b, 7); q = W._grid(6, 7); n = len(a)
        side = [(ring[i], ring[(i + 1) % len(ring)], ring[(i + 1) % len(ring)] + n, ring[i] + n) for i in range(len(ring))]; o = W._mesh(name, np.vstack([a, z]), np.vstack([q, q + n, side]), None, []); d = o.data; bpy.data.objects.remove(o); return d
    b = np.array([440, 425, 350, 240, 165, 120.]); u = np.linspace(-1, 1, 7) * HALF * .997; shade = slab("WS_SHADE", np.array([60, 300, 600, 900, 1100, 1197.]), b, u, 0.)
    hide = {us: slab("WS_HIDE" + str(us), np.array([85, 300, 500, 700, 850, 960.]) if us else np.array([85, 300, 600, 900, 1100, 1180.]), np.array([352, 340, 300, 250, 208, 180.]) if us else b * .8, u, -172. if us else -24.) for us in (False, True)}      # safely inside the land: rays that would end on a country never enter the clouds
    for k, cc in enumerate(ws.CODES):
        M = [land(e, k) for e in F]
        o = bpy.data.objects.new("SHADE_" + cc, shade); sc.collection.objects.link(o); pose(o, M)
        o.visible_camera = o.visible_diffuse = o.visible_glossy = o.visible_transmission = o.visible_volume_scatter = False
        o = bpy.data.objects.new("HIDE_" + cc, hide[cc == "us"]); sc.collection.objects.link(o); pose(o, M); o.is_holdout = True; o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_transmission = o.visible_volume_scatter = False


def settings(layer, res, spp, mb=True, noise=.02, denoiser="OPENIMAGEDENOISE"):
    sc = bpy.context.scene; ws.gpu(sc, spp, res, noise); c, r = sc.cycles, sc.render; c.denoiser = denoiser
    c.transparent_max_bounces = 96; c.use_light_tree = True; c.caustics_reflective = c.caustics_refractive = False; c.blur_glossy = .5
    c.volume_biased, c.volume_step_rate, c.volume_bounces = True, 5. if layer == "sky" else 1., 1
    r.use_motion_blur, r.motion_blur_shutter = mb, .5
    r.film_transparent = layer == "main"; vl = sc.view_layers[0]; vl.use_pass_mist = layer == "main"; vl.use_pass_z = False; print("VL", len(sc.view_layers), vl.name, vl.use_pass_mist); m = sc.world.mist_settings; m.start, m.depth, m.falloff = 0, MIST, "LINEAR"
    if layer == "main" and NC["group"]:                                                      # light of the core and of the sky as passes of their own: grade.py can still balance them after the render
        for g in ("core", "sky", "ball"): vl.lightgroups.get(g) or vl.lightgroups.add(name=g)
        sc.world.lightgroup = "sky"; lo = bpy.data.objects.get("WS_CORE_LIGHT"); lo and setattr(lo, "lightgroup", "core")
        for cn in ("WS_CORE", "WS_EMBERS"):
            for o in (bpy.data.collections[cn].all_objects if cn in bpy.data.collections else ()):
                if o.type == "MESH": o.lightgroup = "ball"
    i = r.image_settings
    if hasattr(i, "media_type"): i.media_type = "MULTI_LAYER_IMAGE"
    i.file_format, i.color_depth, i.exr_codec = "OPEN_EXR_MULTILAYER", "16", "DWAA"
    sc.view_settings.view_transform = "Standard"


def go(e, pose_=False):
    """Pose the world at one film frame: scene time with subframe, shutter in scene time, night value for the practical lights."""
    sc = bpy.context.scene; s = e["scene_frame"]; i = int(math.floor(s + 1e-6)); sc.render.motion_blur_shutter = max(1e-5, e.get("shutter", .5) * e["rate"])      # shutter: share of a film frame, .26 in the fold
    sc.cycles.use_animated_seed = False; sc.cycles.seed = int(e["f"])                      # a new noise pattern for every film frame (by film frame, not scene frame: in slow motion several share one), always the same when a frame is rendered again
    for cc in ws.CODES:
        o = bpy.data.objects.get(cc + "_NIGHT")
        if o and abs(o.get("night", -1.) - e["night"]) > 1e-4: o["night"] = e["night"]; o.update_tag()
    for v, fac in TICK: v.outputs[0].default_value = s * fac
    if not (pose_ or os.environ.get("WS_SET")): sc.frame_current = i; sc.frame_subframe = min(.9999, max(0., s - i))        # the render poses its own copy of the scene; posing this one too is a second time for nothing
    else: sc.frame_set(i, subframe=min(.9999, max(0., s - i)))


def mem():
    """GB: RAM in use now and at its peak, committed memory now and at its peak (Windows counts video memory in there too), video memory of the whole card."""
    import ctypes, subprocess
    from ctypes import wintypes as w
    class P(ctypes.Structure): _fields_ = [("cb", w.DWORD), ("pf", w.DWORD)] + [(k, ctypes.c_size_t) for k in ("pws", "ws", "a", "b", "c", "d", "page", "ppage", "priv")]
    p = P(); p.cb = ctypes.sizeof(p); K = ctypes.WinDLL("kernel32"); K.GetCurrentProcess.restype = w.HANDLE; K.K32GetProcessMemoryInfo.argtypes = [w.HANDLE, ctypes.c_void_p, w.DWORD]; K.K32GetProcessMemoryInfo(K.GetCurrentProcess(), ctypes.byref(p), p.cb)
    try: v = int(subprocess.run(["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"], capture_output=True, text=True, timeout=5).stdout.split()[0]) / 1024
    except Exception: v = -1
    return "ram %.1f peak %.1f commit %.1f peak %.1f card %.1f" % tuple([x / 2 ** 30 for x in (p.ws, p.pws, p.priv, p.ppage)] + [v])


def whole(p):
    """Can the finished EXR be read, every part of it? When memory runs out while writing, Blender leaves a broken file and carries on."""
    import OpenImageIO as oiio
    i = oiio.ImageInput.open(p); k = 0; ok = i is not None
    while ok and i.seek_subimage(k, 0): s = i.spec(); a = i.read_scanlines(k, 0, s.height - 1, s.height, 0, 0, s.nchannels, oiio.FLOAT); ok = a is not None and np.size(a) == s.width * s.nchannels and not i.has_error; k += 1
    if i: i.close()
    return bool(ok and k)


def pick(uv, n=int(os.environ.get("WS_PICK_N", 4))):
    """Names of the first n objects behind a pixel (u, v from the top left, 0-1). No render."""
    sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get(); cam = sc.camera.evaluated_get(dg); M = cam.matrix_world; fr = cam.data.view_frame(scene=sc)
    x = [p.x for p in fr]; y = [p.y for p in fr]; z = fr[0].z; o = M.translation.copy(); d = ((M @ Vector((min(x) + uv[0] * (max(x) - min(x)), max(y) - uv[1] * (max(y) - min(y)), z))) - o).normalized()
    for k in range(n):
        hit, loc, nor, fi, ob, Mo = sc.ray_cast(dg, o, d)
        if not hit: print("PICK", uv, k, "nothing"); return
        if ob.hide_render: o = loc + d * .05; continue                                      # not in the picture
        mt = ob.data.materials[ob.data.polygons[fi].material_index].name if ob.type == "MESH" and len(ob.data.materials) else "-"; print("PICK", uv, k, ob.name, ob.data.name, mt, "at", [round(v, 1) for v in loc], "dist", round((loc - M.translation).length, 1), "size", [round(v, 1) for v in ob.dimensions], "lib", os.path.basename(ob.library.filepath) if ob.library else "", flush=True); o = loc + d * .05


def groups(s):
    """1790,1775/120 = two scenes one after the other in one turn on the card, each with only the countries its frames need."""
    if s[:1] == "@": s = open(os.path.join(RT, s[1:])).read().strip()
    return s.split("/")


def frames(s):
    out = []
    if s[:1] == "@": s = open(os.path.join(RT, s[1:])).read().strip()                       # a list in a file is read when the job starts, not when it joins the line
    for p in s.replace("/", ",").split(","):
        st = 1
        if "x" in p: p, st = p.split("x")
        a, b = p.split("-") if "-" in p else (p, p); out += list(range(int(a), int(b) + 1, int(st)))
    return out


if __name__ == "__main__":
    A = argparse.ArgumentParser(); A.add_argument("--layer", default="main"); A.add_argument("--frames", default="1"); A.add_argument("--res", default="960x540"); A.add_argument("--spp", type=int, default=48); A.add_argument("--out", default="renders/tests")
    A.add_argument("--only"); A.add_argument("--standins", action="store_true"); A.add_argument("--night-core", help="stops=2.8,soft=18,fall=1,star=5,group=1: tries another core light for the night (NC)"); A.add_argument("--no-mb", action="store_true"); A.add_argument("--near", default="on"); A.add_argument("--flight"); A.add_argument("--noise", type=float, default=.02); A.add_argument("--denoiser", default="OPENIMAGEDENOISE"); A.add_argument("--skip", action="store_true"); A.add_argument("--save"); A.add_argument("--pick"); A.add_argument("--tex", type=int, default=0); A.add_argument("--cpu", type=int, default=0, help="render on this many CPU threads instead of the GPU")
    A.add_argument("--txcache", action="store_true", help="on by default now"); A.add_argument("--no-txcache", action="store_true", help="load every texture whole instead of only the tiles a picture needs (.tx files in world/cache/tx)"); A.add_argument("--weigh", action="store_true"); A.add_argument("--sky-res", default=""); A.add_argument("--sky-spp", type=int, default=24); A.add_argument("--stop", type=float, default=0, help="start no new frame after this many seconds, so a turn on the card stays short")
    a = A.parse_args(sys.argv[sys.argv.index("--") + 1:]); T0 = time.time(); out = a.out if os.path.isabs(a.out) else os.path.join(RT, a.out); os.makedirs(out, exist_ok=True)
    if a.night_core: NC.update({k: float(v) for k, v in (q.split("=") for q in a.night_core.split(","))})
    if a.pick or a.weigh: os.environ["WS_SET"] = "1"                                         # these look at the posed scene themselves
    G = groups(a.frames)
    for layer, part in [("sky", "/".join(G))] * (a.layer != "main") + [("main", g) for g in G] * (a.layer != "sky"):
        fr = frames(part)
        if a.stop and time.time() - T0 > a.stop: print("STOP: time is up, not rendered:", layer, part, flush=True); continue
        F = flight(a.flight); done = lambda f: a.skip and os.path.exists(p := os.path.join(out, f"{layer}_{f:04d}.exr")) and os.path.getsize(p) > 1000 and stamp.fresh(out, layer, F[f - 1])
        if all(done(f) for f in fr): continue
        t = time.time(); ws.fresh(); bpy.ops.outliner.orphans_purge(do_recursive=True); sc = bpy.context.scene; sky2 = layer == "sky" and a.layer == "both"
        (main_layer(F, a.only.split(",") if a.only else None, a.standins, a.near == "on", fr) if layer == "main" else sky_layer(F)); camera(F)
        settings(layer, tuple(int(v) for v in (a.sky_res if sky2 and a.sky_res else a.res).split("x")), a.sky_spp if sky2 else a.spp, not a.no_mb, a.noise, a.denoiser)
        if a.cpu: sc.cycles.device = "CPU"; sc.render.threads_mode = "FIXED"; sc.render.threads = a.cpu; sc.cycles.denoising_use_gpu = False
        if a.tex and layer == "main": sc.render.use_simplify = True; sc.cycles.texture_limit_render = str(a.tex)
        if not a.no_txcache: tx = os.path.join(H, "cache", "tx"); os.makedirs(tx, exist_ok=True); bpy.context.preferences.filepaths.texture_cache_directory = tx; sc.render.use_texture_cache = sc.render.use_auto_generate_texture_cache = True
        if a.save: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(RT, a.save), compress=True)
        print("SETUP", layer, round(time.time() - t, 1), "MEM", mem(), flush=True)
        for f in fr:
            p = os.path.join(out, f"{layer}_{f:04d}.exr")
            if done(f): continue
            if a.stop and time.time() - T0 > a.stop: print("STOP: time is up, not rendered:", layer, f, flush=True); continue
            t = time.time(); go(F[f - 1]); t1 = time.time()
            if layer == "main" and f == fr[0]: census(); a.weigh and weigh(); t1 = time.time()
            if a.pick: [pick([float(v) for v in q.split(",")]) for q in a.pick.split(";")]; continue
            print("T eval", f, round(t1 - t, 1), flush=True); sc.render.filepath = p; bpy.ops.render.render(write_still=True); print(f"FRAME {layer} {f} eval {t1 - t:.1f} total {time.time() - t:.1f}", "MEM", mem(), flush=True)
            if not whole(p): os.remove(p); print("BAD file, removed, stopping:", layer, f, flush=True); os._exit(3)
            stamp.put(out, layer, F[f - 1])
