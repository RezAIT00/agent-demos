"""Fire & Life: eruption, forest, palms, birds, the next eruption. build(scene, quality), update(scene, t, quality)."""
import os, sys, time, traceback, importlib
import bpy
HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path: sys.path.insert(0, HERE)
NAMES = ["lf_erupt", "lf_forest", "lf_birds", "lf_next"]
if os.environ.get("LIFE_ONLY"): NAMES = os.environ["LIFE_ONLY"].split(",")
MODS = []
def build(scene, quality):
    MODS.clear(); col = bpy.data.collections.new("Life"); scene.collection.children.link(col)
    for n in NAMES:
        if not os.path.exists(os.path.join(HERE, n + ".py")): continue
        s = time.time()
        try: m = importlib.import_module(n); m.build(scene, col, quality); MODS.append(m)
        except Exception: print("LIFE PART FAILED (build)", n); traceback.print_exc()
        print(f"  life build {n} {time.time() - s:.1f} s", flush=True)
def update(scene, t, quality):
    log = []
    for m in MODS:
        s = time.time()
        try: m.update(scene, t, quality)
        except Exception: print("LIFE PART FAILED (update)", m.__name__, t); traceback.print_exc()
        log.append(f"{m.__name__} {time.time() - s:.2f}")
    print("  life update", ", ".join(log), flush=True)
def prepare(t):
    """slow file work for the next frame, in a thread while this one renders"""
    for m in MODS:
        if hasattr(m, "prepare"): m.prepare(t)
