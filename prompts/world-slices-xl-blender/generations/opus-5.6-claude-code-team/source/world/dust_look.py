"""The look of the slice dust: a disc per puff that faces the camera and is shaded as if it were a ball, with its light worked out in the material (sun with the shade of the slot, sky, core).
Lit balls cost two hits and four sampled surfaces per puff, up to 33 deep: 56 of 74 s at film frame 80. Run after slice_build.py:
python tools/ws.py cpu -- blender -b --factory-startup world/slice.blend --python world/dust_look.py -- [out.blend]        KS, KA, KC (sun, sky, core) were fitted to the lit balls with world/tests/dustfit.py"""
import sys, os, math
H = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(H); sys.path[:0] = [H, os.path.join(RT, "lib"), os.path.join(RT, "shared")]
import bpy, numpy as np
from ntree import NT, material
K = dict(sun=.92, sky=(.36, .36, .39), core=8.)
SUN = np.array([-.966, -.153, .208]); UP = np.array([-.55, .15, .8]); UP = UP / np.linalg.norm(UP)


def build(ob, k=K):
    old = [m.node_group for m in ob.modifiers if m.type == "NODES"]; ob.modifiers.clear(); [bpy.data.node_groups.remove(g) for g in old if g]
    q = bpy.data.materials.get("WS_SLICE_DUST")
    if q: q.name = "old"; bpy.data.materials.remove(q)
    a = np.linspace(0, 2 * np.pi, 13)[:-1]; r = 1 / math.cos(math.pi / 12); me = bpy.data.meshes.new("WS_DUST_DISC"); me.from_pydata([(r * math.cos(x), r * math.sin(x), 0.) for x in a], [], [list(range(12))]); disc = bpy.data.objects.new("WS_DUST_DISC", me); disc.use_fake_user = True      # a real object: a mesh made inside the nodes is new for Cycles in every frame, and every ray tree behind it is rebuilt
    G = bpy.data.node_groups.new("WS_SLICE_DUST", "GeometryNodeTree"); G.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); G.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); t = NT(G); i, o = t.n("NodeGroupInput").outputs, t.n("NodeGroupOutput")
    def ga(n): q = t.n("GeometryNodeInputNamedAttribute", data_type="FLOAT"); q.inputs["Name"].default_value = n; return q.outputs[0]
    frame = t.n("GeometryNodeInputSceneTime").outputs["Frame"]; at = {n: ga(n) for n in ("birth", "vx", "vy", "vz", "size", "life", "drag", "seed")}
    age = t.m("DIVIDE", t.m("SUBTRACT", frame, at["birth"]), 30.); q = t.m("DIVIDE", age, at["life"]); alive = t.mul(t.m("GREATER_THAN", age, 0.), t.m("LESS_THAN", q, 1.))
    sid = t.n("GeometryNodeSetID"); t.l(i[0], sid.inputs["Geometry"]); t.l(t.n("GeometryNodeInputIndex").outputs[0], sid.inputs["ID"])      # every puff keeps its number: without it one that is born or dies while the shutter is open shifts all after it, and motion blur joins each puff to another one and smears it away (film 82)
    dl = t.n("GeometryNodeDeleteGeometry", domain="POINT"); t.l(sid.outputs[0], dl.inputs["Geometry"]); bo = t.n("FunctionNodeCompare", data_type="FLOAT", operation="LESS_THAN"); t.l(alive, bo.inputs[0]); bo.inputs[1].default_value = .5; t.l(bo.outputs[0], dl.inputs["Selection"])
    go = t.m("DIVIDE", t.m("SUBTRACT", 1., t.m("EXPONENT", t.mul(age, at["drag"], -1.))), at["drag"]); mv = t.v("ADD", t.v("SCALE", t.xyz(at["vx"], at["vy"], at["vz"]), go), t.xyz(t.mul(age, 1.1), t.mul(age, .5), t.mul(age, age, -.5)))
    sp = t.n("GeometryNodeSetPosition"); t.l(dl.outputs[0], sp.inputs["Geometry"]); t.l(mv, sp.inputs["Offset"]); pos = t.n("GeometryNodeInputPosition").outputs[0]
    cam = t.n("GeometryNodeInputActiveCamera"); ci = t.n("GeometryNodeObjectInfo", transform_space="RELATIVE"); t.l(cam.outputs[0], ci.inputs["Object"]); al = t.n("FunctionNodeAlignRotationToVector", axis="Z"); t.l(t.v("SUBTRACT", ci.outputs["Location"], pos), al.inputs["Vector"])
    di = t.n("GeometryNodeObjectInfo", transform_space="ORIGINAL"); di.inputs["Object"].default_value = disc; di.inputs["As Instance"].default_value = True
    ip = t.n("GeometryNodeInstanceOnPoints"); t.l(sp.outputs[0], ip.inputs["Points"]); t.l(di.outputs["Geometry"], ip.inputs["Instance"]); t.l(al.outputs[0], ip.inputs["Rotation"]); sz = t.mul(at["size"], t.add(.35, t.mul(t.m("POWER", t.m("MAXIMUM", age, 0.), .55), .95))); t.l(sz, ip.inputs["Scale"]); last = ip.outputs[0]
    for nm, val, ty in (("q", q, "FLOAT"), ("sd", at["seed"], "FLOAT"), ("r", sz, "FLOAT"), ("c", pos, "FLOAT_VECTOR")): s_ = t.n("GeometryNodeStoreNamedAttribute", data_type=ty, domain="INSTANCE"); s_.inputs["Name"].default_value = nm; t.l(last, s_.inputs["Geometry"]); t.l(val, s_.inputs["Value"]); last = s_.outputs[0]
    m, x = material("WS_SLICE_DUST"); ia = lambda n, out="Fac": x.n("Attribute", attribute_name=n, attribute_type="INSTANCER").outputs[out]; iq, sd, R, c = ia("q"), ia("sd"), ia("r"), ia("c", "Vector"); geo = x.n("NewGeometry"); I = geo.outputs["Incoming"]; P = geo.outputs["Position"]
    of = x.v("SCALE", x.v("SUBTRACT", P, c), x.m("DIVIDE", 1., x.m("MAXIMUM", R, .01))); d2 = x.v("DOT_PRODUCT", of, of); fc = x.m("SQRT", x.m("MAXIMUM", x.m("SUBTRACT", 1., d2), 0.)); ball = x.v("ADD", of, x.v("SCALE", I, fc))                         # the point of the ball in front of this point of the disc
    nz = x.noise(x.v("ADD", x.v("SCALE", ball, 1.4), x.xyz(x.mul(sd, 50.), x.add(x.mul(iq, .8), x.mul(sd, 91.)), x.mul(sd, 17.))), 1.1, 3, .62); far = x.m("DIVIDE", x.n("CameraData").outputs["View Distance"], x.m("MAXIMUM", R, .01))
    al_ = x.mul(x.m("POWER", fc, 2.2), x.ramp(x.add(nz, x.mul(iq, -.20)), .38, .64), x.m("POWER", x.m("SUBTRACT", 1., iq), 2.), x.ramp(iq, 0., .06), x.ramp(far, .3, 1.5), .62)
    z = x.sep(P)[2]; alb = x.mix(sd, (.24, .185, .14), (.42, .35, .285)); dot = lambda v: x.m("ABSOLUTE", x.v("DOT_PRODUCT", I, tuple(v)))
    lit = x.mul(x.add(dot(SUN), abs(float(SUN @ UP))), x.ramp(z, -38., 4., .04, 1.), 5.5 / math.pi * k["sun"]); fw = x.mul(x.m("POWER", x.m("MAXIMUM", x.v("DOT_PRODUCT", I, tuple(-SUN)), 0.), 5.), .55, x.ramp(z, -38., 4., .1, 1.))
    dc = x.v("LENGTH", x.v("SUBTRACT", P, (0., 0., -250.))); co = x.m("DIVIDE", 100. * k["core"], x.add(dc, 60.)); sky = x.mul(x.ramp(z, -260., 10., .22, 1.), 1.)
    tot = x.v("ADD", x.v("ADD", x.v("SCALE", (1., .7475, .535), lit), x.v("SCALE", tuple(k["sky"]), sky)), x.v("SCALE", (1., .54, .22), co)); col = x.v("ADD", x.v("MULTIPLY", alb, tot), x.v("SCALE", (1., .74, .46), fw))
    em = x.n("Emission"); x.l(col, em.inputs[0]); x.out(x.mixs(al_, x.n("BsdfTransparent").outputs[0], em.outputs[0])); m.cycles.emission_sampling = "NONE"; me.materials.append(m)
    t.l(last, o.inputs[0]); ob.modifiers.new("dust", "NODES").node_group = G


if __name__ == "__main__":
    a = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; k = dict(K); out = os.path.join(H, "slice.blend")
    for s in a:
        if "=" in s: n, v = s.split("="); k[n] = tuple(float(w) for w in v.split("/")) if "/" in v else float(v)
        else: out = os.path.join(RT, s)
    build(bpy.data.objects["WS_SLICE_DUST"], k); bpy.ops.wm.save_as_mainfile(filepath=out, compress=True); print("DUST", out, os.path.getsize(out) >> 20, "MB", k)
