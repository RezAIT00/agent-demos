import bpy, collections
def walk(nt, mult=1):
    out = collections.Counter()
    for n in nt.nodes:
        if n.type == 'GROUP' and n.node_tree: out += walk(n.node_tree)
        else:
            k = n.type
            if k in ('TEX_NOISE',): k += f"_{n.noise_dimensions}"; d = n.inputs["Detail"]; out["octaves"] += int((d.default_value if not d.is_linked else 5) + 1)
            out[k] += 1
    return out
rows = []; use = collections.Counter(); tri = collections.Counter()
for o in bpy.context.scene.objects:
    if o.hide_render: continue
    for sl in o.material_slots:
        if sl.material: use[sl.material.name] += 1; tri[sl.material.name] += len(o.data.polygons) if o.type == 'MESH' else 0
for m in bpy.data.materials:
    if use[m.name] and m.node_tree: rows.append((walk(m.node_tree), m.name))
rows.sort(key=lambda r: -(r[0]["octaves"] * (1 + 2 * bool(r[0]["BUMP"])) + 20 * r[0]["BSDF_PRINCIPLED"]))
for c, n in rows[:30]:
    b = {k: v for k, v in c.items() if k.startswith("BSDF") or k in ("ADD_SHADER", "MIX_SHADER", "SUBSURFACE_SCATTERING", "AMBIENT_OCCLUSION", "BEVEL", "DISPLACEMENT")}
    print(f"SHADER {n[:34]:34s} nodes {sum(c.values()) - c['octaves']:4d} octaves {c['octaves']:4d} noise {sum(v for k,v in c.items() if k.startswith('TEX_NOISE'))} voro {c['TEX_VORONOI']} img {c['TEX_IMAGE']} bump {c['BUMP']} {b} x{use[n]}")
print("SHADER lights", [(o.name, round(o.data.energy, 1)) for o in bpy.context.scene.objects if o.type == 'LIGHT' and not o.hide_render][:60])
print("SHADER features", [(m.name, i.name, round(i.default_value, 3)) for m in bpy.data.materials if use[m.name] and m.node_tree for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED' for i in n.inputs if i.name in ("Subsurface Weight", "Transmission Weight", "Sheen Weight") and (i.is_linked or i.default_value > 0)][:40])
