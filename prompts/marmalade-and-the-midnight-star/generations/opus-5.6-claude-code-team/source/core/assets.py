"""Loads assets into the current scene: the built .blend at the wanted quality, or the stand-in, and says which.

    loaded = assets.load("CHR_marmalade", "hero")     .root .collection .source ("built:hero" or "standin")
    objs = assets.load_all(shot, scene)               the dictionary every shot module receives
"""
import hashlib
import json
import os
import shutil
import time
from pathlib import Path

import bpy
from mathutils import Vector

from . import registry, standins, world

ROOT = Path(__file__).resolve().parent.parent
BUILT = ROOT / "build" / "assets"


def built_path(aid, quality):
    return BUILT / f"{aid}__{quality}.blend"


def pick(aid, quality="mid"):
    """(path, quality) of the best built file for this wish, or (None, None)."""
    from tools import _deps
    q = _deps.best_built(aid, quality)
    return (built_path(aid, q), q) if q else (None, None)


class Loaded:
    def __init__(self, aid, root, collection, source, seconds):
        self.id, self.root, self.collection, self.source, self.seconds = aid, root, collection, source, seconds


class Objs(dict):
    """asset id -> root object or armature. Also holds every CTRL_, LGT_ and ATT_ object of the shot by name."""
    shot = None

    def __missing__(self, k):
        import difflib
        near = difflib.get_close_matches(k, list(self), 4)
        sid = self.shot.id if self.shot else "this shot"
        raise KeyError(f"'{k}' is not in {sid}. " + (f"Close: {', '.join(near)}. " if near else "")
                       + "The asset list of each shot is in core/shots.py (ask 01 to add one); use objs.get() for optional things")

    def meshes(self, aid):
        return [o for o in self[aid].children_recursive if o.type == "MESH"]


# ------------------------------------------------------------------ tidying up what was appended
def find_root(aid, col):
    obs = list(col.all_objects)
    for test in (lambda o: o.get("film_root") == aid, lambda o: o.type == "ARMATURE" and o.name.startswith(aid), lambda o: o.name in (f"{aid}_ROOT", aid), lambda o: o.type == "ARMATURE"):
        hit = [o for o in obs if test(o)]
        if hit:
            return hit[0]
    tops = [o for o in obs if o.parent is None or o.parent not in obs]
    if len(tops) == 1 and not tops[0].name.startswith("CTRL_"):
        return tops[0]
    r = bpy.data.objects.new(f"{aid}_ROOT", None)              # several loose objects: give them one handle
    col.objects.link(r)
    for o in tops:
        o.parent = r
    return r


def join_copies():
    """Appending brings copies of shared things. Join CTRL_x.001 into CTRL_x, and materials, node groups and images that say they are equal
    (custom property film_key, or the same image file)."""
    gone = []
    for o in list(bpy.data.objects):
        base, dot, num = o.name.rpartition(".")
        if dot and num.isdigit() and base.startswith("CTRL_") and base in bpy.data.objects:
            keep = bpy.data.objects[base]
            for k in o.keys():
                if k not in keep and not k.startswith("_"):
                    keep[k] = o[k]
            o.user_remap(keep)
            gone.append(o)
    for o in gone:
        bpy.data.objects.remove(o)
    return len(gone) + join_shared()


def join_shared():
    """Materials, node groups and images that say they are equal. Called after every append, because Blender works through all material node trees of the file at each one."""
    n = 0
    for coll in (bpy.data.materials, bpy.data.node_groups):      # materials first: most copies of node groups lose their last user with them
        first, copies = {}, {}
        for m in coll:
            k = m.get("film_key")
            if k and first.setdefault(k, m) != m:
                copies[m] = first[k]
        if not copies:
            continue
        if coll == bpy.data.materials:                           # user_remap walks through the whole file for every copy (3 s in a crowd shot): do the
            for me in (*bpy.data.meshes, *bpy.data.curves):       # usual users in one go and leave it the rest
                for i, m in enumerate(me.materials):
                    if m in copies:
                        me.materials[i] = copies[m]
        for m, keep in copies.items():
            if m.users > m.use_fake_user:
                m.user_remap(keep)
        n += len(copies)
        bpy.data.batch_remove(list(copies))
    seen = {}
    for im in list(bpy.data.images):
        if im.source == "FILE" and im.filepath and not im.packed_file:
            k = bpy.path.abspath(im.filepath).lower()
            if k in seen:
                im.user_remap(seen[k])
                bpy.data.images.remove(im)
                n += 1
            else:
                seen[k] = im
    return n


def _append(path, aid):
    with bpy.data.libraries.load(str(path), link=False) as (src, dst):
        if aid not in src.collections:
            raise RuntimeError(f"{path.name} holds no collection named {aid}")
        dst.collections = [aid]
        dst.worlds = [w for w in src.worlds if w.startswith(("ENV_", "SET_"))]
    col = dst.collections[0]
    for w in dst.worlds:
        if w is not None:
            bpy.context.scene.world = w
    return col


def _standin(aid):
    """A stand-in, from build/standins/ if it was made with the same code before (0.05 s instead of a second)."""
    parts = [p.read_bytes() for p in sorted((ROOT / "core").glob("standin*.py"))] + [(ROOT / "core" / n).read_bytes() for n in ("meshkit.py", "rig_core.py", "registry.py", "world.py")]
    for n in ("ground.npz", "perches.json", "garland.json"):
        p = ROOT / "assets" / "06" / n
        parts.append(p.read_bytes() if p.exists() else b"-")
    key = hashlib.sha1(b"".join(parts)).hexdigest()[:10]
    folder = ROOT / "build" / "standins"
    path = folder / f"{aid}_{key}.blend"
    if path.exists():
        try:
            return _append(path, aid)
        except Exception as e:
            print(f"stand-in cache {path.name} not readable ({e}), building it again")
    col = standins.build(aid)
    blocks = {col}
    if registry.get(aid).kind in ("sky", "set") and bpy.context.scene.world:
        blocks.add(bpy.context.scene.world)
    try:
        folder.mkdir(parents=True, exist_ok=True)
        tmp = folder / f"tmp{os.getpid()}_{aid}.blend"
        bpy.data.libraries.write(str(tmp), blocks, fake_user=True)
        os.replace(tmp, path)
        for old in folder.glob(f"{aid}_??????????.blend"):
            if old != path:
                old.unlink(missing_ok=True)
    except OSError as e:                                       # another process was faster, or has it open
        print(f"stand-in cache for {aid} not written: {e}")
    return col


# ------------------------------------------------------------------ what lies outside the snow globe
def globe_clip():
    """Geometry nodes group that cuts everything off at the inside of the snow globe (world space, village scale)."""
    ng = bpy.data.node_groups.get("GLOBE_CLIP")
    if ng:
        return ng
    ng = bpy.data.node_groups.new("GLOBE_CLIP", "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, K = ng.nodes, ng.links
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    me, info = N.new("GeometryNodeSelfObject"), N.new("GeometryNodeObjectInfo")
    K.new(me.outputs[0], info.inputs["Object"])
    pos = N.new("GeometryNodeInputPosition")
    tw, inv, tl = N.new("FunctionNodeTransformPoint"), N.new("FunctionNodeInvertMatrix"), N.new("FunctionNodeTransformPoint")
    K.new(pos.outputs[0], tw.inputs["Vector"])
    K.new(info.outputs["Transform"], tw.inputs["Transform"])
    K.new(info.outputs["Transform"], inv.inputs[0])
    R = 0.968 * world.GLOBE_RADIUS / world.GLOBE_SCALE

    def vm(op, a, b):
        n = N.new("ShaderNodeVectorMath")
        n.operation = op
        for s, v in zip(n.inputs, (a, b)):
            if v is None:
                continue
            if isinstance(v, tuple):
                s.default_value = v
            else:
                K.new(v, s)
        return n
    off = vm("SUBTRACT", tw.outputs[0], tuple(world.GLOBE_VILLAGE_POINT))
    ln = vm("LENGTH", off.outputs[0], None)
    out = N.new("ShaderNodeMath")
    out.operation, out.inputs[1].default_value = "GREATER_THAN", R
    K.new(ln.outputs["Value"], out.inputs[0])
    geo = gi.outputs[0]
    for domain in ("INSTANCE", "FACE"):                          # a face goes when all its corners are outside
        d = N.new("GeometryNodeDeleteGeometry")
        d.domain = domain
        K.new(geo, d.inputs["Geometry"])
        K.new(out.outputs[0], d.inputs["Selection"])
        geo = d.outputs[0]
    nrm = vm("NORMALIZE", off.outputs[0], None)                  # corners still outside are pulled in to the glass
    sc = N.new("ShaderNodeVectorMath")
    sc.operation = "SCALE"
    K.new(nrm.outputs[0], sc.inputs[0])
    sc.inputs["Scale"].default_value = R
    back = vm("ADD", sc.outputs[0], tuple(world.GLOBE_VILLAGE_POINT))
    K.new(back.outputs[0], tl.inputs["Vector"])
    K.new(inv.outputs[0], tl.inputs["Transform"])
    sp = N.new("GeometryNodeSetPosition")
    K.new(geo, sp.inputs["Geometry"])
    K.new(out.outputs[0], sp.inputs["Selection"])
    K.new(tl.outputs[0], sp.inputs["Position"])
    K.new(sp.outputs[0], go.inputs[0])
    return ng


def cut_to_globe(col):
    """Mountains, far forest and terrain do not fit in the globe: remove what is outside, cut what crosses the glass."""
    c, R = Vector(world.GLOBE_VILLAGE_POINT), 0.968 * world.GLOBE_RADIUS / world.GLOBE_SCALE
    bpy.context.view_layer.update()
    n = 0
    for o in list(col.all_objects):
        if o.type not in {"MESH", "CURVE", "SURFACE", "FONT"} or any(m.type == "ARMATURE" for m in o.modifiers):
            continue
        far = max((o.matrix_world @ Vector(b) - c).length for b in o.bound_box)
        if far > R or any(m.type == "NODES" for m in o.modifiers):
            m = o.modifiers.new("GLOBE_CLIP", "NODES")
            m.node_group = globe_clip()
            n += 1
    return n


def load(aid, quality="mid", parent=None, force_standin=False):
    """Bring one asset into the scene (linked under `parent`, default the scene's root collection)."""
    a = registry.get(aid)
    t0 = time.time()
    old = bpy.data.collections.get(aid)
    if old:
        old.name = f"{aid}_old"
    path, q = (None, None) if force_standin else pick(aid, quality)
    source = "standin"
    if path:
        try:
            col = _append(path, aid)
            source = f"built:{q}"
        except Exception as e:
            print(f"[film] WARNING {aid}: could not load {path.name} ({e}); using the stand-in")
            path = None
    if not path:
        col = _standin(aid)
    root = find_root(aid, col)
    root["film_root"] = aid
    col["film_source"] = source
    if a.kind not in ("env", "sky", "set") and not a.is_character:
        root.location = a.place
    elif aid == "CHR_marmalade":
        root.location = a.place
    if parent is not None:
        parent.children.link(col)
    return Loaded(aid, root, col, source, time.time() - t0)


# ------------------------------------------------------------------ a whole shot
OUTSIDE_THE_GLOBE = ("SET_windowsill", "PRP_snowglobe", "CHR_marmalade", "ENV_sky")


def load_all(shot, scene, quality=None, report=None):
    """Load every asset of a shot. Returns Objs. quality overrides the shot table."""
    objs = Objs()
    objs.shot = shot
    main = bpy.data.collections.new("ASSETS")
    scene.collection.children.link(main)
    globe = None
    if shot.set == "windowsill":
        globe = bpy.data.collections.new("VILLAGE_IN_GLOBE")     # not linked: only seen through the instance below
    lights_on = {}
    joined = 0
    for aid in shot.asset_ids:
        a = registry.get(aid)
        q = quality or shot.quality_of(aid)
        parent = globe if globe is not None and aid not in OUTSIDE_THE_GLOBE else main
        ld = load(aid, q, None if a.kind == "lamps" else parent)
        if report is not None:
            report[aid] = {"source": ld.source, "wanted": q, "seconds": round(ld.seconds, 2)}
        objs[aid] = ld.root
        if a.kind == "lamps":
            lights_on = _place_lamps(ld, parent, objs)
        for o in ld.collection.all_objects:
            if o.name.startswith(("LGT_", "ATT_", "CTRL_")):
                objs.setdefault(o.name, o)
        joined += join_shared()
    joined += join_copies()
    for k in [k for k in objs if k.startswith("CTRL_")]:         # copies may have been joined away
        o = bpy.data.objects.get(k)
        if o is None:
            del objs[k]
        else:
            objs[k] = o
    if globe is not None:
        e = bpy.data.objects.new("GLOBE_village", None)
        e.instance_type, e.instance_collection = "COLLECTION", globe
        s = world.GLOBE_SCALE
        gx, gy, gz = world.GLOBE_CENTRE
        vx, vy, vz = world.GLOBE_VILLAGE_POINT
        e.scale, e.location = (s, s, s), (gx - vx * s, gy - vy * s, gz - vz * s)
        # a lamp inside an instance inside an instance reads the outermost instancer's property, so the globe itself carries it
        e["on"] = 1.0
        main.objects.link(e)
        objs["GLOBE_village"] = e
        scene.collection.children.link(globe)                    # only while measuring
        cut_to_globe(globe)
        scene.collection.children.unlink(globe)
    for aid, r in registry.CONTROLS.items():                     # every promised control exists, whatever the asset did
        if aid in shot.asset_ids and aid != "PRP_lamp":
            name = f"CTRL_{aid}"
            if name not in objs:
                from .standin_world import make_control
                objs[name] = make_control(aid, r, main)
                print(f"[film] WARNING {aid} has no {name}; made an empty one, so keys on it do nothing")
            for prop, v in r.items():
                if prop not in objs[name]:
                    objs[name][prop] = float(v)
                    print(f"[film] WARNING {name} has no property '{prop}'")
    if joined:
        print(f"joined {joined} duplicate datablocks")
    return objs


# ------------------------------------------------------------------ the loaded and joined assets of a shot, kept for the next time
def _set_file(shot, quality):
    return ROOT / "build" / "sets" / f"{shot.id}__{quality or 'table'}.blend"


def _set_key(shot, quality):
    from tools import _deps
    files = {p.relative_to(ROOT).as_posix() for p in (ROOT / "core").glob("*.py") if p.name != "render.py"} | _deps.WORLD_DATA      # render settings are made anew after opening
    wish = []
    for aid in shot.asset_ids:
        path, q = pick(aid, quality or shot.quality_of(aid))
        wish.append(f"{aid} {q}")
        if path:
            files.add(path.relative_to(ROOT).as_posix())
    return hashlib.sha1(json.dumps([bpy.app.version_string, wish, _deps.stamps(files)]).encode()).hexdigest()


def open_set(shot, quality=None, report=None):
    """The assets of a shot as load_all() left them last time, if none of them has changed since: one file is open in a second, loading 50 takes up to 10.
    Replaces the whole Blender file. Returns Objs, or None when there is nothing usable."""
    path = _set_file(shot, quality)
    try:
        note = json.loads(path.with_suffix(".json").read_text("utf-8"))
        if note["key"] != _set_key(shot, quality) or note["file"] != f"{path.stat().st_size}-{path.stat().st_mtime_ns}":
            return None
        bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False)
        os.utime(path.with_suffix(".json"))                        # tools/_clean.py removes what has not been used for the longest time
        objs = Objs((k, bpy.data.objects[name]) for k, name in note["objs"].items())
    except Exception as e:                                     # missing, half written, or being replaced by another process
        if path.exists():
            print(f"asset set {path.name} not usable ({type(e).__name__}: {e}), loading the assets one by one")
        return None
    objs.shot = shot
    if report is not None:
        report.update(note["report"])
    return objs


def save_set(shot, objs, key, quality=None, report=None):
    """Keep what load_all() made. key: _set_key() from before loading, so that an asset rebuilt meanwhile makes the set out of date."""
    path = _set_file(shot, quality)
    tmp = path.with_name(f"tmp{os.getpid()}_{path.name}")
    try:
        if shutil.disk_usage(ROOT).free < 10e9:
            return
        path.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(tmp), copy=True, compress=True, relative_remap=False)
        st = tmp.stat()
        os.replace(tmp, path)
        note = dict(key=key, file=f"{st.st_size}-{st.st_mtime_ns}", objs={k: o.name for k, o in objs.items()}, report={k: dict(v, seconds=0.0) for k, v in (report or {}).items()})
        t = tmp.with_suffix(".json")
        t.write_text(json.dumps(note), "utf-8")
        os.replace(t, path.with_suffix(".json"))
    except (OSError, RuntimeError) as e:                       # another process was faster, or has it open
        print(f"asset set {path.name} not kept: {e}")
        tmp.unlink(missing_ok=True)


def _place_lamps(ld, parent, objs):
    """22 instances of the one lamp asset, each on an empty CTRL_PRP_lamp_## that carries its own `on`."""
    group = bpy.data.collections.new("PRP_lamps")
    parent.children.link(group)
    ld.root.location = (0, 0, 0)
    for lamp in world.lamp_positions():
        e = bpy.data.objects.new(f"CTRL_{lamp.id}", None)
        e.empty_display_size = 0.3
        e.instance_type, e.instance_collection = "COLLECTION", ld.collection
        e.location = (lamp.x, lamp.y, lamp.z)
        e["on"] = 0.0
        e["film_root"] = lamp.id
        group.objects.link(e)
        objs[lamp.id] = objs[e.name] = e
