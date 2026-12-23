"""Finds materials whose pattern would slide or jump when a slice moves, folds or turns over.
  python tools/ws.py cpu --mem 9 -- blender -b --factory-startup --python tools/spacecheck.py -- countries/jp/jp.blend [more.blend ...]
World-space sources inside a material: Geometry > Position, Normal, True Normal, and Texture Coordinate > Object with a named object.
Fine and not reported: a normal that goes into a Normal input, and anything that passes a Vector Transform from World to Object first.
Fix: Texture Coordinate > Object for the position, Vector Transform (Normal, World to Object) for the normal. shared/a2lib.py has pos() and nrm_slice().
"""
import bpy, sys, os, collections
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def targets(sock, tree, seen):
    """nodes a socket really reaches, through reroutes"""
    for l in tree.links:
        if l.from_socket == sock:
            if l.to_node.type == "REROUTE":
                if l.to_node.name not in seen:
                    seen.add(l.to_node.name)
                    yield from targets(l.to_node.outputs[0], tree, seen)
            else:
                yield l.to_node, l.to_socket


def check(tree):
    out = []
    for n in tree.nodes:
        if n.type == "NEW_GEOMETRY":
            for name in ("Position", "Normal", "True Normal"):
                for node, s in targets(n.outputs[name], tree, set()):
                    if name != "Position" and (s.name == "Normal" or "Normal" in s.name and node.type.startswith("BSDF")):
                        continue
                    if node.type == "VECT_TRANSFORM" and node.convert_from == "WORLD" and node.convert_to == "OBJECT":
                        continue
                    out.append(f"{name}>{node.type}")
        elif n.type == "TEX_COORD" and n.object and any(targets(n.outputs["Object"], tree, set())):
            out.append(f"Object({n.object.name})")
        elif n.type == "GROUP" and n.node_tree:
            out += [f"[{n.node_tree.name}] {x}" for x in check(n.node_tree)]
    return out


for f in sys.argv[sys.argv.index("--") + 1:]:
    p = f if os.path.isabs(f) else os.path.join(R, f)
    bpy.ops.wm.open_mainfile(filepath=p, load_ui=False)
    use = collections.Counter()
    for o in bpy.data.objects:
        for s in o.material_slots:
            if s.material:
                use[s.material] += 1
    bad = [(m, check(m.node_tree)) for m in bpy.data.materials if m.node_tree]
    bad = [(m, b) for m, b in bad if b]
    print(f"\n### {f}: {len(bad)} of {len(bpy.data.materials)} materials use world space")
    for m, b in sorted(bad, key=lambda x: -use[x[0]]):
        lib = os.path.basename(m.library.filepath) if m.library else "own"
        c = collections.Counter(b)
        print(f"  {m.name[:34]:34} {lib[:22]:22} on {use[m]:4} objects  " + ", ".join(f"{k} x{v}" if v > 1 else k for k, v in list(c.items())[:4]))
