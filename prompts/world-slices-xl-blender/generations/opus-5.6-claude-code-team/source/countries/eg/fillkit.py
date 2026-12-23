"""Materials and building parts shared by Egypt's fill parts."""
from common import *
from mkit import *
from stagekit import glow, pools, lamp
from village import m_mud, m_winglow
import people as pp
I = np.eye(4)
MUA, MUB, MUC, ROOF, LIM, DARK, SBL, SGR, SWO, DSH, STR, CRE, WIN, LIW, BRI, CNC, SST, GRN, LBL, PIT, CAN, CBL, CWH, CBK, CYE, ASP, WLN, CRG, CRW, CRB, WTR, WHI, MET, THA, RUG, LMP, GLB, CHK, SND, PAP, GLD, BLB, WBL = range(43)
def fillmats():
    fl = lambda n, c, r=.7, **k: flat("eg_" + n, c, r, **k)
    m = [m_mud("mud_a", (.38, .27, .165), (.46, .335, .21), (.25, .165, .095)), m_mud("mud_b", (.45, .34, .22), (.54, .43, .30), (.30, .20, .12)), m_mud("mud_c", (.33, .22, .13), (.41, .29, .18), (.22, .14, .08)), m_mud("roof", (.30, .215, .135), (.38, .28, .18), (.24, .17, .10)), m_mud("lime", (.60, .53, .42), (.68, .61, .50), (.42, .33, .22)), fl("dark", (.012, .010, .009), .9), fl("shut_blue", (.055, .16, .25)), fl("shut_green", (.06, .16, .10)), fl("shut_wood", (.17, .10, .055), .75), fl("dish", (.55, .54, .51), .5), fl("straw", (.42, .31, .13), .95), fl("cloth_red", (.38, .05, .04), .9), m_winglow(), m_mud("limewhite", (.70, .66, .57), (.76, .72, .63), (.5, .42, .31))]
    def brick(n, a, b_, mo, w, h, sc=1.):
        g = mat("eg_" + n); u = g.uv(); br = g.n("ShaderNodeTexBrick"); g.put(br.inputs["Vector"], u); br.inputs["Scale"].default_value = sc; br.inputs["Brick Width"].default_value = w; br.inputs["Row Height"].default_value = h; br.inputs["Mortar Size"].default_value = .012; br.inputs["Color1"].default_value = (*a, 1); br.inputs["Color2"].default_value = (*b_, 1); br.inputs["Mortar"].default_value = (*mo, 1); p = g.pos(); q = g.noise(p, .9, 6, .62); c = S(g, br.outputs[0]); c = g.mix(c, (.40, .30, .20), q.ss(.5, .75) * .55); return g.out(g.bsdf(c, .93, g.bump(q * .5 - S(g, br.outputs[1]) * .5, .03, .8)))
    m.append(brick("redbrick", (.34, .135, .070), (.42, .19, .10), (.36, .31, .26), .25, .085)); g = mat("eg_rawconcrete"); p = g.pos(); n = g.noise(p, .8, 6, .62); s = g.noise(p * (1., 1., .1), 1.6, 5, .6); c = g.mix((.42, .39, .34), (.30, .275, .24), (n * .5 + s * .6).ss(.4, .7)); m.append(g.out(g.bsdf(c, .92, g.bump(n, .03, .6))))
    # sandstone with sunk relief, taken from the tomb's painted walls as a height map
    g = mat("eg_reliefstone"); p = g.pos(); u = g.uv(); t = g.tex("sandstone_cracks", p, 5.1, box=True); im = g.img("countries/eg/assets/tomb_left.jpg", u * (.115, .145, 1.), ext="MIRROR"); lu = g.hsv(im, .5, 0., 1.); lum = g.sep(lu)[0] if not isinstance(lu, tuple) else lu; n = g.noise(p, .55, 6, .62); crs = ((u.y / 1.05).frac() - .5).abs().gt(.488).max((((u.x / 2.1) + g.math("FLOOR", u.y / 1.05) * .5).frac() - .5).abs().gt(.494)); c = g.mix((.50, .37, .225), (.60, .465, .30), n); c = g.mix(c, g.hsv(t["col"], .5, .4, 2.2), .5, "MULTIPLY"); c = g.mix(c, im, .10); c = g.mix(c, (.26, .185, .11), crs * .7); wear = n.ss(.62, .48); m.append(g.out(g.bsdf(c, .92, g.bump(lum * wear * 1.2 - crs * .6 + n * .4, .07, .9, g.nmap(t["nor"], 1.)))))
    g = mat("eg_granite_rose"); p = g.pos(); n = g.noise(p, 22., 4, .7); w = g.noise(p, .9, 6, .65); c = g.mix((.30, .185, .135), (.47, .335, .265), n.ss(.4, .62)); c = g.mix(c, (.12, .10, .09), g.noise(p, 46., 2, .6).ss(.54, .64) * .8); c = g.mix(c, (.52, .41, .27), w.ss(.50, .68) * .6); c = g.mix(c, g.hsv(c, .5, 1., .5), g.noise(p * (1., 1., .2), 1.6, 5, .6).ss(.55, .70) * .7); m.append(g.out(g.bsdf(c, .62, g.bump(n * .3 + w, .05, .7))))
    g = mat("eg_limeblocks"); p = g.pos(); u = g.uv(); t = g.tex("worn_rock_natural_01", p, 4., box=True); row = g.math("FLOOR", u.y / .85); w = g.white(g.xyz(g.math("FLOOR", u.x / 1.5 + row * .37), row, 1.)); j = ((u.y / .85).frac() - .5).abs().gt(.475).max(((u.x / 1.5 + row * .37).frac() - .5).abs().gt(.485)); n = g.noise(p, .7, 6, .62); c = g.mix((.46, .355, .235), (.60, .49, .345), w * .6 + n * .4); c = g.mix(c, g.hsv(t["col"], .5, .4, 2.2), .55, "MULTIPLY"); c = g.mix(c, (.20, .145, .09), j * .75); m.append(g.out(g.bsdf(c, .95, g.bump(w * .5 + n * .6 - j, .10, .9, g.nmap(t["nor"], 1.2)))))
    g = mat("eg_diglayers"); p = g.pos(); n = g.noise(p, .8, 5, .6); s = g.noise(p * (.05, .05, 2.2), 1.6, 4, .7); c = g.ramp(s * .8 + n * .2, [(.34, (.20, .135, .08)), (.45, (.40, .285, .17)), (.52, (.13, .095, .065)), (.58, (.48, .36, .22)), (.70, (.34, .225, .13))]); m.append(g.out(g.bsdf(c, .97, g.bump(g.noise(p, 3., 6, .65), .06, .9))))
    m += [fl("canvas", (.66, .60, .47), .9), fl("cloth_blue", (.05, .14, .34), .9), fl("cloth_white", (.70, .67, .60), .9), fl("goathair", (.045, .035, .028), .95), fl("cloth_yellow", (.62, .40, .08), .9)]
    g = mat("eg_asphalt"); p = g.pos(); t = g.tex("asphalt_02", p, 3.2); u = g.uv(); dash = u.x.abs().lt(.018) * (u.y / 7.).frac().lt(.45); ed = (u.x.abs() - .92).abs().lt(.016); c = g.mix(g.hsv(t["col"], .5, .7, .9), (.44, .33, .21), (g.noise(p, .35, 6, .62) + u.x.abs().ss(.6, 1.05) * .35).ss(.55, .78)); c = g.mix(c, (.62, .58, .48), (dash + ed).min(1.) * .7); m.append(g.out(g.bsdf(c, .85, g.nmap(t["nor"], .8))))
    m.append(fl("whiteline", (.66, .63, .55)))
    def leafy(n, a, b_, sc):
        g = mat("eg_" + n); p = g.pos(); q = g.noise(p, sc, 6, .7); w = g.noise(p, .22, 3, .5); c = g.mix(a, b_, (q * .7 + g.attr("rnd") * .3).ss(.3, .7)); c = g.hsv(c, .5, 1., g.map(w, .3, .7, .75, 1.25)); return g.out(g.bsdf(c, .85, g.bump(q, .12, .9)))
    m += [leafy("fieldgreen", (.050, .095, .016), (.145, .225, .040), 3.5), leafy("fieldwheat", (.26, .19, .07), (.44, .335, .135), 6.), leafy("fieldcabbage", (.085, .15, .055), (.24, .33, .13), 5.)]
    g = mat("eg_canalwater"); p = g.pos(); f = g.n("ShaderNodeValue"); drive(f.outputs[0], "default_value", "frame*0.02094395"); T_ = S(g, f.outputs[0]); a = g.noise(p + g.xyz(T_.sin() * 2., 0, T_ * .3), 1.4, 3, .5); nor = g.bump(a, .02, .5); m.append(g.out(g.bsdf((.045, .060, .032), .06, nor, IOR=1.33)))
    m += [fl("paintwhite", (.70, .69, .66), .4), fl("metal", (.30, .29, .27), .45, Metallic=.6), fl("palmthatch", (.33, .25, .13), .95), fl("rug", (.34, .06, .04), .95), glow("eg_sodium", (1., .56, .18), .3, 70.), fl("glassblue", (.02, .035, .05), .06), None, fl("sandheap", (.52, .385, .235), .97), leafy("papyrus", (.05, .085, .02), (.16, .22, .05), 5.), fl("goldpaint", (.75, .48, .14), .35, Metallic=.8), glow("eg_bulbs", (1., .72, .38), .6, 40.)]
    g = mat("eg_chalk_w"); p = g.pos(); n = g.noise(p, .5, 6, .6); s = g.noise(p * (.1, .1, 1.), 2., 4, .6); s2 = g.noise(p * (.05, .05, 1.), .8, 3, .5); c = g.mix((.52, .455, .345), (.40, .31, .195), (s * .8 + n * .4).ss(.42, .62)); c = g.mix(c, (.27, .19, .11), s2.ss(.46, .60) * .8); c = g.mix(c, g.hsv(c, .5, 1.05, .52), g.noise(p, 1.9, 6, .7).ss(.54, .66) * .7); c = g.mix(c, (.44, .335, .215), (g.nrm().z - .35).ss(0., .5) * g.noise(p, .35, 5, .6).ss(.36, .56) * .9); m[CHK] = g.out(g.bsdf(c, .95, g.bump(n * .6 + s + s2 * .5, .16, 1.)))
    # single big blocks (wblock): the same limestone without printed joints; tone per block, dark streaks, pits
    g = mat("eg_weatherblock"); p = g.pos(); t = g.tex("worn_rock_natural_01", p, 4., box=True); w = g.attr("rnd"); n = g.noise(p, .7, 6, .62); c = g.mix((.44, .34, .225), (.61, .50, .355), w * .6 + n * .4); c = g.mix(c, g.hsv(t["col"], .5, .4, 2.2), .55, "MULTIPLY"); c = g.mix(c, (.27, .195, .12), g.noise(p * (1., 1., .22), 1.3, 5, .62).ss(.56, .74) * .55); pit = g.noise(p, 7., 4, .7).ss(.60, .72); c = g.mix(c, (.20, .145, .09), pit * .45); m.append(g.out(g.bsdf(c, .95, g.bump(n * .6 - pit * .35, .08, .9, g.nmap(t["nor"], 1.2))))); return m
def hz(x, y): return float(L.wide(x, y))
def battered(b, w, d, z0, z1, off, M, mat, n=2, seg=2, uvs=1.):
    """block with sloping sides: footprint w x d at the foot, smaller by off per side at the top"""
    t = np.linspace(0, 1, n); h = z1 - z0
    for k in range(4):
        A, B_ = (w / 2, d / 2) if k % 2 == 0 else (d / 2, w / 2); s = np.linspace(-1, 1, seg); P = np.stack([np.stack([s * (A - off * u), np.full(seg, -(B_ - off * u)), np.full(seg, z0 + h * u)], 1) for u in t]); b.grid(P, mat, np.stack(np.broadcast_arrays(s[None] * A + k * 7.3, (t * h)[:, None]), -1) / uvs, M=M @ rotz(k * math.pi / 2), smooth=False, flip=True)
    v = np.array([(-w / 2 + off, -d / 2 + off, z1), (w / 2 - off, -d / 2 + off, z1), (w / 2 - off, d / 2 - off, z1), (-w / 2 + off, d / 2 - off, z1)]); b.add(v, quads=[[0, 1, 2, 3]], mat=mat, uv=v[:, :2] / uvs, M=M)
def lump(b, rng, c, r, mat, flat_=.7, k_=.32, res=(11, 7)):
    u, v = np.meshgrid(np.linspace(0, 2 * np.pi, res[0]), np.linspace(.0, np.pi, res[1]), indexing="ij"); s = rng.integers(0, 999); k = 1 + k_ * fbm(np.cos(u) * np.sin(v) * 1.4 + s, np.sin(u) * np.sin(v) * 1.4 + np.cos(v), 3, 5); X = np.stack([k * np.cos(u) * np.sin(v), k * np.sin(u) * np.sin(v), k * np.cos(v) * flat_], -1) * r; X[-1] = X[0]; b.grid(X + np.array(c), mat, X[..., :2], flip=False, smooth=True)
def heap(b, rng, x, y, r, h, mat, z=None):
    """spoil heap lying on the ground"""
    q, a = np.linspace(0, 1, 7), np.linspace(0, 2 * np.pi, 17); s = rng.random() * 99; R_ = r * (1 + .25 * fbm(np.cos(a) * 1.3 + s, np.sin(a) * 1.3, 3, 9)); R_[-1] = R_[0]; X, Y = x + q[:, None] * R_ * np.cos(a), y + q[:, None] * R_ * np.sin(a); Z = L.wide(X, Y) - .15 + h * np.cos(q[:, None] * np.pi / 2) ** 1.3 * (1 + .2 * fbm(X / 2 + s, Y / 2, 3, 3)); b.grid(np.stack([X, Y, Z], -1), mat, np.stack([X, Y], -1), flip=False)
def awn(b, M, w, d, h, mat, sag=.35, n=5):
    """cloth on four poles"""
    u, v = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n), indexing="ij"); z = h - sag * (1 - u ** 2) * (1 - v ** 2) - .12 * (v + 1); b.grid(np.stack([u * w / 2, v * d / 2, z], -1), mat, M=M, flip=False); [b.cyl((sx * w / 2, sy * d / 2, -.3), (sx * w / 2, sy * d / 2, h - .12 * (sy + 1)), .05, .04, 5, SWO, M=M) for sx in (-1, 1) for sy in (-1, 1)]
def statue(name, mt, coll):
    z = np.load(L.H + "/assets/statues.npz"); return mesh("eg_" + name, z[name + "_v"], z[name + "_t"][:, ::-1], None, None, dict(rnd=np.zeros(len(z[name + "_v"]))), None, [mt], coll=coll)
def on(P, dz=0.): P = np.asarray(P, float); return np.c_[P, L.wide(P[:, 0], P[:, 1]) + dz]
def place(C, name, col, x, y, z=0., a=0., s=1.):
    """one instance of a collection, z metres above the ground"""
    o = bpy.data.objects.new(name, None); o.instance_type = "COLLECTION"; o.instance_collection = col; o.location = (x, y, max(hz(x, y), L.RIV_Z) + z); o.rotation_euler = (0, 0, a); o.scale = (s,) * 3; C["MAIN"].objects.link(o); return o
def inst(C, name, col, p, r, s=1.):
    """one instance laid on the slope"""
    from mathutils import Vector, Matrix
    x, y = p; e = 6.; gx, gy = (hz(x + e, y) - hz(x - e, y)) / (2 * e), (hz(x, y + e) - hz(x, y - e)) / (2 * e); o = bpy.data.objects.new(name, None); o.instance_type = "COLLECTION"; o.instance_collection = col; q = Vector((-gx, -gy, 1)).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4(); o.matrix_world = Matrix.Translation((x, y, (hz(x, y) * 2 + hz(x + e, y) + hz(x - e, y) + hz(x, y + e) + hz(x, y - e)) / 6)) @ q @ Matrix.Rotation(r, 4, "Z") @ Matrix.Scale(s, 4); C["MAIN"].objects.link(o); return o
def clip(P, z=None):
    """part of a line inside the wedge, with its ends exactly on the cut face"""
    P = np.c_[P, np.zeros(len(P)) if z is None else z]; e = edge(P[:, 0], P[:, 1]); k = np.flatnonzero(e > .06); i, j = k[0], k[-1]; Q = [P[i:j + 1]]
    if i > 0: t = (e[i] - .06) / (e[i] - e[i - 1]); Q.insert(0, (P[i] + (P[i - 1] - P[i]) * t)[None])
    if j < len(P) - 1: t = (e[j] - .06) / (e[j] - e[j + 1]); Q.append((P[j] + (P[j + 1] - P[j]) * t)[None])
    return np.concatenate(Q)
def tent(b, M, w=7.8, d=4.6, h=2.35, mat=CBK):
    """black goat-hair tent, open to -y, with a rug"""
    q, t = np.meshgrid(np.linspace(-1, 1, 15), np.linspace(-1, 1, 11), indexing="ij"); zz = h * (1 - .75 * np.abs(t) ** 1.25) - .28 * np.sin((q + 1) * np.pi * 1.5) ** 2 - .55 * np.abs(q) ** 4; b.grid(np.stack([q * w / 2, t * d / 2 + .4, np.maximum(zz, .1)], -1), mat, M=M); boxes(b, [(0, .2, .06)], (w * .8, d * .74, .06), RUG, M); [b.cyl((q_, -d * .47, -.2), (q_, -d * .47, 1.3), .035, .03, 6, SWO, M=M) for q_ in (-w * .44, 0, w * .44)]

def wblock(b, c, d, mat, M=None, rnd=.5, r=.17, amp=.05, seed=0., rz=0., st=.34, low=True):
    """one weathered stone block: rounded edges, worn faces, real relief. centre c, size d"""
    mat = WBL if mat == LBL else mat; d = np.asarray(d, float) / 2; r = min(r, d.min() * .6); ca, sa = math.cos(rz), math.sin(rz)
    def ax(h): k = max(3 if st < .4 else 2, int(h * 2 / st)); return np.r_[-h, -h + r * .3, np.linspace(-h + r, h - r, k), h - r * .3, h]
    for i, sg in ((0, 1), (0, -1), (1, 1), (1, -1), (2, 1), (2, -1))[:6 if low else 5]:
        j, k = [(1, 2), (2, 0), (0, 1)][i]; u, v = np.meshgrid(ax(d[j]), ax(d[k]), indexing="ij"); p = np.zeros((*u.shape, 3)); p[..., i] = sg * d[i]; p[..., j] = u; p[..., k] = v
        q = np.clip(p, -(d - r), d - r); e = p - q; e /= np.maximum(np.linalg.norm(e, axis=-1, keepdims=True), 1e-9); f = p[..., 0] * .83 + p[..., 2] * .41 + seed, p[..., 1] * .83 - p[..., 2] * .57 + seed * 1.7
        w = fbm(f[0] / .9, f[1] / .9, 4, 61); p = q + e * (r + amp * (w * 1.2 - .5) - amp * 2.4 * ss(.25, .6, fbm(f[0] / .5 + 9, f[1] / 1.4, 3, 67)))[..., None]
        b.grid(np.stack([p[..., 0] * ca - p[..., 1] * sa + c[0], p[..., 0] * sa + p[..., 1] * ca + c[1], p[..., 2] + c[2]], -1), mat, np.stack([u, v], -1) + seed * 3.1, M=M, rnd=rnd, flip=sg < 0)
