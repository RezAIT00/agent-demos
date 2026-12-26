r"""Freeze a world: worlds/<w>/<w>.blend -> final/<w>.blend, packed, full settings.  blender -b --factory-startup --threads 8 --python director/freeze.py -- <world> [source.blend]
Exit code 0 only if: 0 unpacked images, no libraries, no caches, only plates external and relative, camera + contract lens ok, no drivers that need scripts."""
import sys, os
import ctypes; k = ctypes.windll.kernel32; k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
R = "{{FOLDER}}"; sys.path.insert(0, R+"/shared"); import bpy, look, ramgate; ramgate.enter(heavy=False)
a = sys.argv[sys.argv.index("--")+1:]; W = a[0]; src = a[1] if len(a) > 1 else f"{R}/worlds/{W}/{W}.blend"; dst = (os.environ.get("FREEZE_DIR") or f"{R}/final")+f"/{W}.blend"; bad = []
bpy.ops.wm.open_mainfile(filepath=src, load_ui=False); s = bpy.context.scene; s.render.engine = "CYCLES"; look.apply(s, W, None, True); print("BURST FIX", look.burst_fix())
for i in bpy.data.images:                                                     # the published file itself: does its own plate path lead anywhere?
    if "/plates/" in i.filepath.replace("\\", "/") and not os.path.exists(bpy.path.abspath(i.filepath)): print("WARN path in the published file leads nowhere (pink ball outside r.mjs): %s -> %s" % (i.name, os.path.normpath(bpy.path.abspath(i.filepath))))
bpy.ops.wm.save_as_mainfile(filepath=dst, compress=True, copy=False)          # save first: relative paths need a home
for i in bpy.data.images:                                                     # finals read final/plates, relative to the file
    p = i.filepath.replace("\\", "/")
    if "/plates/" in p: i.filepath = "//plates/"+p.split("/plates/")[1].replace("_test/", "")
bad += look.pack()
for t in bpy.data.texts:
    if t.use_module: bad.append(("TEXT MODULE", t.name))
for coll in (bpy.data.objects, bpy.data.meshes, bpy.data.materials, bpy.data.node_groups, bpy.data.cameras, bpy.data.lights, bpy.data.worlds, bpy.data.scenes, bpy.data.shape_keys, bpy.data.curves):
    for i in coll:
        for h in (i, getattr(i, "node_tree", None)):
            ad = h and h.animation_data
            for d in (ad.drivers if ad else []):
                e = d.driver.expression
                if d.driver.type == "SCRIPTED" and not d.driver.is_simple_expression: bad.append(("DRIVER needs script", i.name, d.data_path, e[:60]))
for m in bpy.data.objects:
    for md in m.modifiers:
        if md.type in {"FLUID", "CLOTH", "SOFT_BODY", "PARTICLE_SYSTEM", "DYNAMIC_PAINT", "MESH_CACHE", "MESH_SEQUENCE_CACHE"}: bad.append(("SIM/CACHE", m.name, md.type))
if bpy.app.handlers.frame_change_pre or bpy.app.handlers.frame_change_post: bad.append(("HANDLERS (lost on reload)", len(bpy.app.handlers.frame_change_pre)))
cam = s.camera
if not cam: bad.append(("NO CAMERA",))
else:
    X = look.RANGE[W][1]+1; E = 1 if W == "window" else look.RANGE[W][0]
    for f in (E if W != "window" else 1756, E+15, X-45, X-1):
        s.frame_set(f); c = s.camera.data
        print("CAM f%d lens %.2f sensor %.1f fit %s dof %s" % (f, c.lens, c.sensor_width, c.sensor_fit, c.dof.use_dof))
        if abs(c.lens-24) > .05 or abs(c.sensor_width-36) > .01: bad.append(("LENS at join", f, round(c.lens, 2), c.sensor_width))
bpy.ops.wm.save_as_mainfile(filepath=dst, compress=True)
print("FREEZE %s %.0f MB problems: %d" % (W, os.path.getsize(dst)/1e6, len(bad)))
for b in bad: print("PROBLEM", b)
sys.stdout.flush(); os._exit(1 if bad else 0)
