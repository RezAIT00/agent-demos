# timing variants: builds the dev world, then switches one suspect off. The variant's name is in cost_variant.txt
import os
H = r"{{FOLDER}}\worlds\insideout"; V = open(H+r"\cost_variant.txt").read().strip(); exec(compile(open(H+r"\build_dev.py", encoding="utf8").read(), "build_dev.py", "exec"))
def plain(l, c, e):
    l.use_nodes = False; l.color = c
if V == "nolamps": [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.name.startswith("IO_lamp_")]
if V == "plaindusk":
    for o in bpy.data.objects:
        if o.name.startswith("IO_dusk"): plain(o.data, (.08, .26, 1.), 1)
if V == "plainsun":
    for o in bpy.data.objects:
        if o.name.startswith("IO_sunlight"): plain(o.data, (1., .50, .17), 1)
if V == "nolink":
    for n in ("IO_dusk_flat", "IO_sunlight_flat"): bpy.data.objects.remove(bpy.data.objects[n])
    for n in ("IO_dusk", "IO_sunlight"): bpy.data.objects[n].light_linking.receiver_collection = None
if V == "plainslate":
    b = [x for x in bpy.data.materials["IO_mt_slate_mat"].node_tree.nodes if x.type == "BSDF_PRINCIPLED"][0]; nt = bpy.data.materials["IO_mt_slate_mat"].node_tree
    for k in ("Base Color", "Emission Color", "Emission Strength"): [nt.links.remove(l) for l in list(b.inputs[k].links)]
    b.inputs["Base Color"].default_value = (.03, .08, .1, 1)
if os.path.exists(H+r"\cost_none"): pass
print("VARIANT", V)
