"""world/wisps.blend: thin shreds of cloud drifting through the open gaps (collection WS_WISPS, world space). assemble.py keys the material value AMT with the gap."""
import sys, os, math
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); sys.path[:0] = [H, os.path.join(RT, "lib"), os.path.join(RT, "shared")]
import bpy, numpy as np, wscommon as ws, water as W
from ntree import NT, material
ws.fresh(); sc = bpy.context.scene; g = np.random.default_rng(12); P = []
for i in range(64):
    k = i % 8; a = math.radians(45 * k + 22.5); u, n = np.array([math.sin(a), math.cos(a), 0]), np.array([math.cos(a), -math.sin(a), 0]); r = 140 + 1150 * ((i // 8 + g.random()) / 8); z = -g.uniform(95, 330); v = u * g.uniform(1.5, 5) * g.choice((-1, 1)) + n * g.normal() * .6 + (0, 0, g.uniform(-.2, .7)); L = g.uniform(35, 85); lat = g.normal() * 16; sd = g.random()
    for j in range(g.integers(6, 11)):
        q = g.normal() * .55; P.append((*(u * (r + q * L) + n * (lat + g.normal() * 8 + 9 * math.sin(q * 3 + i)) + (0, 0, z + g.normal() * 5 + 10 * q * g.normal())), *v, L * g.uniform(.3, .75), g.uniform(7, 20), g.uniform(2.5, 7), math.pi / 2 - a + g.normal() * .35, sd + g.random() * .2))
P = np.array(P); c = bpy.data.collections.new("WS_WISPS"); sc.collection.children.link(c)
ob = W._mesh("WS_WISPS", P[:, :3], np.zeros((0, 4), np.int32), c, attrs={k: P[:, 3 + i] for i, k in enumerate(("vx", "vy", "vz", "sx", "sy", "sz", "rz", "seed"))})
G = bpy.data.node_groups.new("WS_WISPS", "GeometryNodeTree"); G.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); G.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); t = NT(G); i, o = t.n("NodeGroupInput").outputs, t.n("NodeGroupOutput"); at = {}
for k in ("vx", "vy", "vz", "sx", "sy", "sz", "rz", "seed"): q = t.n("GeometryNodeInputNamedAttribute", data_type="FLOAT"); q.inputs["Name"].default_value = k; at[k] = q.outputs[0]
sec = t.n("GeometryNodeInputSceneTime").outputs["Seconds"]; sp = t.n("GeometryNodeSetPosition"); t.l(i[0], sp.inputs["Geometry"]); t.l(t.v("SCALE", t.xyz(at["vx"], at["vy"], at["vz"]), sec), sp.inputs["Offset"])
ic = t.n("GeometryNodeMeshIcoSphere"); ic.inputs["Subdivisions"].default_value = 4; sm = t.n("GeometryNodeSetShadeSmooth"); t.l(ic.outputs[0], sm.inputs[0]); ip = t.n("GeometryNodeInstanceOnPoints"); t.l(sp.outputs[0], ip.inputs["Points"]); t.l(sm.outputs[0], ip.inputs["Instance"]); t.l(t.xyz(0., 0., at["rz"]), ip.inputs["Rotation"]); t.l(t.xyz(at["sx"], at["sy"], at["sz"]), ip.inputs["Scale"])
s_ = t.n("GeometryNodeStoreNamedAttribute", data_type="FLOAT", domain="INSTANCE"); s_.inputs["Name"].default_value = "sd"; t.l(ip.outputs[0], s_.inputs["Geometry"]); t.l(at["seed"], s_.inputs["Value"])
m, x = material("WS_WISP"); geo = x.n("NewGeometry"); sd = x.n("Attribute", attribute_name="sd", attribute_type="INSTANCER").outputs["Fac"]; pos = geo.outputs["Position"]; time = x.time()
fc = x.m("ABSOLUTE", x.v("DOT_PRODUCT", x.n("TexCoord").outputs["Object"], x.v("NORMALIZE", x.n("VectorTransform", vector_type="VECTOR", convert_from="WORLD", convert_to="OBJECT").outputs[0])))      # soft towards the outline of the stretched ball
vt = next(q for q in m.node_tree.nodes if q.bl_idname == "ShaderNodeVectorTransform"); x.l(geo.outputs["Incoming"], vt.inputs[0])
nz = x.noise(x.v("MULTIPLY", pos, (1 / 30., 1 / 30., 1 / 13.)), 1., 6, .66, dist=.9, w=x.add(x.mul(sd, 9.), x.mul(time, .035)))
al = x.mul(x.m("POWER", fc, 2.), x.ramp(nz, .46, .78), x.ramp(x.n("LightPath").outputs["Ray Length"], 25., 130.), x.val("AMT", 1.), .26); al = x.mul(al, x.m("SUBTRACT", 1., geo.outputs["Backfacing"]))
sun = x.n("Emission"); sun.inputs[0].default_value = (1., .80, .58, 1); x.l(x.mul(al, .55), sun.inputs[1])      # light that has gone through the shred: the lamp alone leaves it grey
x.out(x.adds(W._water_white(x, al), sun.outputs[0])); mt = t.n("GeometryNodeSetMaterial"); mt.inputs["Material"].default_value = m; t.l(s_.outputs[0], mt.inputs[0]); t.l(mt.outputs[0], o.inputs[0]); ob.modifiers.new("w", "NODES").node_group = G; ob.visible_shadow = ob.visible_diffuse = False
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(H, "wisps.blend"), compress=True); print("WISPS", len(P))
