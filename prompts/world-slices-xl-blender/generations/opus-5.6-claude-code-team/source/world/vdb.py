"""npy -> VDB (Blender python has openvdb, system python has numba). blender -b --python world/vdb.py"""
import sys, os, time
import numpy as np, openvdb as vdb
C = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cache")
for ring in sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ("near", "mid", "far", "tower0", "tower1", "tower2", "puff0", "puff1", "puff2"):
    t = time.time()
    a = np.load(os.path.join(C, f"clouds_{ring}.npy")).astype(np.float32)
    meta = dict(np.load(os.path.join(C, f"clouds_{ring}_meta.npz")))
    v = float(meta["vox"])
    g = vdb.FloatGrid(0.0); g.name = "density"; g.gridClass = vdb.GridClass.FOG_VOLUME
    g.copyFromArray(a, tolerance=0.004)
    g.prune(0.004)
    x0, z0 = float(meta["x0"]) + v / 2, float(meta["z0"]) + v / 2
    g.transform = vdb.createLinearTransform([[v, 0, 0, 0], [0, v, 0, 0], [0, 0, v, 0], [x0, x0, z0, 1]])
    g.saveFloatAsHalf = True
    p = os.path.join(C, f"clouds_{ring}.vdb")
    vdb.write(p, grids=[g])
    print("VDB", ring, g.activeVoxelCount(), os.path.getsize(p) >> 20, "MB", round(time.time() - t, 1))
