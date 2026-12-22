"""Fill my disk caches (forest table, vents, bombs) outside Blender, so that no render waits for them. Run after Land puts up new maps or after changing plants/placement."""
import sys, os, types, time
sys.modules.setdefault("bpy", types.ModuleType("bpy")); H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H, os.path.join(H, "../shared"), os.path.join(H, "../land")]
import choreo as C, api, lf_forest as F
t = time.time(); C.vent_z(0); C.bomb_paths(); print("eruption", round(time.time() - t, 1), flush=True); r = F.load(api); print("forest", len(r[1]), "plants", round(time.time() - t, 1), "s", api.meta()["layers"]["height"]["file"])
