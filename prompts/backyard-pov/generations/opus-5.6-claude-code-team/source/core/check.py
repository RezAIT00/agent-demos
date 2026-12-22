"""Validates one publish file fast (no GPU). ASM owns this file. Run it BEFORE you publish and whenever something looks odd.
  python tools/q.py cpu -- blender -b -Y --factory-startup --python core/check.py -- LAWN                        checks publish/LAWN.blend
  python tools/q.py cpu -- blender -b -Y --factory-startup --python core/check.py -- LAWN work/LAWN/test.blend   checks an unpublished file
  add --frames 1,600,1200 to choose which frames are evaluated.   Report also goes to board/check/<AREA>.txt
FAIL = breaks the film, fix before publishing.  WARN = look at it, fix it or know why.  It links the file exactly like core/assemble.py and evaluates it as a real render would."""
import bpy, sys, os, struct, time, json, math, collections
if sys.platform == "win32":
    import ctypes; ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "core")); import layout as L
INF = 900.0
# where each area may have geometry: x0,x1,y0,y1,z0,z1 (generous)
WHERE = dict(SHELL=(-4.2, 5.0, -9.5, .4, -.6, 3.2), EXTERIOR=(-9, 11, -14, 6, -1.5, 8), DOOR=(-1.3, 1.7, -1.5, .6, -.35, 2.5), LIVING=(-3.7, 4.5, -5.8, .1, -.1, 2.6), KITCHEN=(-.5, 4.5, -5.8, .1, -.1, 2.6),
    PROPS=(-4, 5, -9, 5, -.3, 2.6), LAWN=(-8.6, 8.6, -8.3, 17.6, -1.2, .7), TREES=(-14, 14, -2, 28, -1.5, 14), PLANTS=(-10, 10, -.6, 19, -1, 8), YARD=(-10, 10, -.6, 20, -1.2, 5),
    HORIZON=(-3000, 3000, -3000, 3000, -60, 300), LIGHT=(-INF, INF, -INF, INF, -INF, INF), BODY=(-4, 3, -6, 10, -.5, 2.6), LIFE=(-300, 300, -60, 1500, -2, 1500))
BUDGET = dict(  # unique triangles (M), instances (k), texture MB (as loaded without the tx cache)
    SHELL=(1.5, 5, 700), EXTERIOR=(1.5, 20, 700), DOOR=(1, 1, 300), LIVING=(3, 5, 900), KITCHEN=(3, 10, 900), PROPS=(3, 20, 700), LAWN=(4, 1500, 500), TREES=(5, 900, 400), PLANTS=(5, 500, 700),
    YARD=(3, 50, 800), HORIZON=(4, 300, 700), LIGHT=(.1, 1, 600), BODY=(2, 1, 900), LIFE=(.5, 30, 100))

def img_size(path):
    """(w, h, channels, bytes per channel) from the file header, None if unknown"""
    try:
        with open(path, "rb") as f: b = f.read(65536)
        if b[:8] == b"\x89PNG\r\n\x1a\n":
            w, h, d, c = struct.unpack(">IIBB", b[16:26]); return w, h, 1 if c in (0,) else 4, 2 if d == 16 else 1
        if b[:2] == b"\xff\xd8":
            with open(path, "rb") as f: b = f.read()
            i = 2
            while i < len(b) - 9:
                if b[i] != 0xFF: i += 1; continue
                m = b[i + 1]
                if m == 0xFF: i += 1; continue
                if 0xC0 <= m <= 0xCF and m not in (0xC4, 0xC8, 0xCC): h, w, n = struct.unpack(">HHB", b[i + 5:i + 10]); return w, h, 1 if n == 1 else 4, 1
                i += 2 if 0xD0 <= m <= 0xD9 else 2 + struct.unpack(">H", b[i + 2:i + 4])[0]
        if b[:4] == b"\x76\x2f\x31\x01":
            i = b.index(b"dataWindow\0box2i\0") + 17 + 4; x0, y0, x1, y1 = struct.unpack("<4i", b[i:i + 16])
            c = b.index(b"channels\0chlist\0"); s = b[c:c + 400]; n = 1 if b"\0Y\0" in s and b"\0R\0" not in s and b"R\0" not in s[20:30] else 4
            return x1 - x0 + 1, y1 - y0 + 1, n, 2
        if b[:3] == b"#?R":
            for line in b[:4000].split(b"\n"):
                if line.startswith(b"-Y"): p = line.split(); return int(p[3]), int(p[1]), 4, 2
    except Exception: pass
    return None

class Report:
    def __init__(s): s.f, s.w, s.i = [], [], []
    def fail(s, t): s.f.append(t)
    def warn(s, t): s.w.append(t)
    def info(s, t): s.i.append(t)
def short(names, n=5):
    names = list(names); return ", ".join(names[:n]) + (f" ... ({len(names)} in all)" if len(names) > n else "")

def sane_file(p):
    if not os.path.exists(p): return "file does not exist"
    with open(p, "rb") as f: h = f.read(12)
    if os.path.getsize(p) < 200: return "file is empty or cut off"
    if h[:7] != b"BLENDER" and h[:4] not in (b"\x28\xb5\x2f\xfd",) and not h[:4].endswith(b"\x2a\x4d\x18") and h[:2] != b"\x1f\x8b": return "not a .blend file"
    return None

def trees(id_):
    """all node trees reachable from an ID, groups included"""
    out, todo = [], [t for t in (getattr(id_, "node_tree", None),) if t]
    while todo:
        t = todo.pop()
        if t in out: continue
        out.append(t); todo += [n.node_tree for n in t.nodes if getattr(n, "node_tree", None)]
    return out

def static_checks(area, r):
    """looks at the datablocks that linking the collection brought in"""
    lib = lambda x: getattr(x, "library", None) is not None
    obs = [o for o in bpy.data.objects if lib(o)]
    cams = [o.name for o in obs if o.type == "CAMERA"]; lights = [o for o in obs if o.type == "LIGHT"]
    if cams: r.warn(f"camera in the collection: {short(cams)}. Remove it, only ASM/CAMERA have cameras")
    if lights and area != "LIGHT":
        big = [o.name for o in lights if o.data.type == "SUN"]
        if big: r.fail(f"SUN light outside LIGHT: {short(big)}")
        r.warn("lights: " + short(f"{o.name} ({o.data.type} {o.data.energy:.0f} W)" for o in lights) + ". Fine only for small practicals agreed with LIGHT")
    bad = collections.Counter()
    for kind in ("objects", "meshes", "materials", "images", "node_groups", "curves", "hair_curves"):
        for x in getattr(bpy.data, kind):
            if lib(x) and not x.name.startswith(area) and not (kind == "images" and x.source in ("VIEWER", "GENERATED")): bad[kind] += 1
    if bad: r.info("names without the " + area + "_ prefix: " + ", ".join(f"{v} {k}" for k, v in bad.items()))
    if len(bpy.data.libraries) > 1: r.warn("links to other .blend files: " + short(x.filepath for x in bpy.data.libraries[1:]) + ". Make them local before publishing")
    # images
    mem, big, miss, n = 0, [], [], 0
    for im in bpy.data.images:
        if not lib(im) or im.source in ("VIEWER", "GENERATED") or im.users == 0: continue
        n += 1; p = bpy.path.abspath(im.filepath, library=im.library)
        if im.packed_file: r.warn(f"image packed inside the .blend: {im.name}. Keep it in assets/ with a relative path"); s = tuple(im.size) + (4, 1)
        else:
            p = os.path.normpath(p); udim = im.source == "TILED"
            if udim: p = p.replace("<UDIM>", "1001")
            if not os.path.isfile(p): miss.append(f"{im.name} -> {im.filepath}"); continue
            if not os.path.normcase(p).startswith(os.path.normcase(ROOT)): r.fail(f"image outside the project: {im.name} -> {p}")
            elif not im.filepath.startswith("//"): r.warn(f"absolute image path: {im.name}. Use bpy.path.relpath or save with relative_remap")
            s = img_size(p) or tuple(im.size) + (4, 1)
        mb = s[0] * s[1] * s[2] * s[3] / 2**20 ; mem += mb; big.append((mb, f"{im.name} {s[0]}x{s[1]}" + (" 16bit" if s[3] > 1 else "")))
    if miss: r.fail("MISSING TEXTURES (render pink): " + short(miss, 8))
    big.sort(reverse=True); b = BUDGET.get(area, (3, 100, 800))
    (r.warn if mem > b[2] else r.info)(f"textures: {n} images, {mem:.0f} MB uncompressed (target {b[2]} MB). Largest: " + short((x[1] + f" {x[0]:.0f}MB" for x in big), 4))
    # materials
    vol, slow, osl, emis, alpha, sg, disp, noimg = [], [], [], [], [], set(), [], []
    for m in bpy.data.materials:
        if not lib(m) or not m.users: continue
        for t in trees(m):
            for nd in t.nodes:
                k = nd.bl_idname
                if k == "ShaderNodeScript": osl.append(m.name)
                if k in ("ShaderNodeAmbientOcclusion", "ShaderNodeBevel"): slow.append(f"{m.name} ({nd.bl_label})")
                if k in ("ShaderNodeVolumePrincipled", "ShaderNodeVolumeScatter", "ShaderNodeVolumeAbsorption") and any(o.is_linked for o in nd.outputs): vol.append(m.name)
                if k == "ShaderNodeEmission" and any(o.is_linked for o in nd.outputs): emis.append(m.name)
                if k == "ShaderNodeBsdfPrincipled":
                    e = nd.inputs.get("Emission Strength")
                    if e and (e.is_linked or e.default_value > 0) and (nd.inputs["Emission Color"].is_linked or max(nd.inputs["Emission Color"].default_value[:3]) > 0): emis.append(m.name)
                    if nd.inputs["Alpha"].is_linked or nd.inputs["Alpha"].default_value < 1: alpha.append(m.name)
                if k == "ShaderNodeBsdfTransparent" and any(o.is_linked for o in nd.outputs): alpha.append(m.name)
                if k == "ShaderNodeTexImage":
                    if nd.image is None: noimg.append(m.name)
                    elif nd.image.colorspace_settings.name.lower().startswith("srgb"):
                        for o in nd.outputs:
                            for l in o.links:
                                if l.to_node.bl_idname in ("ShaderNodeNormalMap", "ShaderNodeBump", "ShaderNodeDisplacement") or (l.to_node.bl_idname == "ShaderNodeBsdfPrincipled" and l.to_socket.name in ("Roughness", "Metallic", "Normal")): sg.add(nd.image.name)
        if m.displacement_method != "BUMP" and any(n.bl_idname == "ShaderNodeOutputMaterial" and n.inputs["Displacement"].is_linked for t in trees(m) for n in t.nodes): disp.append(m.name)
    if osl: r.fail(f"OSL script nodes (do not run on the GPU here): {short(set(osl))}")
    if sg: r.warn(f"data map read as sRGB, must be Non-Color: {short(sorted(sg))}")
    if noimg: r.fail(f"image node with no image: {short(set(noimg))}")
    if vol: r.warn(f"volume shaders are slow and noisy: {short(set(vol))}. Agree with ASM")
    if slow: r.warn(f"AO / Bevel shader nodes trace extra rays on every hit: {short(set(slow))}. Bake it or use real geometry")
    if emis and area not in ("LIGHT",):
        on = sorted({n for n in emis if any(m.name == n and lib(m) and m.cycles.emission_sampling != "NONE" for m in bpy.data.materials)}); emis = sorted(set(emis))
        if on: (r.warn if len(on) > 5 else r.info)(f"{len(on)} emissive materials are sampled as lamps: {short(on)}. If they only glow a little (haze, LEDs, screens) set material.cycles.emission_sampling = 'NONE', or every one of their triangles joins the light tree")
        if len(emis) > len(on): r.info(f"{len(emis) - len(on)} emissive materials that are not sampled as lamps, good")
    if alpha: r.info(f"materials with transparency: {short(sorted(set(alpha)), 8)}. Each layer costs a ray, keep cut-outs tight")
    if disp: r.info(f"true displacement: {short(sorted(set(disp)))}")
    # things that need scripts or live simulation
    drv = []
    for kind in ("objects", "meshes", "materials", "node_groups", "shape_keys", "lights", "curves", "armatures", "worlds", "collections"):
        for x in getattr(bpy.data, kind):
            for h in ([x] + ([x.node_tree] if getattr(x, "node_tree", None) and not isinstance(x, bpy.types.NodeTree) else [])):
                ad = getattr(h, "animation_data", None)
                if ad and lib(x): drv += [(f"{x.name}:{d.data_path}", d.driver) for d in ad.drivers]
    hard = [n for n, d in drv if d.type == "SCRIPTED" and not d.is_simple_expression]; inv = [n for n, d in drv if not d.is_valid]
    if hard: r.fail(f"drivers that need Python (files load with scripts off): {short(hard)}. Bake to keyframes")
    if inv: r.fail(f"broken drivers: {short(inv)}")
    if len(drv) - len(hard): r.info(f"{len(drv) - len(hard)} simple drivers, ok")
    sims = [f"{o.name} ({m.type})" for o in obs for m in o.modifiers if m.type in ("CLOTH", "SOFT_BODY", "FLUID", "DYNAMIC_PAINT", "OCEAN", "COLLISION") and m.type not in ("COLLISION", "OCEAN")]
    sims += [f"{o.name} (rigid body)" for o in obs if o.rigid_body]
    ps = [o.name for o in obs if o.particle_systems]
    if sims: r.fail(f"live simulation: {short(sims)}. Bake to keyframes")
    if ps: r.warn(f"old particle systems: {short(ps)}. Prefer instances made by geometry nodes or real objects")
    zones = [t.name for t in bpy.data.node_groups if any(n.bl_idname == "GeometryNodeSimulationInput" for n in t.nodes)]
    if zones: r.fail(f"simulation zone in geometry nodes: {short(zones)}. A frame rendered alone would be wrong")
    warn_n = [f"{t.name}: {n.name}" for t in bpy.data.node_groups if t.bl_idname == "GeometryNodeTree" for n in t.nodes if n.bl_idname in ("GeometryNodeRealizeInstances",)]
    if warn_n: r.info(f"Realize Instances used in {short(warn_n)}: check that it does not blow up unique triangles")
    neg = [o.name for o in obs if o.type == "MESH" and min(o.scale) < 0]
    if neg: r.info(f"negative scale: {short(neg)}")
    mats0 = [o.name for o in obs if o.type == "MESH" and o.data and len(o.data.polygons) and not o.hide_render and not any(s.material for s in o.material_slots) and not o.modifiers]
    if mats0: r.warn(f"no material: {short(mats0)}")

RES = {}
class Probe(bpy.types.RenderEngine):
    """a render engine that renders nothing: it is handed the same evaluated scene Cycles gets"""
    bl_idname = "ASM_PROBE"; bl_label = "probe"
    def render(self, dg):
        f = dg.scene_eval.frame_current; geo = {}; inst = collections.Counter(); rng = [1e9, -1e9] * 3; out = []; huge = []; tiny = []; n = 0; owner = {}; nan = []
        W = RES["where"]; pos = {}
        for i in dg.object_instances:
            ob = i.object
            if ob.type not in ("MESH", "CURVES", "CURVE", "SURFACE", "FONT", "POINTCLOUD", "VOLUME", "META") or not i.show_self: continue
            d = ob.data; k = d.as_pointer(); inst[k] += 1; n += 1
            if k not in geo:
                if ob.type == "MESH": t = len(d.loops) - 2 * len(d.polygons); kind = "tri"
                elif ob.type == "CURVES": t = len(d.points); kind = "hair"
                else:
                    try: me = ob.to_mesh(); t = len(me.loops) - 2 * len(me.polygons); ob.to_mesh_clear()
                    except Exception: t = 0
                    kind = "tri"
                if t == 0: geo[k] = (0, "none", ob.name); inst[k] -= 1; n -= 1; continue
                bb = [tuple(c) for c in ob.bound_box]; geo[k] = (t, kind, ob.name, bb)
            elif geo[k][0] == 0: inst[k] -= 1; n -= 1; continue
            if inst[k] <= 40 or n % 7 == 0:
                M = i.matrix_world; bb = geo[k][3]; nm = (i.parent.name + " > " if i.is_instance and i.parent else "") + ob.name
                cs = [M @ __import__("mathutils").Vector(c) for c in ((bb[0], bb[6]) if inst[k] > 40 else bb)]
                lo = [min(c[a] for c in cs) for a in range(3)]; hi = [max(c[a] for c in cs) for a in range(3)]
                if not all(math.isfinite(x) for x in lo + hi): nan.append(nm); continue
                for a in range(3): rng[2 * a] = min(rng[2 * a], lo[a]); rng[2 * a + 1] = max(rng[2 * a + 1], hi[a])
                if W and any(lo[a] < W[2 * a] or hi[a] > W[2 * a + 1] for a in range(3)): out.append((nm, [round(x, 2) for x in lo + hi]))
                sz = max(hi[a] - lo[a] for a in range(3))
                if sz > (4000 if W[1] >= 500 else 600 if W[1] >= 100 else 45): huge.append(f"{nm} {sz:.0f} m")
                if sz < 5e-4: tiny.append(f"{nm} {sz * 1000:.2f} mm")
        RES[f] = dict(geo=geo, inst=inst, n=n, rng=rng, out=out, huge=huge, tiny=tiny, nan=nan)
        # near the eye path
        sx, sy = self.resolution_x, self.resolution_y; rr = self.begin_result(0, 0, sx, sy); self.end_result(rr)

def link(area, path, r=None):
    """links the area's collection. Returns the collection or raises ValueError with a readable reason"""
    e = sane_file(path)
    if e: raise ValueError(e)
    try:
        with bpy.data.libraries.load(path, link=True) as (s, d):
            names = list(s.collections); worlds = list(s.worlds)
            if area not in names: raise ValueError(f"no collection called {area!r}. It has: {short(names) or 'none'}")
            d.collections = [area]; d.worlds = worlds[:1] if area == "LIGHT" else []
    except (OSError, RuntimeError) as x: raise ValueError(f"Blender cannot read it: {x}")
    c = d.collections[0]
    if c is None: raise ValueError(f"collection {area!r} came in empty (broken file?)")
    return c, (d.worlds[0] if d.worlds else None), names

def main():
    av = sys.argv[sys.argv.index("--") + 1:]; area = av[0]; path = os.path.abspath(os.path.join(ROOT, av[1])) if len(av) > 1 and not av[1].startswith("--") else os.path.join(ROOT, "publish", area + ".blend")
    fr = [int(x) for x in av[av.index("--frames") + 1].split(",")] if "--frames" in av else [1, 700, 1250]
    t0 = time.time(); r = Report(); bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    try: c, w, names = link(area, path)
    except ValueError as x: r.fail(str(x)); c = None
    if c:
        sc.collection.children.link(c); t1 = time.time(); kids = {x.name for x in c.children_recursive}
        extra = [n for n in names if n != area and n not in kids]
        if extra: r.info(f"other collections in the file are ignored: {short(extra)}")
        if area == "LIGHT" and not w: r.fail("LIGHT must also contain its World")
        if not c.all_objects: r.fail("the collection is empty")
        static_checks(area, r); RES["where"] = WHERE.get(area, (-INF, INF) * 3)
        bpy.utils.register_class(Probe); sc.render.engine = "ASM_PROBE"; sc.render.use_persistent_data = True; sc.render.resolution_x = sc.render.resolution_y = 16; sc.render.fps = L.FPS; sc.frame_end = L.FRAMES
        cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam; ts = []
        for f in fr: t = time.time(); sc.frame_set(f); bpy.ops.render.render(); ts.append(time.time() - t)
        b = BUDGET.get(area, (3, 100, 800)); q = RES.get(fr[0])
        if not q: r.fail("evaluation failed, see the console")
        else:
            tri = sum(v[0] for v in q["geo"].values() if v[1] == "tri"); hair = sum(v[0] for v in q["geo"].values() if v[1] == "hair"); tot = sum(v[0] * q["inst"][k] for k, v in q["geo"].items())
            top = sorted(((v[0], q["inst"][k], v[2]) for k, v in q["geo"].items() if v[0]), reverse=True); vis = sum(1 for v in q["geo"].values() if v[0])
            (r.warn if tri + hair > b[0] * 1e6 else r.info)(f"unique geometry {tri / 1e6:.2f} M triangles" + (f" + {hair / 1e6:.2f} M hair points" if hair else "") + f" in {vis} meshes (target {b[0]} M). Heaviest: " + short((f"{a} {t / 1e3:.0f}k x{n}" for t, n, a in top), 5))
            (r.warn if q["n"] > b[1] * 1e3 else r.info)(f"{q['n']} objects/instances in the render (target {b[1]}k), {tot / 1e6:.1f} M triangles as seen")
            vr = (tri * 130 + hair * 60 + q["n"] * 420) / 2**20; r.info(f"rough VRAM without textures: {vr:.0f} MB. Bounds x {q['rng'][0]:.2f}..{q['rng'][1]:.2f}  y {q['rng'][2]:.2f}..{q['rng'][3]:.2f}  z {q['rng'][4]:.2f}..{q['rng'][5]:.2f}")
            dup = [(t, n) for (t, n) in collections.Counter((v[0], ) + tuple(round(x, 4) for x in v[3][6]) for v in q["geo"].values() if v[0] > 200).items() if n > 3]
            if dup: r.warn(f"{sum(n for _, n in dup)} meshes look like copies of each other ({len(dup)} sets, e.g. {dup[0][1]}x a {dup[0][0][0]}-triangle mesh). Share one mesh datablock instead")
            nan = {x for f in fr if f in RES for x in RES[f]["nan"]}; out = {x[0]: x[1] for f in fr if f in RES for x in RES[f]["out"]}; huge = {x for f in fr if f in RES for x in RES[f]["huge"]}; tiny = {x for x in q["tiny"]}
            if nan: r.fail(f"broken transforms (nan): {short(nan)}")
            if huge: r.warn(f"huge objects, wrong units? {short(huge)}")
            if tiny: r.warn(f"smaller than half a millimetre, wrong units? {short(tiny)}")
            if out: r.warn("outside this area's zone: " + short((f"{k} x{v[0]}..{v[3]} y{v[1]}..{v[4]} z{v[2]}..{v[5]}" for k, v in out.items()), 6))
            ns = {f: RES[f]["n"] for f in fr if f in RES}
            if len(set(ns.values())) > 1: r.info(f"object count changes over time: {ns}")
        later = min(ts[1:]) if len(ts) > 1 else ts[0]
        (r.warn if later > 2.5 else r.info)(f"scene evaluation {ts[0]:.1f}s first frame, {later:.2f}s per later frame (every one of 1800 frames pays this)")
        an = [o.name for o in c.all_objects if (o.animation_data and (o.animation_data.action or o.animation_data.nla_tracks)) or (o.data and getattr(o.data, "shape_keys", None) and o.data.shape_keys.animation_data)]
        if an: r.info(f"animated objects: {short(an, 6)}")
    mb = os.path.getsize(path) / 2**20 if os.path.exists(path) else 0
    (r.warn if mb > 400 else r.info)(f"file {mb:.0f} MB")
    head = f"CHECK {area}  {os.path.relpath(path, ROOT)}  {time.strftime('%H:%M')}  ->  " + ("FAIL" if r.f else "WARN" if r.w else "OK") + f"  ({time.time() - t0:.0f}s)"
    txt = "\n".join([head] + ["  FAIL " + x for x in r.f] + ["  WARN " + x for x in r.w] + ["  info " + x for x in r.i]); d = os.path.join(ROOT, "board", "check"); os.makedirs(d, exist_ok=True)
    print(txt.encode("ascii", "replace").decode(), flush=True)
    if len(av) < 2 or av[1].startswith("--"): open(os.path.join(d, area + ".txt"), "w", encoding="utf-8").write(txt)
    sys.stdout.flush(); os._exit(1 if r.f else 0)
if __name__ == "__main__": main()
