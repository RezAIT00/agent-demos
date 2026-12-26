r"""WINDOW (world 0): rain on dark glass, a world in every drop. Owner: window.
blender -b --factory-startup --python build_dev.py        -> worlds/window/window_dev.blend (build.py -> window.blend)
Units: 1 = 1 cm. The glass is the plane y = 0, drops stick out towards -y (camera side), +z is up. t = frame, and frames 1756-1800 are t = -44..0.
Story: frame 1 hero drop (golden ball town) -> rush UP along the glass -> a golden drop slides down and merges with a turquoise one (contact 28)
-> the heavy drop runs down past the lens (52) and leaves a trail of golden beads -> we fly up its trail -> the giant drop at the top swells (85..) -> in (135)."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__) if "__file__" in globals() else r"{{FOLDER}}\worlds\window\x"))
from common import *
import math, random, json, time as _t
import numpy as np, bmesh
from mathutils import Vector, Matrix, Quaternion
import ramgate; ramgate.enter(heavy=False)
import portal; from portal import E, put, node, out, xyz, vec, vm, keyed, geo_tree, set_interp, fcurves
OUT = os.path.join(HERE, "window_draft.blend" if "draft" in argv() else os.path.basename(__file__).replace("build", "window").replace(".py", ".blend")); T00 = _t.time()
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.frame_start, S.frame_end = 1, 1800; COL = S.collection
RNG = np.random.default_rng(7); rnd = random.Random(7)
HOLD = "hold" in argv() or os.path.exists(os.path.join(HERE, "HOLD"))      # frame 1 keeps the approved 10:08 pictures until the manager says yes
ATL = os.path.join(HERE, "backup") if HOLD else HERE; INFO = json.load(open(os.path.join(ATL, "WN_atlas.json"))); MEAN = np.array(INFO["mean"]); TILE = {n: i for i, n in enumerate(INFO["names"])}
GOLD = np.array([1., .50, .16]); FR = [(f, f-1800) for f in range(1756, 1801)]+[(f, f) for f in range(1, 141)]       # (frame, t)
def T2F(t): return t if t >= 1 else t+1800
def ease(x): x = min(1., max(0., x)); return x*x*x*(x*(6*x-15)+10)
def ss(a, b, x): return ease((x-a)/(b-a))
def spline(keys, t):
    """C1 hermite through keys [(t, vector)], finite-difference slopes"""
    ks = [(a, np.array(b, float)) for a, b in keys]
    if t <= ks[0][0]: m = (ks[1][1]-ks[0][1])/(ks[1][0]-ks[0][0]); return ks[0][1]+m*(t-ks[0][0])
    if t >= ks[-1][0]: return ks[-1][1]
    i = max(k for k in range(len(ks)) if ks[k][0] <= t); a, b = ks[i], ks[i+1]; h = b[0]-a[0]; u = (t-a[0])/h
    def sl(k):
        if k in (0, len(ks)-1): j = min(k, len(ks)-2); return (ks[j+1][1]-ks[j][1])/(ks[j+1][0]-ks[j][0])
        p, q, r = ks[k-1], ks[k], ks[k+1]; h0, h1 = q[0]-p[0], r[0]-q[0]; return ((q[1]-p[1])/h0*h1+(r[1]-q[1])/h1*h0)/(h0+h1)
    return (2*u**3-3*u*u+1)*a[1]+(u**3-2*u*u+u)*h*sl(i)+(-2*u**3+3*u*u)*b[1]+(u**3-u*u)*h*sl(i+1)

# =============================================================== the story in numbers
HC = (.15, 17.2)                             # x, z of the giant drop
HERO = (-.30, -.22, .61)                    # x, z, radius: the thumbnail drop
TC, TR = 28, 46                             # contact, release
A_POS, A_R = (.10, 6.55), .82               # turquoise drop that waits
B_R = .80
def b_pos(t):                                # golden drop slides down from above, stops and starts like a real drop
    z1 = A_POS[1]+(A_R+B_R)*.985; z = spline([(-60, (13.,)), (6, (11.6,)), (14, (10.6,)), (22, (9.1,)), (TC, (z1,))], t)[0]; return (A_POS[0]+.10*math.sin(z*1.7)*min(1, (z-z1)*.6)+.03, z)
MR = (A_R**3+B_R**3)**(1/3)*1.04; MC = (A_POS[0], A_POS[1]+A_R*.95)
def m_pos(t):                                # the merged drop: hangs, lets go at TR, passes the lens at 52
    if t <= TR: return (MC[0], MC[1]-.10*ss(TC, TC+9, t)-.10*ss(TR-8, TR, t))
    u = t-TR; z = MC[1]-.2-(.022*u*u+.0045*u**3); return (MC[0]+.05*math.sin(z*2.2)-.12*ss(TR, TR+7, t), z)
def h_r(t): return 1.45+.30*ss(84, 97, t)+.45*ss(94, 126, t)
def h_c(t): r = h_r(t); return np.array([HC[0], -.62*r-.45*ss(96, 126, t)*r*.4, HC[1]-.25*ss(84, 110, t)])

# =============================================================== camera
CAM = [(-46, (1.30, -4.05, 1.55)), (-20, (.92, -3.10, 1.02)), (0, (.52, -2.42, .60)), (9, (.36, -1.82, .52)), (16, (.42, -.90, 1.45)), (23, (.46, -.80, 3.30)), (29, (.38, -2.25, 5.15)), (35, (.30, -2.55, 5.75)), (42, (.34, -2.05, 6.20)),
       (49, (.55, -1.22, 6.55)), (55, (.42, -.72, 7.7)), (62, (.14, -.55, 9.6)), (69, (.06, -.62, 11.3)), (76, (.05, -.95, 12.5)), (84, (.12, -1.9, 13.6))]
LOOK = [(-46, (-.22, 1, -.22)), (0, (-.075, 1, -.13)), (8, (-.06, 1, .10)), (15.5, (-.05, .75, .95)), (23, (-.07, .70, 1.)), (29, (-.07, 1., .92)), (35, (-.05, 1., .66)), (42, (-.08, 1., .66)), (49, (-.14, .60, .9)), (55, (-.12, .46, 1.)), (62, (-.02, .42, 1.)), (69, (.01, .48, 1.)), (76, (.01, .62, 1.)), (84, (.01, .9, 1.))]
HCOV = [(70, .46), (77, .52), (84, .56), (92, .58), (101, .64), (110, .75), (118, .92), (125, 1.22), (130, 1.70), (134, 2.45), (140, 3.2)]
def hdir(t):                                 # view direction on the giant: swings from low on the right to straight ahead
    a = math.radians(spline([(76, (0,)), (86, (20,)), (97, (33,)), (108, (15,)), (118, (0,)), (140, (0,))], t)[0]); e = math.radians(spline([(76, (30,)), (88, (42,)), (99, (36,)), (110, (28,)), (120, (25,)), (140, (25,))], t)[0])
    return Vector((-math.sin(a)*math.cos(e), math.cos(a)*math.cos(e), math.sin(e)))
def cam_state(t):
    p = spline(CAM, t); d = Vector(spline(LOOK, t)).normalized()
    if t > 66:
        k = ss(66, 90, t); c = Vector(h_c(t)); cov = math.exp(spline([(a, (math.log(b),)) for a, b in HCOV], t)[0]); tn = cov*portal.HX; dist = h_r(t)*math.sqrt(1+1/tn**2)
        d2 = d.lerp(hdir(t), k).normalized(); d = d2; q = c-hdir(t).lerp(d, .25*(1-k)).normalized()*dist; p = Vector(p).lerp(q, k)
    d = Vector(d); z = -d; up = Vector((0, 0, 1)) if d.z < .2 else Vector((0, -.0, 1)); x = up.cross(z); x = x.normalized() if x.length > .02 else Vector((1, 0, 0)); y = z.cross(x)
    return Vector(p), Matrix((x, y, z)).transposed().to_quaternion()
cd = bpy.data.cameras.new("WN_cam"); cam = bpy.data.objects.new("WN_cam", cd); COL.objects.link(cam); S.camera = cam; cd.lens = 24; cd.sensor_width = 36; cd.sensor_fit = "AUTO"; cd.clip_start = .01; cd.clip_end = 200
cam.rotation_mode = "QUATERNION"; CP = {}
for f, t in FR:
    p, q = cam_state(t); CP[t] = p; roll = .16*math.exp(-((t-40)/14)**2)-.10*math.exp(-((t-64)/9)**2); q = q @ Quaternion((0, 0, 1), roll)
    cam.location = p; cam.rotation_quaternion = q; cam.keyframe_insert("location", frame=f); cam.keyframe_insert("rotation_quaternion", frame=f)
set_interp(cam, "LINEAR")

# =============================================================== drop meshes
NR0 = 26
def outline(seed, irr=.10):
    r = random.Random(seed); a = [(k, r.gauss(0, 1)*irr/k**1.15*(1.5/k if k > 3 else 1), r.uniform(0, 6.28)) for k in range(2, 7)]
    return lambda p: 1+sum(w*np.cos(k*p+q) for k, w, q in a)
def polar_mesh(name, rfun, theta=75, sag=.12, nr=NR0, nphi=72, hscale=1., gfun=None, uvs=True):
    """a drop on the glass. rfun(phi) outline, phi = 0 is +x, pi/2 is up. gfun(x, z, u) -> height/(1-u^2) for solved shapes"""
    phi = np.arange(nphi)/nphi*2*np.pi; u = np.sin(np.linspace(0, np.pi/2, nr+1)[1:]); R = rfun(phi); Rm = R.mean(); th = math.radians(theta); Rs = 1/math.sin(th)
    U, P = np.meshgrid(u, phi, indexing="ij"); w = U**2; rad = U*((1-w)*Rm+w*R[None]) if gfun is None else U*R[None]
    x, z = rad*np.cos(P), rad*np.sin(P)
    if gfun is None: h = (np.sqrt(np.maximum(Rs*Rs-U*U, 0))-Rs*math.cos(th))*Rm*(1-sag*np.sin(P)*U*1.3); h0 = (Rs-Rs*math.cos(th))*Rm
    else: h = np.sqrt(np.maximum((1-U*U)*gfun(x, z), 0)); h0 = math.sqrt(max(gfun(np.zeros(1), np.zeros(1))[0], 0))
    h = np.where(U >= .99999, 0, h)*hscale
    v = np.concatenate([[[0, -h0*hscale, 0]], np.stack([x, -h, z], -1).reshape(-1, 3)]); n = nphi
    f = [(0, 1+(j+1) % n, 1+j) for j in range(n)]; i0 = 1+np.arange(nr-1)[:, None]*n+np.arange(n)[None]; j1 = 1+np.arange(nr-1)[:, None]*n+(np.arange(n)[None]+1) % n
    q = np.stack([i0, j1, j1+n, i0+n], -1).reshape(-1, 4); me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], f+q.tolist()); me.shade_smooth()
    me.attributes.new("u", "FLOAT", "POINT").data.foreach_set("value", np.concatenate([[0], U.ravel()]).astype(np.float32)); return me
def pebble(name, seed, nr=NR0, nphi=72):
    """a hanging drop: round heavy belly, narrower irregular top, some lean, some are two drops that ran together"""
    r = random.Random(seed); ol = outline(seed, r.uniform(.03, .10)); pear, tall, lean, bean = r.uniform(.03, .15), r.uniform(-.02, .11), r.uniform(-.25, .25), (r.random() < .18)*r.uniform(.06, .13)
    f = lambda p: ol(p)*(1-pear*np.sin(p)-tall*np.cos(2*(p-lean))-bean*np.cos(p-r_b)**2*.8); r_b = r.uniform(0, 6.28)
    return polar_mesh(name, f, r.uniform(58, 78), r.uniform(.18, .42), nr, nphi)
lib = bpy.data.collections.new("WN_lib"); NV = 28
for i in range(NV): o = bpy.data.objects.new("WN_v%02d" % i, pebble("WN_v%02d" % i, 100+i)); lib.objects.link(o)
fog = bpy.data.collections.new("WN_lib_fog")
for i in range(6): o = bpy.data.objects.new("WN_f%02d" % i, polar_mesh("WN_f%02d" % i, outline(300+i, .1), 70, .05, 5, 14)); fog.objects.link(o)

CLEAN = (80, 3.1)                                         # the clean front starts at t=80 at the giant and runs outwards, 3.1 frames per unit
# =============================================================== materials
def newmat(n): m = bpy.data.materials.new(n); m.node_tree.nodes.clear(); return m, m.node_tree
img_atlas = bpy.data.images.load(os.path.join(ATL, "WN_atlas.exr")); img_atlas.name = "WN_atlas"
pp = os.path.join(HERE, "pano", "insideout_e.exr"); pp = pp if os.path.exists(pp) else os.path.join(HERE, "ph", "insideout_pano.exr"); img_pano = bpy.data.images.load(pp); img_pano.name = "WN_pano"; PANO_GAIN = .55 if "ph" in pp else 1.
img_lant = bpy.data.images.load(os.path.join(HERE, "pano", "insideout_b.exr")); img_lant.name = "WN_pano_lanterns"      # the version full of sky lanterns: merge, trail (approved look); img_pano: the big ball, must match the plates
img_hero = bpy.data.images.load(os.path.join(HERE, "pano", "insideout_h.exr")); img_hero.name = "WN_pano_hero"                 # first drop: seen from in front of the clock (insideout frame 151)
def attr(nt, n, inst=True, k=2): a = node(nt, "ShaderNodeAttribute", attribute_name=n, attribute_type="INSTANCER" if inst else "GEOMETRY"); return out(a, k)
def tval(nt):
    """t = frame, -44..0 for 1756..1800 (keyed, works in any tree)"""
    return keyed(nt, "t", [(1, 1), (140, 140), (1700, -100), (1800, 0)], "LINEAR")
def lens(nt):
    """camera-space lens vector: t (0 centre .. 1 silhouette), unit direction nx, ny, facing, ball-lens deviation in rad, view vector"""
    geo = node(nt, "ShaderNodeNewGeometry"); tr = lambda v, k: out(node(nt, "ShaderNodeVectorTransform", {0: v}, vector_type=k, convert_from="WORLD", convert_to="CAMERA"))
    N, I = vm(nt, "NORMALIZE", tr(geo.outputs["Normal"], "NORMAL")), vm(nt, "NORMALIZE", tr(geo.outputs["Incoming"], "VECTOR"))
    d = vm(nt, "DOT_PRODUCT", N, I, o=1); x, y, _ = xyz(nt, vm(nt, "SUBTRACT", N, vm(nt, "SCALE", I, d))); t = (x*x+y*y).sqrt().min(.9995); m = t.max(1e-4)
    dev = (t.asin()-(t/1.33).asin())*2; V = xyz(nt, geo.outputs["Incoming"]); return dict(t=t, x=x/m, y=y/m, d=d, dev=dev, V=V, geo=geo)
def mixc(nt, f, a, b): return out(node(nt, "ShaderNodeMix", {0: f, 6: a, 7: b}, data_type="RGBA", clamp_factor=True), 2)
def panes(x, y, z, cx=-.95, cz=.95, k=1.):
    """the cold window behind the camera, as seen in direction (x, y, z): 2 x 2 panes"""
    q = (y*-1).max(.02); a, b = x/q-cx*k, z/q-cz*k; bx = lambda v, h: 1-v.abs().step(h-.012, h+.012); w = 0
    for i in (-1, 1):
        for j in (-1, 1): w = w+bx(a-i*.235*k, .205*k)*bx(b-j*.31*k, .28*k)
    return w*(y*-1).gt(.05)
SHEEN = .045
def finish(nt, L, col, glow, surf=1., edge=.97, cres=1.5, u=None, spec=1., vig=(.42, .97), rimk=1., crk=1.7, dim=None):
    """world light in the middle, black edge, bright crescent at the bottom, thin rim glint, one crisp window highlight"""
    t, x, y = L["t"], L["x"], L["y"]; e = 1-t.step(*vig)*surf*edge
    if u is not None: e = e*(1-u.step(.94, .99)*.8*surf)
    side = (x*.34+y*-.94).max(0)**3; cr = t.step(.74, .86)*(1-t.step(.88, .95))*side*surf; rim = t.step(.972, .984)*(1-t.step(.990, .9992))*(.10+(x*-.6+y*.8).max(0)**2)*surf*rimk
    R = vm(nt, "REFLECT", vm(nt, "SCALE", L["geo"].outputs["Incoming"], -1.), L["geo"].outputs["Normal"]); rx, ry, rz = xyz(nt, R); fr = out(node(nt, "ShaderNodeFresnel", {"IOR": 1.33})); w = panes(rx, ry, rz)*(fr*26*spec).min(9.)*surf
    c = vm(nt, "ADD", vm(nt, "ADD", vm(nt, "SCALE", col, e+cr*crk), vm(nt, "SCALE", glow, cr*cres*.45+rim*.45)), vm(nt, "SCALE", (.72, .90, 1.), w))
    # roundness: light falls through a real drop upside down (top half darker, bottom half brighter) and the night sky lies as a soft sheen on its upper left shoulder
    sheen = (x*-.55+y*.80).max(0)**1.6*t.step(.45, .93)*(1-t.step(.93, .985))*surf*rimk*SHEEN; c = vm(nt, "ADD", vm(nt, "SCALE", c, 1+y*t*t*surf*-.34), vm(nt, "SCALE", (.42, .72, 1.), sheen))
    gcol = (1, 1, 1, 1)
    if dim is not None: c = vm(nt, "SCALE", c, dim); gcol = vec(nt, dim, dim, dim)
    em = node(nt, "ShaderNodeEmission", {0: c, 1: 1.}); gl = node(nt, "ShaderNodeBsdfAnisotropic", {"Color": gcol, "Roughness": 0})
    mx = node(nt, "ShaderNodeMixShader", {0: (fr*surf).min(.6)*(1-out(L["geo"], "Backfacing"))}); nt.links.new(em.outputs[0], mx.inputs[1]); nt.links.new(gl.outputs[0], mx.inputs[2])
    o = node(nt, "ShaderNodeOutputMaterial"); nt.links.new(mx.outputs[0], o.inputs[0])
def atlas_uv(nt, L, tile, seed=0., slide=.13, zoom=1.):
    g = (L["dev"]/1.41)*.72+L["t"]*.28; k = g*.49*zoom; cx = .5+L["V"][0]*slide*-1+(seed-.5)*.06; cy = .5+L["V"][2]*slide
    u = (cx+L["x"]*k)._m("PINGPONG", 1.).max(.003).min(.997); v = (cy+L["y"]*k)._m("PINGPONG", 1.).max(.003).min(.997)
    col = tile._m("FLOORED_MODULO", 4) if isinstance(tile, E) else tile % 4; row = (tile/4)._m("FLOOR") if isinstance(tile, E) else tile//4
    return vec(nt, (u+col)/4, (v+row)/4)
def atlas_col(nt, uv): return out(node(nt, "ShaderNodeTexImage", {0: uv}, image=img_atlas, interpolation="Linear", extension="EXTEND"))
def pano_col(nt, L, alpha, spin=0., yaw=0., pitch=0., im=None):
    """look into the ball town: alpha = angle from its forward axis"""
    s, c = alpha.sin(), alpha.cos(); x, y = L["x"], L["y"]
    if isinstance(spin, E): a, b = spin.cos(), spin.sin(); x, y = x*a-y*b, x*b+y*a
    D = vec(nt, c, s*x*-1, s*y); D = out(node(nt, "ShaderNodeVectorRotate", {"Vector": D, "Rotation": vec(nt, 0., pitch, yaw)}, rotation_type="EULER_XYZ"))
    return vm(nt, "SCALE", out(node(nt, "ShaderNodeTexEnvironment", {0: D}, image=im or img_lant, interpolation="Linear")), PANO_GAIN), (x, y)
# 1 every small drop: a tile of the atlas
m_tile, nt = newmat("WN_tile"); L = lens(nt); u = attr(nt, "u", False); c = atlas_col(nt, atlas_uv(nt, L, attr(nt, "tile"), attr(nt, "seed"))); br = attr(nt, "bright")
sk = attr(nt, "strk"); br = br*(1+sk*1.6); c = mixc(nt, sk*(.22+.6*(1-(attr(nt, "tile")-TILE["iris"]).abs().gt(.5))), c, vm(nt, "SCALE", attr(nt, "glow", k=1), 1.7))   # a streak is one clean colour, not a smeared picture
finish(nt, L, vm(nt, "SCALE", c, br), vm(nt, "SCALE", attr(nt, "glow", k=1), br), u=u, spec=1-sk*.94)
# 2 golden drops: the ball town itself, a full 360 degree world that turns as we pass
HYAW, HPIT = -.45, -.35; HV = eval(os.environ.get("WN_HERO", "(1.5, .55, 1.4, 1.5)"))      # hero drop: brightness, contrast, colour, ceiling for the bright clock face
def punch(nt, c, g, top=2.6):
    """deeper shadows, brighter lamps: the town must glow, not look milky"""
    l = vm(nt, "DOT_PRODUCT", c, (.30, .55, .25), o=1); return vm(nt, "SCALE", c, ((l/.10).max(.04)**g).min(top))
def gold(name, yaw=0., alpha=1.28, bright=1., slide=1.1, pitch=0., pg=.35, im=None, sat=1., top=2.6, **kw):
    m, nt = newmat(name); L = lens(nt); c, _ = pano_col(nt, L, L["dev"]*alpha, 0., L["V"][0]*slide+yaw, L["V"][2]*slide*.8+pitch, im=im)
    if sat != 1: gr = vm(nt, "DOT_PRODUCT", c, (.30, .55, .25), o=1)*(1-sat); c = vm(nt, "MAXIMUM", vm(nt, "ADD", vm(nt, "SCALE", c, sat), vec(nt, gr, gr, gr)), (0, 0, 0))
    finish(nt, L, vm(nt, "SCALE", punch(nt, c, pg, top), bright), tuple(GOLD*bright), u=attr(nt, "u", False), **kw); return m
m_gold = gold("WN_gold", bright=2.3); m_hero = gold("WN_hero", yaw=HYAW, pitch=HPIT, bright=HV[0], alpha=.95, pg=HV[1], im=img_hero, sat=HV[2], top=HV[3], spec=.75, cres=.22, crk=.40, vig=(.55, .97))
# 3 the merge: a moonlit teal town and a lamplit gold town run together into one town in full colour (same lens, so the streets really connect)
TEAL = np.array([.06, .62, .95])
def grade(nt, c, tint, k):
    l = vm(nt, "DOT_PRODUCT", c, (.30, .55, .25), o=1); cr, cg, cb = xyz(nt, c); warm = (cr-cb*1.6).step(.16, .42)
    return mixc(nt, (1-warm)*k, vm(nt, "SCALE", c, 1+warm*1.), vm(nt, "SCALE", tuple(tint), l*2.3))
def town(name, tint, k, yaw=0., bright=1.6):
    m, nt = newmat(name); L = lens(nt); c, _ = pano_col(nt, L, L["dev"]*1.22, 0., L["V"][0]*1.1+yaw, L["V"][2]*.9); finish(nt, L, vm(nt, "SCALE", grade(nt, c, tint, k), bright), tuple(tint*1.2), u=attr(nt, "u", False), rimk=.4, cres=1.); return m
m_A, m_B = town("WN_matA", TEAL, .85), town("WN_matB", GOLD, .55)
m_merge, nt = newmat("WN_merge"); L = lens(nt); g, _ = pano_col(nt, L, L["dev"]*1.22, 0., L["V"][0]*1.1, L["V"][2]*.9); g = punch(nt, g, .35)
op = out(node(nt, "ShaderNodeTexCoord"), "Object"); nz = node(nt, "ShaderNodeTexNoise", {"Vector": op, "Scale": 1.5, "Detail": 3., "Distortion": 1.6}); px, py, pz = xyz(nt, op)
lvl = keyed(nt, "lvl", [(TC, -.02), (TC+4, .05), (TC+11, -.30), (TC+17, -1.45), (TC+22, -3.4)]); mf = (pz+(out(nz)-.5)*keyed(nt, "swirl", [(TC, .0), (TC+5, 1.2), (TC+16, 2.2)])-lvl).step(-.10, .10)
gk = keyed(nt, "gk", [(TC, 1), (TC+5, .95), (TC+16, .15), (TC+22, 0)]); col = mixc(nt, mf, grade(nt, g, TEAL, .85), grade(nt, g, GOLD, gk*.55))
near = keyed(nt, "near", [(TR-1, 1), (TR+3, .25)]); finish(nt, L, vm(nt, "SCALE", col, 1.7), mixc(nt, mf, (*TEAL, 1), (*GOLD, 1)), u=attr(nt, "u", False), rimk=.12, vig=(.60, .965), edge=near*.97, cres=near*.6, crk=near*1.2)
# 4 the giant drop: ball town that spins upright and turns into insideout's plate
m_giant, nt = newmat("WN_giant"); L = lens(nt); X = 136
spin = keyed(nt, "spin", [(60, -2.7), (86, -2.35), (100, -1.15), (112, .10), (119, -.03), (125, 0)]); zoom = keyed(nt, "zoom", [(80, 1.30), (92, 1.12), (110, .62), (122, .505)]); flat = keyed(nt, "flat", [(108, 0), (119, .16), (127, .74), (132, 1)])
surf = keyed(nt, "surf", [(127, 1), (133, 0)]); al = L["dev"]*zoom; g, (rx, ry) = pano_col(nt, L, al, spin, im=img_pano); rho = al.min(1.3).tan(); ux, uy = rho*rx/(2*portal.HX), rho*ry/(2*portal.HY)
uv = out(node(nt, "ShaderNodeMix", {0: flat, 4: vec(nt, ux+.5, uy+.5), 5: node(nt, "ShaderNodeTexCoord").outputs["Window"]}, data_type="VECTOR", clamp_factor=True), 1)
inside = (1-ux.abs().step(.40, .5))*(1-uy.abs().step(.40, .5))*(1-al.step(.85, 1.)); pm = inside.max(flat.step(0, .15)).max(keyed(nt, "full", [(112, 0), (120, 1)]))*keyed(nt, "plates", [(91, 0), (98, 1)])
flare = keyed(nt, "flare", [(70, 1.3), (84, 1.4), (110.5, 1.4), (113, 2.1), (121, 1.2), (131, 1.)]); finish(nt, L, vm(nt, "SCALE", punch(nt, mixc(nt, pm, g, portal._plate(nt, X, uv)), keyed(nt, "punch", [(104, .42), (124, 0)])), flare), tuple(GOLD), surf=surf, spec=keyed(nt, "spec", [(114, 1), (123, 0)]), edge=.93, vig=(.70, .985), rimk=.5, cres=.55, crk=1.0)
# 5 fog droplets: almost clear water, they sparkle in the colour of their neighbours
m_fog, nt = newmat("WN_fogdrop"); L = lens(nt); gx, gy, gz = xyz(nt, node(nt, "ShaderNodeNewGeometry").outputs["Position"]); im_glow = bpy.data.images.new("WN_glow", 2048, 3892, float_buffer=True)
gc = out(node(nt, "ShaderNodeTexImage", {0: vec(nt, (gx+7.5)/15., (gz+4.5)/28.506)}, image=im_glow, extension="CLIP")); gc = vm(nt, "ADD", vm(nt, "SCALE", gc, 1.6), (.004, .013, .017)); fdx, fdz = gx-HC[0], gz-(HC[1]-.25); fdi = (fdx*fdx+fdz*fdz).sqrt(); gc = vm(nt, "ADD", vm(nt, "SCALE", vm(nt, "SUBTRACT", gc, (.004, .013, .017)), 1-(tval(nt)-(CLEAN[0]-2+(fdi-1.6)*CLEAN[1])).step(0, 6)), (.004, .013, .017)); flood = keyed(nt, "flood", [(84, .0), (100, .35), (124, 1.)])*((fdi-1.2).max(.5)**-1.6); gc = vm(nt, "ADD", gc, vm(nt, "SCALE", tuple(GOLD), flood*.22)); lit = .25+(L["y"]*L["t"]*-.5+.5)*.9
fd = out(node(nt, "ShaderNodeCameraData"), 1); finish(nt, L, vm(nt, "SCALE", gc, lit), vm(nt, "SCALE", gc, 2.2), cres=1.6, spec=.55, dim=fd.step(1.2, 6., .85, .09)*(1-fd.step(5., 12.)*.90))
for o in lib.objects: o.data.materials.append(m_tile)
for o in fog.objects: o.data.materials.append(m_fog)
for m in bpy.data.materials: m.cycles.emission_sampling = "NONE"

# =============================================================== the static field
D = []                                                     # x, z, r, tile, bright, kind
def add(x, z, r, tile, b=1.): D.append((x, z, r, TILE[tile] if isinstance(tile, str) else tile, b))
for a in [(.86, -.86, .27, "whale"), (.98, .42, .31, "iris"), (-.62, .98, .27, "street"), (.18, 1.24, .22, "mushroom"), (-1.02, -1.02, .22, "rosette"), (.42, -1.22, .17, "roundcity"), (1.42, 1.22, .24, "cherry"),
          (.40, .46, .145, "arctic"), (1.46, -.20, .20, "fold"), (-1.02, .30, .17, "autumn"), (.52, -.34, .12, "star"), (-.30, -1.12, .15, "desert"), (.56, 1.62, .19, "lagoon"), (-.18, .55, .11, "sea"), (1.02, -.36, .10, "spider"), (-1.35, -.45, .24, "arctic"),
          (2.0, .55, .33, "roundcity"), (1.95, -1.1, .3, "mushroom"), (-1.55, 1.25, .33, "lagoon"), (-.55, 1.85, .24, "star"), (1.12, 2.0, .28, "fold")]: add(*a)
OCC = [(HERO[0], HERO[1], HERO[2]*1.12), (A_POS[0], A_POS[1], A_R*1.15), (HC[0], HC[1]-.1, 2.0)]
TRK = lambda z: A_POS[0]+.10*math.sin(z*1.7)+.03                  # the track the golden drop came down
X0, X1, Z0, Z1 = -7.5, 7.5, -4.5, 24.
def free(x, z, r, pad=1.06):
    for q in OCC:
        if (x-q[0])**2+(z-q[1])**2 < (r+q[2])**2*pad: return False
    for q in GRID.get((int(x//1), int(z//1)), ()):
        if (x-q[0])**2+(z-q[1])**2 < (r+q[2])**2*pad: return False
    return True
GRID = {}
def reg(q):
    for i in range(int((q[0]-q[2]-.7)//1), int((q[0]+q[2]+.7)//1)+1):
        for j in range(int((q[1]-q[2]-.7)//1), int((q[1]+q[2]+.7)//1)+1): GRID.setdefault((i, j), []).append(q)
for q in D: reg(q)
NT = 16; weights = np.array([0., .6, .6, 1.4, 1.3, 1.3, 1.2, 1.1, 1.1, 1.3, 1.1, 1.0, 1.0, .9, .55, .9]); weights /= weights.sum()
def cz_at(z): return min(CP.values(), key=lambda p: abs(p.z-z))
def scatter(n, r0, r1, pw, b=1.):
    k = 0; PAD = 1.35 if r0 > .1 else 1.15
    for _ in range(n):
        x = rnd.gauss(0, 2.8) if rnd.random() < .75 else rnd.uniform(X0, X1); z = rnd.uniform(Z0, Z1); r = r0+(r1-r0)*rnd.random()**pw
        if not X0 < x < X1: continue
        if z > 2.2 and r > .05:                                     # keep the camera's corridor and the track clear
            if 7.5 < z < 16.5 and abs(x-TRK(z)) < r+.16: continue
            c = cz_at(z)
            if abs(x-c.x) < r+.22 and r*.95 > -c.y-.22: continue
            if 3.2 < z < 6.8 and abs(x-.1) < r+.62: continue       # the runner's lane
        if free(x, z, r, PAD):
            near = {d[3] for d in D if r > .1 and d[2] > .09 and abs(d[0]-x) < 1.9 and abs(d[1]-z) < 1.9}; w2 = weights*np.array([k not in near for k in range(NT)]); w2 = w2 if w2.sum() > 0 else weights
            t = int(RNG.choice(NT, p=w2/w2.sum())); q = (x, z, r, t, b*rnd.uniform(.8, 1.25)); D.append(q); reg(q); k += 1
    return k
TRACKS = []                                                # (x0, z0, z1, width, phase): where drops have run
def track_x(q, z): return q[0]+.09*np.sin((z-q[1])*2.1+q[4])*np.minimum((z-q[1])*1.2, 1)+.05*np.sin((z-q[1])*5.3+q[4]*2)*np.minimum((z-q[1])*1.2, 1)
def crowd(n, r0, r1, d0=2.7, d1=7.9, below=False):
    k = 0
    for _ in range(n):
        a = rnd.uniform(0, 2*math.pi) if not below else rnd.uniform(-2.35, -.79); d = d0+(d1-d0)*rnd.random()**.8; x, z = HC[0]+d*math.cos(a), HC[1]-.25+d*math.sin(a); r = r0+(r1-r0)*rnd.random()**1.5
        if 7.5 < z < 16.5 and abs(x-TRK(z)) < r+.13: continue
        if z < 14.6 and abs(x) < 1.3 and r*.95 > -cz_at(z).y-.26: continue
        if free(x, z, r, 1.12):
            near = {d_[3] for d_ in D if d_[2] > .09 and abs(d_[0]-x) < 1.2 and abs(d_[1]-z) < 1.2}; w2 = weights*np.array([j not in near for j in range(NT)]); w2 = w2 if w2.sum() > 0 else weights; q = (x, z, r, int(RNG.choice(NT, p=w2/w2.sum())), 1.15*rnd.uniform(.85, 1.2)); D.append(q); reg(q); k += 1
    return k
print("INFO field", [scatter(*a) for a in ((150, .30, .58, 1.5, 1.05),)], crowd(420, .16, .46), crowd(260, .10, .34, 2.15, 6.8, True), crowd(160, .07, .2, 2.1, 3.6), [scatter(*a) for a in ((170, .13, .26, 1.5, .9),)])
for q in [(HERO[0]+.05, HERO[1], HERO[1]+4.2, .20, 1.)]+[(d[0], d[1], d[1]+rnd.uniform(1.2, 5.), d[2]*.42, rnd.uniform(0, 6)) for d in D if d[2] > .15 and rnd.random() < .42]:
    z = q[1]+HERO[2]*1.2 if q[0] == HERO[0]+.05 else q[1]+q[3]/.42*1.2; TRACKS.append(q)
    while z < q[2]:
        r = q[3]*rnd.choice([.12, .16, .22, .3, .42]); z += r+.01
        if r > .012: h = (float(track_x(q, z))+rnd.gauss(0, q[3]*.18), z, r, D[0][3] if q[0] == HERO[0]+.05 else min(D, key=lambda d: abs(d[0]-q[0])+abs(d[1]-q[1]))[3], .55); D.append(h) if free(h[0], h[1], h[2], 1.02) else None; reg(h)
        z += r+rnd.choice([.02, .05, .09, .2])
print("INFO field", [scatter(*a) for a in ((900, .04, .085, 1.4, .35), (5500, .016, .04, 1.3, .15))], "%.0fs" % (_t.time()-T00), flush=True)
# trail beads: born when the golden drop (or the runner) passes, all hold the golden town
BE = []; z = 15.0; tb = {}
tt = np.arange(-60, 60, .25); zb = np.array([b_pos(t)[1] if t <= TC else 99 for t in tt]); zm = np.array([m_pos(t)[1] if t >= TR else 99 for t in tt])
while z > 3.6:
    r = rnd.choice([.05, .07, .09, .12, .15, .19])*rnd.uniform(.85, 1.15); z -= r+.02
    if z > b_pos(TC)[1]: birth = float(tt[np.argmin(abs(zb-z-B_R*.8))])+rnd.uniform(1, 4)
    else: birth = float(tt[np.argmin(abs(zm-z-MR*1.1))])+rnd.uniform(.5, 2.5)
    BE.append((TRK(z)+rnd.gauss(0, .045), z, r, 0, 1.15, birth)); z -= r+rnd.choice([.03, .06, .12, .25])
    if rnd.random() < .55: s = rnd.choice([-1, 1]); BE.append((TRK(z)+s*rnd.uniform(.16, .34), z+.05, rnd.uniform(.02, .05), 0, 1.1, birth+1))
# worlds in the runner's lane: they fill the glass while we rush over it and are swallowed when the runner comes down
LANE = []
for _ in range(900):
    x, z, r = rnd.uniform(-.62, .82), rnd.uniform(2.15, 5.35), .09+.17*rnd.random()**1.3
    if len(LANE) < 30 and free(x, z, r, 1.12):
        near = {d[3] for d in D if d[2] > .09 and abs(d[0]-x) < .9 and abs(d[1]-z) < .9}; w2 = weights*np.array([k not in near for k in range(NT)]); w2 = w2 if w2.sum() > 0 else weights
        q = (x, z, r, int(RNG.choice(NT, p=w2/w2.sum())), 1.05); LANE.append(q+(float(tt[np.argmin(abs(zm-z-MR*.75))]),)); reg(q); OCC.append((x, z, r))
r2, g2, LANE2 = random.Random(41), np.random.default_rng(41), []
for _ in range(3000):
    x, z, r = r2.uniform(.25, 1.75), r2.uniform(2.45, 4.6), .11+.17*r2.random()**1.2
    if len(LANE2) < 14 and free(x, z, r, 1.12):
        near = {d[3] for d in D+LANE+LANE2 if d[2] > .09 and abs(d[0]-x) < .9 and abs(d[1]-z) < .9}; w2 = weights*np.array([k not in near for k in range(NT)]); w2 = w2 if w2.sum() > 0 else weights
        q = (x, z, r, int(g2.choice(NT, p=w2/w2.sum())), 1.05); LANE2.append(q+(58.,)); reg(q); OCC.append((x, z, r))
# second 0, lower middle (frames 10-20): bigger, brighter worlds where the glass was dark; all above the edge of frame 1
r3, g3, n3 = random.Random(7), np.random.default_rng(7), 0
def roomy(x, z, r): return all((x-q[0])**2+(z-q[1])**2 > ((r+q[2])*1.03)**2 for q in BIG) and all((x-q[0])**2+(z-q[1])**2 > (r+q[2])**2*1.05 for q in OCC)
BIG = [q for q in D+LANE+LANE2 if q[2] > .085]
for _ in range(9000):
    x, z, r = r3.uniform(-.95, 1.25), r3.uniform(2.2, 3.3), (.17 if _ < 5000 else .11)+.12*r3.random()
    if n3 < 16 and z-r*1.7 > 2.03 and roomy(x, z, r):       # the top edge of frame 1 lies at z 2.0 (measured), their glow must stay above it
        near = {d[3] for d in D+LANE+LANE2 if d[2] > .09 and abs(d[0]-x) < .9 and abs(d[1]-z) < .9}; w2 = weights*np.array([k not in near for k in range(NT)]); w2 = w2 if w2.sum() > 0 else weights
        q = (x, z, r, int(g3.choice(NT, p=w2/w2.sum())), 1.3); LANE2.append(q+(float(tt[np.argmin(abs(zm-z-MR*.75))]) if -.66 < x < .86 else 58.,)); reg(q); OCC.append((x, z, r)); BIG.append(q); n3 += 1
for i, d in enumerate(D):                                    # small drops under them make room; the list keeps its length, so every other drop keeps its place and picture
    if d[2] <= .085 and any((d[0]-q[0])**2+(d[1]-q[1])**2 < (d[2]+q[2]*1.03)**2 for q in LANE2[-n3:]): D[i] = d[:2]+(1e-4,)+d[3:]
print("INFO second 0: %d worlds" % n3, [(round(q[0], 2), round(q[1], 2), round(q[2], 2)) for q in LANE2[-n3:]] if n3 else "")
# the smash at 112 throws baby worlds out of the ball, they glide away over the clean glass behind it
BABY = []
for _ in range(4000):
    a_, d_, r_ = rnd.uniform(0, 2*math.pi), rnd.uniform(2.15, 5.2), .045+.15*rnd.random()**1.7
    if len(BABY) < 64 and all((d_*math.cos(a_)-q[0])**2+(d_*math.sin(a_)-q[1])**2 > (r_+q[2]+.10)**2 for q in BABY): BABY.append((d_*math.cos(a_), d_*math.sin(a_), r_))
n_ = len(BABY)
for _ in range(6000):                                      # and far up into the dark above it
    a_, d_ = rnd.uniform(.12, math.pi-.12), 3.6+11.*rnd.random()**.8; r_ = (.10+.26*rnd.random()**1.6)*(.7+d_*.06)
    if len(BABY) < n_+85 and all((d_*math.cos(a_)-q[0])**2+(d_*math.sin(a_)-q[1])**2 > (r_+q[2]+.12)**2 for q in BABY): BABY.append((d_*math.cos(a_), d_*math.sin(a_), r_))
BABY = [(HC[0]+q[0], HC[1]-.25+q[1], q[2], int(RNG.choice(NT, p=weights)), 1.25) for q in BABY]; BABY = [q[:3]+(TILE["cherry"] if q[3] == TILE["iris"] else q[3],)+q[4:] for q in BABY]   # no black pupils in the burst
def points(name, rows, coll, birth=None, mat=None, drink=False, sink=False, die=None, throw=None, bloom=None):
    a = np.array(rows, float); n = len(a); me = bpy.data.meshes.new(name); me.vertices.add(n); co = np.zeros((n, 3), np.float32); co[:, 0] = a[:, 0]; co[:, 2] = a[:, 1]; me.vertices.foreach_set("co", co.ravel())
    def at(k, v, ty="FLOAT"): d = me.attributes.new(k, ty, "POINT").data; d.foreach_set("vector" if ty == "FLOAT_VECTOR" else "value", np.asarray(v, np.int32 if ty == "INT" else np.float32).ravel())
    at("p0", co, "FLOAT_VECTOR"); at("r", a[:, 2]); at("tile", a[:, 3]); at("bright", a[:, 4]); at("seed", RNG.random(n)); at("var", RNG.integers(0, len(coll.objects), n), "INT"); g = MEAN[a[:, 3].astype(int)]
    at("glow", GOLD[None].repeat(n, 0) if birth is not None else g, "FLOAT_VECTOR"); at("birth", birth if birth is not None else die if die is not None else np.full(n, -999.))
    o = bpy.data.objects.new(name, me); COL.objects.link(o); G, gi, go = geo_tree(name); na = lambda k, ty="FLOAT": out(node(G, "GeometryNodeInputNamedAttribute", {"Name": k}, data_type=ty))
    ci = node(G, "GeometryNodeCollectionInfo", {"Collection": coll, "Separate Children": True, "Reset Children": True}); live = birth is not None or drink or sink or die is not None or throw is not None                       # the fog never moves: no time node, so it is built once
    if live: f = portal.frame_value(G); t = f-(f.gt(900))*1800
    if birth is not None: ag = t-na("birth"); pop = ag.step(0, 3)*(1+(ag*.9).sin()*(ag*-.22).exp()*.35)
    if bloom is not None: at("bloom", bloom)
    ip = node(G, "GeometryNodeInstanceOnPoints", {"Points": gi.outputs[0], "Instance": ci.outputs[0], "Pick Instance": True, "Instance Index": na("var", "INT")}); sc = na("r")*pop if birth is not None else na("r")*(1-(t-na("birth")).step(-1, 1)) if die is not None else na("r"); sc = sc*(t-na("bloom")).step(0, 8) if bloom is not None else sc; put(G, vec(G, sc, sc, sc), ip.inputs["Scale"])
    if throw is not None:
        px, _, pz = xyz(G, na("p0", "FLOAT_VECTOR")); dx, dz = px-HC[0], pz-(HC[1]-.25); di = (dx*dx+dz*dz).sqrt().max(.01); a = (t-throw-na("seed")*1.6).max(0); e_ = (a*-.17).exp(); p0 = 1.5; way = di-p0; now = p0+way*(1-e_)+a*.012; v = way*.17*e_+.012
        S_ = (v*1.3/na("r")).max(1).min(30); W_d = S_**-.52; on = a.gt(0); f_ = now/di
        sp = node(G, "GeometryNodeSetPosition", {"Geometry": gi.outputs[0], "Offset": vec(G, dx*(f_-1), 0., dz*(f_-1))}); G.links.new(sp.outputs[0], ip.inputs["Points"]); wob = 1+(a*1.1).sin()*(a*-.13).exp()*.18
        put(G, vec(G, sc*W_d*on*wob, sc*W_d*on, sc*S_*on*(2-wob)), ip.inputs["Scale"]); put(G, vec(G, 0., dx._m("ARCTAN2", dz), 0.), ip.inputs["Rotation"])
    if sink:
        px, _, pz = xyz(G, na("p0", "FLOAT_VECTOR")); dx, dz = HC[0]-px, HC[1]-.25-pz; di = (dx*dx+dz*dz).sqrt(); w = (t-CLEAN[0]-(di-1.6)*CLEAN[1]-na("seed")*3).step(0, 6)
        sp = node(G, "GeometryNodeSetPosition", {"Geometry": gi.outputs[0], "Offset": vec(G, 0., w*.035, 0.)}); G.links.new(sp.outputs[0], ip.inputs["Points"])
    if drink:                                                # everything near the giant slides into it, stretched along its way, nearest first
        px, _, pz = xyz(G, na("p0", "FLOAT_VECTOR")); dx, dz = HC[0]-px, HC[1]-.25-pz; di = (dx*dx+dz*dz).sqrt().max(.01); t0 = 81+(di-2)*4.6+na("seed")*5; du = 8+di*1.5; t0 = t0*(1-di.gt(4.9))+(112-du*.86-na("seed")*1.5)*di.gt(4.9); q = (t-t0)/du; k = q.max(0).min(1); v = k*di*2/du; k = k*k; mv = q.gt(0)*(1-q.gt(1.02)); wig = (k*9+na("seed")*20).sin()*.16*k*(1-k)*mv
        S_ = (v*1.2*mv/na("r").max(.004)).max(1).min(70); W_d = S_**-.42*(1-q.step(.2, .72)*.74*mv)   # drawn out to a thread as the ball drinks it, so black glass stays between the streaks
        #                     # a streak at least twice as long as its step per frame, so nothing strobes
        sp = node(G, "GeometryNodeSetPosition", {"Geometry": gi.outputs[0], "Offset": vec(G, dx*k-dz*wig, 0., dz*k+dx*wig)}); G.links.new(sp.outputs[0], ip.inputs["Points"]); gone = 1-q.gt(1.)
        sc = sc*gone; ang = dx._m("ARCTAN2", dz); put(G, vec(G, 0., (ang+math.pi)*(q.max(0)*6).min(1)*mv, 0.), ip.inputs["Rotation"])
    if drink:
        ex, _, ez = xyz(G, na("p0", "FLOAT_VECTOR")); ed = ((ex-MC[0])*(ex-MC[0])+(ez-MC[1])*(ez-MC[1])).sqrt(); ea = (t-31-ed*2.2).max(0); j = ea.gt(0)*(ea*-.16).exp()*(ea*1.05).sin()*.16*(1-ed.step(1, 6))
        put(G, vec(G, sc*W_d*(1+j), sc*W_d*(1-j*.8), sc*S_*(1+j)), ip.inputs["Scale"])
    src = ip.outputs[0]
    if drink or throw is not None: ss_ = node(G, "GeometryNodeStoreNamedAttribute", {"Name": "strk", "Value": S_.step(1.3, 4.)}, data_type="FLOAT", domain="INSTANCE"); G.links.new(src, ss_.inputs["Geometry"]); src = ss_.outputs[0]
    if mat: sm = node(G, "GeometryNodeSetMaterial", {"Material": mat}); G.links.new(src, sm.inputs[0]); src = sm.outputs[0]
    G.links.new(src, go.inputs[0]); o.modifiers.new("inst", "NODES").node_group = G; return o
points("WN_field", D, lib, drink=True); points("WN_baby", BABY, lib, throw=111.6); points("WN_lane", [q[:5] for q in LANE], lib, die=[q[5] for q in LANE]); print("INFO lane", len(LANE), "swallowed at", sorted(round(q[5]) for q in LANE)); points("WN_beads", [b[:5] for b in BE], lib, [b[5] for b in BE], m_gold)
# fog droplets around the camera path
DRAFT = "draft" in argv()
CX, CZ, CY = (np.array([getattr(p, k) for p in CP.values()]) for k in "xzy")
def far(x, z):
    """True where the camera never comes close: there, whole patches of droplets are enough"""
    d = np.full(np.shape(x), 99.)
    for i in range(0, len(CX), 3): d = np.minimum(d, np.sqrt((x-CX[i])**2+(z-CZ[i])**2+CY[i]**2))
    return (d > 3.3) & (np.hypot(x-HC[0], z-HC[1]) > 3.4)
CELL = .8
def fogfield(n):
    x = RNG.uniform(-5, 5.5, n); z = RNG.uniform(-2.4, 21, n); k0 = ~far((np.floor(x/CELL)+.5)*CELL, (np.floor(z/CELL)+.5)*CELL); x, z = x[k0], z[k0]; n = len(x)
    r = .004+.013*RNG.random(n)**2.2; keep = np.ones(n, bool); alld = np.array([q[:3] for q in D+[(b[0], b[1], b[2]) for b in BE]]+[q for q in OCC]); K = {}
    for i, q in enumerate(alld):
        for a in range(int((q[0]-q[2]*1.3)//.25), int((q[0]+q[2]*1.3)//.25)+1):
            for b in range(int((q[1]-q[2]*1.3)//.25), int((q[1]+q[2]*1.3)//.25)+1): K.setdefault((a, b), []).append(i)
    ix = np.floor(x/.25).astype(int); iz = np.floor(z/.25).astype(int); key = ix*100000+iz; o = np.argsort(key); ks, st = np.unique(key[o], return_index=True); st = np.append(st, n)
    for j, kk in enumerate(ks):
        id_ = o[st[j]:st[j+1]]; c = K.get((ix[id_[0]], iz[id_[0]]))
        if not c: continue
        q = alld[c]; d = np.hypot(x[id_][:, None]-q[None, :, 0], z[id_][:, None]-q[None, :, 1]); keep[id_] = (d > q[None, :, 2]*1.10+.012).all(1)
    for q in TRACKS: keep &= ~((z > q[1]) & (z < q[2]) & (abs(x-track_x(q, z)) < q[3]*(1+.18*np.sin(z*13+q[4]))))
    tr = A_POS[0]+.10*np.sin(z*1.7)+.03; keep &= ~((z > 7.) & (z < 16) & (abs(x-tr) < .30+.05*np.sin(z*9)))
    x, z, r = x[keep], z[keep], r[keep]; return np.stack([x, z, r, RNG.choice(NT, len(x), p=weights), RNG.uniform(.05, .22, len(x))], 1)
F = fogfield(140000 if DRAFT else 700000); points("WN_fog", F, fog, sink=True)
bv = np.array([v.co[:] for v in fog.objects[0].data.vertices]); lo = polar_mesh("tmp", lambda p: 1+0*p, 70, .05, 3, 8); bv = np.array([v.co[:] for v in lo.vertices]); bf = [tuple(q.vertices) for q in lo.polygons]
patches = bpy.data.collections.new("WN_lib_patch")
for k in range(5):
    n = 350 if DRAFT else 1900; c = RNG.uniform(0, CELL, (n, 2))-CELL/2; r = .005+.013*RNG.random(n)**2.2; V = (bv[None]*r[:, None, None]+np.stack([c[:, 0], 0*r, c[:, 1]], -1)[:, None]).reshape(-1, 3); q4 = np.array([f+(f[-1],)*(4-len(f)) for f in bf])
    fs = [tuple(i+j*len(bv) for i in f) for j in range(n) for f in bf]; me = bpy.data.meshes.new("WN_patch%d" % k); me.from_pydata(V.tolist(), [], fs); me.shade_smooth(); me.materials.append(m_fog); patches.objects.link(bpy.data.objects.new("WN_patch%d" % k, me))
gx, gz = np.meshgrid((np.arange(-32, 33)+.5)*CELL, (np.arange(-7, 84)+.5)*CELL); gx, gz = gx.ravel(), gz.ravel(); fk = far(gx, gz)
for q in [d for d in D if d[2] > .3]: fk &= np.hypot(gx-q[0], gz-q[1]) > q[2]*.6
FP = np.stack([gx[fk], gz[fk], np.ones(fk.sum()), np.full(fk.sum(), 1), np.ones(fk.sum())], 1); points("WN_fogfar", FP, patches, sink=True)
points("WN_lane2", [q[:5] for q in LANE2], lib, die=[q[5] for q in LANE2])
# and where the glass of frame 1 itself is dark at frame 16: worlds that well up out of the glass at 2-13, after frame 1 and long gone at the loop
WELL = [(.02, 1.90, .21, "roundcity", 3.), (.405, 1.855, .10, "lagoon", 5.), (-.15, 1.50, .13, "rosette", 2.), (.86, 1.70, .11, "arctic", 4.)]
points("WN_well", [(x, z, r, TILE[k], 1.35) for x, z, r, k, _ in WELL], lib, die=[float(tt[np.argmin(abs(zm-z-MR*.75))]) for x, z, r, k, _ in WELL], bloom=[q[4] for q in WELL])
print("INFO well", [round(float(tt[np.argmin(abs(zm-q[1]-MR*.75))]), 1) for q in WELL], "runner lowest z %.2f" % zm.min())
print("INFO drops %d beads %d fog %d + %d patches, %.0fs" % (len(D), len(BE), len(F), len(FP), _t.time()-T00), flush=True)

# =============================================================== the story drops
def obj(name, me, mat, loc=(0, 0, 0), scale=1.): o = bpy.data.objects.new(name, me); COL.objects.link(o); me.materials.clear(); me.materials.append(mat); o.location = loc; o.scale = (scale,)*3; return o
def show(o, a, b):
    """visible for t in [a, b]"""
    for f, t in ((1, 1), (max(1, a), a), (b+1, b+1), (1756, -44)):
        h = not (a <= t <= b); o.hide_render = o.hide_viewport = h; o.keyframe_insert("hide_render", frame=f); o.keyframe_insert("hide_viewport", frame=f)
def tremble(o, amp, sp=.5, ph=0.):
    G, gi, go = geo_tree(o.name+"_tremble"); f = portal.frame_value(G)*sp+ph; x, y, z = xyz(G, node(G, "GeometryNodeInputPosition").outputs[0]); a = keyed(G, "amp", amp); h = y*-1
    s = node(G, "GeometryNodeSetPosition"); G.links.new(gi.outputs[0], s.inputs[0]); put(G, vec(G, x*(1+a*(f.sin()+(z*4+f*1.7).sin()*.5)*h), y*(1-a*f.sin()*.8+a*(z*5+f*2.3).sin()*.5), z*(1-a*(f.sin()*.7)*h)+a*(f*1.31).cos()*h*.4), s.inputs["Position"]); G.links.new(s.outputs[0], go.inputs[0]); o.modifiers.new("t", "NODES").node_group = G
hero = obj("WN_hero", polar_mesh("WN_hero", lambda p: outline(5, .05)(p)*(1-.045*np.sin(p)-.03*np.cos(2*p)), 84, .20, 64, 220), m_hero, (HERO[0], 0, HERO[1]), HERO[2]); tremble(hero, [(1, .018), (14, .03)], .55)
A = obj("WN_A", polar_mesh("WN_A", outline(11, .03), 84, .10, 56, 200), None or m_tile, (A_POS[0], 0, A_POS[1]), A_R); A.data.materials.clear()
A.data.materials.append(m_A); tremble(A, [(1, .012), (TC-6, .012), (TC-1, .04)], .7); show(A, -44, TC-1)
B = obj("WN_B", polar_mesh("WN_B", lambda p: 1+.05*np.cos(2*p+np.pi)+.05*np.sin(3*p), 84, .16, 56, 200), m_B, (0, 0, 0), B_R); tremble(B, [(1, .02), (12, .05), (TC-1, .05)], .9); show(B, -44, TC-1)
for f, t in FR:
    if t < TC: x, z = b_pos(t); B.location = (x, 0, z); B.keyframe_insert("location", frame=f)
set_interp(B, "LINEAR")
# merged drop: outline from two touching circles to one ringing circle, height from the membrane equation
def solve(rfun, n=150, it=700, raw=False):
    ext = 2.4; g = (np.arange(n)+.5)/n*2*ext-ext; X_, Z_ = np.meshgrid(g, g); P = np.arctan2(Z_, X_); U = np.hypot(X_, Z_)/rfun(P.ravel()).reshape(P.shape); M = U < 1; h = np.zeros((n, n)); d2 = (2*ext/n)**2; w = 1.88; chk = (np.indices((n, n)).sum(0) % 2) == 0
    for k in range(it):
        for c in (chk, ~chk): nb = np.zeros_like(h); nb[1:-1, 1:-1] = (h[:-2, 1:-1]+h[2:, 1:-1]+h[1:-1, :-2]+h[1:-1, 2:]+d2)/4; h = np.where(M & c, h+w*(nb-h), h)
    ok = U < .90; q = np.where(ok, h/np.maximum(1-U*U, .05), 0); wt = ok.astype(float)
    for _ in range(26):
        for ar in ("q", "wt"):
            v = q if ar == "q" else wt; v = (v+.0) ; p = np.pad(v, 1, mode="edge"); v = (p[1:-1, 1:-1]*2+p[:-2, 1:-1]+p[2:, 1:-1]+p[1:-1, :-2]+p[1:-1, 2:])/6
            if ar == "q": q = v
            else: wt = v
    return (q/np.maximum(wt, 1e-4)).astype(np.float32)
def sampler(q, ext=2.4):
    n = len(q)
    def gf(x, z, k):
        i = np.clip((x+ext)/(2*ext)*n-.5, 0, n-1.001); j = np.clip((z+ext)/(2*ext)*n-.5, 0, n-1.001); a, b = i.astype(int), j.astype(int); fx, fz = i-a, j-b
        return k*((q[b, a]*(1-fx)+q[b, a+1]*fx)*(1-fz)+(q[b+1, a]*(1-fx)+q[b+1, a+1]*fx)*fz)
    return gf
def m_outline(t):
    tau = t-TC; a = A_R
    if tau < 0: tau = 0
    k = ease(tau/11); neck = a*min(1.9, .32+.50*math.sqrt(tau)); ring = .20*math.exp(-tau/8.)*math.cos(tau*.62)*(1-k*0) if tau > 0 else 0; run = ss(TR, TR+5, t); pre = ss(TR-10, TR, t)
    def rf(p):
        pea = ((2*a*np.abs(np.sin(p)))**5+neck**5)**.2; circ = MR*(1+(-ring)*np.cos(2*p)*-1*k); r = pea*(1-k)+circ*k; s = np.sin(p)
        r = r*(1-.07*pre*s*(1-run))                                       # belly sinks before it lets go
        tail = np.exp(-((p-np.pi/2+2*np.pi) % (2*np.pi)-0)**2/.10)+np.exp(-(2*np.pi-((p-np.pi/2+2*np.pi) % (2*np.pi)))**2/.10)
        return r*(1+run*(.75*tail-.10*np.abs(np.cos(p))))
    return rf
import inspect, hashlib
MK = hashlib.md5((inspect.getsource(solve)+inspect.getsource(m_outline)+repr((TC, TR, A_R, B_R, MR))).encode()).hexdigest() if False else hashlib.md5((open(__file__).read().split("def solve(")[1].split("for t in range(TC, 61)")[0]+repr((TC, TR, A_R, B_R, MR))).encode()).hexdigest()
MF = os.path.join(HERE, "work_merge_%s.npz" % MK[:10]); MZ = dict(np.load(MF)) if os.path.exists(MF) else {}; HIT = bool(MZ)
def solved(t):
    if str(t) not in MZ: MZ[str(t)] = solve(m_outline(t), raw=True)
    return sampler(MZ[str(t)])
for t in range(TC, 61):
    rf = m_outline(t); gf = solved(t); hz = 4*.78; me = polar_mesh("WN_M_%03d" % t, rf, nr=60, nphi=240, gfun=lambda x, z: gf(x, z, hz)); x, z = m_pos(t); o = obj("WN_M_%03d" % t, me, m_merge, (x, 0, z))
    for f, h in ((1, True), (t, False), (t+1, True)): o.hide_render = o.hide_viewport = h; o.keyframe_insert("hide_render", frame=f); o.keyframe_insert("hide_viewport", frame=f)
if not HIT: np.savez(MF, **MZ)
print("INFO merge baked %.0fs" % (_t.time()-T00), flush=True)
G_ = obj("WN_giant", portal._ico("WN_giant", 7), m_giant)
for f, t in FR:
    c = h_c(t); G_.location = c; G_.scale = (h_r(t),)*3; G_.keyframe_insert("location", frame=f); G_.keyframe_insert("scale", frame=f)
set_interp(G_, "LINEAR"); wt = portal.wobble_tree("WN_giant_wobble", [(1, .02), (78, .03), (88, .10), (97, .075), (108, .085), (119, .075), (126, .04), (130, .015), (133, 0)]); G_.modifiers.new("w", "NODES").node_group = wt
def ripple(wt, hits):
    go = next(n for n in wt.nodes if n.bl_idname == "NodeGroupOutput"); src = go.inputs[0].links[0].from_socket; f = portal.frame_value(wt); p = out(node(wt, "GeometryNodeInputPosition")); x, y, z = xyz(wt, vm(wt, "NORMALIZE", p)); d = 0
    for t0, dx, dz, amp in hits:                               # a ring wave that starts at direction (dx, 0, dz) + the glass and runs over the ball
        n = Vector((dx, .55, dz)).normalized(); th = (x*n.x+y*n.y+z*n.z)._m("ARCCOSINE"); a = f-t0; fr = th-a*.23; d = d+(fr*9.).sin()*(fr*fr*-9.).exp()*(a*-.10).exp()*a.gt(0)*amp
    s = node(wt, "GeometryNodeSetPosition"); wt.links.new(src, s.inputs[0]); put(wt, vm(wt, "SCALE", p, 1+d), s.inputs["Position"]); wt.links.new(s.outputs[0], go.inputs[0])
ripple(wt, [(87, -.8, -.5, .030), (94, .7, .6, .032), (101, -.6, .8, .034), (107, .9, -.3, .034), (112, 0, .01, .075)]); show(G_, -44, 135)

# =============================================================== the glass
W_, H_ = 2048, 3892; glow = np.zeros((H_, W_, 3), np.float32); ppu = W_/(X1-X0); zspan = H_/ppu
def splat(x, z, r, c, k=1.):
    R = r*2.6+.05; i0, i1 = int((x-R-X0)*ppu), int((x+R-X0)*ppu)+1; j0, j1 = int((z-R-Z0)*ppu), int((z+R-Z0)*ppu)+1; i0, j0 = max(i0, 0), max(j0, 0); i1, j1 = min(i1, W_), min(j1, H_)
    if i1 <= i0 or j1 <= j0: return
    gx = (np.arange(i0, i1)+.5)/ppu+X0-x; gz = (np.arange(j0, j1)+.5)/ppu+Z0-z; dx, dz = np.meshgrid(gx, gz); d = np.hypot(dx, dz)/r; e = np.maximum(d-1, 0); fall = np.exp(-e*2.6)*np.clip((2.6+.05/r-d)/1.2, 0, 1)*(d > .8)
    s = np.clip((dx*.45-dz*.89)/np.maximum(d*r, 1e-4), 0, 1)**2; cau = np.exp(-((e-.16)/.09)**2)*s*1.1; glow[j0:j1, i0:i1] += ((fall*.075+cau*.30)*k)[..., None]*np.asarray(c, np.float32)
for q in D+LANE+LANE2:
    if q[2] > .09: splat(q[0], q[1], q[2], MEAN[q[3]], q[4]*.75)
splat(*HERO, GOLD, .45)
gx, gz = np.meshgrid((np.arange(W_)+.5)/ppu+X0, (np.arange(H_)+.5)/ppu+Z0); fogm = np.ones((H_, W_), np.float32); band = lambda d, w: np.clip((d-w)/.035+.5, 0, 1)
for q in TRACKS:
    j0, j1 = int((q[1]-Z0)*ppu), min(H_, int((q[2]-Z0)*ppu)); zz = gz[j0:j1]; end = np.clip((q[2]-zz)/.25, 0, 1); fogm[j0:j1] = np.minimum(fogm[j0:j1], band(abs(gx[j0:j1]-track_x(q, zz)), q[3]*(1+.18*np.sin(zz*13+q[4]))*np.sqrt(end)))
zz = gz; m_ = (zz > 6.6) & (zz < 16); fogm = np.where(m_, np.minimum(fogm, band(abs(gx-(A_POS[0]+.10*np.sin(zz*1.7)+.03)), .30+.05*np.sin(zz*9))), fogm)
for q in [d for d in D+LANE+LANE2 if d[2] > .03]+[(HERO[0], HERO[1], HERO[2]), (A_POS[0], A_POS[1], A_R)]:
    R = q[2]*1.1+.04; i0, i1, j0, j1 = max(0, int((q[0]-R-X0)*ppu)), min(W_, int((q[0]+R-X0)*ppu)+1), max(0, int((q[1]-R-Z0)*ppu)), min(H_, int((q[1]+R-Z0)*ppu)+1); sl = (slice(j0, j1), slice(i0, i1)); fogm[sl] = np.minimum(fogm[sl], band(np.hypot(gx[sl]-q[0], gz[sl]-q[1]), q[2]*1.10))
im = im_glow; im.pixels.foreach_set(np.concatenate([glow*np.clip(np.minimum(np.arange(H_), np.arange(H_)[::-1])/150., 0, 1)[:, None, None], fogm[..., None]], -1).astype(np.float32).ravel()); im.pack()
m_glass, nt = newmat("WN_glass"); gp = node(nt, "ShaderNodeNewGeometry"); P = E(nt, gp.outputs["Position"]); x, y, z = xyz(nt, P)
gt = node(nt, "ShaderNodeTexImage", {0: vec(nt, (x-X0)/(X1-X0), (z-Z0)/zspan)}, image=im, extension="EXTEND"); im.alpha_mode = "CHANNEL_PACKED"; gl = out(gt); fm = out(gt, 1); gdx, gdz = x-HC[0], z-(HC[1]-.25); gdi = (gdx*gdx+gdz*gdz).sqrt(); tg = tval(nt); flood = keyed(nt, "flood", [(84, .0), (100, .35), (124, 1.)])*((gdi-1.2).max(.5)**-1.6); clean = (tg-(CLEAN[0]-2+(gdi-1.6)*CLEAN[1])).step(0, 7); gl = vm(nt, "SCALE", gl, 1-clean); cdist = out(node(nt, "ShaderNodeCameraData"), 1); away = cdist.step(4., 15.)        # the light on the glass leaves with the drops
def noise(sc, det=3., v=P, dist=0., k=0): return out(node(nt, "ShaderNodeTexNoise", {"Vector": v, "Scale": sc, "Detail": det, "Distortion": dist}), k)
big = noise(.35, 2.); streak = noise(1., 4., vec(nt, x*3.2, 0., z*.45)); fogn = (streak*.7+noise(.9, 4.)*.5).step(.30, .80)*.7+.3; fogn = fogn*fm*(1-clean)*(1-away*.85)
bok = 0
for sc, w, r0 in ((.55, 1., .30), (.9, .6, .26)):
    vo = node(nt, "ShaderNodeTexVoronoi", {"Vector": P, "Scale": sc, "Randomness": 1.}, voronoi_dimensions="3D"); dd = out(vo, 0).step(r0-.10, r0+.14, 1., 0.); cr, cg, cb = xyz(nt, vo.outputs["Color"]); bok = bok+dd*cr.step(.62, .95)*w
base = mixc(nt, big.step(.3, .7), (.0010, .0042, .0070, 1), (.0032, .0135, .0200, 1)); bokc = mixc(nt, noise(.6, 0.).step(.42, .58), (.10, .42, .52, 1), (.75, .34, .10, 1))
em = vm(nt, "ADD", vm(nt, "ADD", vm(nt, "SCALE", base, .30+fogn*.75+away*.25), vm(nt, "SCALE", bokc, bok*.05*(.4+fogn))), vm(nt, "ADD", vm(nt, "SCALE", gl, .45+fogn*.75), vm(nt, "SCALE", tuple(GOLD), flood*.06*(1-away))))
e = node(nt, "ShaderNodeEmission", {0: em, 1: 1.}); bump = node(nt, "ShaderNodeBump", {"Height": noise(38., 2.), "Strength": .10, "Distance": .01})
g1 = node(nt, "ShaderNodeBsdfAnisotropic", {"Color": vec(nt, 1-away*.72, 1-away*.72, 1-away*.72), "Roughness": .045+fogn*.17, "Normal": bump.outputs[0]}); df = node(nt, "ShaderNodeBsdfDiffuse", {"Color": (.05, .06, .065, 1)})
a1 = node(nt, "ShaderNodeAddShader"); nt.links.new(e.outputs[0], a1.inputs[0]); nt.links.new(df.outputs[0], a1.inputs[1]); mx = node(nt, "ShaderNodeMixShader", {0: out(node(nt, "ShaderNodeFresnel", {"IOR": 1.5}))}); nt.links.new(a1.outputs[0], mx.inputs[1]); nt.links.new(g1.outputs[0], mx.inputs[2])
o = node(nt, "ShaderNodeOutputMaterial"); nt.links.new(mx.outputs[0], o.inputs[0]); m_glass.cycles.emission_sampling = "NONE"
me = bpy.data.meshes.new("WN_glass"); me.from_pydata([(-60, 0, -60), (60, 0, -60), (60, 0, 120), (-60, 0, 120)], [], [(0, 1, 2, 3)]); obj("WN_glass", me, m_glass)

# =============================================================== light: a cold window behind us, storm all around
w = bpy.data.worlds.new("WN_world"); S.world = w; nt = w.node_tree; nt.nodes.clear(); Dv = E(nt, node(nt, "ShaderNodeTexCoord").outputs["Generated"]); x, y, z = xyz(nt, Dv)
def pane(cx, cz, wx, wz, soft=.015):
    q = (y*-1).max(.02); a, b = x/q-cx, z/q-cz; bx = lambda v, h: (1-v.abs().step(h-soft, h+soft)); return bx(a, wx)*bx(b, wz)*(y*-1).gt(.05)
win = panes(x, y, z)
sky = mixc(nt, z.step(-.5, .9), (.0016, .0045, .0075, 1), (.0045, .017, .028, 1)); clouds = out(node(nt, "ShaderNodeTexNoise", {"Vector": Dv, "Scale": 2.2, "Detail": 5.})).step(.45, .8)
c = vm(nt, "ADD", vm(nt, "SCALE", sky, .6+clouds*1.6), vm(nt, "SCALE", (.62, .85, 1.), win*0.)); bg = node(nt, "ShaderNodeBackground", {0: c, 1: 1.}); o = node(nt, "ShaderNodeOutputWorld"); nt.links.new(bg.outputs[0], o.inputs[0])
def lamp(name, col, power, keys=None, loc=None, size=.3):
    l = bpy.data.lights.new(name, "POINT"); l.energy = power; l.color = tuple(col); l.shadow_soft_size = size; o = bpy.data.objects.new(name, l); COL.objects.link(o); o.visible_camera = o.visible_glossy = False
    if loc: o.location = loc
    for f, p in keys or []: o.location = p; o.keyframe_insert("location", frame=f)
    if keys: set_interp(o, "LINEAR")
    return o
lamp("WN_lH", GOLD, 60, [(f, (h_c(t)[0], h_c(t)[1]*1.1, h_c(t)[2])) for f, t in FR], size=.8)
lamp("WN_lM", GOLD, 18, [(f, ((b_pos(t) if t < TC else m_pos(t))[0], -.4, (b_pos(t) if t < TC else m_pos(t))[1])) for f, t in FR if t < 62])
for o in S.objects:
    if o.type == "MESH" and o.name != "WN_glass": o.visible_shadow = False
bpy.ops.file.pack_all() if "pack" in argv() else None
for i in bpy.data.images:
    if i.source == "FILE" and not i.packed_file: i.pack()
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=False); print("INFO saved", OUT, "%.0f MB, %.0fs" % (os.path.getsize(OUT)/2**20, _t.time()-T00), flush=True)
