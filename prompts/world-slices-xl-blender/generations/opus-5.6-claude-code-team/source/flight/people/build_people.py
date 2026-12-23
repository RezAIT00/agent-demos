"""Builds shared/people.blend + shared/people.json.  python tools/ws.py cpu -- blender -b --python flight/people/build_people.py [-- only=id,id out=path]"""
import bpy, os, sys, json, glob, time, zlib, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H)); sys.path[:0] = [H, os.path.join(ROOT, "lib")]
import wscommon as ws, skin as sk, garments as gm
from cast import CAST
import holds as hd_
D = os.path.join(ROOT, "flight", "downloads", "rocketbox"); TEX = os.path.join(ROOT, "shared", "people_tex"); os.makedirs(TEX, exist_ok=True)
arg = dict(a.split("=", 1) for a in sys.argv[sys.argv.index("--") + 1:]) if "--" in sys.argv else {}
only = arg.get("only", "").split(",") if arg.get("only") else None
out = arg.get("out", "shared/people.blend")
MASK = json.load(open(os.path.join(H, "masks.json")))
ws.fresh(); T0 = time.time(); bpy.context.preferences.filepaths.save_version = 0
DIV = [18, 20, 24, 25, 30, 36, 40, 45, 50, 60]
CLIPS = dict(walk=dict(m=["m_walk_neutral_01", "m_walk_neutral_02", "m_walk_stroll_01", "m_walk_fast_01"], f=["f_walk_neutral_01", "f_walk_neutral_02", "f_walk_stroll_01", "f_walk_fast_01"]),
             run=dict(m=["m_run_neutral_01", "m_run_slow_01"], f=["f_run_neutral_01"]),
             stand=dict(m=["m_idle_neutral_01", "m_idle_neutral_02", "m_idle_look_around_03"], f=["f_idle_neutral_01", "f_idle_neutral_02"]),
             talk=dict(m=["m_gestic_talk_neutral_01"], f=["f_gestic_talk_neutral_01"]), sit=dict(m=["m_sit_chair_idle_neutral_01", "m_sit_chair_breathe_01"], f=["f_sit_chair_idle_neutral_01", "f_sit_chair_breathe_01"]),
             wave=dict(m=["m_wave_02"], f=["f_wave_02"]), photo=dict(m=["m_take_picture"], f=["f_take_picture"]), phone=dict(m=["m_cell_phone_textmessage"], f=["f_idle_neutral_02"]),
             dance=dict(m=["m_dancing_neutral"], f=["f_dancing_neutral"]), cheer=dict(m=["m_cheer_01"], f=["f_cheer_01"]),
             work=dict(m=["m_work_table"], f=["f_work_table"]), squat=dict(m=["m_crouch_idle"], f=["f_crouch_idle"]),
             paddle=dict(m=["m_sit_chair_breathe_01"], f=["f_sit_chair_breathe_01"]), row=dict(m=["m_sit_chair_breathe_01"], f=["f_sit_chair_breathe_01"]), ride=dict(m=["m_sit_chair_breathe_01"], f=["f_sit_chair_breathe_01"]),
             carry=dict(m=["m_walk_neutral_01"], f=["f_walk_neutral_01", "f_walk_stroll_01"]), brollywalk=dict(m=["m_walk_neutral_01"], f=["f_walk_neutral_01"]), brolly=dict(m=["m_idle_neutral_01"], f=["f_idle_neutral_01"]),
             stoop=dict(m=["m_idle_breathe_02"], f=["f_idle_breathe_02"]), lie=dict(m=["m_idle_breathe_02"], f=["f_idle_breathe_02"]), jump=dict(m=["m_idle_breathe_02"], f=["f_idle_breathe_02"]))
LOOP = dict(paddle=(60, 20), row=(75, 25), ride=(60, 15), brolly=(150, 15), work=(150, 30), squat=(150, 15), stand=(150, 15), talk=(150, 38), sit=(150, 15), wave=(60, 20), photo=(120, 15), phone=(150, 15), dance=(120, 48), cheer=(90, 36), stoop=(90, 18), lie=(150, 5), jump=(36, 18))
LODT = {1: 2600, 2: 620}

def hand_up(P):                                     # wave and photo loops only from the part with the hand up
    return P[:, HB, 2, 3].min() > P[:, SB, 2, 3].min() - .12

def poses(av, act, sex, seed, mesh):
    """-> (N,V,3), loop length, forward speed m/s"""
    global HB, SB
    co, w = mesh; C = CLIPS[act][sex]; clip = C[seed % len(C)]; cl = sk.load("clip_" + clip); n = len(cl["P"])
    if act in ("walk", "run", "carry", "brollywalk"):
        L = min(DIV, key=lambda d: abs(d - (n - 1))); N = L // 2
        S = sk.pose_mats(av, clip, np.linspace(0, n - 1, N, endpoint=False), hd_.mod_for(act, np.arange(N) / N * 2 * np.pi) if act in hd_.PROP_OF else None); V = sk.deform(co, w, S)
        k = sk.load(av)["rest"][0, 2, 3] / cl["P"][:, 0, 2, 3].mean()
        tr = (cl["P"][-1, 0, :3, 3] - cl["P"][0, 0, :3, 3]) * k; V = V - tr[None, None] * (np.arange(N) / N)[:, None, None] * [1, 1, 0]
        V[..., :2] -= V.mean((0, 1))[:2]; V[..., 2] -= V[..., 2].min(1).mean(); return V, L, float(tr[1] / L * ws.FPS)
    L, N = LOOP[act]; nm = {str(x): i for i, x in enumerate(cl["names"])}; HB, SB = nm["Bip01 R Hand"], nm["Bip01 R UpperArm"]
    cost, a = sk.best_window(clip, L, 24, hand_up if act in ("wave", "photo") else None)
    t = np.arange(N) * L / N; mod = None
    if act == "stoop":
        def mod(B, M, par):
            f = len(M); th = -np.radians(72 + 13 * np.sin(np.arange(f) / f * 2 * np.pi)); M = sk.rotate_branch(M, par, B["Spine"], sk.rot("x", th), M[:, B["Spine"], :3, 3].copy(), (B["L Thigh"], B["R Thigh"]))
            for s, ph in (("L", 0), ("R", 1.6)):
                b = B[s + " UpperArm"]; M = sk.rotate_branch(M, par, b, sk.rot("x", -th * .92 + .18 * np.sin(np.arange(f) / f * 4 * np.pi + ph)), M[:, b, :3, 3].copy())
            return M
    held = act in ("paddle", "row", "ride", "brolly"); ph = t / L * 2 * np.pi
    if held: mod = hd_.mod_for(act, ph)
    V = sk.deform(co, w, sk.pose_mats(av, clip, a + t, mod)); m = t > L - 24
    if act != "stoop" and m.any():
        V2 = sk.deform(co, w, sk.pose_mats(av, clip, np.maximum(a + t[m] - L, 0), hd_.mod_for(act, ph[m]) if held else None)); q = (t[m] - (L - 24)) / 24; q = (q * q * (3 - 2 * q))[:, None, None]; V[m] = V[m] * (1 - q) + V2 * q
    V[..., :2] -= V.mean((0, 1))[:2]
    if act == "lie":
        V = V @ sk.rot("x", np.pi / 2)[0].T; V[..., :2] -= V.mean((0, 1))[:2]
    V[..., 2] -= np.median(V[..., 2].min(1))
    if act == "ride": V[..., 2] -= V[:, -2, 2].mean() - .11                      # the origin of a rider is the saddle, the legs hang below it
    if act == "jump":
        p = np.arange(N) / N; air = np.clip((p - .22) / .56, 0, 1); V[..., 2] += (.42 * 4 * air * (1 - air))[:, None] - (.03 * np.sin(np.clip(p / .22, 0, 1) * np.pi))[:, None] * np.clip(V[..., 2] / 1.0, 0, 1)
    return V, L, 0.

# ---------- materials ----------
def tex(nt, path, noncolor=False, size=None):
    n = nt.nodes.new("ShaderNodeTexImage"); nm = "ppl_" + os.path.basename(path)
    im = bpy.data.images.get(nm)
    if not im: im = bpy.data.images.load(path); im.name = nm
    if noncolor: im.colorspace_settings.name = "Non-Color"
    n.image = im; u = next((q for q in nt.nodes if q.type == "UVMAP"), None)      # named on purpose: a joined crowd has no default UV map
    if not u: u = nt.nodes.new("ShaderNodeUVMap"); u.uv_map = "UVMap"
    nt.links.new(u.outputs[0], n.inputs[0]); return n

def put(src, name, **kw):
    from shutil import copyfile
    d = os.path.join(TEX, name)
    if not os.path.exists(d) or os.path.getmtime(d) < os.path.getmtime(src): copyfile(src, d)
    return d

def attr(nt, name):
    a = nt.nodes.new("ShaderNodeAttribute"); a.attribute_name = name; return a

def mix(nt, mode, fac, a, b):
    m = nt.nodes.new("ShaderNodeMix"); m.data_type, m.blend_type = "RGBA", mode
    for s, v in ((m.inputs[0], fac), (m.inputs[6], a), (m.inputs[7], b)):
        if hasattr(v, "node"): nt.links.new(v, s)
        else: s.default_value = v
    return m.outputs[2]

def math(nt, op, a, b=0.):
    m = nt.nodes.new("ShaderNodeMath"); m.operation = op
    for s, v in ((m.inputs[0], a), (m.inputs[1], b)):
        if hasattr(v, "node"): nt.links.new(v, s)
        else: s.default_value = v
    return m.outputs[0]

def base(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]; b.inputs["Specular IOR Level"].default_value = .3; return m, nt, b

def jitter(nt, col, amt=.22):                       # a little light-dark difference between instances
    r = nt.nodes.new("ShaderNodeObjectInfo").outputs["Random"]; v = math(nt, "MULTIPLY_ADD", r, amt); v.node.inputs[2].default_value = 1 - amt / 2
    h = nt.nodes.new("ShaderNodeHueSaturation"); nt.links.new(v, h.inputs["Value"]); nt.links.new(col, h.inputs["Color"]); return h.outputs[0]

def mat_for(av, mname):
    key = "ppl_" + mname
    if key in bpy.data.materials: return bpy.data.materials[key]
    f = lambda pat: (glob.glob(os.path.join(D, av, pat)) or [None])[0]
    m, nt, b = base(key); L = nt.links
    if mname.endswith("body"):
        c = tex(nt, put(f("*body_color.png"), mname + "_color.png")).outputs[0]; ms = nt.nodes.new("ShaderNodeSeparateColor"); L.new(tex(nt, put(f("mask.png"), mname + "_mask.png"), True).outputs[0], ms.inputs[0])
        bw = nt.nodes.new("ShaderNodeRGBToBW"); L.new(c, bw.inputs[0]); col = c
        for ch, an, st in ((0, "ppl_top", "top"), (1, "ppl_bot", "bot")):
            lum = MASK[av][st]["lum"]
            if not lum: continue
            r = math(nt, "MINIMUM", math(nt, "DIVIDE", bw.outputs[0], max(lum, .006)), 2.2); r = math(nt, "MAXIMUM", r, .15)
            A = attr(nt, an); dy = mix(nt, "MULTIPLY", 1., A.outputs["Color"], (1, 1, 1, 1)); L.new(r, nt.nodes[-1].inputs[7]) if False else None
            sc = nt.nodes.new("ShaderNodeVectorMath"); sc.operation = "SCALE"; L.new(A.outputs["Color"], sc.inputs[0]); L.new(r, sc.inputs[3])
            col = mix(nt, "MIX", math(nt, "MULTIPLY", ms.outputs[ch], A.outputs["Alpha"]), col, sc.outputs[0])
        cloth = jitter(nt, col); S = attr(nt, "ppl_skin"); sk_ = mix(nt, "MULTIPLY", 1., c, S.outputs["Color"])
        L.new(mix(nt, "MIX", ms.outputs[2], cloth, sk_), b.inputs["Base Color"])
        r = math(nt, "MULTIPLY_ADD", ms.outputs[2], -.32); r.node.inputs[2].default_value = .84; L.new(r, b.inputs["Roughness"])
        n = nt.nodes.new("ShaderNodeNormalMap"); n.inputs[0].default_value = .8; L.new(tex(nt, put(f("*body_normal.png"), mname + "_normal.png"), True).outputs[0], n.inputs[1]); L.new(n.outputs[0], b.inputs["Normal"])
    elif mname.endswith("head"):
        c = tex(nt, put(f("*head_color.png"), mname + "_color.png")).outputs[0]; hm = tex(nt, put(f("headmask.png"), mname + "_mask.png"), True).outputs[0]
        c = mix(nt, "MULTIPLY", hm, c, attr(nt, "ppl_skin").outputs["Color"])
        if av in ("Female_Adult_06", "Female_Child_02"):                 # the shawl lives in the head texture
            A = attr(nt, "ppl_acc"); c = mix(nt, "MULTIPLY", math(nt, "MULTIPLY", math(nt, "SUBTRACT", 1., hm), A.outputs["Alpha"]), c, A.outputs["Color"])
        L.new(c, b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .55
    elif mname.endswith("keffiyeh"):
        c = tex(nt, put(f("*keffiyeh_color.png"), mname + "_color.png")).outputs[0]; hs = nt.nodes.new("ShaderNodeHueSaturation"); hs.inputs["Saturation"].default_value = .06; L.new(c, hs.inputs["Color"])   # white and grey scarf, the red check is a Gulf one
        L.new(mix(nt, "MULTIPLY", 1., hs.outputs[0], (.95, .90, .80, 1)), b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .9
    else:
        t = tex(nt, put(f("*opacity_color.png"), mname + "_color.png")); A = attr(nt, "ppl_acc"); L.new(mix(nt, "MULTIPLY", A.outputs["Alpha"], t.outputs[0], A.outputs["Color"]), b.inputs["Base Color"]); L.new(t.outputs[1], b.inputs["Alpha"]); b.inputs["Roughness"].default_value = .6
    return m

def mat_acc(kind):
    key = "ppl_" + kind
    if key in bpy.data.materials: return bpy.data.materials[key]
    m, nt, b = base(key); L = nt.links; vc = attr(nt, "acc_col"); A = attr(nt, "ppl_acc")
    col = mix(nt, "MULTIPLY", vc.outputs["Alpha"], vc.outputs["Color"], A.outputs["Color"]); b.inputs["Roughness"].default_value = .85
    if kind in ("plaid", "silk"):
        uv = nt.nodes.new("ShaderNodeUVMap"); uv.uv_map = "UVMap"; sp = nt.nodes.new("ShaderNodeSeparateXYZ"); L.new(uv.outputs[0], sp.inputs[0])
        def stripe(ax, per, w, ph=0.):
            fr = math(nt, "FRACT", math(nt, "ADD", math(nt, "DIVIDE", sp.outputs[ax], per), ph)); return math(nt, "LESS_THAN", fr, w)
        if kind == "plaid":
            s = math(nt, "MAXIMUM", stripe(0, .085, .36), 0.); s2 = stripe(1, .085, .36); q = math(nt, "MULTIPLY", math(nt, "ADD", s, s2), .5)
            col = mix(nt, "MIX", math(nt, "MULTIPLY", q, .82), col, (.012, .010, .022, 1))
            t = math(nt, "MAXIMUM", stripe(0, .255, .035, .3), stripe(1, .255, .035, .3)); col = mix(nt, "MIX", math(nt, "MULTIPLY", t, .7), col, (.45, .42, .38, 1))
        else:
            v = nt.nodes.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 14; L.new(uv.outputs[0], v.inputs["Vector"]); d = math(nt, "LESS_THAN", v.outputs[0], .16)
            col = mix(nt, "MIX", math(nt, "MULTIPLY", d, .75), col, (.55, .36, .10, 1)); b.inputs["Roughness"].default_value = .48; b.inputs["Sheen Weight"].default_value = .25
    L.new(jitter(nt, col, .18), b.inputs["Base Color"]); return m

# ---------- geometry nodes: play the baked poses ----------
def play_group():
    g = bpy.data.node_groups.new("PPL_Play", "GeometryNodeTree"); I = g.interface; N, L = g.nodes, g.links
    I.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); I.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    for n, t, d in (("Action", "String", "stand"), ("Loop", "Float", 150.), ("Poses", "Float", 15.), ("Phase", "Float", 0.), ("Top", "Color", (1, 1, 1, 0)), ("Bottom", "Color", (1, 1, 1, 0)), ("Skin", "Color", (1, 1, 1, 1)), ("Accent", "Color", (1, 1, 1, 0))):
        I.new_socket(n, in_out="INPUT", socket_type="NodeSocket" + t).default_value = d
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput"); st = N.new("GeometryNodeInputSceneTime")
    def M(op, a, b=0.):
        m = N.new("ShaderNodeMath"); m.operation = op
        for s, v in ((m.inputs[0], a), (m.inputs[1], b)):
            if hasattr(v, "node"): L.new(v, s)
            else: s.default_value = v
        return m.outputs[0]
    f = M("ADD", st.outputs["Frame"], gi.outputs["Phase"]); f = M("MULTIPLY", M("FRACT", M("DIVIDE", f, gi.outputs["Loop"])), gi.outputs["Poses"])
    i0 = M("FLOOR", f); t = M("SUBTRACT", f, i0); i0 = M("MODULO", i0, gi.outputs["Poses"]); i1 = M("MODULO", M("ADD", i0, 1.), gi.outputs["Poses"])
    def P(i):
        s = N.new("FunctionNodeValueToString"); L.new(i, s.inputs[0]); j = N.new("GeometryNodeStringJoin"); j.inputs[0].default_value = "_"
        L.new(s.outputs[0], j.inputs[1]); L.new(gi.outputs["Action"], j.inputs[1]); a = N.new("GeometryNodeInputNamedAttribute"); a.data_type = "FLOAT_VECTOR"; L.new(j.outputs[0], a.inputs[0]); return a.outputs[0], j
    pa, ja = P(i0); pb, jb = P(i1); mx = N.new("ShaderNodeMix"); mx.data_type = "VECTOR"; L.new(t, mx.inputs[0]); L.new(pa, mx.inputs[4]); L.new(pb, mx.inputs[5])
    sp = N.new("GeometryNodeSetPosition"); L.new(gi.outputs[0], sp.inputs["Geometry"]); L.new(mx.outputs[1], sp.inputs["Position"]); geo = sp.outputs[0]
    for n, an in (("Top", "ppl_top"), ("Bottom", "ppl_bot"), ("Skin", "ppl_skin"), ("Accent", "ppl_acc")):
        s = N.new("GeometryNodeStoreNamedAttribute"); s.data_type = "FLOAT_COLOR"; s.domain = "POINT"; s.inputs["Name"].default_value = an; L.new(gi.outputs[n], s.inputs["Value"]); L.new(geo, s.inputs["Geometry"]); geo = s.outputs[0]
    L.new(geo, go.inputs[0]); return g

def crowd_group():
    """Points carry pick, rot, size and either a fixed place or a walk baked as k_0..k_K (one key per second)."""
    g = bpy.data.node_groups.new("PPL_Crowd", "GeometryNodeTree"); I = g.interface; N, L = g.nodes, g.links
    I.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); I.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    I.new_socket("People", in_out="INPUT", socket_type="NodeSocketCollection"); I.new_socket("Walk", in_out="INPUT", socket_type="NodeSocketBool").default_value = False
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput"); st = N.new("GeometryNodeInputSceneTime")
    def M(op, a, b=0.):
        m = N.new("ShaderNodeMath"); m.operation = op
        for s, v in ((m.inputs[0], a), (m.inputs[1], b)):
            if hasattr(v, "node"): L.new(v, s)
            else: s.default_value = v
        return m.outputs[0]
    f = M("DIVIDE", M("SUBTRACT", st.outputs["Frame"], 1.), 30.); f = M("MODULO", f, 60.); i0 = M("FLOOR", f); t = M("SUBTRACT", f, i0)
    def K(o):
        s = N.new("FunctionNodeValueToString"); L.new(M("ADD", i0, float(o)), s.inputs[0]); j = N.new("GeometryNodeStringJoin"); q = N.new("FunctionNodeInputString"); q.string = "k_"
        L.new(s.outputs[0], j.inputs[1]); L.new(q.outputs[0], j.inputs[1]); a = N.new("GeometryNodeInputNamedAttribute"); a.data_type = "FLOAT_VECTOR"; L.new(j.outputs[0], a.inputs[0]); return a.outputs[0]
    def V(op, a, b):
        m = N.new("ShaderNodeVectorMath"); m.operation = op; L.new(a, m.inputs[0]); L.new(b, m.inputs[1]); return m.outputs[0]
    def X(t, a, b):
        m = N.new("ShaderNodeMix"); m.data_type = "VECTOR"; L.new(t, m.inputs[0]); L.new(a, m.inputs[4]); L.new(b, m.inputs[5]); return m.outputs[1]
    k = [K(o) for o in (0, 1, 2)]; pos = X(t, k[0], k[1]); d = X(t, V("SUBTRACT", k[1], k[0]), V("SUBTRACT", k[2], k[1])); sx = N.new("ShaderNodeSeparateXYZ"); L.new(d, sx.inputs[0])
    at = N.new("ShaderNodeMath"); at.operation = "ARCTAN2"; L.new(M("MULTIPLY", sx.outputs[0], -1.), at.inputs[0]); L.new(sx.outputs[1], at.inputs[1])
    sp = N.new("GeometryNodeSetPosition"); L.new(gi.outputs[0], sp.inputs["Geometry"]); L.new(pos, sp.inputs["Position"]); L.new(gi.outputs["Walk"], sp.inputs["Selection"])
    def A(n, ty):
        a = N.new("GeometryNodeInputNamedAttribute"); a.data_type = ty; a.inputs[0].default_value = n; return a.outputs[0]
    rz = N.new("GeometryNodeSwitch"); rz.input_type = "FLOAT"; L.new(gi.outputs["Walk"], rz.inputs[0]); L.new(A("rot", "FLOAT"), rz.inputs[1]); L.new(at.outputs[0], rz.inputs[2])
    cx = N.new("ShaderNodeCombineXYZ"); L.new(rz.outputs[0], cx.inputs[2]); er = N.new("FunctionNodeEulerToRotation"); L.new(cx.outputs[0], er.inputs[0])
    ci = N.new("GeometryNodeCollectionInfo"); ci.transform_space = "ORIGINAL"; L.new(gi.outputs["People"], ci.inputs[0]); ci.inputs[1].default_value = True; ci.inputs[2].default_value = True
    ip = N.new("GeometryNodeInstanceOnPoints"); L.new(sp.outputs[0], ip.inputs["Points"]); L.new(ci.outputs[0], ip.inputs["Instance"]); ip.inputs["Pick Instance"].default_value = True
    L.new(A("pick", "INT"), ip.inputs["Instance Index"]); L.new(er.outputs[0], ip.inputs["Rotation"]); L.new(A("size", "FLOAT"), ip.inputs["Scale"]); L.new(ip.outputs[0], go.inputs[0]); return g

# ---------- meshes ----------
def quant(v): return np.round(np.asarray(v, np.float32) * 4096) / 4096

def rest_mesh(spec, acc):
    """Merged geometry in the body avatar's rest pose, with weights over its bones."""
    a, _, hd = spec.partition("+"); A = sk.load(a); B = {n.replace("Bip01 ", ""): i for i, n in enumerate(A["names"])}
    parts = []; mats = []
    def add(av, sel, W, shift=0.):
        X = sk.load(av); tri = X["tri"][sel]; u, inv = np.unique(tri, return_inverse=True); mi = X["mat"][sel]
        off = sum(len(p["co"]) for p in parts); mm = {k: len(mats) + i for i, k in enumerate(np.unique(mi))}
        for k in np.unique(mi): mats.append(mat_for(av, str(X["mats"][k])))
        parts.append(dict(co=X["co"][u] + shift, tri=inv.reshape(-1, 3) + off, uv=X["uv"][sel], mat=np.array([mm[k] for k in mi]), w=W[u], col=np.zeros((len(u), 4))))
    names = np.array([str(x) for x in A["mats"]])
    if hd:
        Hh = sk.load(hd); hb = {n: i for i, n in enumerate(Hh["names"])}; body = np.array(["body" in x for x in names])
        add(a, body[A["mat"]], A["w"])
        W = np.zeros((len(Hh["co"]), len(A["names"])), np.float32)
        for n, i in hb.items(): W[:, B.get(n.replace("Bip01 ", ""), B["Head"])] += Hh["w"][:, i]
        hm = np.array(["body" not in str(x) for x in Hh["mats"]]); nk = "Bip01 Neck"; add(hd, hm[Hh["mat"]], W, A["rest"][A["names"].index(nk)][:3, 3] - Hh["rest"][hb[nk]][:3, 3])
    else: add(a, np.ones(len(A["tri"]), bool), A["w"])
    if "sari" in acc:                                   # legs under the skirt would poke out in the back step
        g = parts[0]; leg = sum(g["w"][:, B[x + y]] for x in ("L ", "R ") for y in ("Thigh", "Calf")) > .5; k = ~leg[g["tri"]].all(1); g["tri"], g["uv"], g["mat"] = g["tri"][k], g["uv"][k], g["mat"][k]
    rng = np.random.default_rng(zlib.crc32(spec.encode()))
    for g in acc:
        q = gm.FN[g](A, B, rng); off = sum(len(p["co"]) for p in parts); mats.append(mat_acc(q.get("mat", "acc")))
        parts.append(dict(co=q["co"], tri=q["tri"] + off, uv=q["uv"], mat=np.full(len(q["tri"]), len(mats) - 1), w=q["w"], col=q["col"]))
    cat = lambda k: np.concatenate([p[k] for p in parts]); return a, {k: cat(k) for k in ("co", "tri", "uv", "mat", "w", "col")}, mats

def make_mesh(name, G, mats):
    me = bpy.data.meshes.new(name); n, t = len(G["co"]), len(G["tri"]); me.vertices.add(n); me.vertices.foreach_set("co", np.asarray(G["co"], np.float32).ravel()); me.loops.add(t * 3); me.loops.foreach_set("vertex_index", G["tri"].astype(np.int32).ravel())
    me.polygons.add(t); me.polygons.foreach_set("loop_start", np.arange(0, t * 3, 3, dtype=np.int32)); me.polygons.foreach_set("material_index", G["mat"].astype(np.int32)); me.polygons.foreach_set("use_smooth", np.ones(t, bool))
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.asarray(G["uv"], np.float32).ravel())
    me.attributes.new("acc_col", "FLOAT_COLOR", "POINT").data.foreach_set("color", np.asarray(G["col"], np.float32).ravel())
    for m in mats: me.materials.append(m)
    me.update(calc_edges=True); return me

def decimate(G, mats, target):
    me = make_mesh("tmp", G, mats); ob = bpy.data.objects.new("tmp", me); bpy.context.scene.collection.objects.link(ob); n = len(G["co"]); idx = np.argsort(-G["w"], 1)[:, :4]
    for b in range(G["w"].shape[1]): ob.vertex_groups.new(name=str(b))
    for v in range(n):
        for b in idx[v]:
            if G["w"][v, b] > 0: ob.vertex_groups[int(b)].add([v], float(G["w"][v, b]), "REPLACE")
    d = ob.modifiers.new("d", "DECIMATE"); d.ratio = min(1, target / len(G["tri"])); d.use_collapse_triangulate = True
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = ev.to_mesh(); m.calc_loop_triangles(); nv, nt = len(m.vertices), len(m.loop_triangles)
    co = np.empty(nv * 3, np.float32); m.vertices.foreach_get("co", co); tl = np.empty(nt * 3, np.int32); m.loop_triangles.foreach_get("loops", tl); tv = np.empty(nt * 3, np.int32); m.loop_triangles.foreach_get("vertices", tv)
    uv = np.empty(len(m.loops) * 2, np.float32); m.uv_layers[0].data.foreach_get("uv", uv); mi = np.empty(nt, np.int32); m.loop_triangles.foreach_get("material_index", mi); col = np.empty(nv * 4, np.float32); m.attributes["acc_col"].data.foreach_get("color", col)
    w = np.zeros((nv, G["w"].shape[1]), np.float32)
    for v in m.vertices:
        for g in v.groups: w[v.index, g.group] = g.weight
    w /= np.maximum(w.sum(1, keepdims=True), 1e-6); ev.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
    return dict(co=co.reshape(-1, 3), tri=tv.reshape(-1, 3), uv=uv.reshape(-1, 2)[tl].reshape(-1, 3, 2), mat=mi, col=col.reshape(-1, 4), w=w)

play, crowd = play_group(), crowd_group(); crowd.use_fake_user = True
SID = {s.name: s.identifier for s in play.interface.items_tree if s.in_out == "INPUT"}
root = bpy.context.scene.collection; colls = {}
def coll(n):
    if n not in colls: colls[n] = bpy.data.collections.new(n); colls[n].use_fake_user = True
    return colls[n]
META = dict(kinds={}, people={}, note="origin at the feet, facing +Y")
from cast import h as hx
BROLLY = [hx(c) for c in ("9c2b27", "2d4a5e", "d8d4cb", "26282c", "c08a2a", "7fa3a0", "c27d8c")]
PACKS = [hx(c) for c in ("2d4a5e", "7a2f22", "3d4a35", "26282c", "9a6a1e", "4a3a5a", "1f5a5a")]
PH = {0: 3, 1: 4, 2: 4}; cache = {}
for ci, (cid, (spec, acc, scale, kinds, acts, outfits)) in enumerate(CAST.items()):
    if only and cid not in only: continue
    sex = "f" if "Female" in spec.split("+")[0] else "m"; key = (spec, acc)
    if key not in cache:
        av, G, mats = rest_mesh(spec, acc); cache[key] = (av, {0: G, 1: decimate(G, mats, LODT[1] + (500 if acc else 0)), 2: decimate(G, mats, LODT[2] + (120 if acc else 0))}, mats)
    av, lods, mats = cache[key]; info = META["people"][cid] = dict(kinds=kinds, height=round(float(sk.load(av)["co"][:, 2].max()) * scale, 3), actions={}); seat = None
    mk, mw = hd_.markers(sk.load(av)); P_ = {a: ("staff" if a in hd_.STAFF.get(cid, ()) else hd_.PROP_OF.get(a)) for a in acts}; P_ = {a: ("phone" if q == "camera" and ci % 3 == 0 else q) for a, q in P_.items() if q}; names = sorted(set(P_.values()))
    for l, G in lods.items():
        nb = len(G["co"]); blocks = {}; G0 = G
        if names:
            G = dict(G); mats = list(cache[key][2]) + [mat_acc("acc")]
            for q in names: v, t3, c = hd_.shape(q); o = len(G["co"]); blocks[q] = (o, v); G.update(co=np.concatenate([G["co"], v]), tri=np.concatenate([G["tri"], t3 + o]), uv=np.concatenate([G["uv"], (v[:, [0, 2]] * 3)[t3]]), mat=np.concatenate([G["mat"], np.full(len(t3), len(mats) - 1)]), col=np.concatenate([G["col"], c]))
        me = make_mesh(f"ppl_{cid}_L{l}", G, mats); pw = {}
        for act in acts:
            V, L, sp = poses(av, act, sex, ci, (np.concatenate([G0["co"], mk]), np.concatenate([G0["w"], mw]))); V = V * scale; m6 = V[:, -6:]; V = V[:, :nb]
            for q, (o, v) in blocks.items(): V = np.concatenate([V, hd_.place(q, v, m6, scale) if P_.get(act) == q else np.repeat(m6[:, 4:5], len(v), 1)], 1)
            if l == 2 and act in ("stand", "sit", "phone", "squat", "brolly"): V = V[::3]
            for i, v in enumerate(V): me.attributes.new(f"{act}_{i}", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", quant(v).ravel())
            if act == "stand": me.vertices.foreach_set("co", quant(V[0]).ravel())
            for p in range(max(PH[l], len(outfits)) if l else max(PH[0], len(outfits))):
                o = bpy.data.objects.new(f"ppl_{cid}_{act}_{p}_L{l}", me); of = list(outfits[p % len(outfits)]) + [None] * 4; of[3] = of[3] or (PACKS[(ci * 3 + p) % len(PACKS)] if "pack" in acc else BROLLY[(ci * 2 + p) % len(BROLLY)] if act.startswith("brolly") else None); md = o.modifiers.new("play", "NODES"); md.node_group = play
                fill = lambda c, a=1.: (*c, a) if c else (1, 1, 1, 0.)
                for n, v in (("Action", act), ("Loop", float(L)), ("Poses", float(len(V))), ("Phase", float((p * L * .382 + ci * 7) % L)), ("Top", fill(of[0])), ("Bottom", fill(of[1])), ("Skin", (*(of[2] or (1, 1, 1)), 1.)), ("Accent", fill(of[3]))): getattr(md.properties.inputs, SID[n]).value = v
                if p == 0: coll(f"PPL_{cid}_{act}_L{l}").objects.link(o)
                for k in kinds:
                    coll(f"PPLC_{k}_{act}_L{l}").objects.link(o); META["kinds"].setdefault(k, {}).setdefault(act, {}).setdefault(str(l), []).append(o.name)
            info["actions"][act] = dict(loop=L, speed=round(sp * scale, 3))
            if act == "sit" and l == 0: b = np.where(G0["w"].argmax(1) == 0)[0]; info["seat"] = round(float(V[0][b][:, 2].min()), 3)
        info[f"tris_L{l}"] = len(G["tri"])
    print(cid, {k: info[k] for k in ("tris_L0", "tris_L1", "tris_L2", "height")}, info.get("seat"), round(time.time() - T0, 1), flush=True)
for k in META["kinds"].values():
    for a in k.values():
        for l in a: a[l] = sorted(a[l])
if out == "shared/people.blend": json.dump(META, open(os.path.join(ROOT, "shared", "people.json"), "w"), indent=1)
else: json.dump(META, open(os.path.join(ROOT, out.replace(".blend", ".json")), "w"), indent=1)
for im in bpy.data.images: im.filepath = im.filepath
os.makedirs(os.path.dirname(os.path.join(ROOT, out)), exist_ok=True); tmp = out.replace(".blend", "_tmp.blend")
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, tmp), compress=True, relative_remap=True); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, tmp), compress=True)
os.replace(os.path.join(ROOT, tmp), os.path.join(ROOT, out)); print("SAVED", out, os.path.getsize(os.path.join(ROOT, out)) // 1000000, "MB", round(time.time() - T0, 1), "s", len(bpy.data.objects), "objects")
