import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
for f in sys.argv[sys.argv.index("--")+1:]:
    bpy.ops.wm.read_factory_settings(use_empty=True); o, a = load_model(f); print("==", os.path.basename(f), [(q.name, q.type, len(q.data.vertices) if q.type == "MESH" else "", tuple(round(v, 2) for v in q.dimensions), tuple(round(v, 3) for v in q.scale)) for q in o], "actions", len(a))
    for q in o:
        if q.type == "ARMATURE":
            for b in q.data.bones: h = q.matrix_world @ b.head_local; t = q.matrix_world @ b.tail_local; print("  ", b.name, "<", b.parent.name if b.parent else "-", [round(v, 2) for v in h], [round(v, 2) for v in t])
