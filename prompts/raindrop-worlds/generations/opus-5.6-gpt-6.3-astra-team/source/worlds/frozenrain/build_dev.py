r"""FROZENRAIN (world 4, frames 961-1260 + plates 916-960).  blender -b --python build_dev.py -- [--grey] [--out file.blend]"""
import os, sys, math, time
if sys.platform == "win32":
    import ctypes; k = ctypes.windll.kernel32; k.SetPriorityClass(k.GetCurrentProcess(), 0x4000)
import bpy, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = r"{{FOLDER}}" if sys.platform == "win32" else os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [HERE, os.path.join(ROOT, "shared")]
argv = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
GREY = "--grey" in argv; OUT = argv[argv.index("--out")+1] if "--out" in argv else os.path.join(HERE if os.path.basename(HERE) == "frozenrain" else os.path.dirname(HERE), "frozenrain.blend" if os.path.basename(HERE) == "pub" else "frozenrain_dev.blend")
if __name__ == "__main__" and "--noram" not in argv:
    import ramgate; ramgate.enter(heavy=False)
import fr_motion as M, fr_nodes as N
from fr_motion import IX, FR
T0 = time.time()
def log(*a): print("FR %.0fs" % (time.time()-T0), *a, flush=True)

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.name = "FR_scene"
    s.render.resolution_x, s.render.resolution_y, s.render.fps = 1080, 1350, 30; s.frame_start, s.frame_end = 961, 1260
    s.render.engine = "CYCLES"; return s
def coll(name, parent=None):
    c = bpy.data.collections.new(name); (parent or bpy.context.scene.collection).children.link(c); return c
def obj(name, data, c, parent=None, loc=None, rot=None, scale=None):
    o = bpy.data.objects.new(name, data); c.objects.link(o)
    if parent: o.parent = parent
    if loc is not None: o.location = loc
    if rot is not None: o.rotation_euler = rot
    if scale is not None: o.scale = scale
    return o

def camera(s):
    cd = bpy.data.cameras.new("FR_cam"); cam = obj("FR_cam", cd, s.collection); s.camera = cam; cd.sensor_width = 36; cd.sensor_fit = "AUTO"; cd.clip_start = .004; cd.clip_end = 6000
    cam.rotation_mode = "XYZ"
    for i in range(3): N.key_path(cam, "location", FR, M.CAM_POS[:, i], i)
    N.key_path(cam, "rotation_euler", FR, np.radians(90+M.CAM_PITCH), 0); N.key_path(cam, "rotation_euler", FR, np.radians(-M.CAM_YAW), 2)
    # roll is about the view axis: use a child-free trick, euler order XYZ applies X, then Y, then Z -> put roll first through delta matrix
    if np.abs(M.CAM_ROLL).max() > 0:
        cam.rotation_mode = "QUATERNION"; Q = np.zeros((len(FR), 4))
        from mathutils import Matrix
        prev = None
        for j, f in enumerate(FR):
            q = Matrix([list(r) for r in M.cam_axes(f)]).to_quaternion()
            if prev and prev.dot(q) < 0: q.negate()
            Q[j] = q[:]; prev = q
        for i in range(4): N.key_path(cam, "rotation_quaternion", FR, Q[:, i], i)
    N.key_path(cd, "lens", FR, M.CAM_LENS); return cam

def slabs(s):
    """one empty per slab, everything on that slab is its child: x across, y along (0..26), z up"""
    c = coll("FR_slabs"); E = []
    for k in range(M.NS):
        e = obj("FR_slab_%02d" % k, None, c); e.empty_display_size = 2; e.rotation_mode = "XYZ"
        if k < M.IFOLD: e.location = M.SLAB_P[0, k]
        else:
            for i in (1, 2): N.key_path(e, "location", FR, M.SLAB_P[:, k, i], i)
            N.key_path(e, "rotation_euler", FR, M.SLAB_TH[:, k], 0)
        E.append(e)
    return E, c

def main():
    s = fresh(); log("start grey" if GREY else "start full")
    camera(s); E, cs = slabs(s)
    import fr_city, fr_water, fr_light, fr_street
    fr_city.build(s, E, coll, obj, GREY, log)
    fr_light.build(s, E, coll, obj, GREY, log)
    fr_street.build(s, E, coll, obj, GREY, log)
    fr_water.build(s, E, coll, obj, GREY, log)
    if not GREY:
        for i in bpy.data.images:
            if i.source == "FILE" and not i.packed_file and i.filepath and "plates" not in i.filepath: i.pack()
    bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True); log("saved", OUT, "%.0f MB" % (os.path.getsize(OUT)/1e6), "objects", len(bpy.data.objects))
if __name__ == "__main__": main()
