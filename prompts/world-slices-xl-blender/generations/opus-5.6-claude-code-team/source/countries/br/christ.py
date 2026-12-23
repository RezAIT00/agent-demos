"""Christ the Redeemer, sculpted as a signed distance field from the real dimensions: 30 m tall, 28 m across the arms, 8 m pedestal.
Statue faces +Y, base at z=0. Writes countries/br/src/christ.blend. ... -- [voxel size]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); RT = os.path.dirname(os.path.dirname(HERE))
sys.path[:0] = [HERE, os.path.join(RT, "shared"), os.path.join(RT, "lib")]
import numpy as np, bpy, openvdb as vdb
import wscommon as ws, a3lib as A
from wedge import fbm
h = float(sys.argv[-1]) if sys.argv[-1].replace(".", "").isdigit() else .085
ws.fresh()
xs = np.arange(-15, 15 + h, h, np.float32); ys = np.arange(-4.6, 4.6 + h, h, np.float32); zs = np.arange(-.6, 30.8, h, np.float32)
X, Y, Z = np.meshgrid(xs, ys, zs, indexing="ij")
AX = np.abs(X)
I = lambda z, a, b: np.interp(z, a, b).astype(np.float32)
def smin(a, b, k):
    t = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * t - k * t * (1 - t)
def ell(c, r):
    p = np.sqrt(((X - c[0]) / r[0])**2 + ((Y - c[1]) / r[1])**2 + ((Z - c[2]) / r[2])**2); return (p - 1) * min(r)
def cap(a, b, ra, rb):
    a, b = np.array(a, np.float32), np.array(b, np.float32); d = b - a
    t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1] + (Z - a[2]) * d[2]) / (d @ d), 0, 1)
    return np.sqrt((X - a[0] - t * d[0])**2 + (Y - a[1] - t * d[1])**2 + (Z - a[2] - t * d[2])**2) - (ra + (rb - ra) * t)
tri = lambda p: 2 * np.abs(p - np.floor(p + .5))                               # triangle wave 0..1
# --- body: flared tunic, long pleats
K = [-1, 0, 1.2, 4, 9, 14, 17, 20, 22.4, 23.8, 24.8, 25.6]
a = I(Z, K, [3.75, 3.70, 3.45, 3.10, 2.85, 2.72, 2.72, 3.0, 3.35, 2.75, 1.35, .95]); b = I(Z, K, [2.95, 2.9, 2.7, 2.4, 2.1, 1.9, 1.85, 1.95, 1.75, 1.45, 1.05, .9])
th = np.arctan2(Y / b, X / a)
pl = I(Z, [0, 6, 14, 18, 21, 23], [.30, .27, .20, .13, .06, 0])
sway = .22 * np.sin(Z * .21 + 1.3) + .012 * Z
f1 = tri(th * 2.55 + sway + .14 * np.sin(th * 3 + Z * .12)); f2 = tri(th * 5.6 - sway * 1.6 + .3 * np.sin(Z * .16))
rad = np.sqrt((X / a)**2 + (Y / b)**2) + 1e-6
body = (rad - 1) * np.minimum(a, b) * .92 + pl * (f1**1.4 * .85 + f2 * .35 * I(Z, [0, 12, 20], [1, .7, .2])) * np.clip(rad, 0, 1.3) - pl * .45
# --- mantle: from the left shoulder across the chest to the right hip, and hanging at the left side
ln = (Z - 14.6) - (X - (-2.6)) * 1.28                                          # diagonal hem
mant = (rad - 1) * np.minimum(a, b) * .92 - .34 + .16 * tri(ln * .42 + .25 * np.sin(X * .8)) + .10 * tri(ln * .95 + th)
region = np.maximum(-(ln), Z - 23.6)                                           # everything above the hem line
hem2 = (Z - 5.2) + .55 * (X + 2.6)
mant = np.maximum(mant, np.minimum(np.maximum(ln * -.62, 0) * 1.0 + 0, 9))
body = smin(body, mant, .16)
lowm = np.maximum((rad - 1) * np.minimum(a, b) * .92 - .26 * I(Z, [5, 12, 16.5], [1, 1, -.6]) + .14 * tri(th * 3.6 + Z * .07), np.maximum((Z - 16.4), 5.6 - Z + 1.1 * np.sin(th * 1.0) - X * .5))
body = smin(body, lowm, .12)
body = np.maximum(body, Z - 25.0)
# --- arms: one long sleeve each side, hanging deep under the arm, thin at the hem
t = np.clip((AX - 1.6) / 10.1, 0, 1)
top = I(AX, [0, 2, 3.4, 6, 9, 11.8], [24.1, 24.15, 24.02, 23.86, 23.70, 23.55]); bot = I(AX, [0, 2.2, 3.4, 5, 7, 9, 10.6, 11.8], [18.2, 17.6, 18.1, 19.0, 19.75, 20.15, 20.45, 21.0])
bot = bot + .30 * tri(AX * .62 + .2) * np.clip((AX - 3) / 3, 0, 1)
mid = top - .95; zc = np.clip(Z, bot + .3, top - .55)
wid = I((Z - bot) / (top - bot), [-1, 0, .35, .75, 1, 2], [.30, .30, .50, .82, .62, .5]) * I(AX, [0, 4, 12], [1.35, 1.1, .82])
fold = tri((Z - 23.4) * .52 + AX * .30 + .25 * np.sin(AX * .9)) * I((Z - bot) / (top - bot), [0, .5, .9, 1.1], [.32, .26, .05, 0]) + .10 * tri(AX * 1.15 + (Z - 23) * .5)
sl = np.maximum(np.maximum(np.abs(Y - .12) - wid + fold, np.maximum(Z - top, bot - Z) + .12), AX - 11.75) - .10
arm = cap((0, .1, 22.95), (12.6, .25, 22.35), .95, .46) if False else np.sqrt((Y - .18)**2 + ((Z - I(AX, [0, 12.6], [22.95, 22.75])) * .92)**2) - I(AX, [0, 3, 8, 11.5, 12.6], [1.0, .92, .70, .50, .42])
arm = np.maximum(arm, AX - 12.5)
sl = smin(sl, arm, .25)
d = smin(body, sl, .75)
# --- hands: open, palm forward, fingers together, thumb up
def boxd(c, r, rr):
    q = [np.abs(AX - c[0]) - r[0] + rr, np.abs(Y - c[1]) - r[1] + rr, np.abs(Z - c[2]) - r[2] + rr]
    return np.sqrt(sum(np.maximum(v, 0)**2 for v in q)) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - rr
hand = boxd((12.95, .28, 22.72), (.62, .20, .50), .18)
for i, (dz, L) in enumerate([(.34, 1.28), (.11, 1.42), (-.12, 1.36), (-.34, 1.10)]):
    zz = 22.72 + dz - (AX - 13.4) * .05
    fing = np.maximum(np.sqrt((Y - .30 - (AX - 13.4) * .06)**2 + (Z - zz)**2) - .135, np.maximum(12.9 - AX, AX - 12.95 - L))
    hand = smin(hand, fing, .06)
hand = smin(hand, np.sqrt((Y - .36)**2 + (Z - 23.14 - (AX - 12.7) * .55)**2) + np.maximum(np.abs(AX - 13.0) - .42, 0) - .15, .10)
d = np.minimum(d, hand)
d = np.maximum(d, -Z - .3)
d += .035 * fbm((X[:, :, 0] * 2)[..., None] + 0 * Z[:1, :1, :1], (Y[:, :, 0] * 2)[..., None], 2, 5)
def mesh(d, h, o):
    g = vdb.FloatGrid(3.0); g.copyFromArray(np.clip(d / h, -3, 3).astype(np.float32)); v, t3, q4 = g.convertToPolygons(isovalue=0.0, adaptivity=0.012)
    print("mesh", len(v), len(t3), len(q4), flush=True); return np.asarray(v, np.float32) * h + o, np.asarray(t3), np.asarray(q4)
PARTS = [mesh(d, h, [xs[0], ys[0], zs[0]])]
# --- neck and head, bowed a little, long parted hair, short beard. Art deco: broad planes, few details
hh = .040
hx = np.arange(-2.2, 2.2, hh, np.float32); hy = np.arange(-2.4, 2.9, hh, np.float32); hz = np.arange(23.2, 30.6, hh, np.float32)
X, Y, Z = np.meshgrid(hx, hy, hz, indexing="ij")
WX, WY, WZ = X, Y, Z
c = np.array([0, .42, 27.55]); an = np.radians(9)
Y, Z = (WY - c[1]) * np.cos(an) - (WZ - c[2]) * np.sin(an), (WY - c[1]) * np.sin(an) + (WZ - c[2]) * np.cos(an)   # head frame: Y out of the face, Z up
AX = np.abs(X); O = (0, 0, 0)
head = ell((0, .02, .10), (1.02, 1.20, 1.50))
head = smin(head, ell((0, .36, -.72), (.74, .74, .80)), .30)                                      # jaw
for sx in (-1, 1): head = smin(head, ell((sx * .50, .82, -.12), (.30, .26, .34)), .22)            # cheek bones
head = smin(head, cap((-.62, .98, .37), (0, 1.17, .40), .09, .09), .16); head = smin(head, cap((.62, .98, .37), (0, 1.17, .40), .09, .09), .16)   # brow
eye = np.sqrt(((AX - .40) / 1.5)**2 + (Y - 1.24)**2 + ((Z - .17) / .9)**2) - .20
head = -smin(-head, eye, .10)                                                                      # sockets
head = smin(head, np.sqrt(((AX - .40) / 1.35)**2 + (Y - .99)**2 + ((Z - .16) / .85)**2) - .125, .03)   # lids
head = smin(head, cap((0, 1.13, .34), (0, 1.36, -.20), .075, .115), .10)                         # nose
head = smin(head, cap((-.13, 1.22, -.24), (.13, 1.22, -.24), .075, .075), .07)
bst = .035 * tri(X * 2.6 + .25 * np.sin(Z * 2)) + .02 * tri(X * 6 + Z)
beard = smin(ell((0, .74, -1.02), (.56, .48, .56)), ell((0, .92, -1.42), (.30, .24, .46)), .20)
beard = smin(beard, np.maximum(ell((0, .40, -.62), (.92, .62, .70)), -(AX - .52)) if False else cap((-.78, .42, -.30), (-.42, .80, -.98), .13, .20), .22); beard = smin(beard, cap((.78, .42, -.30), (.42, .80, -.98), .13, .20), .22)
for sx in (-1, 1): beard = smin(beard, cap((0, 1.20, -.43), (sx * .34, 1.02, -.66), .085, .06), .07)   # moustache
head = smin(head, beard + bst, .05)
head = smin(head, cap((-.13, 1.19, -.60), (.13, 1.19, -.60), .062, .062), .04)                   # lower lip
hair = ell((0, -.18, .22), (1.24, 1.30, 1.55))
ph = np.arctan2(Y + .1, X)
strand = .055 * tri(ph * 5.5 + .5 * np.sin(Z * 1.5)) + .035 * tri(ph * 12 + Z * .35)
hair = np.maximum(hair, (Y * .95 - .50 - (Z - .62) * .75 - .10 * np.cos(X * 2.4)))                  # hairline, parted in the middle
Zw = WZ
sl_ = np.sqrt(((AX - 1.00) / .92)**2 + ((WY - .22) / 1.20)**2) - I(Zw, [24.0, 24.8, 26.2, 27.6, 28.6, 29], [.34, .46, .44, .34, .16, .0]); sl_ = np.maximum(sl_, np.maximum(24.1 - Zw, Zw - 28.7))
bk = np.maximum(np.sqrt((X / 1.24)**2 + ((WY + .60) / .95)**2) - I(Zw, [23.8, 25, 27, 29], [.72, .88, .84, .4]), np.maximum(23.9 - Zw, Zw - 28.6)) * .9
head = smin(head, smin(smin(hair, sl_, .30), bk, .25) + strand, .05)
X, Y, Z = WX, WY, WZ
head = smin(head, cap((0, 0, 23.4), (0, .34, 26.7), 1.0, .80), .25)
head = np.maximum(head, 23.45 - Z)
PARTS.append(mesh(head, hh, [hx[0], hy[0], hz[0]]))
m, n = A.material("br_soapstone")
co = n("TexCoord").outputs["Object"]
nz = n("SeparateXYZ", Vector=n("TexCoord").outputs["Normal"]).outputs[2]
tes = n("TexVoronoi", Vector=co, Scale=5.5)
big = n.noise(co, .32, 6, .62)
c_ = n.ramp(big, [(.32, (.40, .395, .355)), (.5, (.54, .53, .48)), (.68, (.63, .62, .57))])
c_ = n.mix(.16, c_, tes.outputs[1], "OVERLAY")
st = n.noise(n("Mapping", Vector=co, Scale=(1.5, 1.5, .10)).outputs[0], 1.0, 6, .7)
c_ = n.mix(n.rng(st, .52, .74, 0, .62), c_, (.165, .165, .150))
c_ = n.mix(n.m("MULTIPLY", n.rng(nz, .25, .95), n.rng(n.noise(co, 1.3, 5, .7), .35, .65, .2, .8)), c_, (.17, .175, .155))
ao = n("AmbientOcclusion", {"samples": 4, "only_local": True}, Distance=.8)
c_ = n.mix(n.rng(ao.outputs[1], .35, .85, .55, 0), c_, (.10, .10, .09))
pan = n("TexBrick", Vector=n("Mapping", Vector=n("CombineXYZ", X=n("SeparateXYZ", Vector=co).outputs[0], Y=n("SeparateXYZ", Vector=co).outputs[2], Z=0.0).outputs[0]).outputs[0], Scale=.22, Mortar_Size=.004)
hgt = n.m("ADD", n.m("MULTIPLY", tes.outputs[0], .10), n.m("ADD", n.m("MULTIPLY", n.noise(co, 3.0, 5).outputs[0], .22), n.m("MULTIPLY", pan.outputs[1], -.10)))
A.out(n, n("BsdfPrincipled", Base_Color=c_, Roughness=.62, Normal=n("Bump", Strength=.55, Distance=.14, Height=hgt).outputs[0]))
acc = A.Acc()
for v, t3, q4 in PARTS:
    acc.add(v, q4[:, ::-1])
    if len(t3): acc.f.append((t3[:, ::-1].astype(np.int64) + acc.n - len(v), 0, True))
col = bpy.data.collections.new("BR_CHRIST"); bpy.context.scene.collection.children.link(col)
ob = acc.build("br_christ", [m], col)
me = ob.data; me.update()
if np.mean([p.normal.z * (p.center.z - 15) for p in list(me.polygons)[::997]]) < 0: me.flip_normals()
print("tris", acc.tris())
ws.save("countries/br/src/christ.blend")
sc = bpy.context.scene; ws.gpu(sc, 48, (900, 900)); ws.look(sc, az=285, el=16, clouds=False)
bpy.data.objects["WS_SUN"].rotation_quaternion = __import__("mathutils").Vector((-.55, .75, .36)).to_track_quat("Z", "Y")
for i, (p, l, ln_) in enumerate([((-12, 62, 6), (0, 0, 15), 60), ((-9, 26, 24), (0, 0, 24.5), 50), ((30, -50, 20), (0, 0, 15), 55)]):
    sc.camera = ws.camera("c", p, l, ln_); sc.render.filepath = os.path.join(HERE, "stills", f"christ{i}.png"); bpy.ops.render.render(write_still=True)
