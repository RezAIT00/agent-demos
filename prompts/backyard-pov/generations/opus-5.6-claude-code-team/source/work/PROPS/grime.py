"""Shared grime node groups. Built into work/PROPS/grime_lib.blend by:  python tools/q.py cpu -- blender -b -Y --factory-startup --python work/PROPS/grime.py
USE from another build script:
    import sys; sys.path.insert(0, ROOT + "/work/PROPS"); import grime
    g = grime.load()                                  # appends the groups, returns {name: node group}
    grime.dress(mat, dust=.5, smudge=.4, scratch=.2, wear=(r,g,b), seed=3)   # one call: wires everything in front of a Principled material
    grime.bake_wear(obj)                              # optional, writes the mesh attributes "wear" (outer edges) and "cavity" (inner corners) that EdgeWear reads
Groups (no AO, no Bevel, one or two image lookups each):
  PROPS_Dust       Shader in/out. Dust film + lint on faces that point up, stronger at grazing view. Amount 0..1 (.25 = wiped last week, .6 = top of a bookcase)
  PROPS_Smudge     Roughness in/out + Fac. Greasy finger marks and wiped patches. Amount .3 = table, .8 = TV remote / fridge handle
  PROPS_Scratch    Normal in/out + Fac. Hairline scratches, only visible in reflections
  PROPS_EdgeWear   Color in/out + Fac. Paint or varnish rubbed off on "wear" edges, dark dirt in "cavity" corners
  PROPS_WallGrime  Color + Roughness in/out. World height based: scuffs and dust line above the skirting, faint hand marks at 0.8-1.4 m
  PROPS_FloorDirt  Color + Roughness in/out. World XY: dull traffic patches, dried drips, grit. Optional Mask input (paint or distance) for the walking lane
  PROPS_Breakup    Color in/out. Slow uneven hue/value drift so no colour is flat
All scales are metres in world or object space (Coords socket: leave empty for world position, plug Texture Coordinate > Object for things that move)."""
import bpy, os, sys, math
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); LIB = os.path.join(ROOT, "work", "PROPS", "grime_lib.blend"); TEX = os.path.join(ROOT, "assets", "props_tex")
NAMES = "PROPS_Dust PROPS_Smudge PROPS_Scratch PROPS_EdgeWear PROPS_WallGrime PROPS_FloorDirt PROPS_Breakup".split()

def img(n):
    i = bpy.data.images.get("PROPS_" + n) or bpy.data.images.load(os.path.join(TEX, n)); i.name = "PROPS_" + n; i.colorspace_settings.name = "Non-Color"; return i

class G:
    """tiny node builder"""
    def __init__(s, name, ins, outs):
        s.t = bpy.data.node_groups.new(name, "ShaderNodeTree"); T = dict(F="NodeSocketFloat", C="NodeSocketColor", S="NodeSocketShader", V="NodeSocketVector")
        for n, k, *d in ins:
            q = s.t.interface.new_socket(n, in_out="INPUT", socket_type=T[k])
            if d and d[0] is not None: q.default_value = d[0]
            if k == "F" and len(d) > 1: q.min_value, q.max_value = d[1], d[2]
            if k == "V" and (not d or d[0] is None): q.hide_value = True
        for n, k in outs: s.t.interface.new_socket(n, in_out="OUTPUT", socket_type=T[k])
        s.i = s.t.nodes.new("NodeGroupInput"); s.o = s.t.nodes.new("NodeGroupOutput"); s.x = 0
    def n(s, kind, props=None, **inp):
        a = s.t.nodes.new("ShaderNode" + kind); s.x += 160; a.location = (s.x, 0)
        for k, v in (props or {}).items(): setattr(a, k, v)
        for k, v in inp.items(): s.put(a.inputs[int(k[1:]) if k[0] == "_" and k[1:].isdigit() else k.replace("__", " ")], v)
        return a
    def put(s, sock, v):
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, sock)
        elif isinstance(v, bpy.types.Node): s.t.links.new(v.outputs[0], sock)
        elif v is not None: sock.default_value = v
    def m(s, op, a, b=None, c=None, clamp=False): return s.n("Math", dict(operation=op, use_clamp=clamp), _0=a, _1=b, _2=c).outputs[0]
    def ramp(s, v, a, b, lo=0., hi=1.): return s.n("MapRange", dict(interpolation_type="SMOOTHSTEP"), Value=v, **{"From__Min": a, "From__Max": b, "To__Min": lo, "To__Max": hi}).outputs[0]
    def mix(s, f, a, b, blend="MIX"):
        q = s.t.nodes.new("ShaderNodeMix"); q.data_type = "RGBA"; q.blend_type = blend; s.x += 160; q.location = (s.x, -200); s.put(q.inputs[0], f); s.put(q.inputs[6], a); s.put(q.inputs[7], b); return q.outputs[2]
    def coords(s):
        """Coords input if plugged, else world position. An unplugged vector is (0,0,0), so length>0 decides"""
        g = s.n("NewGeometry"); u = s.n("VectorMath", dict(operation="LENGTH"), _0=s.i.outputs["Coords"]).outputs["Value"]; f = s.m("GREATER_THAN", u, 1e-7)
        q = s.t.nodes.new("ShaderNodeMix"); q.data_type = "VECTOR"; s.put(q.inputs[0], f); s.put(q.inputs[4], g.outputs["Position"]); s.put(q.inputs[5], s.i.outputs["Coords"]); return q.outputs[1], g
    def tex(s, name, co, size, off=None, blend=.25):
        """box-projected image, `size` metres per tile"""
        v = s.n("VectorMath", dict(operation="SCALE"), _0=co); s.put(v.inputs["Scale"], s.m("DIVIDE", 1.0, size)); v = v.outputs[0]
        if off is not None: v = s.n("VectorMath", dict(operation="ADD"), _0=v, _1=s.n("CombineXYZ", None, X=s.m("MULTIPLY", off, .377), Y=s.m("MULTIPLY", off, .719), Z=s.m("MULTIPLY", off, .531)).outputs[0]).outputs[0]
        a = s.n("TexImage", dict(image=img(name), projection="BOX", projection_blend=blend), Vector=v); return a.outputs[0]
    def out(s, **k):
        for n, v in k.items(): s.put(s.o.inputs[n.replace("__", " ")], v)
        return s.t

def build():
    for n in NAMES:
        if n in bpy.data.node_groups: bpy.data.node_groups.remove(bpy.data.node_groups[n])
    g = G("PROPS_Dust", [("Shader", "S"), ("Amount", "F", .35, 0, 1), ("Color", "C", (.42, .385, .33, 1)), ("Size", "F", .4, .02, 5), ("Seed", "F", 0, 0, 100), ("Lint", "F", 1, 0, 2), ("Coords", "V")], [("Shader", "S"), ("Fac", "F")]); I = g.i.outputs
    co, geo = g.coords(); up = g.ramp(g.n("SeparateXYZ", None, _0=geo.outputs["Normal"]).outputs[2], .35, .95)
    d = g.tex("g_dust.jpg", co, I["Size"], I["Seed"]); c = g.tex("g_cloud.jpg", co, g.m("MULTIPLY", I["Size"], 1.9), I["Seed"])
    film = g.m("MULTIPLY", g.m("MULTIPLY", d, 1.5), g.ramp(c, .22, .78, .35, 1.25)); lint = g.m("MULTIPLY", g.ramp(d, .42, .7), I["Lint"])
    face = g.n("LayerWeight", None, Blend=.32).outputs["Facing"]; graze = g.m("MULTIPLY_ADD", g.m("POWER", face, 2.2), 1.6, .55)
    f = g.m("MULTIPLY", g.m("MULTIPLY", g.m("ADD", g.m("MULTIPLY", film, graze), g.m("MULTIPLY", lint, .9)), I["Amount"]), up, clamp=True); f = g.m("MINIMUM", f, .92)
    b = g.n("BsdfDiffuse", None, Color=g.mix(g.ramp(d, .5, .9), I["Color"], (.62, .6, .57, 1)), Roughness=1.0); g.out(Shader=g.n("MixShader", None, _0=f, _1=I["Shader"], _2=b), Fac=f)

    g = G("PROPS_Smudge", [("Roughness", "F", .3, 0, 1), ("Amount", "F", .4, 0, 1), ("Size", "F", .3, .02, 5), ("Seed", "F", 0, 0, 100), ("Coords", "V")], [("Roughness", "F"), ("Fac", "F")]); I = g.i.outputs; co, geo = g.coords()
    a = g.tex("g_finger.jpg", co, I["Size"], I["Seed"]); s = g.tex("g_smudge.jpg", co, g.m("MULTIPLY", I["Size"], 2.3), I["Seed"]); f = g.m("MULTIPLY", g.m("ADD", g.m("MULTIPLY", a, .8), g.m("MULTIPLY", s, .55)), I["Amount"], clamp=True)
    g.out(Roughness=g.m("ADD", I["Roughness"], g.m("MULTIPLY", f, g.m("MULTIPLY", g.m("SUBTRACT", 1., I["Roughness"]), .62)), clamp=True), Fac=f)

    g = G("PROPS_Scratch", [("Amount", "F", .3, 0, 1), ("Size", "F", .25, .02, 5), ("Seed", "F", 0, 0, 100), ("Coords", "V"), ("Normal", "V")], [("Normal", "V"), ("Fac", "F")]); I = g.i.outputs; co, geo = g.coords()
    s = g.m("MULTIPLY", g.tex("g_scratch.jpg", co, I["Size"], I["Seed"]), g.ramp(g.tex("g_cloud.jpg", co, g.m("MULTIPLY", I["Size"], 2.7), I["Seed"]), .35, .7)); f = g.m("MULTIPLY", s, I["Amount"], clamp=True)
    b = g.n("Bump", dict(invert=True), Strength=I["Amount"], Distance=.0002, Height=s, Normal=I["Normal"]); g.out(Normal=b, Fac=f)

    g = G("PROPS_EdgeWear", [("Color", "C", (.5, .5, .5, 1)), ("Wear Color", "C", (.45, .32, .2, 1)), ("Dirt Color", "C", (.05, .04, .03, 1)), ("Wear", "F", .5, 0, 1), ("Dirt", "F", .5, 0, 1), ("Size", "F", .12, .01, 5), ("Seed", "F", 0, 0, 100), ("Coords", "V")], [("Color", "C"), ("Fac", "F"), ("Dirt", "F")]); I = g.i.outputs; co, geo = g.coords()
    n = g.m("ADD", g.m("MULTIPLY", g.tex("g_smudge.jpg", co, I["Size"], I["Seed"]), .7), g.m("MULTIPLY", g.tex("g_spots.jpg", co, I["Size"], I["Seed"]), .6))
    w = g.m("MULTIPLY", g.n("Attribute", dict(attribute_name="wear")).outputs["Fac"], I["Wear"]); cv = g.m("MULTIPLY", g.n("Attribute", dict(attribute_name="cavity")).outputs["Fac"], I["Dirt"])
    f = g.ramp(g.m("ADD", g.m("MULTIPLY", w, .62), g.m("MULTIPLY", n, .95)), .78, .95); f = g.m("MULTIPLY", g.m("MULTIPLY", f, g.ramp(w, .02, .2)), g.ramp(g.tex("g_cloud.jpg", co, g.m("MULTIPLY", I["Size"], 3.1), I["Seed"]), .5, .68)); k = g.m("MULTIPLY", cv, g.m("ADD", .45, n), clamp=True)
    g.out(Color=g.mix(k, g.mix(f, I["Color"], I["Wear Color"]), I["Dirt Color"]), Fac=f, Dirt=k)

    g = G("PROPS_WallGrime", [("Color", "C", (.75, .73, .69, 1)), ("Roughness", "F", .6, 0, 1), ("Amount", "F", .5, 0, 1), ("Seed", "F", 0, 0, 100), ("Coords", "V")], [("Color", "C"), ("Roughness", "F"), ("Fac", "F")]); I = g.i.outputs; co, geo = g.coords()
    z = g.n("SeparateXYZ", None, _0=co).outputs[2]; sm = g.tex("g_smudge.jpg", co, .9, I["Seed"]); sp = g.tex("g_spots.jpg", co, .55, I["Seed"]); cl = g.tex("g_cloud.jpg", co, 2.6, I["Seed"]); fi = g.tex("g_finger.jpg", co, .42, I["Seed"])
    low = g.m("MULTIPLY", g.ramp(z, .55, .08), g.m("ADD", g.m("MULTIPLY", sm, .5), g.m("MULTIPLY", sp, 1.1))); hand = g.m("MULTIPLY", g.m("MULTIPLY", g.ramp(z, .75, .95), g.ramp(z, 1.55, 1.3)), g.m("MULTIPLY", fi, g.ramp(cl, .55, .8, 0, .55)))
    f = g.m("MULTIPLY", g.m("ADD", g.m("ADD", low, hand), g.m("MULTIPLY", g.ramp(cl, .4, .9), .16)), I["Amount"], clamp=True)
    g.out(Color=g.mix(g.m("MULTIPLY", f, .55), I["Color"], (.23, .19, .15, 1)), Roughness=g.m("SUBTRACT", I["Roughness"], g.m("MULTIPLY", hand, g.m("MULTIPLY", I["Amount"], .5)), clamp=True), Fac=f)

    g = G("PROPS_FloorDirt", [("Color", "C", (.35, .22, .13, 1)), ("Roughness", "F", .35, 0, 1), ("Amount", "F", .5, 0, 1), ("Mask", "F", .4, 0, 1), ("Seed", "F", 0, 0, 100), ("Coords", "V")], [("Color", "C"), ("Roughness", "F"), ("Fac", "F")]); I = g.i.outputs; co, geo = g.coords()
    sm = g.tex("g_smudge.jpg", co, 1.3, I["Seed"]); sp = g.tex("g_spots.jpg", co, .8, I["Seed"]); cl = g.tex("g_cloud.jpg", co, 3.1, I["Seed"]); d = g.tex("g_dust.jpg", co, .55, I["Seed"])
    f = g.m("MULTIPLY", g.m("ADD", g.m("MULTIPLY", sm, g.m("ADD", g.m("MULTIPLY", I["Mask"], .9), g.m("MULTIPLY", cl, .5))), g.m("MULTIPLY", sp, .35)), I["Amount"], clamp=True); gr = g.m("MULTIPLY", g.ramp(d, .5, .8), g.m("MULTIPLY", I["Amount"], .7), clamp=True)
    g.out(Color=g.mix(gr, g.mix(g.m("MULTIPLY", f, .3), I["Color"], (.33, .29, .24, 1)), (.45, .42, .37, 1)), Roughness=g.m("ADD", I["Roughness"], g.m("MULTIPLY", g.m("ADD", f, gr), .4), clamp=True), Fac=f)

    g = G("PROPS_Breakup", [("Color", "C", (.5, .5, .5, 1)), ("Amount", "F", .3, 0, 1), ("Size", "F", .5, .01, 10), ("Seed", "F", 0, 0, 100), ("Coords", "V")], [("Color", "C")]); I = g.i.outputs; co, geo = g.coords()
    a = g.tex("g_cloud.jpg", co, I["Size"], I["Seed"]); b = g.tex("g_cloud.jpg", co, g.m("MULTIPLY", I["Size"], .37), I["Seed"]); q = g.m("MULTIPLY", g.m("SUBTRACT", a, .5), I["Amount"])
    h = g.n("HueSaturation", None, Hue=g.m("ADD", .5, g.m("MULTIPLY", q, .035)), Saturation=g.m("ADD", 1., g.m("MULTIPLY", g.m("SUBTRACT", b, .5), g.m("MULTIPLY", I["Amount"], -.6))), Value=g.m("ADD", 1., g.m("MULTIPLY", g.m("ADD", q, g.m("MULTIPLY", g.m("SUBTRACT", b, .5), g.m("MULTIPLY", I["Amount"], .5))), .7)), Color=I["Color"]); g.out(Color=h)
    return {n: bpy.data.node_groups[n] for n in NAMES}

def load():
    miss = [n for n in NAMES if n not in bpy.data.node_groups]
    if miss:
        with bpy.data.libraries.load(LIB, link=False) as (s, d): d.node_groups = [n for n in miss if n in s.node_groups]
        for i in bpy.data.images:
            if i.name.startswith("PROPS_g_"): i.filepath = os.path.join(TEX, os.path.basename(bpy.path.abspath(i.filepath)))
    return {n: bpy.data.node_groups[n] for n in NAMES if n in bpy.data.node_groups}

def dress(mat, dust=0., smudge=0., scratch=0., wear=None, dirt=0., breakup=0., seed=0., size=1., obj_coords=True):
    """Insert the groups in front of the material's first Principled BSDF. 0 / None = leave out"""
    g = load(); t = mat.node_tree; N, K = t.nodes, t.links; p = next((n for n in N if n.type == "BSDF_PRINCIPLED"), None)
    if p is None: return mat
    tc = N.new("ShaderNodeTexCoord").outputs["Object"] if obj_coords else None
    def add(name, **v):
        a = N.new("ShaderNodeGroup"); a.node_tree = g[name]
        for k, x in v.items(): a.inputs[k.replace("__", " ")].default_value = x
        if "Seed" in a.inputs: a.inputs["Seed"].default_value = seed
        if tc: K.new(tc, a.inputs["Coords"])
        return a
    def splice(sock, a, i, o):
        s = p.inputs[sock]
        if s.is_linked: K.new(s.links[0].from_socket, a.inputs[i])
        elif sock != "Normal": a.inputs[i].default_value = s.default_value
        K.new(a.outputs[o], s)
    if breakup: splice("Base Color", add("PROPS_Breakup", Amount=breakup, Size=.5 * size), "Color", "Color")
    if wear is not None or dirt: splice("Base Color", add("PROPS_EdgeWear", Wear__Color=(*(wear or (.4, .3, .2)), 1), Wear=.8 if wear else 0., Dirt=dirt, Size=.12 * size), "Color", "Color")
    if scratch: splice("Normal", add("PROPS_Scratch", Amount=scratch, Size=.25 * size), "Normal", "Normal")
    if smudge: splice("Roughness", add("PROPS_Smudge", Amount=smudge, Size=.3 * size), "Roughness", "Roughness")
    if dust:
        a = add("PROPS_Dust", Amount=dust, Size=.4 * size)
        for l in list(p.outputs[0].links): to = l.to_socket; K.remove(l); K.new(a.outputs[0], to)
        K.new(p.outputs[0], a.inputs["Shader"])
    return mat

def bake_wear(ob, radius=2):
    """vertex attributes from the mesh's own curvature: wear = convex edges, cavity = concave corners. Needs some bevel or density to look good"""
    import bmesh, numpy as np
    me = ob.data; bm = bmesh.new(); bm.from_mesh(me); bm.normal_update(); n = len(bm.verts); w = np.zeros(n); c = np.zeros(n)
    for e in bm.edges:
        if len(e.link_faces) == 2:
            a = e.calc_face_angle_signed(0.)
            for v in e.verts:
                if a > 0: w[v.index] = max(w[v.index], a)
                else: c[v.index] = max(c[v.index], -a)
    bm.free()
    for k, d in (("wear", w), ("cavity", c)):
        at = me.attributes.get(k) or me.attributes.new(k, "FLOAT", "POINT"); at.data.foreach_set("value", np.clip(d / .5, 0, 1).astype("f"))

if __name__ == "__main__":
    bpy.ops.wm.read_factory_settings(use_empty=True); g = build()
    for x in g.values(): x.use_fake_user = True; x.asset_mark()
    for m, k in (("PROPS_demo_painted_wood", dict(dust=.45, smudge=.4, scratch=.3, wear=(.4, .27, .16), dirt=.6, breakup=.4)),):
        a = bpy.data.materials.new(m); a.use_nodes = True; a.use_fake_user = True; a.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (.55, .56, .5, 1); dress(a, **k)
    bpy.ops.wm.save_as_mainfile(filepath=LIB + ".tmp.blend"); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_mainfile(); os.replace(LIB + ".tmp.blend", LIB); print("GRIME LIB", list(g))
