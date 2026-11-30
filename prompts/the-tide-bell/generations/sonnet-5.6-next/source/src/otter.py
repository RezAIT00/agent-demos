"""otter.py - the young sea otter.  A hand-built drawing machine: each pose is a set of key parameters;
every drawing is turned into smooth-blended body shapes (signed-distance blobs), cut into hard-edged
cel-colour shapes (base / shadow / rim) and inked with pressure-varied lines through pycairo at 2x
supersampling.  Faces are built on a head sphere so the design stays on-model from every angle."""
import math
import numpy as np
import cv2
import cairo
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
from core import *

SS = 2


# ------------------------------------------------------------------ palettes
def pal_night():
    return dict(base=C('#5a3a2c'), shade=C('#32202b'), deep=C('#241826'), rim=C('#a5d2d4'), hi=C('#7b5742'),
                pale=C('#e3d0b0'), pale_shade=C('#a3918f'), pale_deep=C('#756a84'), ink=C('#1e1119'),
                nose=C('#1b1218'), earin=C('#a8705f'), eye=C('#150c14'), eye_lo=C('#4a2b2a'),
                whisk=C('#e2ecea'), spec=C('#f4fbff'), tint=(0.0, 0.0, 0.0), tintk=0.0)


def pal_mix(pal, tint, k):
    q = dict(pal)
    for key in ('base', 'shade', 'deep', 'hi', 'pale', 'pale_shade', 'pale_deep', 'earin'):
        q[key] = np.clip(mix(pal[key], np.asarray(tint) * np.mean(pal[key]) * 1.5, k), 0, 1)
    return q


def pal_dawn():
    p = pal_night()
    p.update(base=C('#6a4128'), shade=C('#3d2425'), deep=C('#2c1b26'), rim=C('#ffe0a0'), hi=C('#9a6a40'),
             pale=C('#f6e4c4'), pale_shade=C('#c9a590'), pale_deep=C('#8c6f78'), whisk=C('#fff0cc'), ink=C('#2a1519'))
    return p


# --------------------------------------------------------------------- SDF
def sd_cap(X, Y, p0, p1, r0, r1):
    bax, bay = p1[0] - p0[0], p1[1] - p0[1]
    pax, pay = X - p0[0], Y - p0[1]
    h = np.clip((pax * bax + pay * bay) / (bax * bax + bay * bay + 1e-9), 0, 1)
    dx, dy = pax - bax * h, pay - bay * h
    return np.hypot(dx, dy) - (r0 + (r1 - r0) * h)


def sd_ell(X, Y, c, ang, a, b):
    ca, sa = math.cos(ang), math.sin(ang)
    x = (X - c[0]) * ca + (Y - c[1]) * sa
    y = -(X - c[0]) * sa + (Y - c[1]) * ca
    k = np.hypot(x / a, y / b)
    return (k - 1.0) * min(a, b) * (0.85 + 0.15 * np.minimum(k, 1.0))


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def prim_sdf(X, Y, pr):
    t = pr[0]
    if t == 'cap':
        return sd_cap(X, Y, pr[1], pr[2], pr[3], pr[4])
    if t == 'circ':
        return np.hypot(X - pr[1][0], Y - pr[1][1]) - pr[2]
    if t == 'ell':
        return sd_ell(X, Y, pr[1], pr[2], pr[3], pr[4])
    raise ValueError(t)


def prim_bbox(pr):
    t = pr[0]
    if t == 'cap':
        r = max(pr[3], pr[4])
        xs = [pr[1][0], pr[2][0]]; ys = [pr[1][1], pr[2][1]]
        return min(xs) - r, min(ys) - r, max(xs) + r, max(ys) + r
    if t == 'circ':
        return pr[1][0] - pr[2], pr[1][1] - pr[2], pr[1][0] + pr[2], pr[1][1] + pr[2]
    r = max(pr[3], pr[4])
    return pr[1][0] - r, pr[1][1] - r, pr[1][0] + r, pr[1][1] + r


# -------------------------------------------------------------- draw canvas
class OC:
    """supersampled drawing canvas for one character drawing (coordinates are frame pixels)."""

    def __init__(self, bbox):
        x0, y0, x1, y1 = [int(v) for v in bbox]
        self.x0, self.y0 = x0, y0
        self.w, self.h = max(8, x1 - x0), max(8, y1 - y0)
        self.cv = Cv(self.w * SS, self.h * SS)
        self.ctx = self.cv.ctx
        self.ctx.scale(SS, SS)
        self.ctx.translate(-x0, -y0)

    def result(self):
        rgb, a = self.cv.arr()
        rgb = cv2.resize(rgb, (self.w, self.h), interpolation=cv2.INTER_AREA)
        a = cv2.resize(a, (self.w, self.h), interpolation=cv2.INTER_AREA)
        return rgb, a


def paste(img, rgb, a, x0, y0):
    h, w = a.shape
    X0, Y0 = max(0, x0), max(0, y0)
    X1, Y1 = min(img.shape[1], x0 + w), min(img.shape[0], y0 + h)
    if X1 <= X0 or Y1 <= Y0:
        return img
    r = rgb[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]
    aa = a[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]
    img[Y0:Y1, X0:X1] = r + img[Y0:Y1, X0:X1] * (1 - aa[..., None])
    return img


def contours_of(field, x0, y0, g, up, level=0.0, sigma=2.2, minlen=14, hint=None):
    sigma = sigma * max(1.0, up / 3.0)
    """closed smooth polylines (frame px) of {field<level}. field lives on a coarse grid (spacing g)."""
    F = cv2.resize(field.astype(np.float32), None, fx=up, fy=up, interpolation=cv2.INTER_CUBIC)
    m = (F < level).astype(np.uint8)
    cs, _ = cv2.findContours(m, cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cs:
        if len(c) < minlen:
            continue
        p = c[:, 0, :].astype(np.float64)
        p = smooth_closed(p, sigma)
        p = np.stack([x0 + ((p[:, 0] + 0.5) / up - 0.5) * g, y0 + ((p[:, 1] + 0.5) / up - 0.5) * g], 1)
        out.append(p)
    return out


class Part:
    def __init__(self, prims, R, k, name, pale=None, tone=1.0):
        self.prims, self.R, self.k, self.name = prims, R, k, name
        self.pale = pale or []
        self.tone = tone


def part_fields(part, g_target=2.0, margin=10, noise_off=(0, 0), seed=1):
    bb = np.array([prim_bbox(p) for p in part.prims])
    x0, y0 = bb[:, 0].min() - margin, bb[:, 1].min() - margin
    x1, y1 = bb[:, 2].max() + margin, bb[:, 3].max() + margin
    ext = max(x1 - x0, y1 - y0)
    g = max(g_target, ext / 260.0)
    nx, ny = int((x1 - x0) / g) + 1, int((y1 - y0) / g) + 1
    xs = x0 + np.arange(nx) * g
    ys = y0 + np.arange(ny) * g
    X, Y = np.meshgrid(xs, ys)
    sdf = None
    for pr in part.prims:
        d = prim_sdf(X, Y, pr)
        sdf = d if sdf is None else smin(sdf, d, part.k)
    return dict(x0=x0, y0=y0, g=g, X=X, Y=Y, sdf=sdf, nx=nx, ny=ny)


def shade_scalar(F, R, L3, blur=1.2):
    """pseudo-normal lambert from the SDF dome (so shadows follow the form)."""
    sdf = F['sdf']
    g = F['g']
    d = np.clip(-sdf, 0, R)
    gy, gx = np.gradient(sdf, g)
    gl = np.hypot(gx, gy) + 1e-6
    gx, gy = gx / gl, gy / gl           # outward unit normal xy
    r = R - d
    z = np.sqrt(np.maximum(R * R - r * r, 1e-6))
    k = r / z
    nxy_x, nxy_y = gx * k, gy * k
    nl = np.sqrt(nxy_x ** 2 + nxy_y ** 2 + 1)
    n3 = np.stack([nxy_x / nl, nxy_y / nl, 1.0 / nl], -1)
    lam = n3[..., 0] * L3[0] + n3[..., 1] * L3[1] + n3[..., 2] * L3[2]
    if blur:
        lam = cv2.GaussianBlur(lam.astype(np.float32), (0, 0), blur)
    return lam, gx, gy


def fill_contours(ctx, cs, col, alpha=1.0):
    if not cs:
        return
    ctx.set_source_rgba(col[0], col[1], col[2], alpha)
    for p in cs:
        poly_path(ctx, p, True)
    ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    ctx.fill()
    ctx.set_fill_rule(cairo.FILL_RULE_WINDING)


def clip_contours(ctx, cs):
    for p in cs:
        poly_path(ctx, p, True)
    ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD)
    ctx.clip()
    ctx.set_fill_rule(cairo.FILL_RULE_WINDING)


def outward_sign(cs, F):
    """+1 if the contour's right-hand normal (-ty,tx) points outward."""
    if not cs:
        return 1
    p = max(cs, key=len)
    i = len(p) // 3
    n, _ = normals_closed(p)
    q = p[i] + n[i] * 2.5
    u = (q[0] - F['x0']) / F['g']
    v = (q[1] - F['y0']) / F['g']
    val = map_coordinates(F['sdf'], [[v], [u]], order=1, mode='nearest')[0]
    return 1 if val > 0 else -1


def ink_contour(ctx, p, base_w, col, light2, rs, sign=1, var=0.5, shadow_boost=0.6, alpha=1.0, thick_scale=None):
    n, tg = normals_closed(p)
    n = n * sign
    npts = len(p)
    ns = gaussian_filter1d(rs.randn(npts), max(6, npts / 40), mode='wrap')
    ns = (ns - ns.min()) / (np.ptp(ns) + 1e-6)
    shadow = np.clip(-(n[:, 0] * light2[0] + n[:, 1] * light2[1]), 0, 1)
    w = base_w * (0.62 + var * ns) * (1 + shadow_boost * shadow)
    if thick_scale is not None:
        w = w * thick_scale
    # line sits just inside the silhouette so the cel shape stays exact
    pp = p - n * (w[:, None] * 0.32)
    ink_poly(ctx, pp, w, col, alpha=alpha, closed=True)
    return w


def ink_ticks(ctx, p, n, tg, light2, s, col, rs, count=6, length=0.045, w=1.2, shadow_only=True):
    npts = len(p)
    shadow = np.clip(-(n[:, 0] * light2[0] + n[:, 1] * light2[1]), 0, 1)
    idx = np.arange(npts)
    cand = idx[shadow > 0.35] if shadow_only else idx
    if len(cand) == 0:
        return
    for k in range(count):
        i = int(cand[rs.randint(0, len(cand))])
        L = length * s * rs.uniform(0.7, 1.3)
        ang = rs.uniform(0.35, 0.8)
        d = -n[i] * math.cos(ang) + tg[i] * math.sin(ang) * rs.choice([-1, 1])
        q0 = p[i] - n[i] * 1.5
        q1 = q0 + d * L
        pts = bezier(q0, q0 + d * L * 0.4 + tg[i] * L * 0.15, q0 + d * L * 0.75, q1, 7)
        ink_poly(ctx, pts, w * taper(7, 0.1, 0.9, 0.05) * s / 360.0 + 0.3, col, alpha=0.8)


# ------------------------------------------------------------ pose / FK
def dirv(a):
    r = math.radians(a)
    return np.array([math.cos(r), math.sin(r)])


def rot2(v, a):
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    return np.array([v[0] * c - v[1] * s, v[0] * s + v[1] * c])


DEFAULT = dict(
    x=0.0, y=0.0, s=360.0, flip=0, vsign=1.0, st=1.0, view='side',
    nk=-14.0, sp1=178.0, sp2=176.0, hd=-8.0,
    yaw=70.0, pitch=0.0, roll=0.0, hs=1.0,
    t1=188.0, t2=196.0, t3=184.0,
    fn_u=70.0, fn_l=95.0, ff_u=82.0, ff_l=100.0,
    hn_t=100.0, hn_s=140.0, hn_f=165.0, hf_t=108.0, hf_s=150.0, hf_f=175.0,
    ear_n=0.0, ear_f=0.0, ear_flat=0.0,
    eye=1.0, lx=0.0, ly=0.0, slant=0.0, mouth=0.0, smile=0.2, blushk=0.55,
    wet=0.0, wind=(0.0, 0.0), fore_front=1, light=(-0.55, -0.62), lightz=0.58, rim=(-0.8, -0.35),
    whisk_len=1.0, lw=1.0, arm_len=1.0, sh_up=0.0, leg_len=1.0, whisk_droop=0.0, wcol=None, squint=0.0, brow=0.0,
    mitten_n=0.0, carry=None, rot=0.0, pivot=(0.0, 0.0), drops=(), tuft_seed=7, spray=None, hind_show=1.0, far_show=1.0,
)


def pose(**kw):
    p = dict(DEFAULT)
    p.update(kw)
    return p


def fk(p):
    """plump, compact body: short spine, short arms, big paddle feet; head ~ as wide as the torso is long."""
    s = p['s']
    C0 = np.array([p['x'], p['y']], float)
    st = p['st']
    d1, d2 = dirv(p['sp1']), dirv(p['sp2'])
    N = C0 + dirv(p['nk']) * 0.075 * s
    B = C0 + d1 * 0.13 * s * st
    P = B + d2 * 0.12 * s * st
    H = N + dirv(p['hd']) * 0.095 * s
    T1 = P + dirv(p['t1']) * 0.085 * s
    T2 = T1 + dirv(p['t2']) * 0.08 * s
    T3 = T2 + dirv(p['t3']) * 0.07 * s
    ven = np.array([d1[1], -d1[0]]) * p['vsign']
    ven2 = np.array([d2[1], -d2[0]]) * p['vsign']
    al_ = p['arm_len']
    Sh_n = C0 + ven * 0.085 * s + d1 * (0.012 - p['sh_up']) * s
    Sh_f = C0 + ven * 0.07 * s + d1 * (0.05 - p['sh_up']) * s
    El_n = Sh_n + dirv(p['fn_u']) * 0.075 * s * al_
    Wr_n = El_n + dirv(p['fn_l']) * 0.065 * s * al_
    El_f = Sh_f + dirv(p['ff_u']) * 0.075 * s * al_
    Wr_f = El_f + dirv(p['ff_l']) * 0.065 * s * al_
    Hp_n = P + ven2 * 0.06 * s
    Hp_f = P + ven2 * 0.045 * s - d2 * 0.03 * s
    ll_ = p['leg_len']
    Kn_n = Hp_n + dirv(p['hn_t']) * 0.07 * s * ll_
    An_n = Kn_n + dirv(p['hn_s']) * 0.062 * s * ll_
    Kn_f = Hp_f + dirv(p['hf_t']) * 0.07 * s * ll_
    An_f = Kn_f + dirv(p['hf_s']) * 0.062 * s * ll_
    return dict(C=C0, N=N, B=B, P=P, H=H, T1=T1, T2=T2, T3=T3, ven=ven, ven2=ven2, d1=d1, d2=d2,
                Sh_n=Sh_n, El_n=El_n, Wr_n=Wr_n, Sh_f=Sh_f, El_f=El_f, Wr_f=Wr_f,
                Hp_n=Hp_n, Kn_n=Kn_n, An_n=An_n, Hp_f=Hp_f, Kn_f=Kn_f, An_f=An_f)


def fk_frontal(p):
    s = p['s']
    C0 = np.array([p['x'], p['y']], float)
    N = C0 + np.array([0.0, -0.075 * s])
    B = C0 + np.array([0.0, 0.13 * s])
    P = B + np.array([0.0, 0.12 * s])
    H = N + np.array([0.0, -0.095 * s])
    z = np.array([0.0, 1.0])
    return dict(C=C0, N=N, B=B, P=P, H=H, T1=P, T2=P, T3=P, ven=z, ven2=z, d1=z, d2=z)


def edge_pt(a, b, ra, rb, t, side):
    d = b - a
    L = np.hypot(*d) + 1e-9
    n = np.array([-d[1], d[0]]) / L * side
    return a + d * t + n * (ra + (rb - ra) * t)


def tuft(base, ang, length, r, wind=(0.0, 0.0)):
    v = dirv(ang) * length + np.asarray(wind) * length * 0.8
    return ('cap', base - v * 0.1, base + v, r, r * 0.08)


# ---------------------------------------------------------------- head 3D
def head_basis(yaw, pitch, roll):
    cy, sy = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    cp, sp = math.cos(math.radians(pitch)), math.sin(math.radians(pitch))
    cr, sr = math.cos(math.radians(roll)), math.sin(math.radians(roll))
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Rx = np.array([[1, 0, 0], [0, cp, sp], [0, -sp, cp]])
    Rz = np.array([[cr, sr, 0], [-sr, cr, 0], [0, 0, 1]])
    return Rz @ Rx @ Ry


class Head:
    def __init__(self, center, R, M, flipx=1.0):
        self.c, self.R, self.M, self.fx = np.asarray(center, float), R, M, flipx

    def P3(self, v):
        v = self.M @ np.asarray(v, float)
        return np.array([self.c[0] + self.fx * self.R * v[0], self.c[1] - self.R * v[1]]), v[2]

    def dirs(self, v):
        v = self.M @ np.asarray(v, float)
        return np.array([self.fx * v[0], -v[1]]), v[2]


MZ_C = np.array([0.0, -0.38, 0.68])
MZ_R = 0.46


def mz_pt(a, b):
    """point on the muzzle sphere (a = longitude, b = latitude)"""
    return MZ_C + MZ_R * np.array([math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)])


def head_prims(hd, p):
    """round skull, puffy whisker-pad cheeks, short broad muzzle, soft chin."""
    R = hd.R

    def sph(v, r):
        c, z = hd.P3(v)
        return c, r * R, z
    items = {}
    items['skull'] = sph((0, 0.03, 0), 1.0)
    items['muzzle'] = sph(MZ_C, MZ_R)
    items['cheekL'] = sph((-0.60, -0.44, 0.44), 0.54)
    items['cheekR'] = sph((0.60, -0.44, 0.44), 0.54)
    items['jaw'] = sph((0, -0.74, 0.38), 0.46)
    return items


# ----------------------------------------------------------- part helpers
def xform_prims(prs, fp, dang):
    out = []
    for pr in prs:
        if pr[0] == 'cap':
            out.append(('cap', fp(pr[1]), fp(pr[2]), pr[3], pr[4]))
        elif pr[0] == 'circ':
            out.append(('circ', fp(pr[1]), pr[2]))
        else:
            out.append(('ell', fp(pr[1]), dang(pr[2]), pr[3], pr[4]))
    return out


def xform_part(part, fp, dang):
    part.prims = xform_prims(part.prims, fp, dang)
    part.pale = xform_prims(part.pale, fp, dang)


def _shape_path(ctx, pr):
    if pr[0] == 'circ':
        ctx.new_sub_path()
        ctx.arc(float(pr[1][0]), float(pr[1][1]), float(pr[2]), 0, 2 * math.pi)
    elif pr[0] == 'ell':
        ctx.save()
        ctx.translate(float(pr[1][0]), float(pr[1][1]))
        ctx.rotate(float(pr[2]))
        ctx.scale(float(pr[3]), float(pr[4]))
        ctx.new_sub_path()
        ctx.arc(0, 0, 1.0, 0, 2 * math.pi)
        ctx.restore()


def paint_pale(ctx, Fh, lam, up, prims, pal, far=False, poly=None, shade_k=0.12):
    """cream fur (bib / face): flat cream with its own hard-edged cool shadow, clipped by the caller."""
    pale = pal['pale'] * (0.82 if far else 1.0)
    plist = [] if poly is None else (poly if isinstance(poly, list) else [poly])

    def fill_shapes():
        for pr in prims:
            _shape_path(ctx, pr)
            ctx.fill()
        for pl_ in plist:
            poly_path(ctx, np.asarray(pl_), True)
            ctx.fill()
    ctx.set_source_rgb(*pale)
    fill_shapes()
    shp = contours_of(np.maximum(Fh['sdf'], (lam - shade_k) * 12), Fh['x0'], Fh['y0'], Fh['g'], up, 0.0, sigma=2.8)
    ctx.save()
    ctx.push_group()
    fill_contours(ctx, shp, pal['pale_shade'] * (0.85 if far else 1.0), 1.0)
    grp = ctx.pop_group()
    ctx.push_group()
    ctx.set_source_rgb(1, 1, 1)
    fill_shapes()
    mask = ctx.pop_group()
    ctx.set_source(grp)
    ctx.mask(mask)
    ctx.restore()


# ---------------------------------------------------------- the renderer
def build_parts(p, F):
    s = p['s']
    wet = p['wet']
    wind = p['wind']
    rs = RS(p['tuft_seed'])
    parts = {}
    ven, ven2, d1 = F['ven'], F['ven2'], F['d1']
    C0, N, B, P = F['C'], F['N'], F['B'], F['P']

    def limb_fore(Sh, El, Wr, name, ang_l):
        pr = [('cap', Sh, El, 0.058 * s, 0.048 * s), ('cap', El, Wr, 0.048 * s, 0.041 * s)]
        pr.append(('ell', Wr + dirv(ang_l) * 0.012 * s, math.radians(ang_l), 0.052 * s, 0.042 * s))
        pr.append(tuft(El, p['fn_u'] + 180 + rs.uniform(-25, 25), 0.05 * s * (1 + wet), 0.02 * s, wind))
        return Part(pr, 0.05 * s, 0.028 * s, name)

    def limb_hind(Hp, Kn, An, fa, name):
        pr = [('cap', Hp, Kn, 0.078 * s, 0.058 * s), ('cap', Kn, An, 0.058 * s, 0.044 * s)]
        td = dirv(fa)
        nr = np.array([-td[1], td[0]])
        pr.append(('ell', An + td * 0.09 * s, math.radians(fa), 0.13 * s, 0.062 * s))
        for off in (-0.044, 0.0, 0.044):
            pr.append(('circ', An + td * 0.205 * s + nr * off * s, 0.033 * s))
        return Part(pr, 0.055 * s, 0.028 * s, name, tone=0.9)

    if p['far_show'] > 0.01:
        parts['far_fore'] = limb_fore(F['Sh_f'], F['El_f'], F['Wr_f'], 'far_fore', p['ff_l'])
        parts['far_hind'] = limb_hind(F['Hp_f'], F['Kn_f'], F['An_f'], p['hf_f'], 'far_hind')
    tp = [('cap', P, F['T1'], 0.098 * s, 0.076 * s), ('cap', F['T1'], F['T2'], 0.076 * s, 0.062 * s),
          ('cap', F['T2'], F['T3'], 0.062 * s, 0.032 * s)]
    parts['tail'] = Part(tp, 0.06 * s, 0.04 * s, 'tail', tone=0.95)
    rN, rC, rB, rP = 0.125 * s, 0.168 * s, 0.185 * s, 0.152 * s
    tr = [('cap', N, C0, rN, rC), ('cap', C0, B, rC, rB), ('cap', B, P, rB, rP)]
    nt = 3 + int(wet * 4)
    for k in range(nt):
        u = rs.uniform(0.05, 0.95)
        if u < 0.25:
            a_, b_, ra_, rb_, tt = N, C0, rN, rC, u / 0.25
        elif u < 0.6:
            a_, b_, ra_, rb_, tt = C0, B, rC, rB, (u - 0.25) / 0.35
        else:
            a_, b_, ra_, rb_, tt = B, P, rB, rP, (u - 0.6) / 0.4
        sd = 1 if k % 2 else -1
        base = edge_pt(a_, b_, ra_ * 0.95, rb_ * 0.95, tt, sd)
        nrm = base - (a_ + (b_ - a_) * tt)
        nrm = nrm / (np.hypot(*nrm) + 1e-9)
        v = nrm * 0.45 + d1 * 0.9
        ang = math.degrees(math.atan2(v[1], v[0]))
        tr.append(tuft(base, ang, (0.035 + 0.03 * rs.rand() + 0.05 * wet) * s, 0.022 * s, wind))
    pale = []
    chain = [N, C0, B, (B + P) / 2]
    rad = [rN, rC, rB, (rB + rP) / 2]
    for t in np.linspace(0.0, 1.0, 12):
        i = min(int(t * 3), 2)
        u = t * 3 - i
        pos = chain[i] * (1 - u) + chain[i + 1] * u
        r = rad[i] * (1 - u) + rad[i + 1] * u
        pale.append(('circ', pos + ven * r * 0.80, r * (0.60 + 0.12 * rs.rand())))
    pale.append(('circ', N + ven * rN * 0.5 + (N - C0) * 0.2, rN * 0.85))
    parts['torso'] = Part(tr, 0.13 * s, 0.055 * s, 'torso', pale=pale)
    if p['hind_show'] > 0.01:
        parts['near_hind'] = limb_hind(F['Hp_n'], F['Kn_n'], F['An_n'], p['hn_f'], 'near_hind')
    parts['near_fore'] = limb_fore(F['Sh_n'], F['El_n'], F['Wr_n'], 'near_fore', p['fn_l'])
    return parts


def build_parts_frontal(p, F, back):
    s = p['s']
    wet = p['wet']
    rs = RS(p['tuft_seed'])
    C0, N, B, P = F['C'], F['N'], F['B'], F['P']
    rN, rC, rB, rP = 0.13 * s, 0.178 * s, 0.195 * s, 0.165 * s
    tr = [('cap', N, C0, rN, rC), ('cap', C0, B, rC, rB), ('cap', B, P, rB, rP)]
    for k in range(6 + int(wet * 4)):
        t = rs.uniform(0.2, 1.0)
        pos = C0 + (P - C0) * t
        sd = 1 if k % 2 else -1
        base = pos + np.array([sd * 0.18 * s * 0.92, 0.0])
        tr.append(tuft(base, 90 - sd * 30, (0.045 + 0.03 * rs.rand()) * s, 0.022 * s))
    pale = []
    if not back:
        for t in np.linspace(0, 1, 8):
            pos = N + (P - N) * t * 0.95
            r = rC + (rB - rC) * t
            pale.append(('circ', pos + np.array([0.0, 0.02 * s]), r * 0.78))
        for sd in (-1, 1):
            for t in (0.25, 0.5, 0.75):
                pale.append(('circ', N + (P - N) * t + np.array([sd * 0.07 * s, 0.0]), 0.115 * s * (0.8 + 0.3 * rs.rand())))
    parts = {'torso': Part(tr, 0.14 * s, 0.055 * s, 'torso', pale=pale)}
    for sd, name in ((-1, 'arm_l'), (1, 'arm_r')):
        if back:
            Sh = C0 + np.array([sd * 0.16 * s, -0.01 * s])
            El = Sh + np.array([sd * 0.05 * s, 0.075 * s])
            Wr = El + np.array([0.0, 0.07 * s])
        else:
            Sh = C0 + np.array([sd * 0.15 * s, 0.0])
            El = Sh + np.array([sd * 0.045 * s, 0.075 * s])
            Wr = El + np.array([-sd * 0.07 * s, 0.045 * s])
        pr = [('cap', Sh, El, 0.058 * s, 0.048 * s), ('cap', El, Wr, 0.048 * s, 0.041 * s),
              ('ell', Wr + np.array([0.0, 0.01 * s]), math.radians(90), 0.05 * s, 0.043 * s)]
        parts[name] = Part(pr, 0.05 * s, 0.03 * s, name)
    for sd, name in ((-1, 'foot_l'), (1, 'foot_r')):
        base = P + np.array([sd * 0.13 * s, 0.06 * s])
        ang = 90 - sd * 50
        td = dirv(ang)
        nr = np.array([-td[1], td[0]])
        pr = [('cap', P + np.array([sd * 0.07 * s, 0.0]), base, 0.075 * s, 0.062 * s),
              ('ell', base + td * 0.06 * s, math.radians(ang), 0.112 * s, 0.066 * s)]
        for off in (-0.044, 0.0, 0.044):
            pr.append(('circ', base + td * 0.185 * s + nr * off * s, 0.034 * s))
        parts[name] = Part(pr, 0.055 * s, 0.028 * s, name, tone=0.9)
    if back:
        tp = [('cap', P + np.array([0.0, 0.02 * s]), P + np.array([0.0, 0.12 * s]), 0.09 * s, 0.07 * s),
              ('cap', P + np.array([0.0, 0.12 * s]), P + np.array([0.0, 0.22 * s]), 0.07 * s, 0.04 * s)]
        parts['tail'] = Part(tp, 0.06 * s, 0.04 * s, 'tail', tone=0.95)
    return parts


def render_part(oc, part, pal, p, rs, far=False, noise=None, pale_fn=None, ink_scale=1.0, extra_fn=None, outline=True):
    s = p['s']
    ctx = oc.ctx
    F = part_fields(part)
    g = F['g']
    up = int(min(6, max(2, round(g / 0.5))))
    L = np.array([p['light'][0], p['light'][1], p['lightz']])
    if p['flip']:
        L = np.array([-L[0], L[1], L[2]])
    L = L / np.linalg.norm(L)
    light2 = L[:2] / (np.linalg.norm(L[:2]) + 1e-9)
    rim2 = np.array(p['rim'], float)
    if p['flip']:
        rim2 = np.array([-rim2[0], rim2[1]])
    rim2 = rim2 / (np.linalg.norm(rim2) + 1e-9)
    lam, gx, gy = shade_scalar(F, part.R, L)
    if noise is not None:
        ny_, nx_ = lam.shape
        nz = cv2.resize(noise, (nx_, ny_), interpolation=cv2.INTER_LINEAR)
        lam = lam + nz * 0.07
    fk_ = (0.78 if far else 1.0) * part.tone
    base = pal['base'] * fk_
    shade = pal['shade'] * fk_
    deep = pal['deep'] * fk_
    sil = contours_of(F['sdf'], F['x0'], F['y0'], g, up, 0.0)
    if not sil:
        return F, None, 1
    sign = outward_sign(sil, F)
    fill_contours(ctx, sil, base)
    ctx.save()
    clip_contours(ctx, sil)
    sh = contours_of(np.maximum(F['sdf'], (lam - 0.20) * 12), F['x0'], F['y0'], g, up, 0.0, sigma=2.8)
    fill_contours(ctx, sh, shade)
    cs2 = contours_of(np.maximum(F['sdf'], (lam + 0.28) * 12), F['x0'], F['y0'], g, up, 0.0, sigma=2.8)
    fill_contours(ctx, cs2, deep, 0.9)
    lit = contours_of(np.maximum(F['sdf'], (0.62 - lam) * 12), F['x0'], F['y0'], g, up, 0.0, sigma=3.0)
    fill_contours(ctx, lit, pal['hi'], 0.55)
    if part.pale:
        paint_pale(ctx, F, lam, up, part.pale, pal, far)
    if pale_fn is not None:
        pale_fn(ctx, F, lam, up)
    ndot = gx * rim2[0] + gy * rim2[1]
    ndot = cv2.GaussianBlur(ndot.astype(np.float32), (0, 0), 1.5)
    d_in = -F['sdf']
    rw = max(2.2, 0.0105 * s)
    rim_field = np.maximum(np.maximum(F['sdf'], d_in - rw), (0.42 - ndot) * 14)
    rm = contours_of(rim_field, F['x0'], F['y0'], g, up, 0.0, sigma=2.4, minlen=10)
    fill_contours(ctx, rm, pal['rim'], 0.85 if not far else 0.4)
    ctx.restore()
    if outline:
        base_w = max(1.7, 0.0078 * s * p['lw']) * ink_scale
        for cpt in sil:
            if len(cpt) < 24:
                continue
            w = ink_contour(ctx, cpt, base_w, pal['ink'], light2, rs, sign=sign, var=0.7, shadow_boost=0.65)
            n, tg = normals_closed(cpt)
            n = n * sign
            ink_ticks(ctx, cpt, n, tg, light2, s, pal['ink'], rs, count=max(2, int(len(cpt) / 220)), w=1.3 * p['lw'])
    return F, sil, sign


def pale_patch_points(hd, p):
    """cream face region as polygons: the head sphere is sampled per pixel on its visible hemisphere, so the scalloped
    fur edge across the forehead and the brown cap stay correct from any head angle."""
    R = hd.R
    n = int(np.clip(2 * R / 1.2, 120, 520))
    u = np.linspace(-1.02, 1.02, n)
    X, Y = np.meshgrid(u, u)
    r2 = X ** 2 + Y ** 2
    inside = r2 <= 1.0
    Z = np.sqrt(np.clip(1 - r2, 0, 1))
    vp = np.stack([hd.fx * X, -Y, Z], -1)                 # head-view space (x', y' up, z' toward viewer)
    v = vp @ hd.M                                          # = M^T v'  (rows)
    lon = np.arctan2(v[..., 0], v[..., 2])
    lat = np.arcsin(np.clip(v[..., 1], -1, 1))
    LM = 1.75
    tri = np.abs(((lon * 2.4) % 1.0) - 0.5) * 2.0
    lat_top = 0.50 - 0.42 * (lon / LM) ** 2 + 0.10 * tri
    trib = np.abs(((lat * 3.0) % 1.0) - 0.5) * 2.0
    lm_eff = LM + 0.10 * trib
    cream = inside & (lat < lat_top) & (np.abs(lon) < lm_eff)
    m = cv2.GaussianBlur(cream.astype(np.float32), (0, 0), 0.8)
    cs, _ = cv2.findContours((m > 0.5).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
    out = []
    for c in cs:
        if len(c) < 12:
            continue
        pp = smooth_closed(c[:, 0, :].astype(np.float64), 1.2)
        out.append(hd.c + R * (np.stack([np.interp(pp[:, 0], np.arange(n), u), np.interp(pp[:, 1], np.arange(n), u)], 1)))
    return out


def draw_head(oc, p, F0, pal, rs, noise):
    """cream-faced round head: far ear, skull + puffy pads + muzzle blob, scalloped cream face, features, near ear."""
    s = p['s']
    ctx = oc.ctx
    R = 0.175 * s * p['hs']
    M = head_basis(p['yaw'], p['pitch'], p['roll'])
    fx = -1.0 if p['flip'] else 1.0
    hd = Head(F0['H'], R, M, fx)
    wet = p['wet']
    wind = p['wind']
    face_vis = hd.P3((0, 0, 1.0))[1] > -0.12

    def ear_geom(side, extra, flat):
        c, z = hd.P3(np.array([side * 0.84, 0.50, -0.06]))
        r = 0.22 * R * (1 - 0.15 * flat)
        ud, _ = hd.dirs(np.array([side * 0.60, 0.70, -0.10]))
        ud = ud / (np.linalg.norm(ud) + 1e-9)
        ud = rot2(ud, extra + (side * fx) * 26 * flat)
        return c, z, r, ud
    prims_head = []
    its = head_prims(hd, p)
    for k, v in its.items():
        prims_head.append(('circ', v[0], v[1]))
    trs = RS(p['tuft_seed'] + 5)
    for side in (-1, 1):
        for k in range(2):
            b3 = np.array([side * (0.92 + 0.08 * k), -0.50 - 0.10 * k, 0.28])
            e3 = b3 + np.array([side * (0.14 + 0.05 * k), -0.16 - 0.07 * k - 0.2 * wet, -0.08])
            b, zb = hd.P3(b3)
            e, ze = hd.P3(e3)
            e = e + np.asarray(wind) * R * 0.5
            if max(zb, ze) > -0.55:
                prims_head.append(('cap', b, e, 0.13 * R, 0.02 * R))
    cow = []
    for k in range(int(wet * 2)):
        cow.append((trs.uniform(-0.5, 0.5), 0.90, trs.uniform(-0.1, 0.3), trs.uniform(-0.12, 0.12), 0.12 + 0.10 * trs.rand()))
    for (x3, y3, z3, dx, dy) in cow:
        b3 = np.array([x3, y3, z3])
        b, zb = hd.P3(b3)
        e, ze = hd.P3(b3 + np.array([dx, dy, 0.0]))
        e = e + np.asarray(wind) * R * 0.6
        prims_head.append(('cap', b, e, 0.085 * R, 0.015 * R))
    head_part = Part(prims_head, 0.55 * R, 0.30 * R, 'head')
    ears = []
    for side, extra in ((-1, p['ear_f']), (1, p['ear_n'])):
        ears.append((side, ear_geom(side, extra, p['ear_flat'])))
    ears.sort(key=lambda e: e[1][1])
    far_ear, near_ear = ears[0], ears[1]

    def draw_ear(e, front):
        side, (c, z, r, ud) = e
        ax = math.atan2(ud[1], ud[0])
        flatk = p['ear_flat']
        pr = [('ell', c + ud * r * 0.25, ax, r * 1.12, r * (1.0 - 0.35 * flatk))]
        part = Part(pr, r * 0.9, r * 0.4, 'ear')
        render_part(oc, part, pal, dict(p, light=p['light']), rs, far=(not front), noise=noise, ink_scale=0.9)
        ctx.set_source_rgba(*pal['earin'], 0.9 if front else 0.6)
        ctx.save()
        ctx.translate(*(c + ud * r * 0.3))
        ctx.rotate(ax)
        ctx.scale(1.0, 0.62 * (1 - 0.3 * flatk))
        ctx.arc(0, 0, r * 0.58, 0, 2 * math.pi)
        ctx.restore()
        ctx.fill()
    draw_ear(far_ear, False)
    patch_pts = pale_patch_points(hd, p)
    cir = []
    for key in ('muzzle', 'jaw', 'cheekL', 'cheekR'):
        c, r, z = its[key]
        if z > -0.2:
            cir.append(('circ', c, r * 0.93))

    def pale_fn(ctx_, Fh, lam, up):
        if not patch_pts:
            return
        paint_pale(ctx_, Fh, lam, up, cir, pal, False, poly=patch_pts, shade_k=-0.12)

    F, sil, sign = render_part(oc, head_part, pal, p, rs, noise=noise, pale_fn=pale_fn, ink_scale=1.05)
    if face_vis:
        draw_face(oc, p, hd, its, pal, rs)
    draw_ear(near_ear, True)
    return hd, its


def sph_dirs(hd, lon, lat):
    v = np.array([math.sin(lon) * math.cos(lat), math.sin(lat), math.cos(lon) * math.cos(lat)])
    c, z = hd.P3(v * 0.985)
    eu = np.array([math.cos(lon), 0.0, -math.sin(lon)])
    ev = np.array([-math.sin(lon) * math.sin(lat), math.cos(lat), -math.cos(lon) * math.sin(lat)])
    du, _ = hd.dirs(eu)
    dv, _ = hd.dirs(ev)
    _, zn = hd.dirs(v)
    return c, du * hd.R, dv * hd.R, zn


def eye_geom(hd, side, p):
    return sph_dirs(hd, side * 0.60, -0.03)


def draw_eye(ctx, S, a, b, o, sq, sl, gaze, pal, s, outer_sign):
    """one anime eye on the head sphere. S maps tangent (x,y) -> frame px."""
    ink = pal['ink']
    lw = max(1.7, 0.0115 * s)
    if o < 0.13:
        xs = np.linspace(-1.08, 1.08, 16)
        arc = np.array([S((a * x_, -0.30 * b * (1 - x_ * x_) + 0.05 * b)) for x_ in xs])
        ink_poly(ctx, arc, lw * 1.15 * taper(16, 0.2, 0.25, 0.3), ink)
        ox = outer_sign * a * 1.08
        t0 = S((ox, 0.05 * b)); t1 = S((ox * 1.28, 0.16 * b))
        ink_poly(ctx, np.array([t0, (t0 + t1) / 2, t1]), np.array([lw * 0.9, lw * 0.6, lw * 0.1]), ink)
        return
    lf = lambda x: b * (2 * o - 1) - sq * b * 0.45 - sl * x * outer_sign * 0.9
    ang = np.linspace(0, 2 * math.pi, 56, endpoint=False)
    ell = np.array([S((a * math.cos(t), b * math.sin(t))) for t in ang])
    xs = np.linspace(-a * 1.3, a * 1.3, 24)
    region = [S((x, lf(x))) for x in xs] + [S((a * 1.3, -b * 2.5)), S((-a * 1.3, -b * 2.5))]
    ctx.save()
    poly_path(ctx, np.array(region), True)
    ctx.clip()
    ctx.set_source_rgb(*pal['eye'])
    poly_path(ctx, ell, True)
    ctx.fill()
    poly_path(ctx, ell, True)
    ctx.clip()
    gx_, gy_ = gaze[0] * 0.22 * a, gaze[1] * 0.20 * b
    outer = [S((a * 1.15 * math.cos(t) + gx_, b * 1.15 * math.sin(t) + gy_)) for t in np.linspace(math.pi * 1.05, math.pi * 1.95, 18)]
    inner = [S((a * 0.82 * math.cos(t) + gx_, b * 0.45 * math.sin(t) - b * 0.30 + gy_)) for t in np.linspace(math.pi * 1.95, math.pi * 1.05, 18)]
    ctx.set_source_rgba(pal['eye_lo'][0], pal['eye_lo'][1], pal['eye_lo'][2], 0.95)
    poly_path(ctx, np.array(outer + inner), True)
    ctx.fill()
    outer = [S((a * 0.98 * math.cos(t) + gx_ * 0.5, b * 0.98 * math.sin(t) + gy_ * 0.5)) for t in np.linspace(math.pi * 1.12, math.pi * 1.88, 18)]
    inner = [S((a * 0.80 * math.cos(t) + gx_ * 0.5, b * 0.72 * math.sin(t) + gy_ * 0.5)) for t in np.linspace(math.pi * 1.88, math.pi * 1.12, 18)]
    ctx.set_source_rgba(pal['rim'][0], pal['rim'][1], pal['rim'][2], 0.40)
    poly_path(ctx, np.array(outer + inner), True)
    ctx.fill()
    for (ox, oy, rx, ry, al) in ((-0.30 * a + gx_, 0.34 * b + gy_, 0.38 * a, 0.40 * b, 1.0),
                                 (0.36 * a + gx_, -0.36 * b + gy_, 0.17 * a, 0.18 * b, 0.95),
                                 (0.10 * a + gx_, 0.62 * b + gy_, 0.09 * a, 0.09 * b, 0.8)):
        hp = np.array([S((ox + rx * math.cos(t), oy + ry * math.sin(t))) for t in np.linspace(0, 2 * math.pi, 20, endpoint=False)])
        ctx.set_source_rgba(pal['spec'][0], pal['spec'][1], pal['spec'][2], al)
        poly_path(ctx, hp, True)
        ctx.fill()
    ctx.restore()
    pts = []
    for x in np.linspace(-a * 1.02, a * 1.02, 22):
        ye = b * math.sqrt(max(0.0, 1 - (x / a) ** 2)) if abs(x) < a else 0.0
        y = min(ye, lf(x))
        if y < -ye - 1e-6:
            continue
        pts.append(S((x, y)))
    if len(pts) > 3:
        pts = np.array(pts)
        ramp = np.linspace(0, 1, len(pts)) if outer_sign > 0 else np.linspace(1, 0, len(pts))
        wts = lw * (0.8 + 0.7 * ramp)
        ink_poly(ctx, pts, wts * taper(len(pts), 0.15, 0.15, 0.5), ink)
        ox = outer_sign * a * 1.0
        t0 = S((ox, min(b * math.sqrt(max(0.0, 1 - (ox / a) ** 2)), lf(ox))))
        t1 = S((ox * 1.30, min(0.05 * b, lf(ox)) + 0.10 * b))
        ink_poly(ctx, np.array([t0, (t0 + t1) / 2 + np.array([0, -0.6]), t1]), np.array([lw * 1.1, lw * 0.7, lw * 0.1]), ink)
    low = np.array([S((a * math.cos(t), b * math.sin(t))) for t in np.linspace(math.pi * 1.1, math.pi * 1.9, 14)])
    ink_poly(ctx, low, np.full(14, max(0.9, 0.004 * s)), ink, alpha=0.5)


def draw_face(oc, p, hd, its, pal, rs):
    ctx = oc.ctx
    R = hd.R
    s = p['s'] * p['lw']
    ink = pal['ink']
    # cheek blush: two hard-edged rose ovals with a couple of hatch ticks (anime shorthand)
    for side in (-1, 1):
        c, du, dv, zn = sph_dirs(hd, side * 1.00, -0.30)
        if zn > 0.18 and p['blushk'] > 0.02:
            pts = np.array([c + du * (0.19 * math.cos(t)) + dv * (0.10 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 20, endpoint=False)])
            ctx.set_source_rgba(0.96, 0.52, 0.50, 0.40 * p['blushk'] * min(1.0, zn * 1.6))
            poly_path(ctx, pts, True)
            ctx.fill()
    for side in (-1, 1):
        c, du, dv, zn = eye_geom(hd, side, p)
        if zn < 0.10:
            continue
        a, b = 0.235, 0.275
        o = float(np.clip(p['eye'], 0, 1))
        outer_sign = 1.0 if side > 0 else -1.0

        def S(pt, c=c, du=du, dv=dv):
            return c + du * pt[0] + dv * pt[1]
        draw_eye(ctx, S, a, b, o, p['squint'], p['slant'], (p['lx'], p['ly']), pal, s, outer_sign)
    nc, nz = hd.P3(np.array([0.0, -0.19, 1.13]))
    nv = np.array([0.0, 0.0])
    if nz > 0.08:
        nu, _ = hd.dirs(np.array([1, 0, 0]))
        nv, _ = hd.dirs(np.array([0, 1, -0.2]))
        nu = nu * R
        nv = nv * R
        pts = []
        for th in np.linspace(0, 2 * math.pi, 22, endpoint=False):
            x_, y_ = 0.150 * math.cos(th), 0.105 * math.sin(th) - 0.030 * (1 - abs(math.cos(th)))
            pts.append(nc + nu * x_ + nv * y_)
        ctx.set_source_rgb(*pal['nose'])
        poly_path(ctx, np.array(pts), True)
        ctx.fill()
        hp = [nc + nu * (-0.045 + 0.045 * math.cos(t_)) + nv * (0.04 + 0.018 * math.sin(t_)) for t_ in np.linspace(0, 2 * math.pi, 10, endpoint=False)]
        ctx.set_source_rgba(*pal['spec'], 0.9)
        poly_path(ctx, np.array(hp), True)
        ctx.fill()
    mo = p['mouth']
    mc, mz = hd.P3(np.array([0.0, -0.50, 1.07]))
    if mz > 0.08 and nz > 0.08:
        mu, _ = hd.dirs(np.array([1, 0, 0]))
        mv, _ = hd.dirs(np.array([0, 1, -0.1]))
        mu = mu * R
        mv = mv * R
        sm = p['smile']
        lw = max(1.4, 0.0085 * s)
        ink_poly(ctx, np.array([nc + nv * (-0.11), mc + mv * 0.05]), np.array([lw * 0.9, lw * 0.6]), ink)
        left = bezier(mc + mv * 0.05, mc + mu * -0.07 + mv * (-0.03 - 0.05 * sm), mc + mu * -0.16 + mv * (0.0), mc + mu * -0.24 + mv * (0.05 + 0.1 * sm), 10)
        right = bezier(mc + mv * 0.05, mc + mu * 0.07 + mv * (-0.03 - 0.05 * sm), mc + mu * 0.16 + mv * (0.0), mc + mu * 0.24 + mv * (0.05 + 0.1 * sm), 10)
        if mo > 0.05:
            low = bezier(mc + mu * -0.24 + mv * (0.05 + 0.1 * sm), mc + mu * -0.18 + mv * (-0.2 - 0.34 * mo), mc + mu * 0.18 + mv * (-0.2 - 0.34 * mo), mc + mu * 0.24 + mv * (0.05 + 0.1 * sm), 14)
            open_ = np.concatenate([left, low, right[::-1]])
            ctx.set_source_rgb(0.22, 0.09, 0.12)
            poly_path(ctx, open_, True)
            ctx.fill()
            ctx.save()
            poly_path(ctx, open_, True)
            ctx.clip()
            ctx.set_source_rgb(0.84, 0.36, 0.42)
            ctx.arc(*(mc + mv * (-0.17 - 0.2 * mo)), 0.11 * R, 0, 2 * math.pi)
            ctx.fill()
            ctx.restore()
            ink_poly(ctx, open_, np.full(len(open_), lw * 0.8), ink, closed=True)
        else:
            ink_poly(ctx, left, lw * taper(10, 0.1, 0.5, 0.3), ink)
            ink_poly(ctx, right, lw * taper(10, 0.1, 0.5, 0.3), ink)
    wc = p['wcol'] if p['wcol'] is not None else pal['whisk']
    for side in (-1, 1):
        a0 = mz_pt(side * 0.95, -0.12)
        A0, za0 = hd.P3(a0)
        if za0 < 0.02:
            continue
        for aa in (0.55, 0.75, 0.95):
            for bb in (-0.02, -0.26):
                q, zq = hd.P3(mz_pt(side * aa, bb) * 0.998)
                if zq > 0.05:
                    ctx.set_source_rgba(*pal['shade'], 0.85)
                    ctx.arc(q[0], q[1], max(0.9, 0.0105 * R), 0, 2 * math.pi)
                    ctx.fill()
        nwh = 5
        for k in range(nwh):
            t_ = k / (nwh - 1)
            L = (0.85 + 0.25 * math.sin(k * 1.7)) * p['whisk_len']
            a3 = a0
            ang = (-0.3 + t_ * 0.75)
            e3 = a3 + np.array([side * (0.9 * L) * math.cos(ang * 0.5), -0.35 * L * math.sin(ang) * 1.2, 0.26 - 0.05 * k])
            mid3 = (a3 + e3) / 2 + np.array([0, 0.18 * L - 0.25 * p['whisk_droop'], 0.15])
            e3 = e3 + np.array([0, -0.3 * p['whisk_droop'], 0])
            A, za = hd.P3(a3)
            Mp, zm = hd.P3(mid3)
            E, ze = hd.P3(e3)
            if za < -0.1:
                continue
            pts = bezier(A, (A + Mp) / 2 + (Mp - A) * 0.1, Mp + (E - Mp) * 0.3, E, 14)
            ink_poly(ctx, pts, np.full(14, max(0.9, 0.0042 * s)) * taper(14, 0.1, 0.9, 0.2), wc, alpha=0.9)
            for (ds, dk, dsize, dfall) in p['drops']:
                if ds == side and dk == k:
                    q = E + np.array([0.0, dfall * R])
                    dr = dsize * R
                    ctx.set_source_rgba(0.84, 0.96, 0.97, 0.95)
                    ctx.save()
                    ctx.translate(q[0], q[1])
                    tp = [(0, -dr * 1.9)] + [(dr * math.sin(a_), dr * (0.2 - math.cos(a_) * 0.9)) for a_ in np.linspace(0.3, 2 * math.pi - 0.3, 14)]
                    poly_path(ctx, np.array(tp), True)
                    ctx.fill()
                    ctx.set_source_rgba(0.1, 0.25, 0.3, 0.5)
                    ctx.set_line_width(max(0.8, dr * 0.12))
                    poly_path(ctx, np.array(tp), True)
                    ctx.stroke()
                    ctx.set_source_rgba(1, 1, 1, 1)
                    ctx.arc(-dr * 0.25, dr * 0.0, dr * 0.2, 0, 2 * math.pi)
                    ctx.fill()
                    ctx.restore()


def render_otter(img, p, pal=None, noise=None, prop_fn=None, return_layer=False):
    """draw one otter drawing into float image `img` (premult-over)."""
    pal = pal or pal_night()
    s = p['s']
    view = p.get('view', 'side')
    if view == 'side':
        F0 = fk(p)
        parts = build_parts(p, F0)
    else:
        F0 = fk_frontal(p)
        parts = build_parts_frontal(p, F0, back=(view == 'back'))
    allb = []
    for part in parts.values():
        for pr in part.prims:
            allb.append(prim_bbox(pr))
    hb = np.array(allb)
    hr = 0.175 * s * p['hs'] * 2.4
    x0 = min(hb[:, 0].min(), F0['H'][0] - hr)
    y0 = min(hb[:, 1].min(), F0['H'][1] - hr)
    x1 = max(hb[:, 2].max(), F0['H'][0] + hr)
    y1 = max(hb[:, 3].max(), F0['H'][1] + hr)
    pad = 0.08 * s + 30
    if p.get('bbox_extra'):
        e = p['bbox_extra']
        x0, y0, x1, y1 = min(x0, e[0]), min(y0, e[1]), max(x1, e[2]), max(y1, e[3])
    cx = F0['C'][0]
    if p['flip']:
        fp = lambda v: np.array([2 * cx - v[0], v[1]])
        for part in parts.values():
            xform_part(part, fp, lambda a: math.pi - a)
        F0 = dict(F0)
        for k in ('H', 'N', 'C', 'B', 'P'):
            F0[k] = np.array([2 * cx - F0[k][0], F0[k][1]])
        nx0, nx1 = 2 * cx - x1, 2 * cx - x0
        x0, x1 = nx0, nx1
    if p.get('rot'):
        pv = np.array(p['pivot'], float)
        a_ = math.radians(p['rot'])
        ca, sa = math.cos(a_), math.sin(a_)

        def R2(v):
            d = np.asarray(v, float) - pv
            return pv + np.array([d[0] * ca - d[1] * sa, d[0] * sa + d[1] * ca])
        for part in parts.values():
            xform_part(part, R2, lambda a: a + a_)
        F0 = dict(F0)
        for k in list(F0.keys()):
            v = F0[k]
            if isinstance(v, np.ndarray) and v.shape == (2,) and k not in ('ven', 'ven2', 'd1', 'd2'):
                F0[k] = R2(v)
            elif isinstance(v, np.ndarray) and v.shape == (2,):
                F0[k] = np.array([v[0] * ca - v[1] * sa, v[0] * sa + v[1] * ca])
        p = dict(p)
        p['roll'] = p['roll'] + (p['rot'] if not p['flip'] else -p['rot'])
        ext_pts = [R2((x0, y0)), R2((x1, y0)), R2((x0, y1)), R2((x1, y1))]
        ea = np.array(ext_pts)
        x0, y0, x1, y1 = ea[:, 0].min(), ea[:, 1].min(), ea[:, 0].max(), ea[:, 1].max()
    oc = OC((x0 - pad, y0 - pad, x1 + pad, y1 + pad))
    rs = RS(p['tuft_seed'] * 13 + 1)
    if noise is None:
        noise = fbm(48, 48, 5, cell=6, octaves=2)
    if view == 'side':
        for name in ['far_fore', 'far_hind', 'tail', 'torso', 'near_hind']:
            if name in parts:
                render_part(oc, parts[name], pal, p, rs, far=name.startswith('far'), noise=noise)
        if not p['fore_front']:
            render_part(oc, parts['near_fore'], pal, p, rs, noise=noise)
        hd, its = draw_head(oc, p, F0, pal, rs, noise)
        if p['fore_front']:
            render_part(oc, parts['near_fore'], pal, p, rs, noise=noise)
    elif view == 'front':
        for name in ['torso', 'foot_l', 'foot_r']:
            render_part(oc, parts[name], pal, p, rs, noise=noise)
        hd, its = draw_head(oc, p, F0, pal, rs, noise)
        for name in ['arm_l', 'arm_r']:
            render_part(oc, parts[name], pal, p, rs, noise=noise)
    else:
        for name in ['torso', 'tail', 'foot_l', 'foot_r', 'arm_l', 'arm_r']:
            render_part(oc, parts[name], pal, p, rs, noise=noise)
        hd, its = draw_head(oc, p, F0, pal, rs, noise)
    if prop_fn is not None:
        prop_fn(oc, p, F0, parts)
    rgb, a = oc.result()
    paste(img, rgb, a, oc.x0, oc.y0)
    return img
