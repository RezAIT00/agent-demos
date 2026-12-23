import sys, os; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
ws.fresh()
for f in sys.argv[sys.argv.index("--")+1:]:
    new, act = load_model(f); print("\nFILE", f)
    for a in act: print("  ACT", a.name, tuple(a.frame_range))
    for o in new: print("  OBJ", o.name, o.type, "par", o.parent.name if o.parent else None, "dim", [round(x, 2) for x in o.dimensions], len(o.data.vertices) if o.type == "MESH" else (len(o.data.bones) if o.type == "ARMATURE" else ""), [m.name for m in o.data.materials] if o.type == "MESH" else "") if o.type in ("MESH", "ARMATURE") else None
    if "-b" in os.environ.get("INSP", ""):
        for o in new:
            if o.type == "ARMATURE": print("  BONES", [(b.name, [round(x, 2) for x in o.matrix_world @ b.head_local]) for b in o.data.bones])
    purge(new)
