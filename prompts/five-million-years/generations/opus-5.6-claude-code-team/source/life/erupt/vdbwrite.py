"""Writes smoke grids to VDB files next to the simulation, so that the graphics card never waits for the disk or the processor.
Started by run_main.py. One JSON line in (shared memory block, grids, file), one line out when the file is written."""
import sys, os, json, time
import numpy as np
from multiprocessing import shared_memory
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
if __name__ == "__main__":
    from vdbmod import openvdb as vdb
    M = {}
    for line in sys.stdin:
        j = json.loads(line); n = j["shm"]
        if n not in M: M[n] = shared_memory.SharedMemory(name=n)
        G = []; t = time.time()
        for g in j["grids"]:
            a = np.ndarray(g["shape"], np.float16, M[n].buf, g["off"]).astype(np.float32)
            v = vdb.FloatGrid(); v.copyFromArray(a, ijk=tuple(g["lo"])); v.prune(); v.name = g["name"]; v.saveFloatAsHalf = True; v.transform = vdb.createLinearTransform(g["mat"]); G.append(v)
        tmp = j["out"] + ".part"; vdb.write(tmp, grids=G); os.replace(tmp, j["out"]); print(json.dumps({"out": j["out"], "mb": os.path.getsize(j["out"]) / 1e6, "s": time.time() - t}), flush=True)
