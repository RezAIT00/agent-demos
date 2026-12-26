"""KALEIDO (world 5). Builds the whole scene headless and saves kaleido.blend (or kaleido_dev.blend for build_dev.py)."""
import os, sys, time
if sys.platform == "win32":
    import ctypes; _k = ctypes.windll.kernel32; _k.SetPriorityClass(_k.GetCurrentProcess(), 0x4000)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [HERE, os.path.join(ROOT, "shared")]
import bpy, math, random, json
import numpy as np
from math import *
for _m in ("kl_util", "kl_time", "kl_pieces", "kl_houses", "kl_mats", "kl_lotus", "kl_real", "kl_land"): sys.modules.pop(_m, None)
import kl_mats, kl_houses as H, kl_util as U, kl_pieces as P, kl_time as T
from kl_util import *
# approved by the director at 09:13 (sheet k1): sky, finale, blossom; 11:14: nospark (the sparks at 1384-1391 strobed). Anything new is tested with KL_OPT=name before it goes in this list
OPT = {"sky", "finale", "blossom", "nospark"} | (set(filter(None, os.environ.get("KL_OPT", "").split(","))) if "dev" in os.path.basename(__file__) else set())
DEV = "dev" in os.path.basename(__file__); T0 = time.time(); ELD = r"{{EARLIER_FILM_1}}"
import ramgate; ramgate.enter(heavy=False)
bpy.ops.wm.read_factory_settings(use_empty=True); SC = bpy.context.scene; SC.name = "KL_kaleido"; rnd = random.Random(5); FR = list(range(T.F0, T.F1+1))
R, YC = T.R, T.YC; log = lambda *a: print("KL %.0fs" % (time.time()-T0), *a, flush=True)

# ================================================================ library: houses with jewel roofs
VAR = ["st01", "st03", "st04", "st06", "st08", "st10", "st12", "st15", "st18", "st19", "st20", "st22", "narrow3", "gable3", "gable2", "hipped3", "turret", "guild_hall", "gate_tower_a", "gate_tower_b", "church", "eave2", "cross"]
LIBF = os.path.join(HERE, "cache", "houses.blend"); SRC = os.path.join(HERE, "kl_houses.py"); LIB = {}      # the house kit takes 20 s: keep it in a cache file, rebuilt when kl_houses.py changes
if not os.path.exists(LIBF) or os.path.getmtime(LIBF) < os.path.getmtime(SRC):
    H.build(dict(scene=SC, project=ELD, houses_only=VAR)); keep = set()
    for n in VAR:
        for tag in "vf":        # face centre as attribute, so every roof tile has one colour
            me = bpy.data.objects["houses_%s_%s" % (tag, n)].data; me.name = "KLH_%s_%s" % (tag, n); nf = len(me.polygons); c = np.empty(nf*3, np.float32); me.polygons.foreach_get("center", c); me.attributes.new("KLc", "FLOAT_VECTOR", "FACE").data.foreach_set("vector", c); keep.add(me)
    os.makedirs(os.path.dirname(LIBF), exist_ok=True); bpy.data.libraries.write(LIBF, keep, fake_user=True); H.purge(bpy.data.collections["EM_houses"])
else:
    with bpy.data.libraries.load(LIBF, link=False) as (src, dst): dst.meshes = [n for n in src.meshes if n.startswith("KLH_")]
SIZE = {}
for n in VAR:
    for tag in "vf": LIB[tag, n] = bpy.data.meshes["KLH_%s_%s" % (tag, n)]; LIB[tag, n].use_fake_user = False
    co = np.empty(len(LIB["v", n].vertices)*3, np.float32); LIB["v", n].vertices.foreach_get("co", co); co = co.reshape(-1, 3); SIZE[n] = (float(np.ptp(co[:, 0])), float(np.ptp(co[:, 1])), float(co[:, 2].max()))
log("houses"); bpy.data.node_groups["houses_glow"].nodes["glow"].outputs[0].default_value = 3.0

def glazed_roof():
    """polychrome glazed tiles: object colour = main glaze, diamonds in gold and cream, every tile its own firing"""
    m = bpy.data.materials["houses_slate_mat"]; t = NT(m); o = t.n("ShaderNodeOutputMaterial"); b = t.n("ShaderNodeBsdfPrincipled"); t.t.links.new(b.outputs[0], o.inputs[0]); I = b.inputs
    oi = t.n("ShaderNodeObjectInfo"); c = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeAttribute", attribute_name="KLc").outputs["Vector"]}); r = t.n("ShaderNodeAttribute", attribute_name="hrnd").outputs["Fac"]; lip = t.n("ShaderNodeAttribute", attribute_name="hlip").outputs["Fac"]
    n = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeVectorTransform", vector_type="NORMAL", convert_from="WORLD", convert_to="OBJECT", i={0: t.n("ShaderNodeNewGeometry").outputs["True Normal"]}).outputs[0]})
    ax = t.math("ABSOLUTE", n.outputs[0]); ay = t.math("ABSOLUTE", n.outputs[1]); along = t.n("ShaderNodeMix", data_type="FLOAT", i={0: t.math("GREATER_THAN", ax, ay), 2: c.outputs[0], 3: c.outputs[1]}).outputs[0]
    fx = t.math("PINGPONG", t.math("ADD", along, 50.), 1.1); fz = t.math("PINGPONG", c.outputs[2], 1.35)
    d = t.math("ADD", t.math("DIVIDE", fx, 1.1), t.math("DIVIDE", fz, 1.35)); band = t.math("LESS_THAN", t.math("ABSOLUTE", t.math("SUBTRACT", d, 1.)), .17); core = t.math("LESS_THAN", d, .32)
    r2 = t.math("FRACT", t.math("MULTIPLY", r, 37.)); r3 = t.math("FRACT", t.math("MULTIPLY", r, 91.))
    base = t.hsv(oi.outputs["Color"], t.math("ADD", .485, t.math("MULTIPLY", r2, .03)), 1., t.math("ADD", .72, t.math("MULTIPLY", r, .5)))
    gold = t.hsv((.85, .42, .055, 1), .5, 1., t.math("ADD", .55, t.math("MULTIPLY", r3, .7)))
    lat = t.n("ShaderNodeValue"); lat.name = "lattice"; lat.outputs[0].default_value = 1.; k = t.mix(t.math("MULTIPLY", band, lat.outputs[0]), base, gold); k = t.mix(t.math("MULTIPLY", core, lat.outputs[0]), k, t.hsv((.55, .40, .20, 1), .5, 1., t.math("ADD", .6, t.math("MULTIPLY", r2, .6))))
    sh = t.ramp(lip, .05, .5, .25, 1.); k = t.mix(1., k, t.n("ShaderNodeCombineColor", i={0: sh, 1: sh, 2: sh}).outputs[0], "MULTIPLY")
    t.set(I["Base Color"], k); t.set(I["Roughness"], t.math("ADD", .20, t.math("MULTIPLY", r3, .10))); I["Specular IOR Level"].default_value = .7; I["Coat Weight"].default_value = .35; I["Coat Roughness"].default_value = .10
    tc = t.n("ShaderNodeTexCoord").outputs["Object"]; bp = t.n("ShaderNodeBump", i={"Height": t.noise(tc, 3.2, 2.), "Distance": .05, "Strength": .5}); t.set(I["Normal"], bp.outputs[0]); return m
glazed_roof(); m_ = bpy.data.materials["houses_slate_mat"]; nt_ = m_.node_tree
# ================================================================ materials
M_BRASS = kl_mats.metal("brass", (.86, .50, .15), .24); M_STEEL = kl_mats.metal("steel", (.30, .33, .42), .28); M_GOLD = mat("gold", (1., .62, .18), .14, 1.); M_COPPER = kl_mats.metal("copper", (.80, .30, .12), .26)
M_RUBY = mat("ruby", (.6, .01, .03), .03, 0, (1, .02, .05), .8, coat=1.); M_SAPH = mat("sapphire", (.01, .06, .6), .03, 0, (.02, .12, 1), .8, coat=1.)
M_STONE = kl_mats.stone(ELD); M_DARK = mat("dark", (.006, .006, .008), .35); M_WOOD = mat("wood", (.11, .05, .02), .5); M_LACQ = mat("lacquer", (.22, .006, .008), .12, coat=1.); M_CLOTH = kl_mats.brocade()
M_PAPER = kl_mats.paper("paper", (1., .055, .006), 1.9); M_PAPER2 = kl_mats.paper("paper2", (1., .17, .012), 2.3)
M_SKIN = kl_mats.whale(); M_PETAL = kl_mats.petal(); M_STAM = mat("stamen", (.8, .5, .45), .5); M_ANTH = mat("anther", (.9, .6, .08), .5); M_SEP = mat("sepal", (.22, .05, .06), .6); M_BARK = mat("bark", (.045, .025, .02), .8)
N_MAG = kl_mats.neon("n_mag", (1., .0, .22), (1., .10, .42)); N_CYA = kl_mats.neon("n_cya", (.0, .26, 1.), (.04, .62, 1.)); N_AMB = kl_mats.neon("n_amb", (1., .16, .0), (1., .42, .05))
M_GREENL = emission("l_green", (.10, .62, .26), 2.2); M_AMBL = emission("l_amber", (1., .46, .08), 3.2); M_DROP = mat("drop", (1, 1, 1), 0., trans=1., ior=1.33)
M_SEAM = emission("seam", (1., .72, .38), 1.); t = NT.__new__(NT); t.t = M_SEAM.node_tree      # bevelled mirror edge: a spectrum across the bevel, glints along it
c_ = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeTexCoord").outputs["Object"]}); q_ = t.math("DIVIDE", c_.outputs[2], -.058); cr = t.n("ShaderNodeValToRGB", i={0: q_}); el = cr.color_ramp.elements
for i, (p, c) in enumerate(((0., (1., .55, .20)), (.10, (1., .38, .10)), (.24, (1., .05, .03)), (.40, (1., .40, .02)), (.54, (.75, .85, .05)), (.68, (.03, .80, .30)), (.82, (.02, .35, 1.)), (1., (.35, .03, .90)))): e = el[i] if i < 2 else el.new(p); e.position = p; e.color = (*c, 1)
e_ = node_of(M_SEAM, "ShaderNodeEmission"); o_ = node_of(M_SEAM, "ShaderNodeOutputMaterial"); t.set(e_.inputs[0], t.n("ShaderNodeVectorMath", operation="SCALE", i={0: cr.outputs[0], "Scale": t.ramp(t.noise(t.n("ShaderNodeCombineXYZ", i={0: 0., 1: t.math("MULTIPLY", c_.outputs[1], .16), 2: 0.}).outputs[0], 1., 3.), .3, .7, .45, 1.7)}).outputs[0])
mx_ = t.n("ShaderNodeMixShader", i={0: t.ramp(q_, .35, .95, .0, .62)}); tr_ = t.n("ShaderNodeBsdfGlossy", i={0: (.93, .97, 1., 1), "Roughness": 0.}); t.t.links.new(tr_.outputs[0], mx_.inputs[1]); t.t.links.new(e_.outputs[0], mx_.inputs[2]); t.t.links.new(mx_.outputs[0], o_.inputs[0])

# ================================================================ mirrors
C_MIR = col_new("KL_mirrors"); mm = bpy.data.materials.new("KL_mirror"); t = NT(mm); g = t.n("ShaderNodeBsdfGlossy", i={"Color": (.965, .97, .97, 1), "Roughness": 0.}); o = t.n("ShaderNodeOutputMaterial"); t.t.links.new(g.outputs[0], o.inputs[0])
Y0 = -90.; MIR = []
for s in (1, -1):
    me = mesh("KL_mirror", [(0, Y0, 0), (s*420, Y0, 0), (s*420, T.Y_END, 0), (0, T.Y_END, 0)], [(0, 1, 2, 3)], [mm]); ob = obj("KL_mirror_"+"RL"[s < 0], me, C_MIR); MIR.append(ob); ob.visible_diffuse = False; ob.visible_shadow = False
    anim(ob, "rotation_euler", FR, [s*T.leaf(f) for f in FR], 1); anim(ob, "location", FR, [T.ceil_h(f) for f in FR], 2)
    anim(ob, "hide_render", [T.F0, 1386], [0, 1], interp=0)
    # gold frame on the far end and a hairline of light along the mirror
    fr = B(); fr.box(min(0, s*420), max(0, s*420), T.Y_END-.5, T.Y_END+.5, -.35, .35, 0); e = obj("KL_mirror_edge", fr.mesh("KL_mirror_edge", [M_GOLD]), C_MIR, parent=ob); anim(e, "hide_render", [T.F0, 1277], [0, 1], interp=0)
    hl = B(); hl.add([(s*8.6, Y0, -.002), (s*8.6, T.Y_END-2, -.002), (s*9.3, T.Y_END-2, -.058), (s*9.3, Y0, -.058)], [(0, 1, 2, 3)], 0); e = obj("KL_hairline", hl.mesh("KL_hairline", [M_SEAM]), C_MIR, parent=ob); anim(e, "hide_render", [T.F0, 1277], [0, 1], interp=0)
en = node_of(M_SEAM, "ShaderNodeEmission").inputs[1]
anim(M_SEAM.node_tree, 'nodes["%s"].inputs[1].default_value' % node_of(M_SEAM, "ShaderNodeEmission").name, FR, [.40+sum((1.1 if h_ in T.SLAM else .5)*exp(-(f-h_)/4.) for h_ in (*T.SLAM, *T.BEAT, T.GRAND) if f >= h_) for f in FR])

# ================================================================ the canal town (tunnel)
C_TOWN = col_new("KL_town"); JEWEL = [(.55, .012, .03), (.02, .10, .52), (.01, .30, .13), (.30, .03, .42), (.62, .22, .02), (.02, .32, .38)]
def house(col, n, loc, rz, tint, tag="v", scale=1., k=None):
    k = rnd.random() if k is None else k; return obj("KL_h", LIB[tag, n], col, loc, (0, 0, rz), scale, (*tint, k))
# every house front faces the lens: rows across the flight, lit streets and one canal between them. Facade colour is chosen, not random
FAC = [(.66, .13, .07), (.78, .42, .05), (.03, .36, .36), (.03, .12, .50), (.72, .17, .27), (.74, .60, .36), (.20, .48, .26), (.46, .02, .04), (.27, .09, .48), (.80, .72, .56), (.78, .23, .03), (.16, .40, .66)]
CORAL, SAFF, TURQ, COBA, ROSE, CREAM, MINT, CRIM, VIOL, IVORY, ORAN, SKYB = range(12)
RED_, BLU_, GRN_, VIO_, ORA_, TEA_ = JEWEL
rf = random.Random(21); FRONTS = ["st03", "st12", "st18", "st10", "st19", "st06", "st08", "st22", "st01", "narrow3"]; WIDE = ["gable3", "turret", "eave2", "cross", "gable2", "st20", "st04", "hipped3"]
def front(n, x, yf, roof, fac, sx=1.22, sz=.80, tag="v", base=0., flip=False):
    sy = .78 if abs(yf-T.GY[2]-14.2) < 2 else 1.      # the cherry gate is deep, the row behind it has to be shallow
    """house n with its door toward the lens, front wall at y = yf"""
    k = ((fac+.5)/12+rf.randrange(7))/7.31; return obj("KL_h", LIB[tag, n], C_TOWN, (x, yf+SIZE[n][1]/2*sy, -R+base), (0, 0, pi), (sx*(-1 if flip else 1), sy, sz), (*roof, k))
NEAR = [(-32, "st06", "st18", SAFF, ROSE, BLU_, TEA_), (-10, "st12", "st03", TURQ, CORAL, RED_, BLU_), (12, "st03", "st10", SAFF, COBA, TEA_, RED_), (34, "st19", "st12", ROSE, IVORY, BLU_, GRN_), (56, "st08", "st18", TURQ, SAFF, TEA_, VIO_), (78, "st10", "st03", CORAL, SKYB, BLU_, RED_)]
NEAR += [(T.GY[i]+(14.2 if i == 2 else 7), *q) for i, q in enumerate((("st18", "st12", MINT, ORAN, VIO_, BLU_), ("st03", "st19", SKYB, ROSE, RED_, TEA_), ("st12", "st06", SAFF, TURQ, BLU_, RED_), ("st10", "st18", ROSE, CREAM, GRN_, VIO_)))]
QW_ = 6.7; SEAMH = ["gable3", "guild_hall", "church", "turret", "gable2", "st22"]
YR = [q[0] for q in NEAR]+[T.Y_END+4+27*i for i in range(4)]; X0 = 6.9
for j, yf in enumerate(YR):
    for side in (-1, 1):
        x = X0; i = 0
        if j < len(NEAR):
            _, nl, nr, cl, cr, rl, rr_ = NEAR[j]; n, c, r_ = (nl, cl, rl) if side < 0 else (nr, cr, rr_); front(n, side*(QW_+3.25), yf+rf.uniform(-.5, .5), r_, c, 6.1/SIZE[n][0], 14.6/SIZE[n][2], flip=side < 0)
            m_ = SEAMH[(j*2+(side > 0)) % len(SEAMH)]; c2 = (c+5+j) % 12; front(m_, side*(QW_+10.7), yf+rf.uniform(-.3, .3), (rr_ if side < 0 else rl), c2, 8.5/SIZE[m_][0], (18.5 if m_ == "church" else 17.)/SIZE[m_][2]); x = QW_+15.1; i = 2; last = c2
        while x < 34+(yf+45)*.72:
            n = rf.choice(WIDE if (i % 3 == 1) else FRONTS); c = rf.choice([q for q in range(12) if q != last]); last = c; sx = rf.uniform(1.0, 1.3) if n in FRONTS else rf.uniform(.95, 1.1); w = SIZE[n][0]*sx
            front(n, side*(x+w/2), yf+rf.uniform(-1.6, 1.6), JEWEL[(i*2+j+(side < 0)*3) % 6], c, sx, rf.uniform(.72, .98) if n in FRONTS else rf.uniform(.9, 1.1), "v" if x < 46 and yf < 100 else "f", flip=rf.random() < .5); x += w-.2+(rf.uniform(1.5, 4) if i % 5 == 4 else 0); i += 1
# clock towers stand astride the canal: after the second slam six of them point at the centre
import kl_land as LA
M_IVORY = mat("ivory", (.66, .42, .26), .55); M_DOME1, M_DOME2 = kl_mats.domeglaze("dome_teal", (.005, .26, .28), (.015, .06, .36)), kl_mats.domeglaze("dome_red", (.50, .015, .04), (.62, .20, .02), 12); M_LIT = emission("litwin", (1., .25, .022), 1.5); M_AMBG = emission("clockglass", (1., .24, .018), .95); M_MINA = kl_mats.domeglaze("minaret", (.70, .47, .24), (.02, .25, .27), 8); M_ENAM = mat("enamel", (.01, .02, .09), .15, coat=1.)
ME_CLOCK = LA.clock("KL_clock", [M_GOLD, M_AMBG, M_ENAM]); TOWER = [(88.5, "gate_tower_b", (1.42, 1.25, 1.24), RED_)]
for y_, n, sc_, r_ in TOWER:
    obj("KL_h", LIB["v", n], C_TOWN, (0, y_, -R+.6), (0, 0, pi), sc_, (*r_, .3)); obj("KL_h_clock", ME_CLOCK, C_TOWN, (0, y_-(3.35 if n[-1] == "b" else 3.65)*sc_[1]-.12, -R+.6+(7.35 if n[-1] == "b" else 6.6)*sc_[2]), scale=1.05)
for o_ in [q for q in C_TOWN.objects if q.name.startswith("KL_h") and abs(q.location.x) < .01]: z_ = o_.location.z; anim(o_, "location", FR, [z_-27*ss(f, 1299, 1307)**1.3 for f in FR], 2); anim(o_, "hide_render", [T.F0, 1308], [0, 1], interp=0)
# slim onion towers right at the water, inside the mirror wedge
SLIM_ = {}
def slim(k): SLIM_[k] = SLIM_.get(k) or LA.onion("KL_slim%d" % k, [M_MINA, (M_DOME1, M_DOME2)[k], M_GOLD, M_LIT, M_STONE], 3.9, 32); return SLIM_[k]
for j, q in enumerate(NEAR):
    if abs(q[0]-T.GY[2]-14.2) < 1: continue
    sd_ = 1 if j % 2 else -1; obj("KL_h_slim", slim(j % 2), C_TOWN, (sd_*7.6, q[0]-2.2, -R+.9), scale=.31)
    if j in (1, 3, 5): obj("KL_h_slim", slim(1-j % 2), C_TOWN, (-sd_*13.0, q[0]-1.6, -R+.6), scale=.27)
# skyline: domes, onion towers and spires, higher than the horizon. They hang from their own reflection when the ceiling comes down
LM1 = [M_IVORY, M_DOME1, M_GOLD, M_LIT, M_STONE]; LM2 = [M_IVORY, M_DOME2, M_GOLD, M_LIT, M_STONE]; D1, D2, O1, O2 = LA.dome("KL_dome1", LM1), LA.dome("KL_dome2", LM2, 8.5, 24, ribs=12), LA.onion("KL_onion1", [M_MINA]+LM1[1:]), LA.onion("KL_onion2", [M_MINA]+LM2[1:], 2.8, 30)
for me_, x, y_, sc_ in ((D1, -58, 176, 1.25), (O1, -86, 168, 1.35), (O1, -31, 166, 1.12), (O2, -112, 205, 1.6), (D2, 62, 206, 1.35), (O2, 34, 194, 1.3), (O2, 90, 196, 1.45), (D1, 128, 262, 1.5), (O1, 104, 236, 1.7), (O1, 152, 236, 1.6), (D2, -148, 268, 1.7), (O2, -70, 268, 1.8), (O1, 48, 286, 1.7), (O2, -52, 98, .98), (O1, 60, 122, 1.0)): obj("KL_hl", me_, C_TOWN, (x, y_, -R), (0, 0, 0), sc_)
for x, y_, sc_, t_ in ((58, 160, 1.35, BLU_), (72, 160, 1.35, BLU_), (-128, 172, 1.4, TEA_), (-36, 236, 1.5, RED_), (170, 200, 1.5, VIO_)): obj("KL_hl", LIB["f", "church"], C_TOWN, (x, y_, -R), (0, 0, pi), sc_, (*t_, .4))
M_FAR = [kl_mats.far("far%d" % i, *q) for i, q in enumerate((((.10, .020, .10), (.62, .13, .10)), ((.20, .035, .13), (.95, .26, .10)), ((.34, .06, .14), (1.1, .42, .14))))]
for i, (y_, amp, base) in enumerate(((345, 62, -10), (430, 92, 0), (560, 135, 5))): obj("KL_mountain%d" % i, LA.ridge("KL_mountain%d" % i, [M_FAR[i]], y_, -420-60*i, 420+60*i, base, amp, 3+i, (78, 95, 120)[i]), C_TOWN)
for s_ in (1, -1): g_ = B(); g_.box(min(s_*6.6, s_*420), max(s_*6.6, s_*420), -90, T.Y_END-1, -R-1, -R+.6, 0); obj("KL_ground", g_.mesh("KL_ground", [M_STONE]), C_TOWN)["bank"] = s_
def far_piece(name, b_, ms):      # everything beyond the open end of the mirror tube exists only while the town lies under the open sky
    o_ = obj(name, b_.mesh(name, ms), C_TOWN); anim(o_, "hide_render", [T.F0, 1279], [0, 1], interp=0); return o_
for s_ in (1, -1): g2 = B(); g2.box(min(s_*6.6, s_*420), max(s_*6.6, s_*420), T.Y_END-1, 340, -R-1, -R+.6, 0); far_piece("KL_far_ground", g2, [M_STONE])["bank"] = s_
CW, QW = 4.5, 6.7      # half width of the water, of the quays
# canal: a wave of silver runs down it at the third slam and the water becomes the third mirror
mw = bpy.data.materials.new("KL_canal"); t = NT(mw); o = t.n("ShaderNodeOutputMaterial"); b1 = t.n("ShaderNodeBsdfPrincipled", i={"Base Color": (.002, .010, .018, 1), "Roughness": .02, "IOR": 1.33, "Specular IOR Level": .5}); b2 = t.n("ShaderNodeBsdfGlossy", i={"Color": (.93, .95, .97, 1), "Roughness": 0.}); mx = t.n("ShaderNodeMixShader"); py = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeNewGeometry").outputs["Position"]}).outputs[1]
wv = t.n("ShaderNodeValue"); wv.name = "wave"; fac = t.ramp(t.math("SUBTRACT", wv.outputs[0], py), -4., 4., 0., .72); t.set(mx.inputs[0], fac); t.t.links.new(b1.outputs[0], mx.inputs[1]); t.t.links.new(b2.outputs[0], mx.inputs[2])
nz = t.n("ShaderNodeBump", i={"Height": t.noise(t.n("ShaderNodeNewGeometry").outputs["Position"], .9, 2.), "Distance": .03, "Strength": .35}); t.set(b1.inputs["Normal"], nz.outputs[0])
wc, w_t = kl_mats.water_light(t, t.n("ShaderNodeNewGeometry").outputs["Position"], .20, (.0, .006, .030), (.0, .040, .055), (.02, .62, .42)); t.set(b1.inputs["Emission Color"], wc); b1.inputs["Emission Strength"].default_value = .8; anim(mw.node_tree, 'nodes["%s"].outputs[0].default_value' % w_t, FR, [f*.03 for f in FR])
crest = t.n("ShaderNodeEmission", i={0: (1., .75, .4, 1), 1: t.math("MULTIPLY", t.ramp(t.math("ABSOLUTE", t.math("SUBTRACT", wv.outputs[0], py)), 2.5, 0.), 0.)}); ad = t.n("ShaderNodeAddShader"); t.t.links.new(mx.outputs[0], ad.inputs[0]); t.t.links.new(crest.outputs[0], ad.inputs[1]); t.t.links.new(ad.outputs[0], o.inputs[0])      # crest strength 0 (was 6): 21 units per frame, it stood in the picture as white bars for one frame (1291, 1296)
anim(mw.node_tree, 'nodes["wave"].outputs[0].default_value', FR, [-100 if f < 1284 else -60+340*((f-1284)/16.) for f in FR])
w_ = B(); w_.box(-CW, CW, -90, T.Y_END-1, -R-.5, -R+.35, 0); obj("KL_canal", w_.mesh("KL_canal", [mw]), C_TOWN); w2 = B(); w2.box(-CW, CW, T.Y_END-1, 330, -R-.5, -R+.35, 0); far_piece("KL_far_canal", w2, [mw])
q_ = B()
q2 = B()
for b_, y0_, y1_ in ((q_, -90, T.Y_END-1), (q2, T.Y_END-1, 330)):
    for s in (1, -1): b_.box(min(s*CW, s*QW), max(s*CW, s*QW), y0_, y1_, -R-1, -R+1.0, 0); b_.box(min(s*(CW-.1), s*(CW+.4)), max(s*(CW-.1), s*(CW+.4)), y0_, y1_, -R+1.0, -R+1.25, 0)
far_piece("KL_far_quays", q2, [M_STONE])
BRG = [-16.5, 5.5, 27.5, 49.5, 71.5]+[g-12.5 for g in T.GY[1:4]]
for y0 in BRG:                                            # arched bridges, one in front of every row
    pr = [(-QW, -R+1.0)]+[(x, -R+1.0+2.6*(1-(x/QW)**2)) for x in np.linspace(-QW, QW, 21)]
    for i in range(1, len(pr)-1):
        (xa, za), (xb, zb) = pr[i], pr[i+1]; V = [(x, y, z) for z_ in (0, 1) for y in (y0-1.5, y0+1.5) for x, z in ((xa, za-.55 if not z_ else za), (xb, zb-.55 if not z_ else zb))]; q_.add(V, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], 0)
        for yy in (y0-1.5, y0+1.25): V = [(x, y, z) for z_ in (0, 1) for y in (yy, yy+.25) for x, z in ((xa, za if not z_ else za+.9), (xb, zb if not z_ else zb+.9))]; q_.add(V, [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)], 0)
obj("KL_quays", q_.mesh("KL_quays", [M_STONE]), C_TOWN)
bl = B(); b0 = B(); b0.lathe([(sin(pi*i/6), -cos(pi*i/6)) for i in range(7)], 8); bV = np.concatenate(b0.V)
for s in (1, -1):
    for yy in np.arange(-88, T.Y_END-2, 1.5): bl.add(bV*.10+np.array((s*(CW+.15), yy, -R+1.42)), b0.F, 0)
for y0 in BRG:
    for x in np.linspace(-QW+.4, QW-.4, 19):
        for dy in (-1.42, 1.42): bl.add(bV*.085+np.array((x, y0+dy, -R+2.05+2.6*(1-(x/QW)**2))), b0.F, 0)
obj("KL_quay_lamps", LA.lamp_posts("KL_quay_lamps", [M_DARK, emission("lampglass", (1., .30, .035), 2.6), M_GOLD], [(s*(QW-.75), yy, -R+1., s) for s in (1, -1) for yy in np.arange(-40, T.Y_END-3, 5.5) if min(abs(yy-t_[0]) for t_ in TOWER) > 6]), C_TOWN)
obj("KL_quay_bulbs", bl.mesh("KL_quay_bulbs", [emission("quaybulb", (1., .34, .045), 3.6)], True), C_TOWN)
# canal life: lantern boats and strings of lanterns
import kl_real as RL
M_VARN = RL.varnish(); M_SILK = RL.silk("silk", (.52, .010, .020)); M_SILK2 = RL.silk("silk2", (.40, .006, .014), sheen=(.22, (1., .22, .16, 1))); M_ROPE = mat("rope", (.42, .27, .12), .8); M_BAMB = mat("bamboo", (.13, .055, .018), .45); M_TASS = mat("tassel", (.55, .012, .015), .6); M_WASH1, M_WASH2 = RL.paper("washi1", (1., .050, .005), 1.35), RL.paper("washi2", (1., .125, .010), 1.35)
ME_BOAT0 = RL.boat("KL_boat", [M_LACQ, M_VARN, M_GOLD, M_SILK, M_ROPE, M_DARK]); ME_BOAT = ME_BOAT0.copy(); ME_BOAT.materials[3] = M_SILK2; ME_LAN = RL.lantern("KL_lantern", [M_WASH1, M_GOLD, M_BAMB, M_TASS]); ME_LAN2 = RL.lantern("KL_lantern2", [M_WASH2, M_GOLD, M_BAMB, M_TASS])
for k in range(-1, 5):
    yy = 30+k*37; b_ = obj("KL_canal_boat", ME_BOAT0, C_TOWN, (rnd.choice((-1, 1))*1.7, yy, -R+.8), (0, 0, rnd.uniform(-.06, .06)), .56); anim(b_, "location", FR, [yy-(f-1261)*.10 for f in FR], 1)
    for q in (-3.6, 3.4): l_ = obj("KL_canal_lantern", ME_LAN, C_TOWN, (0, q, 2.4), scale=1.1, parent=b_)
    y2 = (-4, 18, 40, 91, T.GY[1]-10, T.GY[2]-10)[k+1]
    for j in range(7): x = (j-3)*1.9; obj("KL_string", ME_LAN2 if j % 2 else ME_LAN, C_TOWN, (x, y2, -R+8.6+.075*x*x), scale=.55)
def show(ob, a, b_):
    for p in ("hide_render", "hide_viewport"): anim(ob, p, [T.F0, a, b_], [1, 0, 1], interp=0)
# second slam: the lanterns lift off all six canals, close into a tunnel of light around the lens, and are blown away by the gears
rl = random.Random(77); st = np.arange(T.y(1281)+3, T.GY[0]-3, 3.1)
for i, ys in enumerate(st):
    big_ = i % 4 == 0; angs = (0,) if i % 2 == 0 else ()
    for a_ in angs:
        t0 = 1273+4.5*rl.random()+.05*i; r1 = 5.2+1.6*(i % 3); x0 = rl.uniform(-5, 5); q = obj("KL_swarm", ME_LAN2 if i % 3 else ME_LAN, C_TOWN, scale=.62); pos = []
        for f in FR:
            u = ss(f, t0, t0+13); tw = radians(a_+9*sin(.11*(f-1276)+.55*i)*u*(a_ == 0)); r_ = lerp(R-1.6, r1, u)+44*ss(f, 1299, 1312)**1.4; pos.append((lerp(x0, r_*sin(tw), ss(u, 0, .6)), ys+.35*(f-1276)*u, -r_*cos(tw)))
        anim(q, "location", FR, pos); show(q, 1262, 1311)
def lamp(name, loc, col, w, r=.4, typ="POINT", c=None, size=1.):
    l = bpy.data.lights.new("KL_"+name, typ); l.color = col; l.energy = w
    if typ == "POINT": l.shadow_soft_size = r
    if typ == "AREA": l.shape = "DISK"; l.size = size
    return obj("KL_"+name, l, c or C_TOWN, loc)
TL = []
for k in range(-2, 12):
    for s in (1, -1): TL.append(lamp("quay", (s*5.6, 6+k*18.5+s*3, -R+5.0), (1., .50, .16), 600, 0.))
sun = lamp("moon", (0, 0, 40), (.45, .58, 1.), .9, typ="SUN"); sun.rotation_euler = (radians(48), 0, radians(-28)); sun.data.angle = radians(3)
gback = lamp("gold_back", (0, 0, 40), (1., .52, .18), 2.2, typ="SUN"); gback.rotation_euler = (radians(-74), 0, 0); gback.data.angle = radians(4)
key = lamp("key", (0, 0, 40), (1., .74, .80), .95, typ="SUN"); key.rotation_euler = (radians(58), 0, radians(-32)); key.data.angle = radians(1.5)      # from behind the lens: models the fronts
nw_ = bpy.data.collections.new("KL_not_water"); nw_.objects.link(bpy.data.objects["KL_canal"]); nw_.collection_objects[0].light_linking.link_state = "EXCLUDE"      # no lamp disc on the water, only what really stands there
for l_ in (sun, gback, key): l_.light_linking.receiver_collection = nw_; l_.visible_transmission = False      # the lamp disc must not show as a white ball through the water skin
for l_, e0 in ((sun, .9), (gback, 2.4), (key, .95)): anim(l_.data, "energy", FR, [e0*(1-.85*ss(f, 1296, 1306))*(1-ss(f, 1368, 1384)) for f in FR])
for l_ in TL: anim(l_.data, "energy", FR, [600*(1+.5*exp(-(f-1291)/5.)*(f >= 1291))*(1-.75*ss(f, 1300, 1308)) for f in FR])
for o_ in list(C_TOWN.objects):
    if (o_.name.startswith("KL_h") and abs(o_.location.x) > 27) or o_.name.startswith("KL_mountain") or o_.location.y > T.Y_END: anim(o_, "hide_render", [T.F0, 1279], [0, 1], interp=0)
# the streets fold up with the second mirror: both banks turn 30 degrees about the edge of the quay, then every house stands square on its mirror
BANK = {}
for s_ in (1, -1): BANK[s_] = obj("KL_bank_"+"RL"[s_ < 0], None, C_TOWN, (s_*6.7, 0, -R+1.)); anim(BANK[s_], "rotation_euler", FR, [-s_*radians(30)*T.slam(f, T.SLAM[1], 12) for f in FR], 1)
for o_ in list(C_TOWN.objects):
    s_ = o_.get("bank") or (0 if not o_.name.startswith("KL_h") or abs(o_.location.x) < 6.8 else (1 if o_.location.x > 0 else -1))
    if s_: o_.location = o_.location-BANK[s_].location; o_.parent = BANK[s_]
log("town", len(C_TOWN.objects))

# ================================================================ gates: one hero, one palette per beat
C_GATE = col_new("KL_gates"); GATE = []
def gate(i, f0=None):
    b = T.BEAT[i]; e = obj("KL_gate%d" % (i+1), None, C_GATE, (0, T.GY[i], 0), (pi/2, 0, 0)); GATE.append(e)
    zz = [max(.0001, T.bloom(f, b)) for f in FR]; xy = [z*(1+2.6*ss(f, b+10, b+21)**1.5) for f, z in zip(FR, zz)]
    anim(e, "scale", FR, [(q, q, z) for q, z in zip(xy, zz)]); e["i"] = i; return e
RECV = {}
def put(e, i, me, r, a, z=0., rz=0., sc=1., tilt=0., spin=0., color=None):
    """polar placement in the gate plane, a in degrees from straight down"""
    x, y = r*sin(radians(a)), -r*cos(radians(a)); o = obj("KL_g%d_%s" % (i+1, me.name[3:] if me else "L"), me, C_GATE, (x, y, z), (tilt, 0, radians(a)+rz), sc, color, e); b = T.BEAT[i]; show(o, b-5, b+24)
    if spin: anim(o, "rotation_euler", FR, [radians(a)+rz+spin*(f-b) for f in FR], 2)
    if r < .1 and i != 4 and r != .001: anim(o, "scale", FR, [[max(.0001, sc*(1-ss(f, b+7, b+13)))]*3 for f in FR])
    return o
from mathutils import Vector
def glight(e, i, r, a, z, col, w, rad=3., pt=False):
    typ_a = z > 0 and not pt
    l = lamp("g%d" % (i+1), (r*sin(radians(a)), -r*cos(radians(a)), z), col, w, typ="AREA" if z > 0 and not pt else "POINT", size=rad*2, r=0, c=C_GATE); l.parent = e; b = T.BEAT[i]; late = 4 if i in (2, 3) else 0
    if i in (2, 3) and typ_a: l.rotation_euler = (Vector((0, -13, 0))-Vector(l.location)).to_track_quat("-Z", "Y").to_euler()
    anim(l.data, "energy", FR, [w*ss(f, b-3, b+2)*(1-ss(f, b+13+late, b+20+late))*(1+1.6*ss(f, b+8, b+14)*(i == 2)) for f in FR]); show(l, b-5, b+24)
    if i not in RECV: RECV[i] = bpy.data.collections.new("KL_recv%d" % i)
    l.light_linking.receiver_collection = RECV[i]; return l
def pane(i, cols, glow, arches, rr=31., water=False, tile=False, z=-5.):
    """stained glass behind the hero: interlaced gothic arches in gold lead, every cell lit from its middle (or, for the whales, a well of lit sea). Opens like an iris for the next gate"""
    b = T.BEAT[i]; m = bpy.data.materials.new("KL_pane%d" % (i+1)); t = NT(m); o = t.n("ShaderNodeOutputMaterial"); co = t.n("ShaderNodeTexCoord").outputs["Object"]; tc = t.n("ShaderNodeSeparateXYZ", i={0: co}); x, y = tc.outputs[0], tc.outputs[1]
    r = t.math("SQRT", t.math("ADD", t.math("MULTIPLY", x, x), t.math("MULTIPLY", y, y))); a = t.math("DIVIDE", t.math("ARCTAN2", x, t.math("MULTIPLY", y, -1.)), pi/180); fall = t.math("POWER", t.math("MAXIMUM", t.math("SUBTRACT", 1., t.math("DIVIDE", r, rr)), 0.), 1.1)
    if water:
        wc, w_t = kl_mats.water_light(t, co, .16, cols[0], cols[1], cols[2]); anim(m.node_tree, 'nodes["%s"].outputs[0].default_value' % w_t, FR, [f*.06 for f in FR]); ph = t.n("ShaderNodeValue"); ph.name = "swell"; anim(m.node_tree, 'nodes["swell"].outputs[0].default_value', FR, [f*.42 for f in FR])
        wob = t.math("MULTIPLY", t.math("SUBTRACT", t.noise(co, .35, 4.), .5), 5.); foam = t.ramp(t.math("SINE", t.math("SUBTRACT", t.math("MULTIPLY", t.math("ADD", r, wob), .95), ph.outputs[0])), .93, 1.); foam = t.math("MULTIPLY", foam, t.ramp(t.noise(co, 1.8, 5., .7), .50, .66))
        col = t.mix(foam, wc, (.55, 1., .95, 1)); em = t.n("ShaderNodeEmission", i={0: col, 1: t.math("MULTIPLY", t.math("ADD", fall, .03), glow)}); lead = 0.; base = (.002, .012, .016, 1); rough = .06; nrm = t.n("ShaderNodeBump", i={"Height": t.noise(co, .8, 3.), "Distance": .12, "Strength": .6}).outputs[0]
    else:
        lead = 0.; dm = 99.; cell = 0.
        for n_, r0, r1, off in arches:
            q_ = t.math("DIVIDE", t.math("PINGPONG", t.math("ADD", a, 360.+off*180./n_), 180./n_), 180./n_); arch = t.math("ADD", r0, t.math("MULTIPLY", r1-r0, t.math("POWER", t.math("MAXIMUM", t.math("SUBTRACT", 1., t.math("POWER", q_, 1.7)), 0.), .75)))
            d_ = t.math("SUBTRACT", r, arch); ad_ = t.math("ABSOLUTE", d_); lead = t.math("MAXIMUM", lead, t.ramp(ad_, .15, .06)); dm = t.math("MINIMUM", dm, ad_); cell = t.math("ADD", cell, t.math("LESS_THAN", d_, 0.))
        ray_ = t.math("MULTIPLY", t.math("PINGPONG", t.math("ADD", a, 360.), 7.5), t.math("MULTIPLY", r, pi/180)); lead = t.math("MAXIMUM", lead, t.ramp(ray_, .10, .03)); dm = t.math("MINIMUM", dm, ray_)
        cr = t.n("ShaderNodeValToRGB", i={0: t.math("FRACT", t.math("ADD", t.math("DIVIDE", cell, len(cols)), .01))}); el = cr.color_ramp.elements
        for k, c in enumerate(cols): e_ = el[k] if k < 2 else el.new(k/len(cols)); e_.position = k/len(cols); e_.color = (*c, 1)
        cr.color_ramp.interpolation = "CONSTANT"; seed = t.noise(t.n("ShaderNodeCombineXYZ", i={0: t.math("MULTIPLY", t.math("ABSOLUTE", a), .35), 1: t.math("MULTIPLY", r, .5), 2: 0.}).outputs[0], 1.6, 5., .65)
        st = t.math("MULTIPLY", t.math("MULTIPLY", t.ramp(dm, .1, 1.7, .10, 1.), t.ramp(seed, .25, .75, .45, 1.45)), t.math("MULTIPLY", fall, glow)); em = t.n("ShaderNodeEmission", i={0: cr.outputs[0], 1: st}); base = (.004, .004, .006, 1); rough = .10; nrm = t.n("ShaderNodeBump", i={"Height": seed, "Distance": .06, "Strength": .5}).outputs[0]
    gl = t.n("ShaderNodeBsdfPrincipled", i={"Base Color": t.mix(lead, base, (.95, .56, .15, 1)), "Metallic": lead, "Roughness": rough, "Normal": nrm, "Emission Color": (1., .45, .08, 1), "Emission Strength": t.math("MULTIPLY", lead, .55)}); ad = t.n("ShaderNodeAddShader"); t.t.links.new(em.outputs[0], ad.inputs[0]); t.t.links.new(gl.outputs[0], ad.inputs[1])
    if tile:      # polished dark tiles that mirror the neon
        gl.inputs["Base Color"].default_value = (.55, .55, .60, 1); t.t.links.remove(gl.inputs["Base Color"].links[0]); t.t.links.remove(gl.inputs["Metallic"].links[0]); gl.inputs["Metallic"].default_value = 1.; gl.inputs["Roughness"].default_value = .06
    op = t.n("ShaderNodeValue"); op.name = "open"; mx = t.n("ShaderNodeMixShader", i={0: t.math("GREATER_THAN", r, op.outputs[0])}); tr = t.n("ShaderNodeBsdfTransparent"); t.t.links.new(tr.outputs[0], mx.inputs[1]); t.t.links.new(ad.outputs[0], mx.inputs[2]); t.t.links.new(mx.outputs[0], o.inputs[0])
    anim(m.node_tree, 'nodes["open"].outputs[0].default_value', FR, [-1 if f < b+8 else 34*ss(f, b+8, b+20)**1.3 for f in FR]); m.cycles.emission_sampling = "NONE"
    d = B(); d.add([(0, 0, 0)]+[(rr*sin(radians(q)), -rr*cos(radians(q)), 0) for q in np.linspace(-32, 32, 33)], [(0, k, k+1) for k in range(1, 33)]); put(GATE[i], i, d.mesh("KL_pane", [m]), .2, 0, z); return m
# 1 brass gears that mesh with their own reflections
e = gate(0); M_GBR, M_GCO, M_GGO = kl_mats.metal("gearbrass", (.98, .58, .16), .34), kl_mats.metal("gearcopper", (.92, .33, .12), .34), kl_mats.metal("geargold", (1., .66, .20), .30); BR = [M_GBR, M_STEEL, M_RUBY, M_SAPH]; sp = .050
# one planetary clockwork: sun wheel 36 teeth, six planets of 24, ring of 84 with its teeth inside; every tooth meshes, in the glass as well
r0_, r1_, r2_ = 10., 20/3, 70/3; md_ = 2*r0_/36
sun_g = P.gear("KL_gearS", r0_, 36, [M_GGO], 12, 1.7, style=1); pl_g = P.gear("KL_gearP", r1_, 24, [M_GCO], 6, 1.4, style=0)
put(e, 0, sun_g, 0, 0, .5, 0, 1., 0, sp); put(e, 0, P.gear_trim("KL_gear_trimS", r0_, BR, depth=1.7), 0, 0, .5, 0, 1., 0, sp)
put(e, 0, pl_g, r0_+r1_, 0, .3, pi/24, 1., 0, -sp*1.5); put(e, 0, P.gear_trim("KL_gear_trimP", r1_, BR, depth=1.4), r0_+r1_, 0, .3, pi/24, 1., 0, -sp*1.5)
st_ = 2*pi/84; L_ = [(rr_*cos(k*st_+da*st_), rr_*sin(k*st_+da*st_)) for k in range(84) for da, rr_ in ((-.27, r2_+md_*1.15), (-.17, r2_-md_*.3), (-.085, r2_-md_*.95), (.085, r2_-md_*.95), (.17, r2_-md_*.3), (.27, r2_+md_*1.15))]
ring_g = P.curve_mesh("KL_gear_ring", [[(27.2*cos(2*pi*k/180), 27.2*sin(2*pi*k/180)) for k in range(180)], L_], 2.0, .07, [M_GBR]); put(e, 0, ring_g, .001, 0, .2, 0, 1., 0, -sp*1.5*24/84)
rt_ = B()
for a_, b_ in ((24.45, 24.85), (26.55, 27.0)): rt_.lathe([(a_, .95), (a_, 1.12), (a_+.06, 1.2), (b_-.06, 1.2), (b_, 1.12), (b_, .95)], 180, 0)
for k in range(36): a_ = 2*pi*(k+.5)/36; rt_.lathe([(.62, .95), (.62, 1.12), (.50, 1.2)], 20, 0, Mrot("z", 0, (25.7*cos(a_), 25.7*sin(a_), 0))); rt_.lathe([(.50, 1.0), (.46, 1.2), (.30, 1.36), (.0001, 1.42)], 20, 2 if k % 2 else 3, Mrot("z", 0, (25.7*cos(a_), 25.7*sin(a_), 0)))
put(e, 0, rt_.mesh("KL_gear_ringtrim", BR, True), .001, 0, .2, 0, 1., 0, -sp*1.5*24/84)
glight(e, 0, 3, 0, 25, (1., .74, .42), 6000, 7.)
pane(0, [(.0, .03, .30), (.005, .10, .95), (.0, .22, .55), (.03, .02, .45)], 2.6, ((12, 5, 13, 0), (12, 12, 22, 1), (24, 19, 28, 0))); glight(e, 0, 19, 0, 8, (1., .62, .26), 1150, 3.); glight(e, 0, 9, 30, 13, (1., .58, .24), 550, 2.); glight(e, 0, 20, 22, 12, (.35, .5, 1.), 3500, 3.); glight(e, 0, 14, 0, -4, (.1, .25, 1.), 5000, 0.)
# 2 six whale tails out of a ring of white water
e = gate(1); b = T.BEAT[1]; fl = P.fluke("KL_fluke", [M_SKIN], 21.); o = put(e, 1, fl, 13.6, 0, 3.5, 0, .96); o.rotation_euler[2] = pi; th_ = lambda f: lerp(-.30+.62*sin((f-b)*.19-.3), .70, ss(f, 1321, 1327.5)); yw_ = lambda f: -13+1.35*(f-1325)+.185*(f-1325)**2
# the whales dive, stem first: from 1325 the waterline walks along the tail from the root (-13) over the notch (0, 1330.5) to the tips (7.5, 1332.5); hh_ = half thickness of the stem there
hh_ = lambda y: .96*lerp(2.9, 1.05, clamp((y+13)/15.2)**.6)*(1-ss(y, 1., 5.)*.8); zs_ = lambda f: -5-.96*yw_(f)*sin(th_(f))-hh_(yw_(f))*cos(th_(f)); z0_ = zs_(1326)
anim(o, "rotation_euler", FR, [th_(f) for f in FR], 0); anim(o, "location", FR, [-(13.6+20*ss(f, b+8, b+17)**1.3) for f in FR], 1)
anim(o, "location", FR, [lerp(3.5, z0_, ss(f, 1319, 1326)) if f < 1326 else zs_(min(f, 1335)) for f in FR], 2); show(o, b-5, 1332)      # at 1332 only white slivers of the foam edge were left
drop = B(); drop.lathe([(sin(pi*i/14), -cos(pi*i/14)) for i in range(15)], 20); ME_DROP = drop.mesh("KL_drop", [M_DROP], True)
for k in range(150):         # water flung off the trailing edges in strings, flying outward
    a_ = rnd.choice((-1, 1))*rnd.uniform(1, 29); r0 = 19.5+rnd.uniform(-1.5, 3)+abs(a_)*.10; v_ = rnd.uniform(.15, .55); sz = rnd.choice((.10, .13, .17, .23, .34)); d_ = put(e, 1, ME_DROP, r0, a_, rnd.uniform(2, 7), 0, sz); x_, y_, z_ = d_.location
    anim(d_, "location", FR, [(x_*(1+v_*max(0, f-b+2)/r0), y_*(1+v_*max(0, f-b+2)/r0), z_+.12*max(0, f-b)) for f in FR])
glight(e, 1, 20, 0, 12, (.62, .90, 1.), 2600, 3.).visible_glossy = False;      # its disc must not lie on the wet skin as a white patch
l2_ = glight(e, 1, 9, 30, 9, (.20, .85, 1.), 3000, 1.5); anim(l2_.data, "energy", FR, [3000*ss(f, b-3, b+2)*(1-ss(f, b+13, b+20))*(1-.75*ss(f, 1323.5, 1327.5)) for f in FR]); glight(e, 1, 23, 24, -3, (.02, .85, .95), 9000, 0.); glight(e, 1, 10, 0, -3.5, (.02, .75, .85), 7000, 0.); pane(1, [(.0, .010, .025), (.0, .10, .14), (.03, .80, .72)], 1.5, (), water=True)
# 3 cherry
e = gate(2); FLW = [M_PETAL, M_STAM, M_ANTH, M_SEP]; P.SLIM = "blossom" in OPT; big = P.blossom("KL_blossom_big", FLW, 6.2, .42, 3); mid = P.blossom("KL_blossom_mid", FLW, 2.6, .5, 4, double=True); sm = P.blossom("KL_blossom_s", FLW, 1., .55, 5)
put(e, 2, big, 0, 0, 3., 0, 1.); put(e, 2, big, 13.4, 0, 1., 0, .95); put(e, 2, mid, 12, 30, 2.5, 0, 1.15); put(e, 2, mid, 21.5, 17, 1.5); put(e, 2, mid, 21.5, -17, 1.5)
br, sp_ = P.branch("KL_branch", [M_BARK], [(-15, -26, 0), (-9, -21, .4), (0, -19.4, 1), (9, -21, .4), (15, -26, 0)], .55, .32, 7, 16); o = put(e, 2, br, 0, 0, 0)
for p, n in sp_[::1]: q = obj("KL_g3_fl", sm, C_GATE, p, (rnd.uniform(-.5, .5), rnd.uniform(-.5, .5), rnd.uniform(0, 6)), rnd.uniform(.6, .95), parent=e); show(q, T.BEAT[2]-5, T.BEAT[2]+24)
pb_ = B(); P.petal(pb_, 1., .9, np.eye(4), 0, nu=12, nv=14, curl=.5); M_LOOSE = kl_mats.petal(); M_LOOSE.name = "KL_petal_loose"; node_of(M_LOOSE, "ShaderNodeBsdfPrincipled").inputs["Emission Strength"].default_value = .75; me_lp = pb_.mesh("KL_loose_petal", [M_LOOSE], True); co_ = np.empty(len(me_lp.vertices)*3, np.float32); me_lp.vertices.foreach_get("co", co_); me_lp.attributes.new("KLr", "FLOAT", "POINT").data.foreach_set("value", (np.linalg.norm(co_.reshape(-1, 3), axis=1)*.95).astype(np.float32)); rp_ = random.Random(12)
for k in range(34):
    a_ = rp_.uniform(-29, 29); r0 = rp_.choice((3.2, 4.5, 6, 8, 11, 15, 20)); z0 = rp_.uniform(1, 26); q = put(e, 2, me_lp, r0, a_, z0, 0, rp_.uniform(.55, 1.15)); ax_, ay_, az_ = [rp_.uniform(-.13, .13) for _ in range(3)]; p0 = [rp_.uniform(0, 6) for _ in range(3)]
    anim(q, "rotation_euler", FR, [(p0[0]+ax_*(f-1336), p0[1]+ay_*(f-1336), p0[2]+az_*(f-1336)) for f in FR]); anim(q, "location", FR, [((r0+.10*max(0, f-1333))*sin(radians(a_+.5*(f-1336)*(abs(a_) < 18))), -(r0+.10*max(0, f-1333))*cos(radians(a_+.5*(f-1336)*(abs(a_) < 18))), z0+.35*(f-1336)) for f in FR])
JADE1, JADE2, ROSEL = RL.leafmat("jade1", (.004, .055, .018), (.030, .30, .055), (.42, .50, .10)), RL.leafmat("jade2", (.002, .040, .045), (.010, .20, .17), (.25, .50, .30)), RL.leafmat("roseleaf", (.10, .004, .03), (.46, .03, .12), (.80, .35, .30))
lf1, lf2, lf3 = RL.leaf("KL_jade1", [JADE1, M_GOLD], 10., 4.4, wave=.5), RL.leaf("KL_jade2", [JADE2, M_GOLD], 11., 4.6, lift=.08, wave=.4), RL.leaf("KL_roseleaf", [ROSEL, M_GOLD], 10.5, 3.7, lift=.10)
for me_, r_, a_, z_, s_ in [(lf1, 3.2, a, -1.6, .98) for a in (0, 30, -30)]+[(lf3, 7.5, a, -3.8, .95) for a in (15, -15)]+[(lf2, 12.5, a, -6., 1.12) for a in (0, 30, -30)]+[(lf1, 17.5, a, -8.2, 1.15) for a in (10, -10, 20, -20)]+[(lf3, 21.5, a, -10.2, 1.05) for a in (0, 30, -30, 15, -15)]: put(e, 2, me_, r_, a_, z_, pi, s_)
pane(2, [(.0, .010, .012), (.0, .030, .026), (.0, .018, .028)], 1.1, ((12, 12, 21, 1), (24, 18, 27, 0)), z=-13.)
glight(e, 2, 25, -21, 17, (1., .88, .76), 14500, 1.1); glight(e, 2, 6, 30, 18, (.72, .80, 1.), 3200, 5.); glight(e, 2, 15, 0, -11.5, (1., .35, .45), 9000, 0.)
# 4 lantern boats on black water, between lilies
e = gate(3); b = T.BEAT[3]; M_POND, w_t = RL.pond("pond"); d = B(); d.add([(0, 0, 0)]+[(31*sin(radians(q)), -31*cos(radians(q)), 0) for q in np.linspace(-32, 32, 33)], [(0, k, k+1) for k in range(1, 33)]); put(e, 3, d.mesh("KL_pane_pond", [M_POND]), .2, 0, -1.)
anim(M_POND.node_tree, 'nodes["%s"].outputs[0].default_value' % w_t, FR, [f*.05 for f in FR]); anim(M_POND.node_tree, 'nodes["swell"].outputs[0].default_value', FR, [f*.38 for f in FR]); anim(M_POND.node_tree, 'nodes["open"].outputs[0].default_value', FR, [-1 if f < b+8 else 34*ss(f, b+8, b+20)**1.3 for f in FR])
o = put(e, 3, ME_BOAT, 13.4, 0, -.15); o.rotation_euler[2] = 0; anim(o, "location", FR, [-(13.4+.045*(f-b)) for f in FR], 1); anim(o, "rotation_euler", FR, [.05*sin(.21*(f-b)) for f in FR], 1)
for q in (-5.0, -3.6, 3.1, 4.6): l_ = obj("KL_g4_l", ME_LAN if abs(q) > 4 else ME_LAN2, C_GATE, (0, q, 1.35), scale=.88, parent=o); show(l_, b-5, b+24)
PAD, PETL, HEARTG = RL.leafmat("pad", (.030, .16, .045), (.010, .085, .040), (.20, .38, .12), .12, .16), RL.leafmat("lotuspetal", (.95, .62, .42), (.88, .075, .22), (.90, .22, .34), .42, .30), emission("lotusheart", (1., .42, .07), 3.); M_WINE = mat("wine", (.20, .012, .03), .3, coat=.6)
pads = [RL.pad("KL_pad%d" % i, [PAD, M_WINE], 2., i) for i in range(3)]; lo1, lo2 = RL.lotus("KL_lotus_s", [PETL, M_GOLD, HEARTG], 2., seed=2), RL.lotus("KL_lotus_big", [PETL, M_GOLD, HEARTG], 4.2, (12, 12, 12, 8, 6), 3); rp4 = random.Random(9)
put(e, 3, lo2, 0, 0, -.6)
for r_, a_, s_, k in ((8.4, 30, 1.05, 1), (15.6, 30, 1.55, 1), (24.6, 30, 2.1, 1), (12.2, 25.5, .55, 0), (20.0, 25.2, .75, 0), (25.8, 13.5, 1.25, 1), (29.2, 5.5, .9, 0), (29.4, 21, .8, 0)):
    for sg_ in ((1, -1)): put(e, 3, pads[int(r_*10) % 3], r_, sg_*a_, -.90+.02*k, rp4.uniform(0, 6)*sg_, s_); (put(e, 3, lo1, r_, sg_*a_, -.72, 0, s_*.92) if k else None)
for r_, a_, s_ in ((7.6, 13, .62), (18.2, 19.5, 1.05), (26.4, 3.2, .95)):
    for sg_ in (1, -1): put(e, 3, ME_LAN2, r_, sg_*a_, .35, 0, s_)
put(e, 3, RL.arches("KL_wire4", [M_GOLD], ((12, 5, 14, 1), (12, 13, 23, 0), (24, 21, 29.5, 0)), .085), .2, 0, -.86)
glight(e, 3, 26, 21, 17, (1., .82, .62), 10500, 1.); glight(e, 3, 8, -26, 18, (.35, .52, 1.), 4200, 5.); glight(e, 3, 14, -20, 2.5, (1., .36, .06), 900, .5, True)
# 5 neon on a stepped theatre of black lacquer and brass, lit by its own tubes
e = gate(4); M_STAGE = mat("stage", (.020, .016, .028), .16, coat=1.); M_FLUTE = kl_mats.metal("flute", (.16, .13, .22), .30); put(e, 4, RL.neon("KL_neon", [N_MAG, N_CYA, N_AMB, M_DARK, M_BRASS]), 0, 0, 0.); put(e, 4, RL.stage("KL_stage", [M_STAGE, M_BRASS, M_FLUTE]), 0, 0, -1.4)
pane(4, [(.012, .0, .05), (.10, .0, .10), (.0, .05, .14)], .55, ((12, 6, 16, 0), (12, 14, 26, 1)), z=-13.)
for r_, a_, z_, c_, w_ in ((14.6, 0, 1.4, (1., .02, .25), 700), (11., 24, .6, (1., .02, .25), 420), (18.6, 21, 1.8, (.02, .42, 1.), 800), (24., 6, 3.2, (1., .26, .03), 700), (24., 26, 3.2, (1., .26, .03), 420), (5.8, 14, -3.6, (.02, .42, 1.), 160), (29., 14, 3.6, (1., .02, .25), 600)):
    for sg_ in ((1, -1) if a_ else (1,)): glight(e, 4, r_, sg_*a_, z_, c_, w_, .5, True)
glight(e, 4, 24, 20, 17, (1., .55, .75), 260, 1.2)
for o_ in list(C_GATE.objects):
    q = o_
    while q.parent: q = q.parent
    if "i" in q and q["i"] in RECV and o_.type == "MESH" and "pane" not in o_.name: RECV[q["i"]].objects.link(o_)
log("gates")

# ================================================================ the giant mandala: a lotus of cities around eye's round city
for _m in ("kl_lotus",): sys.modules.pop(_m, None)
import kl_lotus as LO; LO.RING = "ring" in OPT
HEART = 800.; C_CITY = col_new("KL_city"); E_CITY = obj("KL_city_root", None, C_CITY, (0, YC, 0), (pi/2, 0, 0)); HM = [m for m in LIB["v", "st01"].materials]
RU, SA, AM = [(.60, .010, .035), (.75, .05, .02), (.50, .005, .06)], [(.02, .13, .85), (.01, .40, .75), (.05, .07, .80)], [(.34, .03, .50), (.55, .02, .34), (.20, .03, .55)]
TALL, ROW, BIGH = ["st15", "st20", "gate_tower_b", "st04", "st03"], ["st01", "st06", "st12", "st18", "st08", "narrow3", "gable3"], ["guild_hall", "church"]
RING = [  # inner to outer. t = beat on which the layer slams open; r = hinge radius over time (a new layer pushes the older ones outward)
    dict(n=12, P=LO.Petal(61, 46, 19, 18.8, 7.4), z=5., a0=0, tint=RU, sc=.74, crown=("guild_hall", .66, .80), canal=(1., .30, .05), t=1411, turn=30, lod="v", bend=(-.16, .0085, .010), r=((1411, 61),), names=ROW+TALL),
    dict(n=12, P=LO.Petal(72, 76, 34, 26.8, 10.4), z=-9., a0=15, tint=SA, sc=1.10, mar=4.6, rim=.62, lamp=(.42, .62, 1.), crown=("church", .84, .80), canal=(.05, .80, 1.), t=1396, turn=-30, lod="v", bend=(-.06, .0055, .006), r=((1396, 61), (1408, 61), (1417, 72)), names=TALL+ROW),
    dict(n=24, P=LO.Petal(104, 104, 44, 17.6, 10.), z=-30., a0=7.5, tint=AM, sc=1.0, crown=("gate_tower_a", 1.1, .86), canal=(1., .05, .50), t=1381, turn=22.5, lod="v", bend=(.0, .0035, .008), r=((1381, 61), (1393, 61), (1402, 80), (1408, 80), (1417, 104)), names=ROW+TALL)]
PULSE = lambda f: 14+12.5*(f-1423.5)      # 1426: a shock wave of light leaves the black circle and runs outwards, every ring of petals lifts as it passes
def lift(i, f): t_ = f-(1427, 1430.5, 1434.5)[i]; return 0. if t_ < -2 else .30*ss(t_, -2, 2)*exp(-max(0, t_)/4.5)*cos(max(0, t_)*.42)
def rad_at(k_, f):
    for (a_, x), (b_, y) in zip(k_, k_[1:]):
        if f <= a_: return x
        if f <= b_: return lerp(x, y, back((f-a_)/(b_-a_), 1.2))
    return k_[-1][1]
bulb = B(); bulb.lathe([(sin(pi*i/6), -cos(pi*i/6)) for i in range(7)], 8); M_BULB = emission("bulb", (1., .50, .12), 7.); bV = np.concatenate(bulb.V)
M_RIMG = mat("rimgold", (1., .60, .17), .2, 1., (1., .40, .07), 1.1); M_WALL = kl_mats.metal("wallgold", (.75, .38, .09), .34)
for i, q in enumerate(RING):
    P_, n, bd = q["P"], q["n"], (*q["bend"], q["P"].L); g_ = LO.light_group("KL_light%d" % i, "petal", P_, gold=q.get("lamp", (1., .50, .13)), canal=q["canal"], kg=3.2, kc=3.4, fall=5.0); mats = LO.lit_set("KL_L%d_" % i, HM, g_, (.95, 1.9, 1.35)[i], 1.8); r_ = random.Random(40+i)
    pp = LO.petal_parts(P_, LIB, SIZE, q["lod"], q["names"], q["sc"], q["tint"], r_, .62, q.get("mar", 2.4)); cn, cs, cu = q["crown"]; M = Mrot("z", pi/2, sc=cs); M[:3, 3] = (P_.L*cu-1., 0, 0)
    pp = [x for x in pp if not (abs(x[1][0, 3]-M[0, 3]) < SIZE[cn][1]*cs*.5+P_.D*.42 and abs(x[1][1, 3]) < SIZE[cn][0]*cs*.5+2.2)]; pp.append((LIB["v", cn], M, (.85, .40, .05), .37)); me = LO.bend_mesh(LO.join("KL_district%d" % i, pp, mats), *bd)
    ol = P_.outline(); full = ol+[(x, -y) for x, y in ol[::-1][1:]]; N = len(full); NU, NV = 48, 12; pb = B(); us = np.linspace(0, P_.L, NU+1)
    for z0, m_ in ((0, 0), (-1.6, 1)): pb.add([(u, P_.w(u)*(2*j/NV-1), z0) for u in us for j in range(NV+1)], [(k*(NV+1)+j, (k+1)*(NV+1)+j, (k+1)*(NV+1)+j+1, k*(NV+1)+j+1) for k in range(NU) for j in range(NV)], m_)
    WH = 1.5; wall = [(x, y, z) for z in (-1.6, WH) for x, y in full]; pb.add(wall, [(j, (j+1) % N, N+(j+1) % N, N+j) for j in range(N)], 1); pm = LO.bend_mesh(pb.mesh("KL_plate%d" % i, [LO.plate("KL_plate%d" % i, P_, g_, q["canal"], canal=(2.4, 3., 3.)[i]), M_WALL]), *bd)
    rb = B(); rb.tube([(x, y, WH) for x, y in full], q.get("rim", .42), 8, 0, closed=True); L_ = np.array(full); dd = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(L_, axis=0), axis=1))])
    for s_ in np.arange(1, dd[-1], 2.0): x, y = np.interp(s_, dd, L_[:, 0]), np.interp(s_, dd, L_[:, 1]); rb.add(bV*.20+np.array((x, y, WH+.42)), bulb.F, 1)
    rm = LO.bend_mesh(rb.mesh("KL_rim%d" % i, [M_RIMG, M_BULB], True), *bd); q["polys"] = len(me.polygons); t0 = q["t"]; op = [T.bloom(f, t0+1, 1.25, 12) for f in FR]; rh = [rad_at(q["r"], f)+(62*ss(f, 1434, 1464)**1.5 if "finale" in OPT else 0) for f in FR]; hw = tan(pi/n)/(P_.W/.95)
    wd = [min(1., (r+P_.u0)*hw) for r in rh]; thin = [1-ss(f, 1430, 1447) for f in FR]; turn0 = [q["turn"]*(ss(f, 1386, 1440)-1) for f in FR]
    for k in range(n):
        a = q["a0"]+360*k/n; h_ = obj("KL_hinge%d" % i, None, C_CITY, parent=E_CITY); h_.rotation_mode = "XYZ"; turn = [radians(a+t_) for t_ in turn0]
        anim(h_, "location", FR, [(r*cos(t_), r*sin(t_), lerp(-2., q["z"], min(1, max(0, o_)))) for t_, r, o_ in zip(turn, rh, op)]); anim(h_, "rotation_euler", FR, [(0, -radians(105)*(1-o_)-lift(i, f), t_) for f, o_, t_ in zip(FR, op, turn)])
        anim(h_, "scale", FR, [(lerp(.15, 1, min(1, max(0, o_))), max(.055 if "finale" in OPT else .03, lerp(.15, 1, min(1, max(0, o_)))*w_*wt), max(.05, w_)) for o_, w_, wt in zip(op, thin, wd)])
        for v_ in (.16, .55):      # lantern boats going out along the canal of every petal
            uu = [P_.L*(v_+.0062*(f-1381)*(60/P_.L)) for f in FR]; pq = LO.bend([(u_, 0, .35) for u_ in uu], *bd); bo = obj("KL_petal_boat%d" % i, ME_BOAT, C_CITY, scale=.40, parent=h_); bo.rotation_mode = "ZYX"; anim(bo, "location", FR, pq); anim(bo, "rotation_euler", FR, [(0, bd[0]+bd[1]*max(u_, 0), -pi/2) for u_ in uu]); show(bo, t0-3, [1448, 1448, 1448][i])
            for y_ in (-3.8, 3.4): l_ = obj("KL_petal_lan%d" % i, ME_LAN2, C_CITY, (0, y_, 1.6), scale=1.5, parent=bo); show(l_, t0-3, 1448)
        for d_ in (me, pm, rm): c = obj("KL_petal%d" % i, d_, C_CITY, parent=h_); show(c, t0-3, [1457, 1466, 1470][i])
for m in bpy.data.materials:
    if m.name.startswith("KL_plate") and "flow" in m.node_tree.nodes: anim(m.node_tree, 'nodes["flow"].outputs[0].default_value', FR, [f*.55 for f in FR])
if "flower" in OPT:
    for i, (q, r_, z_, da, sp_f) in enumerate(((RING[1], 61, -4., 15, -.10), (RING[2], 96, -16., 7.5, .07))):
        for k in range(q["n"]):
            a = q["a0"]+360*k/q["n"]; h_ = obj("KL_sun_hinge", None, C_CITY, parent=E_CITY); tt = [radians(a+sp_f*(f-1276)) for f in FR]; anim(h_, "location", FR, [(r_*cos(t_), r_*sin(t_), z_) for t_ in tt]); anim(h_, "rotation_euler", FR, [(0, 0, t_) for t_ in tt]); w_ = min(1., (r_+q["P"].u0)*tan(pi/q["n"])/(q["P"].W/.95)); h_.scale = (1, w_, 1)
            for d_ in ("KL_district%d", "KL_plate%d", "KL_rim%d"): c = obj("KL_sun_petal", bpy.data.meshes[d_ % (2-(1-i))], C_CITY, parent=h_); anim(c, "hide_render", [T.F0, 1278], [0, 1], interp=0)
log("lotus", [q["polys"] for q in RING])
wg = bpy.data.materials.new("KL_wheelglass"); t = NT(wg); o = t.n("ShaderNodeOutputMaterial"); sx = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeTexCoord").outputs["Object"]}); r = t.math("SQRT", t.math("ADD", t.math("MULTIPLY", sx.outputs[0], sx.outputs[0]), t.math("MULTIPLY", sx.outputs[1], sx.outputs[1]))); th = t.math("DIVIDE", t.math("ADD", t.math("ARCTAN2", sx.outputs[1], sx.outputs[0]), 4*pi), pi/180); lines = 0.; cell = 0.; dm = 999.
for n_, r0, r1 in ((24, 62., 150.), (24, 105., 215.), (12, 62., 240.)):      # three rows of interlaced gothic arches
    ph = t.math("PINGPONG", t.math("ADD", th, 0. if r0 < 100 and n_ == 24 else 180./n_), 180./n_); q_ = t.math("DIVIDE", ph, 180./n_); arch = t.math("ADD", r0, t.math("MULTIPLY", r1-r0, t.math("POWER", t.math("MAXIMUM", t.math("SUBTRACT", 1., t.math("POWER", q_, 1.7)), 0.), .75)))
    d_ = t.math("SUBTRACT", r, arch); lines = t.math("MAXIMUM", lines, t.ramp(t.math("ABSOLUTE", d_), .8, .35)); dm = t.math("MINIMUM", dm, t.math("ABSOLUTE", d_)); cell = t.math("ADD", cell, t.math("MULTIPLY", t.math("LESS_THAN", d_, 0.), .31))
lines = t.math("MAXIMUM", lines, t.ramp(t.math("MULTIPLY", t.math("PINGPONG", th, 3.75), t.math("MULTIPLY", r, pi/180)), .36, .13)); tex_ = t.noise(t.n("ShaderNodeCombineXYZ", i={0: t.math("MULTIPLY", t.math("PINGPONG", th, 7.5), .5), 1: t.math("MULTIPLY", r, .07), 2: 0.}).outputs[0], 1.7, 5., .65); lum = t.math("MAXIMUM", lines, t.math("MULTIPLY", t.ramp(dm, .3, 9., .12, 1.15), t.ramp(tex_, .25, .75, .4, 1.5))); cr = t.n("ShaderNodeValToRGB", i={0: cell}); el = cr.color_ramp.elements
for i, (p, c) in enumerate([(0., (.05, .002, .06)), (.32, (.012, .03, .34)), (.62, (.30, .004, .03)), (.93, (.02, .10, .30))]): e_ = el[i] if i < 2 else el.new(p); e_.position = p; e_.color = (*c, 1)
cr.color_ramp.interpolation = "CONSTANT"; g_e = t.n("ShaderNodeEmission", i={0: t.mix(lines, cr.outputs[0], (.85, .36, .07, 1)), 1: t.math("MULTIPLY", t.math("MULTIPLY", t.ramp(r, 250., 60.), 1.15), lum)}); t.t.links.new(g_e.outputs[0], o.inputs[0]); wg.cycles.emission_sampling = "NONE"
dk_ = B(); dk_.add([(r_*cos(2*pi*k/128), r_*sin(2*pi*k/128), 0) for k in range(128) for r_ in (55, 300)], [(2*k, 2*k+1, (2*k+3) % 256, (2*k+2) % 256) for k in range(128)], 0); wh = obj("KL_wheelglass", dk_.mesh("KL_wheelglass", [wg]), C_CITY, (0, 0, -58), parent=E_CITY); show(wh, 1370, 1475)
anim(wh, "rotation_euler", FR, [radians(-60)*(ss(f, 1386, 1442)-1) for f in FR], 2); op_ = [max(.0001, T.bloom(f, 1379, .8, 14)*(1+1.3*ss(f, 1431, 1464)**1.4 if "finale" in OPT else 1-ss(f, 1434, 1450))) for f in FR]; anim(wh, "scale", FR, [(q_, q_, 1) for q_ in op_])
# streaks as long as one and a half to two steps per frame, shorter ones strobe
rk = random.Random(31); SPARK = [emission("s_mag", (1., .02, .30), 2.0), emission("s_cya", (.01, .42, 1.), 2.0), emission("s_amb", (1., .24, .015), 2.0)]
for j in range(0 if "nospark" in OPT else 5):
    kb = B(); mt_ = SPARK
    for q in range(2):
        a_ = rk.uniform(1.5, 13.5); r_ = rk.uniform(7, 18); l_ = r_*rk.uniform(.45, .65); w_ = rk.uniform(.022, .042); m_i = rk.randrange(3); z_ = rk.uniform(-3, 3)
        for k in range(12):
            for sg_ in (1, -1): c_, s_ = cos(radians(30*k+sg_*a_)), sin(radians(30*k+sg_*a_)); kb.tube([(r_*c_, r_*s_, z_), ((r_+l_)*c_, (r_+l_)*s_, z_+l_*.5)], [w_, w_*.3], 6, m_i)
    ob = obj("KL_spark%d" % j, kb.mesh("KL_spark%d" % j, mt_, True), C_GATE, (0, 0, 0), (pi/2, 0, 0)); t0 = 1377+.6*j
    anim(ob, "location", FR, [(0, T.y(f)+lerp(34+7*j, 5+3*j, ss(f, t0, t0+17)), 0) for f in FR]); anim(ob, "scale", FR, [[max(.0001, lerp(.03, 1.25+.12*j, ss(f, t0, t0+15)))]*2+[1.] for f in FR]); show(ob, 1377, 1397)
# the core: 12 canals, 12 avenues, rings at 32 and 46 (eye's plan and colours), one mirrored 15 deg sector
g_ = LO.light_group("KL_lightC", "core", kg=2.2); CM = LO.lit_set("KL_C_", HM, g_, 1.7, 1.4); parts = []; r_ = random.Random(9)
A1, A2, GG, GR, TE = (.75, .30, .03), (.85, .42, .05), (.42, .40, .05), (.10, .36, .06), (.01, .26, .17)
def row(r, names, sc, tints, gap=.12):
    cw, aw = .85, .45; a = degrees(cw/r); a1 = 15-degrees(aw/r); i = 0
    while a < a1-.5:
        n = names[i % len(names)]; w = SIZE[n][0]*sc; da = degrees(w/r); k = min(1, (a1-a)/da); a_ = radians(a+da*k/2); M = Mrot("z", a_+pi/2)@np.diag([sc*k, sc, sc, 1.]); M[:3, 3] = (r*cos(a_), r*sin(a_), 0); parts.append((LIB["v", n], M, tints[i % len(tints)], r_.random())); a += da*k+degrees(gap/r); i += 1
row(23.4, ["gate_tower_b"], .38, [A1, A2]); row(28.2, ["st15", "narrow3"], .38, [A2, A1]); row(36.0, ["st03", "st12", "st20"], .44, [GG, A2]); row(42.0, ["st15", "st22"], .44, [GR, GG]); row(50.6, ["st20", "st18"], .50, [TE, GR]); row(57.0, ["st03", "st12"], .44, [TE])
core = LO.join("KL_core", parts, CM)
for m in CM:        # the wave of light takes my houses away: inside its radius only eye's city exists (the picture at 1470 must BE eye's plate)
    t = NT.__new__(NT); t.t = m.node_tree; o_ = next(n for n in t.t.nodes if n.bl_idname == "ShaderNodeOutputMaterial"); src_ = o_.inputs[0].links[0].from_socket; wv = t.n("ShaderNodeValue"); wv.name = "clip"
    xy = t.n("ShaderNodeVectorMath", operation="MULTIPLY", i={0: t.n("ShaderNodeTexCoord").outputs["Object"], 1: (1., 1., 0.)}).outputs[0]; mx = t.n("ShaderNodeMixShader", i={0: t.math("GREATER_THAN", t.n("ShaderNodeVectorMath", operation="LENGTH", i={0: xy}).outputs["Value"], wv.outputs[0])}); tr_ = t.n("ShaderNodeBsdfTransparent")
    t.t.links.new(tr_.outputs[0], mx.inputs[1]); t.t.links.new(src_, mx.inputs[2]); t.t.links.new(mx.outputs[0], o_.inputs[0]); anim(m.node_tree, 'nodes["clip"].outputs[0].default_value', FR, [-1. if f < 1428 else T.wave(f)*1.005 for f in FR])
F_CORE = next(f for f in FR if f > 1430 and T.wave(f) > 64); print("KL core gone at", F_CORE)
gm = bpy.data.materials.new("KL_core_ground"); t = NT(gm); o = t.n("ShaderNodeOutputMaterial"); g = t.n("ShaderNodeGroup"); g.node_tree = g_; sx = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeTexCoord").outputs["Object"]}); r = t.math("SQRT", t.math("ADD", t.math("MULTIPLY", sx.outputs[0], sx.outputs[0]), t.math("MULTIPLY", sx.outputs[1], sx.outputs[1])))
band = lambda v, a, w: t.ramp(t.math("ABSOLUTE", t.math("SUBTRACT", v, a)), w, w*.6)
ln = t.math("ADD", t.math("ADD", t.ramp(g.outputs[1], .56, .40), t.math("MULTIPLY", t.math("MULTIPLY", t.ramp(g.outputs[2], .3, .15), t.math("GREATER_THAN", t.math("PINGPONG", r, .45), .25)), .8)), t.math("ADD", band(r, 32., .5), t.math("MULTIPLY", band(r, 46., .32), .8)))
e = t.n("ShaderNodeVectorMath", operation="SCALE", i={0: g.outputs[0], "Scale": t.math("ADD", .10, t.math("MULTIPLY", ln, 1.25))}).outputs[0]; b_ = t.n("ShaderNodeBsdfPrincipled", i={"Base Color": (.01, .012, .012, 1), "Roughness": .15, "Emission Color": e, "Emission Strength": 1.}); t.t.links.new(b_.outputs[0], o.inputs[0]); gm.cycles.emission_sampling = "NONE"
A_ = np.radians(np.linspace(0, 15, 9)); sg = B(); sg.add([(r*cos(a), r*sin(a), 0) for a in A_ for r in (0, 60.6)], [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(8)], 0); sg = sg.mesh("KL_core_ground", [gm])
for k in range(12):
    for s in (1, -1):
        for d_ in (core, sg): c = obj("KL_core", d_, C_CITY, (0, 0, 0), (0, 0, radians(30*k)), (1, s, 1), parent=E_CITY); anim(c, "hide_render", [T.F0, F_CORE], [0, 1], interp=0)
bpy.data.materials["houses_slate_mat"].node_tree.nodes["lattice"].outputs[0].default_value = .42
kl_mats.jewel_town(FAC)
for q in ("room", "glass"):
    for n in bpy.data.materials["houses_%s_mat" % q].node_tree.nodes:
        if n.bl_idname == "ShaderNodeMath" and n.operation == "ADD" and abs(n.inputs[0].default_value-.52) < 1e-4: n.inputs[0].default_value = .84
for q in ("room", "glass"):      # lamp light behind the panes: deep amber, never white
    t_ = NT.__new__(NT); t_.t = bpy.data.materials["houses_%s_mat" % q].node_tree; b_ = next(n for n in t_.t.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"); old_ = b_.inputs["Emission Color"].links[0].from_socket; t_.set(b_.inputs["Emission Color"], t_.mix(1., old_, (1., .62, .26, 1), "MULTIPLY"))
gg_ = NT.__new__(NT); gg_.t = bpy.data.node_groups["houses_glow"]; oo_ = next(n for n in gg_.t.nodes if n.bl_idname == "NodeGroupOutput"); gv_ = gg_.t.nodes["glow"].outputs[0]; fr_ = gg_.n("ShaderNodeValue"); fr_.name = "front"
bd_ = gg_.math("DIVIDE", gg_.math("SUBTRACT", gg_.n("ShaderNodeSeparateXYZ", i={0: gg_.n("ShaderNodeNewGeometry").outputs["Position"]}).outputs[1], fr_.outputs[0]), 13.); gg_.t.links.new(gg_.math("MULTIPLY", gv_, gg_.math("ADD", 1., gg_.math("MULTIPLY", gg_.math("EXPONENT", gg_.math("MULTIPLY", gg_.math("MULTIPLY", bd_, bd_), -1.)), 2.2))), oo_.inputs[0])
anim(gg_.t, 'nodes["front"].outputs[0].default_value', FR, [-300 if f < 1274 else T.y(1276)+6+11.*(f-1276) for f in FR])
gw = NT.__new__(NT); gw.t = bpy.data.materials["houses_slate_mat"].node_tree; b_ = next(n for n in gw.t.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"); LO.lit_set("", HM, LO.light_group("KL_lightH", "house", gold=(1., .50, .14), canal=(.10, .16, .42), kg=2.3, kc=.10, fall=2.6), 1., 1., joined=False, copy=False)
wv2 = gw.n("ShaderNodeValue"); wv2.name = "wave"; lit2 = gw.n("ShaderNodeValue"); lit2.name = "lit"; py2 = gw.n("ShaderNodeSeparateXYZ", i={0: gw.n("ShaderNodeNewGeometry").outputs["Position"]}).outputs[1]
gs = gw.math("MULTIPLY", gw.ramp(gw.math("SUBTRACT", wv2.outputs[0], py2), -5., 5.), lit2.outputs[0]); old_e = b_.inputs["Emission Color"].links[0].from_socket; bc_ = b_.inputs["Base Color"].links[0].from_socket
sc_ = gw.n("ShaderNodeVectorMath", operation="SCALE", i={0: bc_, "Scale": gs}); gw.set(b_.inputs["Emission Color"], gw.n("ShaderNodeVectorMath", operation="ADD", i={0: old_e, 1: sc_.outputs[0]}).outputs[0])
anim(gw.t, 'nodes["wave"].outputs[0].default_value', FR, [-100 if f < 1286 else T.y(1291)-10+330*max(0, (f-1289)/9.) for f in FR]); anim(gw.t, 'nodes["lit"].outputs[0].default_value', FR, [(.16+.16*exp(-(f-1292)/3.) if f >= 1292 else .32)*(1-.88*ss(f, 1302, 1308)) for f in FR])
# before the mirrors close, the wheel stands in the sky: thin rays of light on the dark dusk
rays = B(); M_RAY1, M_RAY2 = emission("ray_teal", (.10, .75, .60), 1.6), emission("ray_gold", (1., .50, .12), 1.9)
for k in range(24): a = radians(15*k); rays.add([(x*cos(a)-y*sin(a), x*sin(a)+y*cos(a), 0) for x, y in ((61, -.32), (230, -.9), (230, .9), (61, .32))], [(0, 1, 2, 3)], k % 2)
for r, w in ((74, .5), (92, .5), (118, .7), (150, .8), (190, 1.), (229, 1.6)): N = 240; rays.add([((r+s*w)*cos(2*pi*i/N), (r+s*w)*sin(2*pi*i/N), 0) for i in range(N) for s in (-.5, .5)], [(2*i, 2*i+1, (2*i+3) % (2*N), (2*i+2) % (2*N)) for i in range(N)], 1 if w > .55 else 0)
rw = None if True else obj("KL_sky_wheel", rays.mesh("KL_sky_wheel", [M_RAY1, M_RAY2]), C_CITY, parent=E_CITY)
back_ = B(); back_.add([(sx_*900, sy_*900, -60) for sx_, sy_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], 0); bk = obj("KL_black", back_.mesh("KL_black", [M_DARK]), C_CITY, parent=E_CITY); show(bk, 1290, 1500)
# the heart: a clock rosette whose petals fold away and leave a perfect black circle
pt = B(); V = []
for j in range(13):
    v = j/12; w = 3.4*sin(pi*min(1, v*.8+.2))**.8
    for i in range(9): u = i/4-1; V.append((u*w/1., 18.*v, 2.4*v*(1-v)*2+1.2*(1-u*u)))
pt.add(V, [(j*9+i, j*9+i+1, (j+1)*9+i+1, (j+1)*9+i) for j in range(12) for i in range(8)], 0); M_HP = bpy.data.materials.new("KL_heartglass"); t = NT(M_HP); o = t.n("ShaderNodeOutputMaterial"); c_ = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeTexCoord").outputs["Object"]}); v_ = t.math("DIVIDE", c_.outputs[1], 18.); hw = t.math("MULTIPLY", 3.4, t.math("POWER", t.math("SINE", t.math("MULTIPLY", t.math("MINIMUM", t.math("ADD", t.math("MULTIPLY", v_, .8), .2), 1.), pi)), .8)); eg = t.ramp(t.math("SUBTRACT", hw, t.math("ABSOLUTE", c_.outputs[0])), .55, .25); rb_ = t.ramp(t.math("ABSOLUTE", c_.outputs[0]), .22, .10)
ge = t.math("MAXIMUM", eg, rb_); cr = t.mix(t.ramp(v_, .05, .85), (1., .16, .01, 1), (.62, .004, .03, 1)); b_ = t.n("ShaderNodeBsdfPrincipled", i={"Base Color": t.mix(ge, cr, (1., .6, .17, 1)), "Metallic": ge, "Roughness": .12, "Emission Color": t.mix(ge, cr, (1., .42, .07, 1)), "Emission Strength": t.math("MULTIPLY", t.math("ADD", .22, t.math("MULTIPLY", t.ramp(v_, .9, .0), .7)), t.math("ADD", 1., t.math("MULTIPLY", ge, .8)))}); t.t.links.new(b_.outputs[0], o.inputs[0]); M_HP.cycles.emission_sampling = "NONE"; me_p = pt.mesh("KL_heart_petal", [M_HP], True)
for k in range(24):
    o = obj("KL_heart", me_p, C_CITY, (0, 0, 1.2 if k % 2 else .4), parent=E_CITY); a = radians(15*k); o.rotation_mode = "XYZ"; big_ = k % 2 == 0
    op = [ss(f, 1408+2*(k % 2), 1427) for f in FR]; anim(o, "location", FR, [(-sin(a)*21*q, cos(a)*21*q, (1.2 if k % 2 else .4)+3*sin(pi*q)) for q in op]); anim(o, "rotation_euler", FR, [(1.9*q, 0, a) for q in op]); s_ = .96 if big_ else .74
    anim(o, "scale", FR, [[max(.0001, s_*(1-ss(q, .55, 1)))]*3 for q in op])
BR0 = [M_BRASS, M_STEEL, M_RUBY, M_SAPH]; gC, gT = P.gear("KL_gearC", 5.8, 20, BR0, 6, 1.2, style=1), P.gear_trim("KL_gear_trim", 5.8, BR0)
for me, z, s_ in ((gC, 4.2, 1.), (gT, 4.2, 1.)): o = obj("KL_heart_gear", me, C_CITY, (0, 0, z), parent=E_CITY); anim(o, "rotation_euler", FR, [.03*(f-1381) for f in FR], 2); anim(o, "scale", FR, [[max(.0001, s_*(1-ss(f, 1406, 1417)))]*3 for f in FR])
heart = lamp("heart", (0, 0, 46), (1., .66, .34), 1., 0., c=C_CITY); heart.parent = E_CITY; hn = heart.data; hn.use_nodes = True; nt = hn.node_tree; em_ = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeEmission"); lf = nt.nodes.new("ShaderNodeLightFalloff"); lf.inputs[0].default_value = 1.; nt.links.new(lf.outputs["Linear"], em_.inputs[1])
anim(hn, "energy", FR, [HEART*ss(f, 1378, 1382)*(1+.8*sum(exp(-(f-q["t"])/4.) for q in RING if f >= q["t"]))*(1-ss(f, 1430, 1446)) for f in FR])
wb = B()      # the front of the wave: a crisp gold ring with 72 sparks riding on it, above roofs and petals
for r_, w_ in ((1., .011), (.965, .004)): wb.lathe([(r_+w_*cos(a), w_*sin(a)) for a in np.linspace(0, 2*pi, 9)], 384)
for k in range(72): a = radians(5*k); l_ = .075 if k % 6 == 0 else .035; wb.tube([(1.012*cos(a), 1.012*sin(a), 0), ((1.012+l_)*cos(a), (1.012+l_)*sin(a), 0)], [.0045, .0008], 6)
wr = obj("KL_wave_ring", wb.mesh("KL_wave_ring", [emission("wavegold", (1., .44, .06), 4.5)], True), C_CITY, (0, 0, 9), parent=E_CITY); anim(wr, "scale", FR, [[max(20.4, PULSE(f))]*2+[26.] for f in FR]); show(wr, 1424, 1441) if "ring" in OPT else bpy.data.objects.remove(wr)
for g in bpy.data.node_groups:
    if "pulse_r" in g.nodes: anim(g, 'nodes["pulse_r"].outputs[0].default_value', FR, [PULSE(f) for f in FR]); anim(g, 'nodes["pulse_a"].outputs[0].default_value', FR, [ss(f, 1422, 1425)*(1-ss(f, 1437, 1445)) for f in FR])
log("city")

# ================================================================ exit: eye's plate behind a gold rim
import portal
dk = B(); dk.add([(0, 0, 0)]+[(cos(2*pi*i/256), sin(2*pi*i/256), 0) for i in range(256)], [(0, i+1, (i+1) % 256+1) for i in range(256)]); hole = obj("KL_exit", dk.mesh("KL_exit", [portal.plate_material(1471)]), C_CITY, (0, 0, .25), parent=E_CITY)
anim(hole, "scale", FR, [(max(.0001, T.wave(f)),)*2+(1,) for f in FR]); show(hole, 1409, 1475)
tb = B(); tb.lathe([(1+.008*cos(a), .008*sin(a)) for a in np.linspace(0, 2*pi, 13)], 256); rim = obj("KL_exit_rim", tb.mesh("KL_exit_rim", [emission("rim", (1., .33, .035), 1.3)], True), C_CITY, (0, 0, .4), parent=E_CITY); anim(rim, "scale", FR, [[max(.0001, T.wave(f)*1.01)]*3 for f in FR]); show(rim, 1409, 1475)

# ================================================================ finale: three rings of lantern boats race down the avenues of light and dive into the black centre
C_RACE = col_new("KL_race"); ws = B()
for sx_, w0, w1, x0_, x1_, l_ in ((0, .42, .05, 0, 0, 40.), (1, .22, .03, 1.5, 4.2, 26.), (-1, .22, .03, -1.5, -4.2, 26.)):
    N_ = 16; ws.add([(lerp(x0_, x1_, i/N_)+sg_*lerp(w0, w1, i/N_), -6.6-l_*i/N_, -.35) for i in range(N_+1) for sg_ in (-1, 1)], [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(N_)], 0)
M_WAKE = bpy.data.materials.new("KL_wake"); t = NT(M_WAKE); o_ = t.n("ShaderNodeOutputMaterial"); y_ = t.n("ShaderNodeSeparateXYZ", i={0: t.n("ShaderNodeTexCoord").outputs["Object"]}).outputs[1]; q_ = t.ramp(y_, -46., -7.); e_ = t.n("ShaderNodeEmission", i={0: t.mix(q_, (1., .16, .01, 1), (1., .52, .10, 1)), 1: t.math("ADD", .5, t.math("MULTIPLY", q_, 1.9))}); mx_ = t.n("ShaderNodeMixShader", i={0: t.math("POWER", q_, 1.3)}); tr_ = t.n("ShaderNodeBsdfTransparent"); t.t.links.new(tr_.outputs[0], mx_.inputs[1]); t.t.links.new(e_.outputs[0], mx_.inputs[2]); t.t.links.new(mx_.outputs[0], o_.inputs[0]); M_WAKE.cycles.emission_sampling = "NONE"
me_wk = ws.mesh("KL_wake", [M_WAKE]); LI = bpy.data.collections.new("KL_race_lit")
DIVE = 6.      # the pupil is a bottomless well: behind its rim distance and size shrink by the same factor, a boat is 8 px long when it is gone
for j, (t0, a0_, sc_, r0_) in enumerate(((1438, 0., 1.30, 136.), (1443.5, 15., 1.15, 128.), (1449, 0., 1.30, 119.))):
    tR = t0+11.5; c2_ = (r0_-21-5*11.5)/11.5**2; dv = [clamp((f-tR)/DIVE) for f in FR]; qv = [max(.0005, (1-d_)**1.3) for d_ in dv]; rr_ = [21*q_ if f >= tR else 21+5*(tR-f)+c2_*(tR-max(f, t0))**2 for f, q_ in zip(FR, qv)]; tE = ceil(tR+DIVE)
    for k_ in range(12):
        a = radians(a0_+30*k_); o = obj("KL_race%d" % j, ME_BOAT, C_RACE, parent=E_CITY); o.rotation_mode = "ZYX"; LI.objects.link(o)
        anim(o, "location", FR, [(r_*cos(a), r_*sin(a), .35+(1.35+.4*sin(f*.9))*q_) for f, r_, q_ in zip(FR, rr_, qv)]); o.rotation_euler = (0, 0, a+pi/2); anim(o, "scale", FR, [[sc_*q_]*3 for q_ in qv]); show(o, int(t0), tE)
        for y__ in (-5.0, -3.6, 3.1, 4.6): l_ = obj("KL_race_l", ME_LAN2 if abs(y__) < 4 else ME_LAN, C_RACE, (0, y__, 1.35), scale=.95, parent=o); LI.objects.link(l_); show(l_, int(t0), tE)
        w_ = obj("KL_race_wake", me_wk, C_RACE, parent=o); show(w_, int(t0), tE); anim(w_, "scale", FR, [(1, max(.01, 1-ss(d_, 0, .8)), 1) for d_ in dv])
    for m_ in range(2):      # where they dive, gold rings close in on the centre
        t1 = tR+2.4*m_
        if min(t1+8, 1466.5)-t1 < 4: continue      # no room left before eye's plates begin: nothing of mine may stand in the pupil from 1467 on
        g_ = B(); g_.lathe([(1+.011*cos(q), .011*sin(q)) for q in np.linspace(0, 2*pi, 9)], 160); M_R = emission("ripple%d%d" % (j, m_), (1., .33, .035), 1.); o = obj("KL_ripple", g_.mesh("KL_ripple", [M_R], True), C_RACE, (0, 0, .9), parent=E_CITY); te = min(t1+8, 1466.5)
        anim(o, "scale", FR, [[max(.0001, lerp(17.5, .2, clamp((f-t1)/(te-t1))**.85))]*2+[8.] for f in FR]); anim(M_R.node_tree, 'nodes["%s"].inputs[1].default_value' % node_of(M_R, "ShaderNodeEmission").name, FR, [(1.5, .95)[m_]*ss(f, t1-1, t1+.5)*(1-.7*ss(f, t1, te)) for f in FR]); show(o, ceil(t1), int(te))
race = lamp("race", (0, 0, 60), (1., .80, .60), 3.2, typ="SUN", c=C_RACE); race.parent = E_CITY; race.rotation_euler = (radians(24), radians(-20), 0); race.data.angle = radians(2); race.light_linking.receiver_collection = LI; show(race, 1436, 1467)

# ================================================================ sky, camera
W = bpy.data.worlds.new("KL_world"); SC.world = W; W.use_nodes = True; nt = W.node_tree; nt.nodes.clear(); t = NT(W)
d_ = t.n("ShaderNodeVectorMath", operation="NORMALIZE", i={0: t.n("ShaderNodeTexCoord").outputs["Generated"]}).outputs[0]; s_ = t.n("ShaderNodeSeparateXYZ", i={0: d_}); up = t.math("MAXIMUM", s_.outputs[2], 0.); fw = t.n("ShaderNodeVectorMath", operation="DOT_PRODUCT", i={0: d_, 1: (0, 1, 0)}).outputs["Value"]
if "sky" in OPT:
    sx_, sz_ = s_.outputs[0], up; rad = t.math("ARCCOSINE", t.math("MINIMUM", fw, .99999)); hz = t.math("SUBTRACT", 1., t.ramp(up, 0., .20))      # rad = angle from the vanishing point
    c_ = t.mix(t.ramp(rad, .08, .95), (1.0, .235, .030, 1), (.34, .030, .12, 1)); c_ = t.mix(t.ramp(up, .10, .52), c_, (.075, .018, .15, 1)); c_ = t.mix(t.ramp(up, .40, .85), c_, (.006, .010, .055, 1)); c_ = t.mix(t.math("POWER", t.ramp(rad, .42, .0), 2.2), c_, (1.9, .80, .17, 1))
    zz = t.math("ADD", up, .045); pl = lambda o_: t.n("ShaderNodeCombineXYZ", i={0: t.math("DIVIDE", sx_, zz), 1: t.math("SUBTRACT", t.math("DIVIDE", s_.outputs[1], zz), o_), 2: 0.}).outputs[0]      # a flat sheet of cloud seen from below
    sq = lambda v_: t.n("ShaderNodeVectorMath", operation="MULTIPLY", i={0: v_, 1: (1., .55, 1.)}).outputs[0]; n1, n2 = t.noise(sq(pl(0.)), 1.05, 9., .58), t.noise(sq(pl(-.32)), 1.05, 9., .58)
    dens = t.ramp(n1, .42, .57); lit = t.ramp(t.math("SUBTRACT", n1, n2), -.045, .075); thin_ = t.math("SUBTRACT", 1., t.ramp(n1, .43, .54)); glow = t.ramp(rad, .95, .06)
    dark = t.mix(glow, (.030, .010, .070, 1), (.20, .020, .055, 1)); hot = t.mix(glow, (.62, .060, .17, 1), (1.75, .52, .10, 1)); cc = t.mix(t.math("MAXIMUM", t.math("MULTIPLY", lit, .9), t.math("MULTIPLY", thin_, .85)), dark, hot)
    c_ = t.mix(t.math("MULTIPLY", dens, t.ramp(up, .012, .075)), c_, cc)
    an = t.math("ARCTAN2", sx_, t.math("ADD", sz_, .02)); ry = t.noise(t.n("ShaderNodeCombineXYZ", i={0: t.math("MULTIPLY", an, 3.2), 1: 0., 2: 0.}).outputs[0], 1.6, 2., .5); ray = t.math("MULTIPLY", t.ramp(ry, .50, .66), t.math("MULTIPLY", t.ramp(rad, .70, .12), t.ramp(rad, .05, .16))); c_ = t.mix(t.math("MULTIPLY", ray, .45), c_, (1.7, .72, .18, 1))
    sv = t.n("ShaderNodeTexVoronoi", i={"Vector": d_, "Scale": 95.}); sb = t.n("ShaderNodeSeparateXYZ", i={0: sv.outputs["Color"]}).outputs[0]; star = t.math("MULTIPLY", t.math("MULTIPLY", t.ramp(sv.outputs[0], .11, .03), t.ramp(sb, .55, 1.)), t.math("MULTIPLY", t.ramp(up, .28, .60), t.math("SUBTRACT", 1., dens))); c_ = t.mix(star, c_, (2.2, 2.3, 2.8, 1))
else:
    c_ = t.mix(t.ramp(up, 0., .34), (.30, .10, .16, 1), (.012, .030, .115, 1)); c_ = t.mix(t.ramp(fw, .86, 1., 0, 1), c_, (1.0, .42, .10, 1)); c_ = t.mix(t.ramp(up, .34, .9), c_, (.004, .010, .045, 1))
c_ = t.n("ShaderNodeVectorMath", operation="SCALE", i={0: c_, "Scale": t.math("SUBTRACT", 1., t.math("MULTIPLY", t.n("ShaderNodeLightPath").outputs["Is Diffuse Ray"], .64))}).outputs[0]; bg = t.n("ShaderNodeBackground", i={0: c_, 1: 1.}); bg.name = "sky"; o = t.n("ShaderNodeOutputWorld"); t.t.links.new(bg.outputs[0], o.inputs[0]); anim(nt, 'nodes["sky"].inputs[1].default_value', FR, [1.*(1-.8*ss(f, 1291, 1306))*(1-ss(f, 1366, 1380)) for f in FR])
cam = bpy.data.cameras.new("KL_cam"); cam.lens = 24; cam.sensor_width = 36; cam.sensor_fit = "AUTO"; cam.clip_start = .002; cam.clip_end = 3000; CAM = obj("KL_cam", cam, SC.collection); SC.camera = CAM; CAM.rotation_mode = "XYZ"
shake = lambda f: sum((.9 if h_ in T.SLAM else 0)*exp(-(f-h_)/2.6)*sin((f-h_)*2.1) for h_ in T.SLAM if f >= h_)
anim(CAM, "location", FR, [(0, T.y(f), -T.EPS) for f in FR]); anim(CAM, "rotation_euler", FR, [(pi/2, T.roll(f)+radians(.0*shake(f)), 0) for f in FR])
anim(cam, "lens", FR, [24-(0 if f < 1277 else sum(a_*exp(-(f-h_)/(8. if h_ == 1291 else 4.))*ss(f, h_-1, h_+1) for h_, a_ in ((1291, 6.5), *((b_, 1.4) for b_ in T.BEAT), (T.GRAND, 3.), (1396, 2.), (1411, 2.)) if f >= h_-1)) for f in FR])
portal.add_burst(CAM, 1261, .2)
for q_ in [q for q in bpy.data.objects if q.name.startswith("PORTAL_skin_")]: nw_.objects.link(q_); log("no lamp disc in", q_.name)      # the disc of KL_key (behind the lens) stood in the front of the bursting skin as a white ball, 1253-1255
for c_ in nw_.collection_objects: c_.light_linking.link_state = "EXCLUDE"
import look; look.base(SC, "kaleido"); SC.render.threads_mode = "FIXED"; SC.render.threads = 8
out = os.path.join(HERE, os.environ.get("KL_OUT", "kaleido_dev.blend") if DEV else "kaleido.blend"); bpy.ops.wm.save_as_mainfile(filepath=out, compress=False); log("saved", out, "%.0f MB" % (os.path.getsize(out)/1e6), "objects", len(bpy.data.objects))
