"""ONE STRIKE: assemble + render any shot. Owner: ASM.  A shot is shots/Sxx.py with  def build(S): ...

RENDER   venv/Scripts/python.exe tools/q.py gpu -- --python core/shot.py -- S06 --frames 1,40,80 --scale 0.5 --spp 32 --out stills/ME
  --frames 1,40,80 | --range 1-108 --step 4 (also makes mp4 + contact sheet)   --scale 0.5   --spp 32
  --crop x0,y0,x1,y1  (0..1 fractions or 1920x1080 pixels, y from the TOP)      --out stills/ME   --tag v2 (goes in the file name)
  --grade   also run post/grade.py on the result      --exr  keep the linear EXR    --noblur   --nodof   --clay (grey override, form check)
  --save    write self-contained render/scenes/Sxx.blend (alone = no render)   --stats   seconds per frame, VRAM, RAM, scene cost
  --profile seconds saved without each collection / feature (one frame)
  Below --scale 0.6 a camera-aware LOD is on (merges what is smaller than a pixel, textures max 2K); --full turns it off, --lod 0.5 = finer cells
  --set k=v,k=v   -> S.opt dict for your own experiments        long run?  tools/q.py gpu --timeout 900 -- ...

HELPERS  S.scene  S.n (frame count)  S.info (core/shots.json entry)  S.slow (slow-motion factor, 1 = real time)  S.time(f) -> (t, dt) real seconds  S.opt
  S.env(court=True, backdrop=True, only=None)   publish/COURT.blend, publish/BACKDROP.blend; only=['COLL_A',..] = just those collections
  S.samurai('A','CLASH', hide=['sode'])         publish/SAM_A_CLASH.blend, else grey mannequin.  Returns a collection
  S.katana('A')                                 publish/KATANA.blend : KATANA_A  (katana frame), else a box sword
  S.append('publish/X.blend', 'COLL')           any collection;  S.place(coll, loc, rot, scale) moves it as one (returns the empty)
  S.camera()                                    core/cams/Sxx.json, else a stand-in view
  S.look(**kw)   core/look.py  def apply(S, **kw)          S.rain(**kw)  core/rain.py  def rain(S, **kw)
  S.wet(objs, **kw)  core/wet.py  def wet(S, objs, **kw)   objs = objects or a collection
  S.key(obj, 'location', {1:(0,0,0), 40:(0,0,1)}, interp='LINEAR'|'BEZIER')   S.mat(name, color, rough, metal, emit)
  S.area(name, loc, target, size, power, color)   S.objs(coll) all objects in it   S.warn(text)
Anything missing falls back to something visible and prints  !! WARN.

CAMERA FILE core/cams/Sxx.json: CAM's baked format (core/cam.py). For a quick test of your own, S.camera('work/ME/cam.json') also reads  {"sensor":36, "keys":[{"f":1,"loc":[x,y,z],"target":[x,y,z],"roll":0,"lens":50,"fstop":2.8,"focus":1.2}, ...]}
  per key: target (+roll in degrees) OR quat [w,x,y,z]; focus in metres or "focus_at":[x,y,z]; omitted values carry over.
  Keys are joined LINEARLY, so bake moves densely (every frame, 0..n+1).
"""
import bpy, os, sys, json, time, math, random, subprocess, traceback, importlib.util, ctypes, re, inspect, hashlib, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
W, H = 1920, 1080
FFMPEG = "ffmpeg"; PY = P("venv", "Scripts", "python.exe")
STANDIN = {  # loc, target, lens, fstop
    "S01": ((0, -9.0, 1.5), (0, 0, 1.25), 50, 2.8), "S02": ((-.95, -.55, 1.55), (-1.8, 0, 1.55), 85, 2.0),
    "S03": ((1.0, -.75, 1.62), (1.85, 0, 1.58), 85, 2.0), "S04": ((-1.35, -.75, 1.05), (-1.75, -.1, .98), 100, 2.8),
    "S05": ((-.3, -1.0, .10), (-1.5, 0, .22), 35, 2.8), "S06": ((0, -.32, 1.52), (0, 0, 1.52), 100, 5.6),
    "S07": ((-.6, -.6, 1.65), (.1, 0, 1.55), 85, 2.8), "S08": ((0, -2.6, 1.45), (0, 0, 1.45), 50, 2.8),
    "S09": ((-2.6, -2.6, 1.3), (0, 0, 1.25), 35, 4.0), "S10": ((0, -4.6, .35), (0, 0, .9), 40, 2.8)}
WARNINGS = []

def fcurves(idb):
    """All fcurves of a datablock's action (Blender 5 slotted actions)."""
    ad = idb.animation_data; act = ad and ad.action
    if not act: return []
    return [fc for lay in act.layers for st in lay.strips for cb in st.channelbags for fc in cb.fcurves]
def load_py(path, name):
    sp = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(sp); sys.modules[name] = m; sp.loader.exec_module(m); return m

class Shot:
    def __init__(S, sid, opt=None):
        S.id = sid; S.scene = bpy.context.scene; S.opt = opt or {}; S.cam = None; S._lib = {}
        try: S.info = json.load(open(P("core", "shots.json"), encoding="utf-8")).get(sid, {})
        except Exception as e: S.info = {}; S.warn(f"shots.json unreadable: {e}")
        S.n = int(S.info.get("frames", 48)); S.shutter = float(S.info.get("shutter", .5)); S.slow = 1.0
        S.slow = max(1.0, 1 / 24 / max(1e-6, S.time(S.n / 2)[1]))
        S.scene.frame_start, S.scene.frame_end = 1, S.n; S.scene.render.fps = 24
    def time(S, f):
        """(t, dt): real seconds elapsed in the scene at film frame f, real seconds that film frame lasts (CAM's timing)."""
        try: m = S._lib.get("cam") or load_py(P("core", "cam.py"), "cam"); S._lib["cam"] = m; return m.time(S.id, f)
        except Exception: d = 1 / 24 / max(1, S.slow); return (f - 1) * d, d
    def warn(S, t): WARNINGS.append(t); print("!! WARN", S.id, t, flush=True)
    # ---- small helpers
    def load(S, path):
        """Import a team module once by path."""
        if path not in S._lib: sys.path.insert(0, os.path.dirname(path)); S._lib[path] = load_py(path, os.path.splitext(os.path.basename(path))[0])
        return S._lib[path]
    def objs(S, c):
        if c is None: return []
        if isinstance(c, bpy.types.Collection): return list(c.all_objects)
        return [c] if isinstance(c, bpy.types.Object) else [o for x in c for o in S.objs(x)]
    def mat(S, name, color=(.18, .18, .18), rough=.5, metal=0., emit=0., **kw):
        m = bpy.data.materials.get(name)
        if m: return m
        m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        b.inputs["Base Color"].default_value = (*color[:3], 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
        if emit: b.inputs["Emission Color"].default_value = (*color[:3], 1); b.inputs["Emission Strength"].default_value = emit
        for k, v in kw.items(): b.inputs[k].default_value = v
        return m
    def area(S, *a, **k): return area(*a, **k)
    def key(S, o, path, keys, interp='LINEAR', index=-1):
        head, _, prop = path.rpartition("."); tgt = o.path_resolve(head) if head else o
        for f, v in sorted(keys.items()):
            if index >= 0: getattr(tgt, prop)[index] = v
            else: setattr(tgt, prop, v)
            o.keyframe_insert(path, index=index, frame=f)
        for fc in fcurves(o):
            if fc.data_path == path:
                for k in fc.keyframe_points: k.interpolation = interp
    def place(S, c, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
        """Parent everything in the collection to one empty; rot = euler radians, Quaternion or Matrix."""
        e = bpy.data.objects.new(f"PLACE_{c.name}", None); S.scene.collection.objects.link(e); inside = set(c.all_objects)
        for o in inside:
            if o.parent not in inside: o.parent = e
        e.location = loc; e.scale = (scale,) * 3
        if isinstance(rot, Matrix): rot = rot.to_quaternion()
        if isinstance(rot, Quaternion): e.rotation_mode = 'QUATERNION'; e.rotation_quaternion = rot
        else: e.rotation_euler = rot
        return e
    def mesh(S, name, verts, faces, mat=None, c=None):
        me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update(); o = bpy.data.objects.new(name, me)
        if mat: me.materials.append(mat)
        (c or S.scene.collection).objects.link(o); return o
    def box(S, name, lo, hi, mat=None, c=None):
        v = [(x, y, z) for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]
        return S.mesh(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat, c)
    # ---- assets
    def collections_in(S, blend):
        p = blend if os.path.isabs(blend) else P(blend)
        if not os.path.exists(p): return []
        with bpy.data.libraries.load(p) as (a, b): return list(a.collections)
    def append(S, blend, collection=None):
        """Append one collection (default: the one named like the file). None + warning if it is missing."""
        name = collection or os.path.splitext(os.path.basename(blend))[0]; t = time.time()
        for k in range(3):
            try: c = append_collection(blend, name); print(f"  + {name} ({len(c.all_objects)} objects, {time.time()-t:.1f}s)", flush=True); return c
            except KeyError as e: S.warn(f"missing: {e}"); return None
            except Exception as e: err = e; time.sleep(.5)      # file being replaced right now
        S.warn(f"missing {blend}:{name}: {err}"); return None
    def _env_file(S, name, only):
        have = S.collections_in(f"publish/{name}.blend")
        if not have: return None
        if only: want = [c for c in only if c in have]
        else: want = [name] if name in have else [c for c in have if c.startswith(name)] or have[:1]
        return [x for x in (S.append(f"publish/{name}.blend", c) for c in want) if x]
    def env(S, court=True, backdrop=True, only=None):
        out = []
        if only:
            known = set(S.collections_in("publish/COURT.blend") + S.collections_in("publish/BACKDROP.blend"))
            for c in only:
                if c not in known: S.warn(f"env: no collection {c} (have {sorted(known)})")
        for flag, name, fb in ((court, "COURT", S._fb_court), (backdrop, "BACKDROP", S._fb_backdrop)):
            if not flag: continue
            r = S._env_file(name, only)
            if r is None: S.warn(f"publish/{name}.blend missing, using stand-in"); r = [fb()]
            out += r
        if court:                                           # eave drips follow the slow motion
            try: S.load(P("work", "COURT", "drips.py")).key_time(S)
            except Exception as e: S.warn(f"COURT drips.key_time: {e!r}")
        return out
    def samurai(S, who, pose="STANCE", hide=()):
        nm = f"SAM_{who}_{pose}"; c = S.append(f"publish/{nm}.blend", nm) if os.path.exists(P("publish", nm + ".blend")) else None
        if c is None:
            S.warn(f"publish/{nm}.blend missing, using mannequin")
            try: c = S._fb_samurai(who, pose, nm)
            except Exception as e: S.warn(f"mannequin failed: {e}"); c = coll(nm); S.box(nm + "_box", (-.25 + S._px(who, pose), -.2, 0), (.25 + S._px(who, pose), .2, 1.75), S.mat("FB_grey"), c)
        for o in c.all_objects:
            if any(h.lower() in o.name.lower() for h in hide): o.hide_render = True
        return c
    def katana(S, who="A", part="KATANA"):
        nm = f"{part}_{who}"; c = S.append("publish/KATANA.blend", nm) if os.path.exists(P("publish", "KATANA.blend")) else None
        if c is None: S.warn(f"{nm} missing, using box sword"); c = coll(nm); S._sword(nm, c)
        return c
    # ---- modules owned by others
    def _mod(S, file, fn, *a, **k):
        p = P("core", file + ".py")
        if not os.path.exists(p): S.warn(f"core/{file}.py missing, using stand-in"); return False, None
        try:
            m = S._lib.get(file) or load_py(p, file); S._lib[file] = m; g = getattr(m, fn); par = [q.name for q in inspect.signature(g).parameters.values()]
            if par and par[0] in ("shot", "sid"): return True, g(S.id, *a, **k)          # apply(shot_id, ...) style
            if len(par) > 1 and par[1] in ("shot", "sid"): return True, g(S.scene, S.id, *a, **k)   # apply(scene, shot_id, ...) style
            return True, g(S, *a, **k)
        except Exception: S.warn(f"core/{file}.py {fn}() FAILED, using stand-in"); traceback.print_exc(); return False, None
    def look(S, **k):
        ok, r = S._mod("look", "apply", **k)
        if not ok: S._fb_look()
        return r
    def rain(S, **k):
        if S.cam is None: S.camera()                      # rain is built around the camera
        ok, r = S._mod("rain", "rain", **k); return r if ok else S._fb_rain(**k)
    def wet(S, objs, **k):
        if S.cam is None: S.camera()
        return S._mod("wet", "wet", S.objs(objs), **k)[1]
    def camera(S, file=None):
        if S.cam and not file: return S.cam
        cd = bpy.data.cameras.new("CAM_" + S.id); o = bpy.data.objects.new("CAM_" + S.id, cd); S.scene.collection.objects.link(o)
        S.scene.camera = o; S.cam = o; cd.sensor_width = 36; cd.clip_start = .001; cd.clip_end = 1000; cd.dof.use_dof = True; o.rotation_mode = 'QUATERNION'
        d = None; p = P(file) if file else P("core", "cams", S.id + ".json")
        try:
            if os.path.exists(p): d = json.load(open(p, encoding="utf-8"))
            elif isinstance(S.info.get("cam"), dict) and S.info["cam"].get("keys"): d = S.info["cam"]
            if d and "f" in d:                                        # CAM's baked format
                m = S._lib.get("cam") or load_py(P("core", "cam.py"), "cam"); S._lib["cam"] = m; bpy.data.objects.remove(o); S.cam = m.apply(S.id, S.scene); S.shutter = S.scene.render.motion_blur_shutter; return S.cam
            if d: S._cam_keys(o, d); return o
        except Exception as e:
            S.warn(f"camera file bad: {e!r}"); cd = bpy.data.cameras.new("CAM_" + S.id); cd.clip_start = .001; cd.dof.use_dof = True
            o = bpy.data.objects.new("CAM_" + S.id, cd); S.scene.collection.objects.link(o); o.rotation_mode = 'QUATERNION'; S.scene.camera = S.cam = o
        S.warn("no camera file, using stand-in view"); l, t, lens, fs = STANDIN.get(S.id, STANDIN["S08"])
        S._cam_keys(o, {"keys": [dict(f=1, loc=l, target=t, lens=lens, fstop=fs)]}); return o
    def _cam_keys(S, o, d):
        cd = o.data; cd.sensor_width = d.get("sensor", 36); cd.dof.aperture_blades = d.get("blades", 0); cd.dof.aperture_ratio = d.get("anamorphic", 1.0)
        cur = {}; prev = None; rows = {k: [] for k in ("loc", "quat", "lens", "fstop", "focus", "sx", "sy")}
        for k in sorted(d["keys"], key=lambda k: k["f"]):
            if "quat" in k: cur.pop("target", None)
            if "target" in k: cur.pop("quat", None)
            if "focus" in k: cur.pop("focus_at", None)
            if "focus_at" in k: cur.pop("focus", None)
            cur.update(k); loc = Vector(cur["loc"]); f = cur["f"]
            if "quat" in cur: q = Quaternion(cur["quat"])
            else: q = (Vector(cur["target"]) - loc).to_track_quat('-Z', 'Y') @ Quaternion((0, 0, 1), math.radians(cur.get("roll", 0)))
            if prev and prev.dot(q) < 0: q = -q
            prev = q; fwd = q @ Vector((0, 0, -1))
            foc = cur.get("focus") or max(.01, ((Vector(cur.get("focus_at") or cur.get("target") or loc + fwd * 3)) - loc).dot(fwd))
            sh = cur.get("shift", (0, 0))
            for nm, v in (("loc", loc), ("quat", q), ("lens", cur.get("lens", 50)), ("fstop", cur.get("fstop", 2.8)), ("focus", foc), ("sx", sh[0]), ("sy", sh[1])): rows[nm].append((f, v))
        for idb, path, nm in ((o, "location", "loc"), (o, "rotation_quaternion", "quat"), (cd, "lens", "lens"), (cd, "dof.aperture_fstop", "fstop"), (cd, "dof.focus_distance", "focus"), (cd, "shift_x", "sx"), (cd, "shift_y", "sy")):
            r = rows[nm]
            if all(v == r[0][1] for _, v in r): r = r[:1]
            S.key(idb, path, dict(r))
    # ---- stand-ins
    def _px(S, who, pose): return {"STANCE": (-1.9, 1.9), "CLASH": (-.8, .8), "AFTER": (1.7, -1.7)}.get(pose, (-1.9, 1.9))[who == "B"]
    def _sword(S, nm, c):
        st = S.mat("FB_steel", (.6, .62, .65), .12, 1); dk = S.mat("FB_dark", (.03, .03, .035), .5)
        return [S.box(nm + "_blade", (-.0035, -.016, .005), (.0035, .016, .71), st, c), S.box(nm + "_tsuba", (-.036, -.036, -.004), (.036, .036, .004), dk, c), S.box(nm + "_grip", (-.014, -.018, -.26), (.014, .018, -.004), dk, c)]
    def _fb_samurai(S, who, pose, nm):
        c = append_collection("publish/BODY.blend", "BODY"); c.name = nm; m = S.mat("FB_" + who, (.05, .05, .055) if who == "A" else (.22, .03, .02), .35)
        for o in c.all_objects:
            if o.type == 'MESH': o.data.materials.clear(); o.data.materials.append(m)
            if o.type == 'ARMATURE': o.hide_render = True
        f = 1 if who == "A" else -1
        if pose == "AFTER": f = 1 if who == "A" else -1
        x = S._px(who, pose); S.place(c, (x, 0, 0), (0, 0, math.pi / 2 * f))
        sc = coll(nm + "_SWORD", c); S._sword(nm, sc)
        if pose == "CLASH": hilt = Vector((x + f * .42, 0, 1.22)); tip = Vector((-f * .18, 0, 1.85)) if f > 0 else Vector((.18, 0, 1.85))
        elif pose == "AFTER": hilt = Vector((x + f * .45, 0, 1.0)); tip = hilt + Vector((f * .9, 0, -.15))
        elif who == "A": hilt = Vector((x + .25, -.2, .98)); tip = hilt + Vector((-.9, -.1, -.25))
        else: hilt = Vector((x - .3, 0, 1.5)); tip = hilt + Vector((.25, 0, .9))
        S.place(sc, hilt, (tip - hilt).to_track_quat('Z', 'Y')); return c
    def _fb_court(S):
        c = coll("FB_COURT"); st = S.mat("FB_water", (.012, .014, .016), .06); wd = S.mat("FB_wood", (.05, .03, .02), .5); la = S.mat("FB_lantern", (1, .42, .12), .5, 0, 14)
        S.mesh("FB_ground", [(-40, -40, 0), (40, -40, 0), (40, 40, 0), (-40, 40, 0)], [(0, 1, 2, 3)], st, c)
        for x in (-4, -1.6, 1.6, 4): S.box("FB_post", (x - .2, 17.8, 0), (x + .2, 18.2, 4.5), wd, c)
        S.box("FB_roof", (-6, 16.4, 4.5), (6, 19.6, 5.1), wd, c); S.box("FB_roof2", (-4.5, 17, 5.1), (4.5, 19, 6.2), wd, c)
        for x in (-2.8, 0, 2.8): S.box("FB_lamp", (x - .22, 17.2, 3.0), (x + .22, 17.6, 3.7), la, c)
        for x in (-7, 7): S.box("FB_stone", (x - .3, 9.7, 0), (x + .3, 10.3, 1.5), wd, c); S.box("FB_lamp", (x - .2, 9.8, 1.5), (x + .2, 10.2, 1.85), la, c)
        return c
    def _fb_backdrop(S):
        c = coll("FB_BACKDROP"); m = S.mat("FB_tree", (.006, .009, .010), .9); r = random.Random(4)
        for i in range(90):
            a = i / 90 * math.tau; d = r.uniform(26, 38); h = r.uniform(12, 20); x, y = d * math.cos(a), d * math.sin(a) + 4; w = r.uniform(1.6, 3)
            S.mesh("FB_tree", [(x - w, y - w, 0), (x + w, y - w, 0), (x + w, y + w, 0), (x - w, y + w, 0), (x, y, h)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], m, c)
        return c
    def _fb_look(S):
        s = S.scene; w = bpy.data.worlds.new("FB_W"); s.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
        bg.inputs[0].default_value = (.010, .017, .03, 1); bg.inputs[1].default_value = 1
        area("FB_BACK", (4, 15, 11), (0, 0, 1), 5, 9000, (.60, .76, 1)); area("FB_RIM", (-9, 7, 5), (0, 0, 1), 3, 1800, (.55, .72, 1))
        area("FB_WARM", (6, 4, 2.2), (0, 0, 1.2), 1, 260, (1, .5, .18)); area("FB_FILL", (-3, -9, 5), (0, 0, 1), 6, 260, (.6, .75, 1))
    def _fb_rain(S, **k):
        r = random.Random(7); v = []; f = []; fall = 8.0 / 24 / max(1, S.slow); L = .012 + .10 / max(1, S.slow); top = 7 + fall * (S.n + 4)
        for i in range(9000):
            x, y, z = r.uniform(-9, 9), r.uniform(-5, 14), r.uniform(0, top); w = .0012; b = len(v)
            v += [(x - w, y, z), (x + w, y, z), (x + w, y, z + L), (x - w, y, z + L), (x, y - w, z), (x, y + w, z), (x, y + w, z + L), (x, y - w, z + L)]; f += [(b, b + 1, b + 2, b + 3), (b + 4, b + 5, b + 6, b + 7)]
        o = S.mesh("FB_rain", v, f, S.mat("FB_drop", (.7, .8, 1), .1, 0, .25)); S.key(o, "location", {0: (0, 0, 0), S.n + 2: (0, 0, -fall * (S.n + 2))}); return o

# ---------------------------------------------------------------- LOD: merge vertices closer than about a pixel (or a part of the focus blur) as seen by this shot's camera
def weld_map(co, g, tag):
    """Vertices in the same grid cell (size g per vertex) with the same tag -> cluster index, sizes, mean positions. 64-bit mixed hash, no overflow games."""
    import numpy as np
    q = np.floor(co.astype(np.float64) / g[:, None]).astype(np.int64).view(np.uint64); h = np.zeros(len(co), np.uint64)
    with np.errstate(over='ignore'):
        for v in (q[:, 0], q[:, 1], q[:, 2], tag.astype(np.int64).view(np.uint64)):
            h = (h ^ v) + np.uint64(0x9E3779B97F4A7C15); h = (h ^ (h >> np.uint64(30))) * np.uint64(0xBF58476D1CE4E5B9); h = (h ^ (h >> np.uint64(27))) * np.uint64(0x94D049BB133111EB); h ^= h >> np.uint64(31)
    _, inv, cnt = np.unique(h, return_inverse=True, return_counts=True)
    return inv, cnt, np.stack([np.bincount(inv, co[:, i].astype(np.float64)) / cnt for i in range(3)], 1).astype(np.float32)
def slim(S, k=1.0, px=W, out=6.0, least=20000):
    """k = cell size in pixels, px = picture width, out = extra coarseness outside the frame. obj['nolod']=1 keeps an object untouched."""
    import numpy as np
    s = S.scene; t0 = time.time(); cam = s.camera; now = s.frame_current; views = []
    for f in sorted({1, S.n} | {round(1 + (S.n - 1) * i / 6) for i in range(7)}):
        s.frame_set(f); cd = cam.data; views.append((np.array(cam.matrix_world.inverted()), cd.lens, cd.dof.focus_distance if cd.dof.use_dof else 0, cd.dof.aperture_fstop))
    s.frame_set(max(1, S.n // 2)); users = {}
    for o in s.objects:
        if o.type == 'MESH' and not o.hide_render and len(o.data.polygons) > least and not o.data.shape_keys: users.setdefault(o.data.name, []).append(o)
    ng = bpy.data.node_groups.get("ASM_weld")
    if not ng:
        ng = bpy.data.node_groups.new("ASM_weld", 'GeometryNodeTree'); ng.interface.new_socket("Geometry", in_out='INPUT', socket_type='NodeSocketGeometry'); ng.interface.new_socket("Geometry", in_out='OUTPUT', socket_type='NodeSocketGeometry')
        i, m, o = ng.nodes.new("NodeGroupInput"), ng.nodes.new("GeometryNodeMergeByDistance"), ng.nodes.new("NodeGroupOutput"); m.inputs["Distance"].default_value = 1e-7; ng.links.new(i.outputs[0], m.inputs["Geometry"]); ng.links.new(m.outputs[0], o.inputs[0])
    a = b = 0; rep = []
    for name, obs in users.items():
        me = bpy.data.meshes[name]; n = len(me.vertices); a += len(me.polygons)
        if any(o.get("nolod") for o in obs) or any(m.type in ('NODES', 'MESH_CACHE', 'SUBSURF', 'DISPLACE') for o in obs for m in o.modifiers): b += len(me.polygons); continue
        co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); cell = np.full(n, 1e9, np.float32)
        for o in obs:
            M = np.array(o.matrix_world); sc = max(1e-9, abs(np.linalg.det(M[:3, :3])) ** (1 / 3)); arm = any(m.type == 'ARMATURE' for m in o.modifiers)
            wc = co
            if arm:                                         # posed position decides the distance: use the evaluated mesh when it matches
                ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
                if len(ev.vertices) == n: wc = np.empty(n * 3, np.float32); ev.vertices.foreach_get("co", wc); wc = wc.reshape(-1, 3)
            for V, lens, foc, fs in views:
                m = V @ M; c = wc @ m[:3, :3].T.astype(np.float32) + m[:3, 3].astype(np.float32); d = np.maximum(np.linalg.norm(c, axis=1), .02); z = -c[:, 2]; tx = 18 / lens * 1.12
                inside = (z > 0) & (np.abs(c[:, 0]) < z * tx + .05) & (np.abs(c[:, 1]) < z * tx * .5625 + .05)
                e = d * 36 / lens / px * k
                if foc: e = np.maximum(e, .12 * k * (lens / 1000 / fs) * np.abs(d - foc) / foc)
                cell = np.minimum(cell, np.where(inside, e, e * out) / sc)
        lv = np.clip(np.floor(np.log2(np.maximum(cell, 1e-6) / 1e-6)), 0, 24); g = 1e-6 * 2 ** lv
        nr = np.empty(n * 3, np.float32); me.vertex_normals.foreach_get("vector", nr); nr = nr.reshape(-1, 3); side = (nr > 0).astype(np.int64) @ np.array([1, 2, 4])
        inv, cnt, mean = weld_map(co, g, side + 8 * lv.astype(np.int64))
        if len(cnt) > .8 * n: b += len(me.polygons); continue   # nothing to win
        pos = mean[inv]; far = np.abs(pos - co).max(1) > g * 1.001; pos[far] = co[far]      # nobody may leave its own cell
        c2 = me.copy(); c2.vertices.foreach_set("co", pos.ravel()); tmp = bpy.data.objects.new("ASM_tmp", c2); s.collection.objects.link(tmp)
        for vg in obs[0].vertex_groups: tmp.vertex_groups.new(name=vg.name)
        tmp.modifiers.new("w", 'NODES').node_group = ng; dg = bpy.context.evaluated_depsgraph_get(); new = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); new.name = name + "_lod"
        for o in obs: o.data = new
        bpy.data.objects.remove(tmp); bpy.data.meshes.remove(c2); b += len(new.polygons); rep.append((len(me.polygons), len(new.polygons), name))
        if not me.users: bpy.data.meshes.remove(me)
    s.frame_set(now); print(f"LOD {S.id}: {a/1e6:.1f} M -> {b/1e6:.1f} M faces in {time.time()-t0:.1f}s; " + ", ".join(f"{x[2]} {x[0]//1000}k>{x[1]//1000}k" for x in sorted(rep, reverse=True)[:6]), flush=True)

# ---------------------------------------------------------------- render settings (ASM owns these numbers)
def settings(S, spp=32, scale=.5, blur=True, dof=True, final=False):
    s = S.scene; gpu(s); r = s.render; c = s.cycles; r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, max(1, round(scale * 100)); r.fps = 24
    c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .01 if final else .03; c.adaptive_min_samples = min(16, spp)
    c.use_light_tree = True; c.use_denoising = True; c.denoiser = 'OPTIX'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'ACCURATE'
    b = dict(max_bounces=10, diffuse_bounces=2, glossy_bounces=4, transmission_bounces=8, transparent_max_bounces=16, volume_bounces=0); b.update(S.opt.get("bounces", {}) if isinstance(S.opt.get("bounces"), dict) else {})
    for k, v in b.items(): setattr(c, k, v)
    c.sample_clamp_direct = 0; c.sample_clamp_indirect = 4; c.blur_glossy = .5; c.caustics_reflective = c.caustics_refractive = False
    c.use_animated_seed = True; c.seed = 11; r.use_persistent_data = True; r.use_motion_blur = blur; r.motion_blur_shutter = S.shutter; r.motion_blur_position = 'CENTER'
    if not dof and s.camera: s.camera.data.dof.use_dof = False
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    r.use_compositing = False; r.use_sequencer = False
    vl = s.view_layers[0]; vl.use_pass_z = True; vl.use_pass_mist = True
def fmt(s, kind):
    im = s.render.image_settings
    if kind == "png": im.media_type = 'IMAGE'; im.file_format = 'PNG'; im.color_mode = 'RGB'; im.color_depth = '8'
    else: im.media_type = 'MULTI_LAYER_IMAGE'; im.file_format = 'OPEN_EXR_MULTILAYER'; im.color_depth = '16'; im.exr_codec = 'ZIP'

class Stats:
    peak = 0
    def sample(S):
        """Dedicated VRAM of this process, from the Windows GPU counters (scene stays on the GPU between frames)."""
        try:
            o = subprocess.run(["typeperf", "-sc", "1", rf"\GPU Process Memory(pid_{os.getpid()}_*)\Dedicated Usage"], capture_output=True, text=True, timeout=20).stdout
            v = [float(x) for x in re.findall(r'"([\d.]+)"', o.splitlines()[2])]; S.peak = max(S.peak, sum(v) / 2**30)
        except Exception: pass
    @staticmethod
    def ram(commit=0):
        class C(ctypes.Structure): _fields_ = [("cb", ctypes.c_ulong), ("pf", ctypes.c_ulong)] + [(n, ctypes.c_size_t) for n in "pws ws a b c d pu ppu".split()]
        k = ctypes.windll.kernel32; k.GetCurrentProcess.restype = ctypes.c_void_p; m = C(); m.cb = ctypes.sizeof(m); k.K32GetProcessMemoryInfo(ctypes.c_void_p(k.GetCurrentProcess()), ctypes.byref(m), m.cb); return (m.ppu if commit else m.pws) / 2**30
    @staticmethod
    def gpu_used():
        try: return float(subprocess.run(["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader,nounits"], capture_output=True, text=True, timeout=10).stdout.split()[0]) / 1024
        except Exception: return 0
def scene_cost(s):
    dg = bpy.context.evaluated_depsgraph_get(); n = {}; tot = inst = 0; meshes = {}
    for i in dg.object_instances:
        o = i.object
        if o.type != 'MESH' or not i.show_self: continue
        inst += 1; k = o.original.name; t = meshes.get(k)
        if t is None: t = meshes[k] = len(o.data.polygons)
        n[k] = n.get(k, 0) + 1; tot += t
    big = sorted(meshes.items(), key=lambda x: -x[1])[:10]
    print(f"COST instances {inst}, unique polys {sum(meshes.values())/1e6:.2f} M, instanced polys {tot/1e6:.1f} M, lights {sum(o.type=='LIGHT' for o in s.objects)}")
    print("COST biggest: " + ", ".join(f"{k} {v/1e3:.0f}k x{n[k]}" for k, v in big))
    im = [(i.size[0] * i.size[1] * 4 * (4 if i.is_float else 1) / 2**20, i.name, tuple(i.size)) for i in bpy.data.images if i.users and i.size[0]]
    print(f"COST images {len(im)}, ~{sum(x[0] for x in im)/1024:.2f} GB: " + ", ".join(f"{a[1]} {a[2][0]}px" for a in sorted(im, reverse=True)[:8]))

_SLOT = []
def gpu_slot():
    """tools/q.py starts shot.py in a 'scene' slot; the GPU slot is taken only when there is something to render."""
    if _SLOT or os.environ.get("Q_KIND") != "scene": return
    sys.path.insert(0, P("tools")); import qlock
    t = time.time(); _SLOT.append(qlock.acquire("gpu", prio=bool(os.environ.get("Q_PRIO")), expect=qlock.EXPECT["render"], t0=float(os.environ.get("Q_T0", 0)) or None)); print(f"GPU slot after {time.time()-t:.0f}s", flush=True)
def commit_now():
    class C(ctypes.Structure): _fields_ = [("cb", ctypes.c_ulong), ("pf", ctypes.c_ulong)] + [(n, ctypes.c_size_t) for n in "pws ws a b c d pu ppu".split()]
    k = ctypes.windll.kernel32; k.GetCurrentProcess.restype = ctypes.c_void_p; m = C(); m.cb = ctypes.sizeof(m); k.K32GetProcessMemoryInfo(ctypes.c_void_p(k.GetCurrentProcess()), ctypes.byref(m), m.cb); return m.pu / 2**30
def profile(S, frame, scale=.35, spp=16, only=None):
    """What costs time and memory: one render without each ingredient (fixed samples, no denoise). sync = everything before the first sample."""
    import threading
    s = S.scene; c = s.cycles; settings(S, spp, scale); c.use_adaptive_sampling = False; c.use_denoising = False; s.render.use_persistent_data = False; s.frame_set(frame); t0 = time.time(); rows = []
    if S.opt.get("cpu"): c.device = 'CPU'; c.samples = 1; s.render.resolution_percentage = 3          # memory only: runs in a cpu slot
    def go(name):
        pk = [0]; stop = threading.Event()
        def watch():
            while not stop.wait(.05): pk[0] = max(pk[0], commit_now())
        th = threading.Thread(target=watch); th.start(); t = time.perf_counter(); bpy.ops.render.render(write_still=False); t = time.perf_counter() - t; stop.set(); th.join(); rows.append((name, t, pk[0])); print(f"PROFILE   {name:34s} {t:6.1f}s  peak commit {pk[0]:5.1f} GB", flush=True)
    def without(name, o, k, v):
        if time.time() - t0 > S.opt.get('budget', 100): return
        old = getattr(o, k); setattr(o, k, v); go(name); setattr(o, k, old)
    print(f"PROFILE {S.id} frame {frame}, scale {scale}, {spp} spp; before rendering {commit_now():.1f} GB", flush=True); go("everything")
    vol = [o for o in s.objects if o.type == 'MESH' and not o.hide_render and any(m and m.node_tree and any('VOLUME' in n.type for n in m.node_tree.nodes) for m in [sl.material for sl in o.material_slots])]
    if vol:
        for o in vol: o.hide_render = True
        go(f"no volumes: {', '.join(o.name for o in vol)[:40]}")
        for o in vol: o.hide_render = False
    without("grey material on everything", s.view_layers[0], "material_override", S.mat("CLAY", (.2, .2, .2), .4)); without("max bounces 4", c, "max_bounces", 4); without("transparent bounces 4", c, "transparent_max_bounces", 4)
    without("no motion blur", s.render, "use_motion_blur", False); go("everything again")
    for ch in sorted(s.collection.children, key=lambda ch: -sum(len(o.data.polygons) for o in ch.all_objects if o.type == 'MESH')):
        if any(o.type != 'LIGHT' for o in ch.all_objects) and not ch.hide_render: without("without " + ch.name, ch, "hide_render", True)
    without("1 sample (= sync only)", c, "samples", 1); go("everything, last")

def build(sid, opt=None):
    reset(); bpy.context.preferences.edit.use_global_undo = False; S = Shot(sid, opt); t = time.time()
    p = P("shots", sid + ".py")
    if not os.path.exists(p): raise SystemExit(f"no {p}")
    load_py(p, "shot_" + sid).build(S)
    if S.scene.camera is None: S.warn("shot has no camera"); S.camera()
    print(f"BUILD {sid} {time.time()-t:.1f}s", flush=True); return S
def save_scene(S, name=None):
    """Self-contained: no links to publish/ (parts get republished), everything packed, final settings on."""
    t0 = time.time()
    for _ in range(4):
        linked = [i for i in bpy.data.user_map() if i.library]
        if not linked: break
        for i in linked:
            try: i.make_local()
            except Exception: pass
    linked = [i.name for i in bpy.data.user_map() if i.library]
    if linked: raise RuntimeError(f"still linked, not saving: {linked[:8]}")
    for l in list(bpy.data.libraries): bpy.data.libraries.remove(l)
    bpy.data.orphans_purge(do_recursive=True)
    for im in bpy.data.images:
        if im.source == 'FILE' and im.users and not im.packed_file:
            try: im.pack()
            except Exception as e: S.warn(f"cannot pack {im.name}: {e}")
    ext = [(m, "filepath") for o in bpy.data.objects for m in o.modifiers if m.type == 'MESH_CACHE'] + [(x, "filepath") for x in list(bpy.data.cache_files) + list(bpy.data.volumes)]
    for h, a in ext:                                        # baked caches cannot be packed: keep a content-named copy that nobody rewrites
        src = bpy.path.abspath(getattr(h, a))
        if not os.path.exists(src): S.warn(f"cache file missing: {src}"); continue
        d = P("render", "cache", hashlib.md5(open(src, "rb").read()).hexdigest()[:16] + os.path.splitext(src)[1]); os.makedirs(os.path.dirname(d), exist_ok=True)
        if not os.path.exists(d): shutil.copyfile(src, d + ".tmp"); os.replace(d + ".tmp", d)
        setattr(h, a, d)
    out = P("render", "scenes", (name or S.id) + ".blend"); tmp = out[:-6] + f"_tmp{os.getpid()}.blend"; os.makedirs(os.path.dirname(out), exist_ok=True)
    S.scene["shot"] = S.id; S.scene["frames"] = S.n; S.scene["warnings"] = json.dumps(WARNINGS)
    bpy.ops.wm.save_as_mainfile(filepath=tmp, compress=True, copy=True); os.replace(tmp, out); print(f"SAVED {out} ({os.path.getsize(out)/2**20:.0f} MB, {time.time()-t0:.0f}s)")
def sheet_and_mp4(files, base, fps, numbers):
    lst = base + ".txt"; open(lst, "w").write("".join(f"file '{f.replace(chr(92), '/')}'\nduration {1/fps:.5f}\n" for f in files)); run = lambda a: subprocess.run([FFMPEG, "-y", "-loglevel", "error"] + a)
    run(["-f", "concat", "-safe", "0", "-i", lst, "-vf", f"fps={fps:.4f},scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", base + ".mp4"])
    cols = 4 if len(files) > 6 else 3; k = max(1, math.ceil(len(files) / 24)); n = math.ceil(len(files) / k); rows = math.ceil(n / cols)
    run(["-f", "concat", "-safe", "0", "-i", lst, "-vf", f"select='not(mod(n\\,{k}))',scale=480:-1,tile={cols}x{rows}", "-fps_mode", "passthrough", "-frames:v", "1", "-update", "1", base + "_sheet.png"])
    os.remove(lst); print("MOTION", base + ".mp4"); print("SHEET", base + "_sheet.png", "frames", numbers[::k])

def main():
    import argparse
    a = argparse.ArgumentParser(); a.add_argument("shot"); a.add_argument("--frames"); a.add_argument("--range"); a.add_argument("--step", type=int, default=4)
    a.add_argument("--scale", type=float, default=.5); a.add_argument("--spp", type=int, default=32); a.add_argument("--crop"); a.add_argument("--out", default="stills/ASM"); a.add_argument("--tag", default=""); a.add_argument("--set", default=""); a.add_argument("--lod", type=float, default=0); a.add_argument("--as", dest="save_as", default="")
    for f in "grade exr save stats noblur nodof clay final profile full".split(): a.add_argument("--" + f, action="store_true")
    a = a.parse_args(args()); opt = {}
    for kv in filter(None, a.set.split(",")):
        k, _, v = kv.partition("=")
        try: opt[k] = json.loads(v)
        except Exception: opt[k] = v
    if a.save and os.environ.get("Q_KIND") == "cpu":
        try: sys.path.insert(0, P("tools")); import qlock; qlock.reserve(8)            # big for a cpu job: tell the queue
        except Exception: pass
    sid = a.shot.upper(); S = build(sid, opt); s = S.scene; settings(S, a.spp, a.scale, not a.noblur, not a.nodof, a.final)
    pick = lambda: {(k, p): getattr(o_, p) for k, o_ in (("cycles", s.cycles), ("render", s.render)) for p in ("max_bounces glossy_bounces transmission_bounces transparent_max_bounces diffuse_bounces volume_bounces sample_clamp_indirect sample_clamp_direct blur_glossy" if k == "cycles" else "use_motion_blur motion_blur_shutter").split()}
    was = pick()
    if hasattr(S, "finish"): S.finish()
    own = {k: v for k, v in pick().items() if v != was[k]}                       # render settings the owner's finish() changed: --save keeps them
    small = a.scale < .6 and not a.save and not a.final and not a.full
    if a.lod or small: slim(S, a.lod or 1.0, round(W * a.scale), 2.0 if a.save or a.final else 6.0)
    if small: s.render.use_simplify = True; s.render.simplify_subdivision_render = 6; s.cycles.texture_limit_render = '2048'
    if len((a.frames or "1").split(",")) == 1 and not a.range: s.render.use_persistent_data = False      # one frame: Blender may free its copy, less RAM
    if a.clay: s.view_layers[0].material_override = S.mat("CLAY", (.4, .4, .4), .6)
    frames = []
    if a.frames: frames = [int(x) for x in a.frames.split(",")]
    elif a.range: lo, hi = (a.range.split("-") + [None])[:2]; frames = list(range(int(lo), int(hi or S.n) + 1, a.step))
    elif not a.save: frames = [max(1, S.n // 2)]
    if a.stats or a.profile: scene_cost(s)
    if a.profile: opt.get('cpu') or gpu_slot(); return profile(S, frames[0])
    if a.save:
        keep = (s.cycles.samples, s.render.resolution_percentage); settings(S, 128, 1, final=True); [setattr(getattr(s, k), p, v) for (k, p), v in own.items()]; s["owner_settings"] = json.dumps({p: v for (k, p), v in own.items()}); fmt(s, "exr"); save_scene(S, a.save_as); settings(S, a.spp, a.scale, not a.noblur, not a.nodof, a.final)
    if a.crop:
        x0, y0, x1, y1 = map(float, a.crop.split(","))
        if max(x0, y0, x1, y1) > 1: x0, x1, y0, y1 = x0 / W, x1 / W, y0 / H, y1 / H
        r = s.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
    out = a.out if os.path.isabs(a.out) else P(a.out); os.makedirs(out, exist_ok=True); st = Stats(); base = os.path.join(out, sid + ("_" + a.tag if a.tag else "")); files = []; exrs = []; times = []
    if frames: gpu_slot()
    for f in frames:
        t = time.time(); s.frame_set(f); png = f"{base}_{f:04d}.png"
        if a.grade or a.exr:
            fmt(s, "exr"); e = f"{base}_{f:04d}.exr"; s.render.filepath = e; bpy.ops.render.render(write_still=True); exrs.append(e)
        else: fmt(s, "png"); s.render.filepath = png; bpy.ops.render.render(write_still=True)
        files.append(png); times.append(time.time() - t)
        if not a.grade: print(f"STILL {exrs[-1] if a.exr else png}  {times[-1]:.1f}s", flush=True)
    if a.grade and exrs:
        rc = subprocess.run([PY, P("post", "grade.py"), "--shot", sid, "--frames", ",".join(map(str, frames)), "--in", *exrs, "--out", *files]).returncode if os.path.exists(P("post", "grade.py")) else 1
        if rc: S.warn("post/grade.py missing or failed: only EXR written")
        else:
            for p in files: print("STILL graded", p)
            if not a.exr: [os.remove(e) for e in exrs]
    if a.range and len(files) > 1 and os.path.exists(files[0]): sheet_and_mp4(files, base + "_motion", 24 / a.step, frames)
    if a.stats: st.sample()
    if a.stats and times: print(f"STATS {sid} first frame {times[0]:.1f}s, next {sum(times[1:])/max(1,len(times)-1):.1f}s per frame (scale {a.scale}, {a.spp} spp) | VRAM of this scene {st.peak:.1f} GB, whole GPU in use {st.gpu_used():.1f} GB, RAM peak {st.ram():.1f} GB, commit peak {st.ram(1):.1f} GB")
    if WARNINGS: print("WARNINGS:\n  " + "\n  ".join(dict.fromkeys(WARNINGS)))
if __name__ == "__main__":
    try: main()
    except SystemExit: raise
    except BaseException: traceback.print_exc(); sys.stdout.flush(); os._exit(1)
