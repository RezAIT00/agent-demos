"""practical lights that follow the custom property `night` (0-1) of the empty <cc>_NIGHT"""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
def _drive(fc_owner, path, ob, a, b, idx=-1):
    d = fc_owner.driver_add(path).driver; d.type = "SCRIPTED"; v = d.variables.new(); v.name = "v"; v.type = "SINGLE_PROP"; v.targets[0].id = ob; v.targets[0].data_path = '["night"]'; d.expression = f"{a:.4g}+{b-a:.4g}*v"
def switch(cc, parent):
    e = bpy.data.objects.new(cc + "_NIGHT", None); e.empty_display_size = 5; parent.objects.link(e); e["night"] = 0.0; e.id_properties_ui("night").update(min=0.0, max=1.0); return e
def nightify(ob, scale={}, glow={}, lamps={}):
    """scale: material -> (day, night) factor on every emission strength in it. glow: material -> (colour or None for its own colour, strength at night). lamps: light name prefix -> (day, night) watts"""
    done = []
    for m in [m for m in bpy.data.materials if not m.library and m.node_tree]:
        k = m.name.split(".")[0]; t = m.node_tree
        if k in scale:
            a, b = scale[k]; v = t.nodes.new("ShaderNodeValue"); _drive(v.outputs[0], "default_value", ob, a, b)
            for n in list(t.nodes):
                s = n.inputs["Strength"] if n.type == "EMISSION" else n.inputs["Emission Strength"] if n.type == "BSDF_PRINCIPLED" else None
                if s is None or (n.type == "BSDF_PRINCIPLED" and not s.links and s.default_value == 0): continue
                x = t.nodes.new("ShaderNodeMath"); x.operation = "MULTIPLY"; x.inputs[0].default_value = s.default_value
                if s.links: t.links.new(s.links[0].from_socket, x.inputs[0])
                t.links.new(v.outputs[0], x.inputs[1]); t.links.new(x.outputs[0], s); done.append(k)
        if k in glow:
            c, b = glow[k]; v = t.nodes.new("ShaderNodeValue"); _drive(v.outputs[0], "default_value", ob, 0, b)
            for n in [n for n in t.nodes if n.type == "BSDF_PRINCIPLED"]:
                i = n.inputs["Emission Color"]; bc = n.inputs["Base Color"]
                if c is not None: i.default_value = (*c, 1)
                elif bc.links: t.links.new(bc.links[0].from_socket, i)
                else: i.default_value = bc.default_value[:]
                t.links.new(v.outputs[0], n.inputs["Emission Strength"]); done.append(k)
            m.cycles.emission_sampling = "NONE"
    for l in [l for l in bpy.data.lights if not l.library]:
        for k, (a, b) in lamps.items():
            if l.name.startswith(k): _drive(l, "energy", ob, a, b); done.append(l.name)
    print("NIGHT", ob.name, sorted(set(done)), "missing", [k for k in list(scale) + list(glow) if k not in done])
def carlights(name, c, L=2.42, w=.62, z=.68):
    """head and tail lamps for the shared cars: same path data, so they ride along"""
    n = mat("nl_head"); n.out(n.shader("Emission", Color=(1, .90, .72), Strength=1.0)); n = mat("nl_tail"); n.out(n.shader("Emission", Color=(1, .03, .01), Strength=1.0)); mb = MB()
    for s in (-1, 1): mb.box((s*w, L, z), (.26, .05, .15), 0); mb.box((s*w, -L, z + .08), (.28, .05, .12), 1)
    return mb.ob(name, c, [bpy.data.materials["nl_head"], bpy.data.materials["nl_tail"]])
