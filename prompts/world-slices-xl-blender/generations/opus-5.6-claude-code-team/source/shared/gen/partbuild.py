"""Incremental builds. blender -b --python shared/gen/partbuild.py -- <cc> part <module> [module...]   -> countries/<cc>/parts/<module>.blend
                    blender -b --python shared/gen/partbuild.py -- <cc> assemble                       -> countries/<cc>/<cc>.blend"""
import sys, os, time, glob
a = sys.argv[sys.argv.index("--") + 1:]; cc, mode = a[:2]; H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H)); sys.path[:0] = [f"{ROOT}/countries/{cc}"]
from common import *
import importlib
D = f"{ROOT}/countries/{cc}/parts"; os.makedirs(D, exist_ok=True); PRE = (cc + "_", "WS_", "WEDGE", "A2_", "SHOOT")
def far(C):
    """light twins of things in NEAR: <cc>_FAR beside MAIN"""
    if "FAR" not in C: C["FAR"] = bpy.data.collections.get(cc + "_FAR") or bpy.data.collections.new(cc + "_FAR"); w = bpy.data.collections[f"WEDGE_{cc}"]; C["FAR"].name in w.children or w.children.link(C["FAR"])
    return C
def names():
    for db in (bpy.data.materials, bpy.data.meshes, bpy.data.objects, bpy.data.collections, bpy.data.lights, bpy.data.armatures, bpy.data.actions):
        for x in db:
            if x.library is None and not x.name.startswith(PRE): x.name = cc + "_" + x.name
if mode == "part":
    for m in a[2:]:
        t = time.time(); C = far(ws.fresh(cc)); ni = bpy.data.objects.new(cc + "_NIGHT", None); ni["night"] = 0.; importlib.import_module(m).build(C); names(); n = tris(); bpy.ops.wm.save_as_mainfile(filepath=f"{D}/{m}.blend", compress=False); print(f"[{cc}] part {m}: {n / 1e6:.2f} M tris, {len(bpy.data.objects)} objects, {time.time() - t:.1f}s", flush=True)
else:
    t = time.time(); C = far(ws.fresh(cc)); order = open(f"{ROOT}/countries/{cc}/parts.txt").read().split(); mats = {}
    for m in order:
        f = f"{D}/{m}.blend"
        if not os.path.exists(f): print("missing part", m); continue
        with bpy.data.libraries.load(f, link=False) as (s, d): d.collections = [n for n in s.collections if n in (f"{cc}_MAIN", f"{cc}_FAR", f"{cc}_NEAR", f"{cc}_CUT")]
        for c in d.collections:
            k = c.name.split(".")[0].split("_")[1]
            for o in list(c.objects): c.objects.unlink(o); C[k].objects.link(o)
            for o in list(c.children): c.children.unlink(o); C[k].children.link(o)
            bpy.data.collections.remove(c)
        for r in [x for x in bpy.data.collections if x.name.startswith("WEDGE_") and x.name != f"WEDGE_{cc}" and x.library is None]: bpy.data.collections.remove(r)
    for m in list(bpy.data.materials) + list(bpy.data.node_groups):                       # share duplicates that came in from several parts
        b, _, n = m.name.rpartition(".")
        if m.library is None and n.isdigit() and b in (db := bpy.data.materials if isinstance(m, bpy.types.Material) else bpy.data.node_groups): m.user_remap(db[b]); db.remove(m)
    seen = {}; dup = 0                                                                     # one datablock per image file
    for im in list(bpy.data.images):
        if im.library is None and im.source == "FILE" and im.filepath and not im.packed_file:
            k = (os.path.normcase(os.path.normpath(bpy.path.abspath(im.filepath))), im.colorspace_settings.name, im.alpha_mode)
            if k in seen: im.user_remap(seen[k]); bpy.data.images.remove(im); dup += 1
            else: seen[k] = im
    print(f"[{cc}] duplicate images merged: {dup}")
    import a2lib; print(f"[{cc}] materials lightened or tied to the slice:", a2lib.lighten(bpy.data.materials))
    names(); import stagekit; print(f"[{cc}] night drivers:", stagekit.rig(cc, C["MAIN"]))
    import finish; finish.pull_in(cc, L.wide); finish.trim(cc); finish.falls(cc); finish.still(cc); finish.slam(cc)
    N_ = f"{ROOT}/countries/{cc}/{cc}_next.blend"; ws.save(f"countries/{cc}/{cc}_next.blend"); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_mainfile(compress=True)
    for i in range(60):                                                                    # swap in one go, so nobody ever opens a half-written country
        try: os.replace(N_, f"{ROOT}/countries/{cc}/{cc}.blend"); break
        except OSError: time.sleep(1)
    else: raise SystemExit("could not replace the old blend")
    dg = bpy.context.evaluated_depsgraph_get(); ni = sum(1 for _ in dg.object_instances); print(f"[{cc}] assembled: {tris() / 1e6:.2f} M unique tris, {ni} instances, {len(bpy.data.images)} images, {time.time() - t:.1f}s", flush=True)
