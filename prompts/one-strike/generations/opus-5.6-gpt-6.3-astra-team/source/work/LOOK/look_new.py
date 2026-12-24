"""LOOK: world, light rig, exposure and haze.   from look import apply;  apply(scene, "S02")

apply(scene, shot, frame_start=1)  removes any earlier LOOK_ objects and builds the rig for that shot.
Call it LAST, after the set and the fighters are in the scene (it looks for lantern markers and for the camera).
Everything is camera-invisible; lights ARE seen by reflections and refractions (that is what makes wet things real).
Per-shot numbers: SHOTS below. Shot owners: tweak with apply(scene, shot, over={...}) and tell LOOK what you kept.

Lantern practicals: any object with obj["lantern"] = 1 (or a name starting with "LANTERN") gets a 2200 K point light at its
origin. Without markers the default positions are used. Water objects: obj["water"] = 1 (strip boxes are hidden from them).
"""
import bpy, os, math, json
from mathutils import Vector, Matrix
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 24
COLD = (.60, .775, 1.0)       # HMI through 1/2 CTB: the moon
STEEL = (.70, .83, 1.0)       # softer, more neutral bounce
WARM = (1.0, .40, .105)       # 2200 K oil lantern
FLASH = (.80, .88, 1.0)       # lightning, nearly white
LANTERNS = [(-2.6, 16.2, 3.0), (2.6, 16.2, 3.0), (-5.6, 6.0, 1.15), (5.6, 6.5, 1.15)]

# c = what the rig is built around, r = scale of the close boxes (1 = whole figure, .25 = a hand).
# key/kick/top/bounce/warm/world = multipliers. key_az: degrees from +Y towards +X, key_el: elevation.
BASE = dict(c=(0, 0, 1.2), r=1.0, key=1.0, key_az=14, key_el=27, key_size=(5.0, 3.2), key_spread=44, dim=1.0, backdrop=1.0, glint=.45, kick_l=1.0, kick_r=1.0, top=1.0, silk=0.0,
            bounce=1.0, warm=1.0, warm_kick=.6, warm_dir=(1, -.35, -.25), world=1.0, exposure=.55, haze=.00012, anamorphic=1.25,
            mist=(6, 45), flashes=[], flash_az=62, view_az=None, at=None, orbit=False, follow=1.0, follow_key=.45, extras=[], neg=True, hair=.45, fill=0)
SHOTS = {
    "S01": dict(c=(0, 0, 1.3), key=1.15, warm=1.3),
    "S02": dict(fill=1.5, hair=.4, dim=1.25, key_size=(8, 5), backdrop=.6, at=("A_STANCE", "face"), silk=.35, c=(-1.9, 0, 1.55), r=.42, key_az=-24, bounce=3.2, kick_r=.45, warm_kick=.8, warm_dir=(1, -.2, -.2), mist=(3, 40)),
    "S03": dict(hair=.3, dim=2.3, bounce=3.5, backdrop=.22, at=("B_STANCE", "face"), flash_az=-62, silk=.35, c=(1.9, 0, 1.58), r=.45, key_az=26, kick_l=.7, warm_kick=1.5, warm_dir=(1, -.45, -.2), mist=(3, 40),
                flashes=[(16, 1.0), (19, .35), (22, .8), (47, .55), (50, .25)]),
    "S04": dict(at=("A_STANCE", "tsuba"), silk=1.0, c=(-1.8, 0, 1.0), r=.24, key_az=-10, warm_kick=.7, warm_dir=(1, -.5, .1), mist=(2, 30)),
    "S05": dict(c=(0, 0, .25), r=.6, key=1.5, key_el=24, key_az=-26, warm_kick=1.8, warm_dir=(1, -.7, .3), mist=(4, 40)),
    "S06": dict(silk=1.0, c=(0, 0, 1.55), r=.22, key=1.1, key_az=8, warm_kick=.6, mist=(2, 30)),
    "S07": dict(dim=.5, silk=.6, c=(0, 0, 1.5), r=.3, key=.35, kick_l=.4, kick_r=.4, top=.4, key_az=18, warm_kick=.7, mist=(2, 30)),
    "S08": dict(dim=.5, c=(0, 0, 1.55), r=.7, kick_l=.8, kick_r=.8, flashes=[], mist=(4, 40)),
    # S09: the sparks are the lamp. BULB hangs in the cross and faces both masks; RIDE is the same light on the camera's side of the cross (rides with the orbit, only while we see the profile)
    "S09": dict(extras=[("BULB", (0, 0, 1.30), (0, 0, 1.2), 0, .06, 20, "warm", [(1, 1), (140, 1), (157, .55)]),
                        ("RIDE", (0, -.62, 1.22), (0, 0, 1.08), .34, .60, 30, "warm", [(1, 0), (30, 0), (62, 1), (112, 1), (138, 0), (157, 0)]),
                        ("FACE_A", ("A_CLASH", "face", (.75, -.95, .10)), ("A_CLASH", "face"), .30, .45, 30, "warm", [(1, 0), (112, 0), (140, 1), (157, 1)])],
                hair=.3, dim=.5, c=(0, 0, 1.2), r=1.15, orbit=True, view_az=0, mist=(6, 45)),
    "S10": dict(glint=.15, c=(0, 0, 1.1), r=1.0, key=1.0, flashes=[(8, .5), (11, .25)], extras=[("MASK", (-3.15, -2.98, .28), (-2.64, -2.98, .08), .14, .22, 2.2, "warm"), ("MASKRIM", (-2.22, -2.88, .40), (-2.64, -2.98, .08), .08, .40, 2.0, "cold")], mist=(6, 45)),
}

def _tree(idb):
    try: idb.use_nodes = True
    except Exception: pass
    return idb.node_tree

def _clean(scene):
    for o in [o for o in bpy.data.objects if o.name.startswith("LOOK_")]: bpy.data.objects.remove(o, do_unlink=True)
    for l in [l for l in bpy.data.lights if l.name.startswith("LOOK_") and not l.users]: bpy.data.lights.remove(l)

def _coll(scene):
    c = bpy.data.collections.get("LOOK_RIG") or bpy.data.collections.new("LOOK_RIG")
    if c.name not in scene.collection.children: scene.collection.children.link(c)
    return c

def _soft(light, edge=.35, power=1.6):
    """Turn a flat area light into a soft box: hot centre, falling to nothing at the edge (no CG rectangles in the reflections)."""
    nt = _tree(light); nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new
    g = N("ShaderNodeNewGeometry"); s = N("ShaderNodeSeparateXYZ"); L(g.outputs["Parametric"], s.inputs[0]); prod = None
    for ax in (0, 1):
        a = N("ShaderNodeMath"); a.operation = 'SUBTRACT'; L(s.outputs[ax], a.inputs[0]); a.inputs[1].default_value = .5
        b = N("ShaderNodeMath"); b.operation = 'ABSOLUTE'; L(a.outputs[0], b.inputs[0])
        m = N("ShaderNodeMapRange"); m.interpolation_type = 'SMOOTHERSTEP'; L(b.outputs[0], m.inputs[0])
        m.inputs[1].default_value = .5; m.inputs[2].default_value = .5 - edge; m.inputs[3].default_value = 0; m.inputs[4].default_value = 1
        prod = m.outputs[0] if prod is None else _mul(nt, prod, m.outputs[0])
    gain = 1 / max(.05, (1 - edge) ** 2)
    e = N("ShaderNodeEmission"); L(_mul(nt, prod, None, gain), e.inputs["Strength"])
    o = N("ShaderNodeOutputLight"); L(e.outputs[0], o.inputs[0])

def _mul(nt, a, b, v=1.0):
    m = nt.nodes.new("ShaderNodeMath"); m.operation = 'MULTIPLY'; nt.links.new(a, m.inputs[0])
    if b is None: m.inputs[1].default_value = v
    else: nt.links.new(b, m.inputs[1])
    return m.outputs[0]

def _area(col, name, loc, target, w, h, power, color, soft=True, spread=None, link=None, shape=None):
    l = bpy.data.lights.new("LOOK_" + name, 'AREA'); l.shape = 'RECTANGLE' if soft and shape is None else 'ELLIPSE'; l.size = w; l.size_y = h; l.energy = power; l.color = color
    if spread: l.spread = math.radians(spread)
    o = bpy.data.objects.new("LOOK_" + name, l); col.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False
    if soft: _soft(l, *((.42,) if shape else ()))
    if link: o.light_linking.receiver_collection = link
    return o

def _world(scene, mul):
    w = bpy.data.worlds.get("LOOK_World") or bpy.data.worlds.new("LOOK_World"); scene.world = w
    nt = _tree(w); nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new
    co = N("ShaderNodeTexCoord"); mp = N("ShaderNodeMapping"); L(co.outputs["Generated"], mp.inputs[0]); mp.inputs["Rotation"].default_value = (0, 0, math.radians(70))
    im = N("ShaderNodeTexEnvironment"); p = os.path.join(ROOT, "assets", "ph", "cobblestone_street_night", "cobblestone_street_night_2k.exr")
    im.image = bpy.data.images.load(p, check_existing=True); L(mp.outputs[0], im.inputs[0])
    hs = N("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = .45; L(im.outputs[0], hs.inputs["Color"])
    tint = N("ShaderNodeMix"); tint.data_type = 'RGBA'; tint.blend_type = 'MULTIPLY'; tint.inputs[0].default_value = 1
    ci = [s for s in tint.inputs if s.type == 'RGBA']; co_ = [s for s in tint.outputs if s.type == 'RGBA'][0]
    L(hs.outputs[0], ci[0]); ci[1].default_value = (.62, .80, 1.15, 1)
    refl = N("ShaderNodeBackground"); L(co_, refl.inputs[0]); refl.inputs[1].default_value = .055 * mul
    # what the camera sees where the set ends: a storm sky, a little lighter towards the horizon behind the gate
    geo = N("ShaderNodeNewGeometry"); sx = N("ShaderNodeSeparateXYZ"); L(geo.outputs["Incoming"], sx.inputs[0])
    r = N("ShaderNodeValToRGB"); up = _mul(nt, sx.outputs[2], None, -1.0); L(up, r.inputs[0])
    e = r.color_ramp.elements; e[0].position = 0; e[0].color = (.0105, .0150, .0220, 1); e[1].position = .55; e[1].color = (.0022, .0032, .0052, 1)
    sky = N("ShaderNodeBackground"); L(r.outputs[0], sky.inputs[0])
    az = N("ShaderNodeMapRange"); az.interpolation_type = 'SMOOTHSTEP'; L(sx.outputs[1], az.inputs[0])
    for i, v in ((1, .6), (2, -1.0), (3, .6), (4, 3.8)): az.inputs[i].default_value = v
    L(az.outputs[0], sky.inputs[1])
    lp = N("ShaderNodeLightPath"); mx = N("ShaderNodeMixShader"); L(lp.outputs["Is Camera Ray"], mx.inputs[0]); L(refl.outputs[0], mx.inputs[1]); L(sky.outputs[0], mx.inputs[2])
    o = N("ShaderNodeOutputWorld"); L(mx.outputs[0], o.inputs[0]); return w

def _key(idb, path, pairs):
    for f, v in pairs: setattr(idb, path, v); idb.keyframe_insert(path, frame=f)
    ad = idb.animation_data
    try: curves = ad.action.fcurves
    except AttributeError:
        from bpy_extras import anim_utils
        curves = anim_utils.action_get_channelbag_for_slot(ad.action, ad.action_slot).fcurves
    for fc in curves:
        for k in fc.keyframe_points: k.interpolation = 'LINEAR'

def view_azimuth(scene):
    """Where the camera looks in the middle of the shot, degrees from +Y towards +X."""
    if not scene.camera: return 0.0
    cur = scene.frame_current; scene.frame_set((scene.frame_start + scene.frame_end) // 2)
    v = scene.camera.matrix_world.to_3x3() @ Vector((0, 0, -1)); scene.frame_set(cur); return math.degrees(math.atan2(v.x, v.y))

def flash_curve(flashes, f):
    """Lightning: 1 frame attack, fast irregular decay. Pure function of the frame."""
    v = 0.0
    for t, a in flashes:
        d = f - t
        if d >= 0: v = max(v, a * math.exp(-d / 2.1))
        elif d > -1: v = max(v, a * (1 + d))
    return v if v > .004 else 0.0

def apply(scene, shot, frame_start=None, over=None, **kw):
    """kw = the same as over: apply(scene, "S02", key=1.2, warm_kick=.5)"""
    over = {**(over or {}), **kw}
    _clean(scene); col = _coll(scene); cfg = {**BASE, **SHOTS.get(shot, {}), **(over or {})}
    c = Vector(cfg["c"]); r = cfg["r"]; f0 = scene.frame_start if frame_start is None else frame_start
    if cfg["at"] and "c" not in (over or {}):
        try: c = Vector(json.load(open(os.path.join(ROOT, "core", "anchors.json")))[cfg["at"][0]][cfg["at"][1]])
        except Exception as e: print("LOOK: no anchor", cfg["at"], e)
    # The key is fixed in the world; the close boxes turn with the camera (a DP moves the stands, not the moon)
    va = view_azimuth(scene) if cfg["view_az"] is None else cfg["view_az"]; TURN = Matrix.Rotation(-math.radians(va), 3, 'Z')
    V = lambda *q: TURN @ Vector(q)
    _world(scene, cfg["world"] * cfg["dim"])
    # Close boxes must not draw rectangles in the flooded floor
    water = [o for o in scene.objects if o.get("water")]; dry = None
    if water:
        dry = bpy.data.collections.get("LOOK_NOT_WATER") or bpy.data.collections.new("LOOK_NOT_WATER")
        for o in water:
            if o.name not in dry.objects: dry.objects.link(o)
        for co in dry.collection_objects: co.light_linking.link_state = 'EXCLUDE'
        only = bpy.data.collections.get("LOOK_WATER") or bpy.data.collections.new("LOOK_WATER")
        for o in water:
            if o.name not in only.objects: only.objects.link(o)
    # White hair has its own dimmer key (cfg hair), or manes and moustaches clip long before the lacquer is lit
    fur = [o for o in scene.objects if o.type in ('MESH', 'CURVES') and not o.get("water") and any(k in o.name.lower() for k in ("hair", "mane", "moustache", "whisker", "beard"))] if cfg["hair"] != 1 else []
    keyed = dry
    if fur:
        keyed = bpy.data.collections.get("LOOK_NOT_HAIR") or bpy.data.collections.new("LOOK_NOT_HAIR"); onlyfur = bpy.data.collections.get("LOOK_HAIR") or bpy.data.collections.new("LOOK_HAIR")
        for o in water + fur:
            if o.name not in keyed.objects: keyed.objects.link(o)
        for co in keyed.collection_objects: co.light_linking.link_state = 'EXCLUDE'
        for o in fur:
            if o.name not in onlyfur.objects: onlyfur.objects.link(o)
        print("LOOK: hair key for", len(fur), [o.name for o in fur][:6])
    # 1 KEY: one hard cold source high behind, over the gate roof
    az, el, D = math.radians(cfg["key_az"]), math.radians(cfg["key_el"]), 14.0
    kd = Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
    dm = cfg["dim"]; key_w = 5200 * cfg["key"] * dm; ks = cfg["key_size"]; key = _area(col, "KEY", c + kd * D, c, ks[0], ks[1], key_w, COLD, shape="disc", spread=cfg["key_spread"], link=keyed)
    if fur: _area(col, "KEY_HAIR", c + kd * D, c, ks[0], ks[1], key_w * cfg["hair"], COLD, shape="disc", spread=cfg["key_spread"], link=onlyfur)
    # the water gets its own bigger, dimmer copy: a glitter path that glows instead of clipping
    if water: _area(col, "KEY_WATER", c + kd * D, c, ks[0] * 1.5, ks[1] * 1.6, key_w * .22 * cfg["glint"], COLD, shape="disc", spread=120, link=only)
    # 2 KICKS: long strips either side, three-quarter behind: the line of light along every lacquer edge
    A = r * r * dm
    _area(col, "KICK_L", c + V(-3.4, 2.5, .9) * r, c, .45 * r, 3.0 * r, 260 * A * cfg["kick_l"], COLD, link=keyed)
    _area(col, "KICK_R", c + V(3.6, 2.2, .7) * r, c, .45 * r, 3.0 * r, 230 * A * cfg["kick_r"], STEEL, link=keyed)
    # 3 TOP: big silk above and slightly behind, gives helmets and shoulders their shape
    _area(col, "TOP", c + V(.4, 1.6, 3.6) * r, c, 3.2 * r, 2.2 * r, 60 * A * cfg["top"], COLD, link=dry)
    # 4 BOUNCE: very low, soft, from one side of camera only; the other side stays black
    _area(col, "BOUNCE", c + V(-4.1, -1.1, .5) * r, c, 2.0 * r, 2.6 * r, 9 * A * cfg["bounce"], STEEL, link=dry)
    # FILL: tall soft strip on the dark side: one long cool reflection along every wrinkle, no flat light
    if cfg["fill"]: _area(col, "FILL", c + V(-2.6, -1.2, .4) * r, c, .9 * r, 3.4 * r, 25 * A * cfg["fill"], COLD, link=dry)
    if cfg["warm_kick"]:
        d = V(*cfg["warm_dir"]).normalized() * 2.4 * r
        _area(col, "WARMKICK", c + d, c, .5 * r, .9 * r, 26 * A * cfg["warm_kick"], WARM, link=dry)
    # SILK: big dim gradient above the camera; polished steel is black without it (macro and blade shots)
    if cfg["silk"]: _area(col, "SILK", c + V(.8, -2.0, 2.6) * r, c, 3.4 * r, 2.4 * r, 22 * A * cfg["silk"], STEEL, link=dry)
    # EXTRAS: small lamps for one thing in one shot: (name, position, target, width, height, watts, "warm"|"cold"[, [(frame, 0..1), ..]])
    # position / target: (x,y,z) or ("A_CLASH", "face", (dx,dy,dz)) = an anchor of core/anchors.json plus an offset
    def spot(q):
        if not isinstance(q[0], str): return Vector(q)
        return Vector(json.load(open(os.path.join(ROOT, "core", "anchors.json")))[q[0]][q[1]]) + Vector(q[2] if len(q) > 2 else (0, 0, 0))
    for nm, p, t, w, h, pw, kind, *fade in cfg["extras"]:
        if not w:   # width 0 = a small bulb of radius h
            l = bpy.data.lights.new("LOOK_X_" + nm, 'POINT'); l.energy = pw; l.color = WARM if kind == "warm" else COLD; l.shadow_soft_size = h
            x = bpy.data.objects.new(l.name, l); col.objects.link(x); x.location = spot(p); x.visible_camera = False
            if dry: x.light_linking.receiver_collection = dry
        else: x = _area(col, "X_" + nm, spot(p), spot(t), w, h, pw, WARM if kind == "warm" else COLD, link=dry)
        if fade: _key(x.data, "energy", [(f, pw * v) for f, v in fade[0]])
    # 5 PRACTICALS
    marks = [o for o in scene.objects if o.get("lantern") or o.name.upper().startswith("LANTERN")]
    pos = [(o.matrix_world.translation.copy(), float(o.get("power", 1.0))) for o in marks] or [(Vector(p), 1.0) for p in LANTERNS]
    for i, (p, k) in enumerate(pos):
        l = bpy.data.lights.new(f"LOOK_LANTERN{i}", 'POINT'); l.energy = 260 * k * cfg["warm"] * dm ** .5; l.color = WARM; l.shadow_soft_size = .11
        o = bpy.data.objects.new(l.name, l); col.objects.link(o); o.location = p; o.visible_camera = False
    _area(col, "GATEGLOW", (0, 17.5, 2.0), (0, 0, .6), 4.0, 2.6, 80 * cfg["warm"] * dm ** .5, WARM, link=dry)
    # 6 LIGHTNING
    if cfg["flashes"]:
        a = math.radians(va + cfg["flash_az"]); p = c + Vector((math.sin(a) * 14, math.cos(a) * 14, 11))
        fl = _area(col, "LIGHTNING", p, c, 7, 5, 0, FLASH, soft=False)
        n = max(t for t, _ in cfg["flashes"]) + 14
        _key(fl.data, "energy", [(f0 + f, 42000 * flash_curve(cfg["flashes"], f)) for f in range(-1, n + 1)])
    # 7 ORBIT: the stands ride with the camera, the key follows only part of the way (it stays a back light all the way round)
    if cfg["orbit"] and scene.camera:
        cur = scene.frame_current; piv = {}
        for nm, amount in (("LOOK_PIVOT", cfg["follow"]), ("LOOK_PIVOT_KEY", cfg["follow_key"])):
            e = bpy.data.objects.new(nm, None); col.objects.link(e); e.location = c; piv[nm] = (e, amount)
        for o in list(col.objects):
            if o.type == 'LIGHT' and o.name.split(".")[0][5:] in ("KEY", "KEY_WATER", "KEY_HAIR", "FILL", "X_RIDE", "KICK_L", "KICK_R", "TOP", "BOUNCE", "SILK", "WARMKICK"):
                o.parent = piv["LOOK_PIVOT_KEY" if o.name.startswith("LOOK_KEY") else "LOOK_PIVOT"][0]; o.location = o.location - c
        last = None
        for f in range(scene.frame_start - 1, scene.frame_end + 2):
            scene.frame_set(f); v = scene.camera.matrix_world.to_3x3() @ Vector((0, 0, -1)); a = math.atan2(v.x, v.y)
            if last is not None: a += 2 * math.pi * round((last - a) / (2 * math.pi))
            last = a
            for e, amount in piv.values(): e.rotation_euler = (0, 0, -a * amount); e.keyframe_insert("rotation_euler", index=2, frame=f)
        scene.frame_set(cur)
    # BACKDROP's own master level (it is all emission): remembered once, then scaled
    bd = bpy.data.node_groups.get("BD_LEVEL")
    if bd and bd.nodes.get("Level"):
        lv = bd.nodes["Level"].outputs[0]; bd["look_level"] = bd.get("look_level", lv.default_value); lv.default_value = bd["look_level"] * cfg["backdrop"] * dm
    # EXPOSURE is baked into the render (EXR and PNG alike)
    scene.cycles.film_exposure = cfg["exposure"]; scene.view_settings.exposure = 0; scene.view_settings.gamma = 1
    # HAZE: thin homogeneous box, real glow round the lamps; the rest comes from the mist pass in post/grade.py
    if cfg["haze"] > 0:
        me = bpy.data.meshes.new("LOOK_Haze"); X, Z, v, fa = 26, 16, [], []
        for Y0, Y1 in ((-7.5, 7.5), (14.6, 30)):   # the slabs where the key lamps hang stay clear, or each lamp is a white blob
            k = len(v); v += [(x, y, z) for x in (-X, X) for y in (Y0, Y1) for z in (-.5, Z)]
            fa += [tuple(k + i for i in q) for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
        me.from_pydata(v, [], fa); me.update()
        o = bpy.data.objects.new("LOOK_Haze", me); col.objects.link(o); m = bpy.data.materials.new("LOOK_Haze"); me.materials.append(m)
        nt = _tree(m); nt.nodes.clear(); vs = nt.nodes.new("ShaderNodeVolumeScatter"); vs.inputs["Density"].default_value = cfg["haze"]
        vs.inputs["Anisotropy"].default_value = .55; vs.inputs["Color"].default_value = (.93, .96, 1, 1)
        mo = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(vs.outputs[0], mo.inputs["Volume"]); o.display_type = 'WIRE'
    if scene.camera and scene.camera.data.dof.aperture_ratio == 1: scene.camera.data.dof.aperture_ratio = cfg["anamorphic"]   # tall oval bokeh
    ms = scene.world.mist_settings; ms.start, ms.depth, ms.falloff = cfg["mist"][0], cfg["mist"][1], 'LINEAR'
    for vl in scene.view_layers: vl.use_pass_mist = True
    return cfg
