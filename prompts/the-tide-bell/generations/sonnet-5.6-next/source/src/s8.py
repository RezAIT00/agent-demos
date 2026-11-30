"""s8.py - Shot 8, The Drowned Town (0:44-0:52): the climax. From high above the whole sea has turned clear and
golden; the entire sunken town lies visible beneath it -- streets, rooftops, a harbour, gardens of kelp and coral.
Every bell tower rings, sending rings of light up through the water; a school of thousands of silver fish sweeps
up in a vast spiral ribbon around the belfry and away along the coast."""
import math
import numpy as np
from core import *
import fx
import tower
from tower import Tower, paint_tower, paint_stone_quad

_C = {}
PWD, PHD = 2560, 1440
CAM = Cam((-8.0, 125.0, -118.0), (2.0, -4.0, 22.0), 54.0, w=PWD, h=PHD)
SEABED = -16.0
BELFRY = np.array([0.0, 30.0])

PAL_WALL = [C('#d6b27a'), C('#e8d3a8'), C('#cf8f78'), C('#8fa6a2'), C('#c9a06a'), C('#e0c090')]
PAL_ROOF = [C('#c4673f'), C('#a8472f'), C('#4a6a86'), C('#6a8a5a'), C('#c99a4a'), C('#7a5a7a'), C('#b8553a'), C('#3f5f7a')]


def pr(P):
    return CAM.project(np.asarray(P, float))


def world_blocks():
    rs = RS(1801)
    blocks = []
    for i in range(-5, 6):
        for j in range(-4, 5):
            cx, cz = i * 36.0, 30.0 + j * 36.0
            if math.hypot(cx - BELFRY[0], cz - BELFRY[1]) < 30:
                continue
            # keep the town inside the coast
            if cx > 78 - 0.2 * (cz - 30) + 8 * math.sin(cz * 0.05):
                continue
            blocks.append((cx, cz))
    return blocks


def land_edge(z):
    return 82.0 - 0.18 * (z - 30) + 10 * math.sin(z * 0.05)


def draw_house(ctx, rs, cx, cz, w, d, h, wall, roof, rot, tall=False, spire=False, shadow=True):
    c, s = math.cos(rot), math.sin(rot)
    corners = []
    for (dx, dz) in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)):
        corners.append((cx + dx * c - dz * s, cz + dx * s + dz * c))
    corners = np.array(corners)
    y0 = SEABED
    # cast shadow toward the camera/left (sun is ahead and to the right)
    if shadow:
        sh = corners + np.array([-0.42 * h, -1.25 * h])
        poly = np.concatenate([corners, sh[::-1]], 0)
        hull = cv2.convexHull(np.concatenate([corners, sh], 0).astype(np.float32)).reshape(-1, 2)
        sp = np.array([pr([x, y0 + 0.05, z])[:2] for (x, z) in hull])
        ctx.set_source_rgba(0.10, 0.30, 0.40, 0.36)
        poly_path(ctx, sp, True)
        ctx.fill()
    top = y0 + h
    ctr = np.array([cx, 0, cz])
    camp = CAM.pos
    # walls facing the camera
    for i in range(4):
        a, b = corners[i], corners[(i + 1) % 4]
        mid = (a + b) / 2
        n = np.array([(b[1] - a[1]), -(b[0] - a[0])])
        n = n / (np.hypot(*n) + 1e-9)
        outward = n if np.dot(n, mid - np.array([cx, cz])) > 0 else -n
        view = np.array([camp[0] - mid[0], camp[2] - mid[1]])
        if np.dot(outward, view) <= 0:
            continue
        q = np.array([pr([a[0], top, a[1]])[:2], pr([b[0], top, b[1]])[:2], pr([b[0], y0, b[1]])[:2], pr([a[0], y0, a[1]])[:2]])
        lit = 0.62 + 0.3 * max(0.0, outward[0] * 0.6 + outward[1] * 0.3)
        paint_stone_quad(ctx, rs, q, np.clip(wall * lit, 0, 1), hl=False, strokes=2)
        for wk in range(rs.randint(1, 4)):
            u_, v_ = rs.uniform(0.15, 0.8), rs.uniform(0.25, 0.7)
            c0 = q[3] * (1 - u_) + q[2] * u_ + (q[0] - q[3]) * v_
            sc_ = float(CAM.scale_at(np.array([cx, SEABED, cz])))
            ctx.set_source_rgba(0.30, 0.20, 0.14, 0.75)
            ctx.rectangle(c0[0], c0[1], sc_ * 0.9, sc_ * 1.3); ctx.fill()
            ctx.set_source_rgba(1.0, 0.82, 0.45, 0.55)
            ctx.rectangle(c0[0] + sc_ * 0.15, c0[1] + sc_ * 0.15, sc_ * 0.6, sc_ * 0.5); ctx.fill()
    if spire:
        apex = np.array([cx, top + h * 0.55, cz])
        faces = []
        for i in range(4):
            a, b = corners[i], corners[(i + 1) % 4]
            faces.append((np.array([a[0], top, a[1]]), np.array([b[0], top, b[1]]), apex))
        faces.sort(key=lambda f_: -(f_[0][2] + f_[1][2]))
        for k, (a3, b3, ap) in enumerate(faces):
            tri = np.array([pr(a3)[:2], pr(b3)[:2], pr(ap)[:2]])
            lit = 0.7 + 0.35 * (1 if (a3[2] + b3[2]) / 2 > cz else 0) + 0.1 * math.cos(k * 1.7)
            ctx.set_source_rgb(*np.clip(roof * lit, 0, 1))
            poly_path(ctx, tri, True); ctx.fill()
            ctx.set_source_rgba(*(roof * 0.4), 0.5); ctx.set_line_width(1.2)
            poly_path(ctx, tri, True); ctx.stroke()
        return
    # gable roof: ridge along local x
    r0 = np.array([cx - (w / 2 + 0.6) * c, top + h * 0.45, cz - (w / 2 + 0.6) * s])
    r1 = np.array([cx + (w / 2 + 0.6) * c, top + h * 0.45, cz + (w / 2 + 0.6) * s])
    ov = 0.7
    # eave corners (overhang along local z)
    def E(dx, dz):
        return np.array([cx + dx * c - dz * s, top, cz + dx * s + dz * c])
    near = [E(-w / 2 - 0.6, -d / 2 - ov), E(w / 2 + 0.6, -d / 2 - ov), r1, r0]
    far = [E(-w / 2 - 0.6, d / 2 + ov), E(w / 2 + 0.6, d / 2 + ov), r1, r0]
    for (poly3, lit) in ((far, 1.12), (near, 0.82)):
        q = np.array([pr(p_)[:2] for p_ in poly3])
        paint_stone_quad(ctx, rs, q, np.clip(roof * lit, 0, 1), hl=False, strokes=3)
        # tile rows
        for k in range(1, 9):
            t_ = k / 9
            pa = q[0] * (1 - t_) + q[3] * t_; pb = q[1] * (1 - t_) + q[2] * t_
            ctx.set_source_rgba(*(roof * 0.42), 0.55); ctx.set_line_width(1.1)
            ctx.move_to(*pa); ctx.line_to(*pb); ctx.stroke()
            for j in range(3):
                u_ = rs.uniform(0.1, 0.9)
                pc = pa * (1 - u_) + pb * u_
                ctx.set_source_rgba(*np.clip(roof * rs.uniform(0.7, 1.35), 0, 1), 0.55)
                ctx.rectangle(pc[0], pc[1] - 3, rs.uniform(4, 9), 4); ctx.fill()
    qr = pr(r0)[:2], pr(r1)[:2]
    ctx.set_source_rgba(*np.clip(roof * 0.6, 0, 1), 0.9); ctx.set_line_width(2.2)
    ctx.move_to(*qr[0]); ctx.line_to(*qr[1]); ctx.stroke()
    ctx.set_source_rgba(1.0, 0.93, 0.68, 0.85); ctx.set_line_width(1.6)
    ctx.move_to(qr[0][0], qr[0][1] - 1.5); ctx.line_to(qr[1][0], qr[1][1] - 1.5); ctx.stroke()


def kelp_beds():
    rs = RS(555)
    beds = []
    for (cx, cz) in world_blocks():
        if rs.rand() < 0.28:
            beds.append((cx + rs.uniform(-6, 6), cz + rs.uniform(-6, 6), rs.uniform(10, 16)))
    return beds


def towers_list():
    rs = RS(808)
    sites = [(-36, 66, 13.0), (36, 30, 12.0), (-72, 30, 13.5), (-36, -6, 12.0), (0, 102, 13.0), (36, 102, 12.0), (72, 66, 12.5), (-72, 102, 11.5), (-36, 138, 12.0), (0, -6, 11.0)]
    out = []
    for (x, z, h) in sites:
        if x > land_edge(z) - 14:
            continue
        out.append((float(x), float(z), h))
    return out


def build():
    import time
    t0 = time.time()
    rs = RS(1802)
    yy, xx = np.mgrid[0:PHD, 0:PWD].astype(np.float32)
    # seabed light: warm sand, hazier toward the top of the frame
    tt = yy / PHD
    und = (C('#f0d49c')[None, None] * (0.78 + 0.22 * tt[..., None]) + C('#9ed6b0')[None, None] * (1 - tt[..., None]) * 0.22).astype(np.float32)
    cv = Cv(PWD, PHD); cv.set_rgb(np.clip(und, 0, 1)); ctx = cv.ctx
    nz = fbm(PHD, PWD, 3, cell=260, octaves=4)

    def cf(xs, ys):
        ix = np.clip(xs.astype(int), 0, PWD - 1); iy = np.clip(ys.astype(int), 0, PHD - 1)
        v = nz[iy, ix][:, None]
        return np.clip(und[iy, ix] * (1 + 0.07 * v), 0, 1)
    paint_field(ctx, (0, 0, PWD, PHD), cf, rs, angle=-8, bw=80, blen=320, alpha=0.5, dry=0.15, density=1.0)
    # land and shoreline (upper right)
    shore = [(land_edge(z), z) for z in np.linspace(-60, 180, 40)]
    land_poly = np.array([pr([x, 3.0, z])[:2] for (x, z) in shore] + [pr([320, 3.0, 180])[:2], pr([320, 3.0, -60])[:2]])
    ctx.save()
    poly_path(ctx, land_poly, True)
    ctx.clip()
    def land_col(xs, ys):
        return np.array([mix(C('#7d9a4a'), C('#b6a768'), (math.sin(x * 0.004 + y * 0.006) * 0.5 + 0.5)) for x, y in zip(xs, ys)])
    paint_field(ctx, (0, 0, PWD, PHD), land_col, rs, angle=-30, bw=46, blen=240, alpha=0.9, dry=0.15, density=1.2)
    # fields, hedges and a few trees
    for k in range(200):
        x = rs.uniform(110, 300); z = rs.uniform(-40, 170)
        if x < land_edge(z) + 8:
            continue
        p = pr([x, 3.0, z])[:2]
        s_ = float(CAM.scale_at(np.array([x, 3.0, z]))) * rs.uniform(2.0, 4.5)
        ctx.set_source_rgba(*mix(C('#3a6a3a'), C('#5f8a3f'), rs.rand()), 0.9)
        ctx.arc(p[0], p[1], s_, 0, 2 * math.pi); ctx.fill()
        ctx.set_source_rgba(0.08, 0.2, 0.1, 0.3); ctx.arc(p[0] - s_ * 0.3, p[1] + s_ * 0.5, s_ * 0.9, 0, 2 * math.pi); ctx.fill()
    ctx.restore()
    # beach band and breaking foam along the shore
    sp = np.array([pr([land_edge(z) - 1.5, 0.0, z])[:2] for z in np.linspace(-60, 180, 60)])
    ink_poly(ctx, sp, np.full(len(sp), 26), C('#f2e2b0'), alpha=0.95)
    ink_poly(ctx, sp + np.array([-18, 0]), np.full(len(sp), 14), C('#bfe8d8'), alpha=0.6)
    for k in range(60):
        i = rs.randint(0, len(sp) - 6)
        ink_poly(ctx, sp[i:i + 6] + np.array([-26 + rs.randn() * 4, 0]), np.full(6, 3.5) * taper(6, 0.3, 0.3, 0.1), C('#ffffff'), alpha=0.8)
    # ----- the drowned town
    blocks = world_blocks()
    # streets: sandy lanes between blocks, a plaza around the belfry
    for (cx, cz) in blocks:
        pass
    for z in np.arange(-6.0 - 18, 180, 36.0):
        a = pr([-210, SEABED + 0.1, z])[:2]; b = pr([land_edge(z) - 4, SEABED + 0.1, z])[:2]
        ink_poly(ctx, straight(a[0], a[1], b[0], b[1], 0.0, 12), np.full(12, float(CAM.scale_at(np.array([0, SEABED, z])) * 9.0)), C('#d9bf86'), alpha=0.9)
    for x in np.arange(-198.0, 90, 36.0):
        a = pr([x, SEABED + 0.1, -50])[:2]; b = pr([x, SEABED + 0.1, 190])[:2]
        ink_poly(ctx, straight(a[0], a[1], b[0], b[1], 0.0, 16), np.full(16, float(CAM.scale_at(np.array([x, SEABED, 60])) * 9.0)), C('#d9bf86'), alpha=0.9)
    # plaza
    th = np.linspace(0, 2 * math.pi, 60)
    pl = np.array([pr([BELFRY[0] + 28 * math.cos(a), SEABED + 0.12, BELFRY[1] + 28 * math.sin(a)])[:2] for a in th])
    ctx.set_source_rgb(*C('#eedaa2'))
    poly_path(ctx, pl, True); ctx.fill()
    for k in range(5):
        ring = np.array([pr([BELFRY[0] + (28 - 5 * k) * math.cos(a), SEABED + 0.13, BELFRY[1] + (28 - 5 * k) * math.sin(a)])[:2] for a in th])
        ctx.set_source_rgba(0.55, 0.45, 0.3, 0.25); ctx.set_line_width(2.0)
        poly_path(ctx, ring, True); ctx.stroke()
    # kelp-garden ground
    beds = kelp_beds()
    for (x, z, r) in beds:
        pts = np.array([pr([x + r * math.cos(a) * rs.uniform(0.9, 1.1), SEABED + 0.1, z + r * math.sin(a) * rs.uniform(0.9, 1.1)])[:2] for a in th[::4]])
        ctx.set_source_rgba(*C('#7a9a4a'), 0.85); poly_path(ctx, pts, True); ctx.fill()
        # coral clumps
        for k in range(rs.randint(5, 10)):
            a = rs.uniform(0, 2 * math.pi); rr = rs.uniform(0, r * 0.8)
            cx_, cz_ = x + rr * math.cos(a), z + rr * math.sin(a)
            base = pr([cx_, SEABED, cz_])[:2]
            sc = float(CAM.scale_at(np.array([cx_, SEABED, cz_])))
            col = [C('#e0663f'), C('#e888a0'), C('#b06ac0'), C('#f0b050')][rs.randint(4)]
            for j in range(rs.randint(4, 9)):
                ang = rs.uniform(-1.0, 1.0); ln = rs.uniform(1.4, 3.4) * sc
                pts_ = np.array([base, base + np.array([math.sin(ang) * ln * 0.5, -ln * 0.5]), base + np.array([math.sin(ang) * ln * 1.1, -ln])])
                ink_poly(ctx, pts_, np.array([sc * 0.9, sc * 0.6, sc * 0.2]), col, alpha=0.95)
    # buildings, far to near
    items = []
    for (cx, cz) in blocks:
        for (ox, oz) in ((-9, -9), (9, -9), (-9, 9), (9, 9)):
            if any(math.hypot(cx - bx, cz - bz) < 12 for (bx, bz, br) in beds) and rs.rand() < 0.8:
                continue
            if rs.rand() < 0.07:
                continue
            w = rs.uniform(9, 13); d = rs.uniform(8, 12); h = rs.uniform(4.5, 8.0)
            items.append(dict(cx=cx + ox + rs.uniform(-2, 2), cz=cz + oz + rs.uniform(-2, 2), w=w, d=d, h=h,
                              wall=PAL_WALL[rs.randint(len(PAL_WALL))] * rs.uniform(0.92, 1.08), roof=PAL_ROOF[rs.randint(len(PAL_ROOF))] * rs.uniform(0.9, 1.1),
                              rot=rs.choice([0.0, math.pi / 2]) + rs.uniform(-0.04, 0.04), spire=False))
    tw = towers_list()
    for (x, z, h) in tw:
        items.append(dict(cx=x, cz=z, w=7.0, d=7.0, h=h, wall=C('#c9ab80'), roof=C('#9a4a3a'), rot=rs.uniform(-0.05, 0.05), spire=True))
    # harbour: quay and breakwater, boats
    items.sort(key=lambda it: -it['cz'])
    for it in items:
        draw_house(ctx, rs, it['cx'], it['cz'], it['w'], it['d'], it['h'], it['wall'], it['roof'], it['rot'], spire=it['spire'])
    # harbour wall + jetty near the shore (stone, golden), plus boats on the water
    for (z0, z1) in ((20, 100),):
        pts_ = [(land_edge(z) - 7, z) for z in np.linspace(z0, z1, 24)]
        q1 = np.array([pr([x, SEABED + 3.5, z])[:2] for (x, z) in pts_])
        q0 = np.array([pr([x, SEABED, z])[:2] for (x, z) in pts_])
        ctx.set_source_rgb(*C('#b89a6a'))
        poly_path(ctx, np.concatenate([q1, q0[::-1]]), True); ctx.fill()
        ink_poly(ctx, q1, np.full(len(q1), 12), C('#efe0b0'))
    arm = [(land_edge(18) - 6, 18), (land_edge(18) - 22, 8), (land_edge(18) - 40, -4), (land_edge(18) - 52, -22)]
    arm = catmull(np.array(arm), 8)
    aq = np.array([pr([x, SEABED + 3.0, z])[:2] for (x, z) in arm])
    ink_poly(ctx, aq, np.full(len(aq), 16), C('#d9bf8a'))
    ink_poly(ctx, aq + np.array([0, -4]), np.full(len(aq), 7), C('#f4e6b8'))
    for k in range(16):
        z = rs.uniform(26, 96)
        x = land_edge(z) - rs.uniform(14, 30)
        p = pr([x, SEABED + 3.8, z])[:2]
        sc = float(CAM.scale_at(np.array([x, 0, z])))
        hull = np.array([(p[0] - 3.2 * sc, p[1]), (p[0] + 3.2 * sc, p[1]), (p[0] + 2.4 * sc, p[1] + 1.1 * sc), (p[0] - 2.4 * sc, p[1] + 1.1 * sc)])
        ctx.set_source_rgb(*[C('#d8d2c0'), C('#c85a3a'), C('#3a6a86')][rs.randint(3)])
        poly_path(ctx, hull, True); ctx.fill()
        ink_poly(ctx, np.array([p, p + np.array([0, -4.5 * sc])]), np.array([sc * 0.2, sc * 0.2]), C('#4a3a2a'))
    under = cv.rgb()
    # water: golden-turquoise veil, deeper toward distance, then paper tooth
    veil = C('#d6f0c8')[None, None, :] * np.ones((PHD, PWD, 1), np.float32)
    k_ = 0.04 + 0.20 * (1 - tt[..., None]) ** 1.6
    under = under * (1 - k_) + veil * k_
    under = gouache_finish(np.clip(under, 0, 1), seed=21)
    np.save(os.path.join(PLATES, 's8_under.npy'), u8(under))
    print('s8 under', time.time() - t0, flush=True)
    # the belfry piercing the surface: its drowned shaft (painted into a separate layer below) and the above-water part
    cvb = Cv(PWD, PHD)
    cb = cvb.ctx
    rsb = RS(33)
    # drowned shaft
    draw_house(cb, rsb, BELFRY[0], BELFRY[1], 9.0, 9.0, 16.0, C('#7fa09a'), C('#6a8a86'), 0.0, spire=False, shadow=False)
    ra, rla = cvb.arr()
    save_pm(os.path.join(PLATES, 's8_shaft.npy'), ra, rla)
    tcv, T, vis = paint_tower(CAM, seed=9, cx=BELFRY[0], cz=BELFRY[1], rot=26.0, vmin=0.0, barn=False)
    ta_rgb, ta = tcv.arr()
    save_pm(os.path.join(PLATES, 's8_belfry.npy'), ta_rgb, ta)
    print('s8 belfry', time.time() - t0, flush=True)
    # caustic nets (6 drawings), projected onto the seabed
    from scipy.spatial import Voronoi
    for k in range(6):
        rr = RS(300 + k)
        pts = np.stack([rr.uniform(-210, 120, 2600), rr.uniform(-60, 200, 2600)], 1)
        vor = Voronoi(pts)
        cc = Cv(PWD, PHD); c2 = cc.ctx
        for (i, j) in vor.ridge_vertices:
            if i < 0 or j < 0:
                continue
            p0, p1 = vor.vertices[i], vor.vertices[j]
            if not (-215 < p0[0] < 125 and -65 < p0[1] < 205 and -215 < p1[0] < 125 and -65 < p1[1] < 205):
                continue
            a_ = pr([p0[0], SEABED, p0[1]]); b_ = pr([p1[0], SEABED, p1[1]])
            if a_[2] < 1 or b_[2] < 1:
                continue
            if p0[0] > land_edge(p0[1]) - 2:
                continue
            w = float(np.clip(CAM.f * 0.25 / a_[2], 0.8, 3.5))
            c2.set_source_rgba(1.0, 0.98, 0.78, 0.15)
            c2.set_line_width(w)
            c2.move_to(a_[0], a_[1]); c2.line_to(b_[0], b_[1]); c2.stroke()
        ca, cl = cc.arr()
        ca = cv2.GaussianBlur(ca, (0, 0), 1.0); cl = cv2.GaussianBlur(cl, (0, 0), 1.0)
        save_pm(os.path.join(PLATES, f's8_caustic{k}.npy'), ca, cl)
    print('s8 done', time.time() - t0, flush=True)


def Pl(name, rgba=False):
    key = name
    if key not in _C:
        a = np.load(os.path.join(PLATES, name + '.npy')).astype(np.float32) / 255.0
        _C[key] = a
    return _C[key]


# ------------------------------------------------------------------ the school
def ribbon():
    if 'ribbon' in _C:
        return _C['ribbon']
    ctrl = [(-95, -42), (-62, -30), (-34, -8), (-18, 8)]
    th0 = math.radians(205)
    turns = 1.75
    for a in np.linspace(0, turns * 2 * math.pi, 40):
        th = th0 - a
        r = 24 + 7 * (a / (turns * 2 * math.pi)) ** 1.2 + 2.5 * math.sin(a * 1.5)
        ctrl.append((BELFRY[0] + r * math.cos(th), BELFRY[1] + r * math.sin(th)))
    ctrl += [(34, 58), (60, 82), (92, 108), (126, 130), (165, 150)]
    ctrl = np.array(ctrl, float)
    ys = np.linspace(-3.5, -5.5, len(ctrl)) + 1.2 * np.sin(np.linspace(0, 9, len(ctrl)))
    P3 = np.stack([ctrl[:, 0], ys, ctrl[:, 1]], 1)
    path = catmull(P3, 10)
    seglen = np.hypot(*np.diff(path[:, [0, 2]], axis=0).T)
    L = np.concatenate([[0], np.cumsum(seglen)])
    _C['ribbon'] = (path, L)
    return _C['ribbon']


def fish_params(n=5400):
    if 'fp' in _C:
        return _C['fp']
    rs = RS(2718)
    fp = dict(
        s0=rs.rand(n), off=rs.randn(n), voff=rs.randn(n), L=rs.uniform(0.9, 1.9, n), wr=rs.uniform(0.15, 0.30, n),
        tail=rs.uniform(0.22, 0.42, n), ph=rs.uniform(0, 2 * math.pi, n), br=rs.uniform(0.74, 1.0, n), tint=rs.randint(0, 4, n),
        speed=rs.uniform(0.92, 1.12, n), fl=rs.uniform(0.7, 1.4, n), back=rs.uniform(0.25, 0.5, n), sd=rs.randint(0, 1 << 20, n))
    _C['fp'] = fp
    return fp


def draw_fish(ctx, t, nmax=5400, alpha=1.0):
    path, L = ribbon()
    fp = fish_params()
    n = nmax
    total = L[-1]
    v = 15.0 / total          # ribbon-lengths per second
    u = (fp['s0'][:n] + v * t * fp['speed'][:n]) % 1.0
    s = u * (total - 1.0)
    idx = np.searchsorted(L, s).clip(1, len(L) - 1)
    f_ = (s - L[idx - 1]) / np.maximum(L[idx] - L[idx - 1], 1e-6)
    P = path[idx - 1] * (1 - f_[:, None]) + path[idx] * f_[:, None]
    Tn = path[np.minimum(idx + 2, len(path) - 1)] - path[np.maximum(idx - 2, 0)]
    Tn = Tn / (np.linalg.norm(Tn, axis=1, keepdims=True) + 1e-9)
    nrm = np.stack([-Tn[:, 2], np.zeros(n), Tn[:, 0]], 1)
    width = 4.0 + 2.6 * np.sin(u * 14 + 1.0) + 3.5 * np.sin(u * math.pi)
    # swirl of the cross-section along the ribbon
    ang = u * 40.0
    Pw = P + nrm * (fp['off'][:n, None] * width[:, None] * np.cos(ang)[:, None] * 0.55) + np.array([0, 1, 0]) * (fp['voff'][:n, None] * width[:, None] * 0.35 + 2.2 * np.sin(ang)[:, None] * width[:, None] * 0.25)
    Pw[:, 1] = np.clip(Pw[:, 1], SEABED + 2.0, -1.2)
    S0 = CAM.project(Pw)
    S1 = CAM.project(Pw + Tn * 1.5)
    heading = S1[:, :2] - S0[:, :2]
    hl = np.hypot(heading[:, 0], heading[:, 1]) + 1e-6
    hx, hy = heading[:, 0] / hl, heading[:, 1] / hl
    scale = CAM.f / np.maximum(S0[:, 2], 1.0)
    fade = np.minimum(1.0, np.minimum(u / 0.04, (1 - u) / 0.04))
    order = np.argsort(-S0[:, 2])
    tints = np.array([(0.86, 0.92, 0.95), (0.96, 0.93, 0.84), (0.80, 0.90, 0.96), (0.92, 0.95, 0.90)])
    for i in order:
        a = fade[i] * alpha
        if a < 0.05:
            continue
        x, y = S0[i, 0], S0[i, 1]
        if x < -40 or x > PWD + 40 or y < -40 or y > PHD + 40:
            continue
        Ln = fp['L'][i] * scale[i] * 2.0
        if Ln < 3.5:
            continue
        w = Ln * fp['wr'][i]
        ph = fp['ph'][i] + t * 9.0 * fp['fl'][i]
        cth, sth = hx[i], hy[i]
        # body outline in fish space (x along heading), with a travelling lateral wave
        xs = np.array([0.50, 0.38, 0.18, -0.05, -0.22, -0.34, -0.40]) * Ln
        hw = np.array([0.0, 0.46, 0.50, 0.40, 0.25, 0.13, 0.10]) * w
        wave = np.sin(ph + xs / Ln * 5.5) * w * 0.35 * (0.2 + (0.5 - xs / Ln) * 1.1)
        up = [(xx, ww + wv) for xx, ww, wv in zip(xs, hw, wave)]
        dn = [(xx, -ww * 0.92 + wv) for xx, ww, wv in zip(xs[::-1], hw[::-1], wave[::-1])]
        tl = fp['tail'][i] * Ln
        tw_ = w * (0.9 + 0.5 * math.sin(ph + 1.0))
        tail = [(-0.40 * Ln - tl, tw_ + wave[-1]), (-0.37 * Ln - tl * 0.35, wave[-1]), (-0.40 * Ln - tl, -tw_ + wave[-1])]
        pts = up + tail + dn
        ptsw = [(x + px * cth - py * sth, y + px * sth + py * cth) for (px, py) in pts]
        br = fp['br'][i]
        tint = tints[fp['tint'][i]] * br
        ctx.set_source_rgba(tint[0], tint[1], tint[2], 0.95 * a)
        poly_path(ctx, np.array(ptsw), True)
        ctx.fill()
        if Ln > 9:
            # darker back, bright belly line, tiny eye
            back = [(x + px * cth - py * sth, y + px * sth + py * cth) for (px, py) in
                    [(xx, ww * 0.95 + wv) for xx, ww, wv in zip(xs, hw, wave)] + [(xx, ww * 0.1 + wv) for xx, ww, wv in zip(xs[::-1], hw[::-1], wave[::-1])]]
            ctx.set_source_rgba(0.38, 0.5, 0.58, 0.55 * a)
            poly_path(ctx, np.array(back), True)
            ctx.fill()
            ex, ey = 0.36 * Ln, 0.1 * w
            ctx.set_source_rgba(0.08, 0.1, 0.14, 0.9 * a)
            ctx.arc(x + ex * cth - ey * sth, y + ex * sth + ey * cth, max(0.7, w * 0.08), 0, 2 * math.pi)
            ctx.fill()
        if Ln > 14:
            ctx.set_source_rgba(0.1, 0.18, 0.24, 0.5 * a)
            ctx.set_line_width(0.8)
            poly_path(ctx, np.array(ptsw), True)
            ctx.stroke()
        if Ln > 7:
            # glint flash that travels down the school
            g = 0.5 + 0.5 * math.sin(t * 7.0 + fp['sd'][i] % 6.28)
            if g > 0.8:
                ctx.set_source_rgba(1, 1, 0.9, 0.85 * a * (g - 0.8) * 5)
                ctx.arc(x, y, max(1.0, w * 0.35), 0, 2 * math.pi)
                ctx.fill()


# ------------------------------------------------------------- bells ringing in the towers
def light_columns(ctx, t):
    tw = towers_list() + [(BELFRY[0], BELFRY[1], 17.0)]
    for k, (x, z, h) in enumerate(tw):
        rsk = RS(1000 + k)
        per = 0.95 + 0.25 * rsk.rand()
        off = rsk.rand() * per
        u = ((t + off) / per) % 1.0
        pulse = (1 - u) ** 1.6
        p0 = pr([x, SEABED + h - 1.5, z])
        p1 = pr([x, SEABED + h + 30.0, z])
        sc = float(CAM.scale_at(np.array([x, SEABED + h, z])))
        wd = sc * (3.0 + 5.5 * u)
        g = cairo.LinearGradient(p0[0], p0[1], p1[0], p1[1])
        g.add_color_stop_rgba(0, 1.0, 0.92, 0.62, 0.55 * pulse)
        g.add_color_stop_rgba(1, 1.0, 0.85, 0.5, 0.0)
        ctx.set_source(g)
        ctx.move_to(p0[0] - wd * 0.4, p0[1]); ctx.line_to(p1[0] - wd, p1[1]); ctx.line_to(p1[0] + wd, p1[1]); ctx.line_to(p0[0] + wd * 0.4, p0[1]); ctx.close_path(); ctx.fill()


def draw_bell_rings(ctx, t):
    tw = towers_list()
    for k, (x, z, h) in enumerate(tw + [(BELFRY[0], BELFRY[1], 17.0)]):
        rsk = RS(1000 + k)
        per = 0.95 + 0.25 * rsk.rand()
        off = rsk.rand() * per
        for j in range(3):
            u = ((t + off) / per + j / 3.0) % 1.0
            y_b = SEABED + h - 1.5
            y_r = y_b + (0.0 - y_b) * u ** 1.1
            rho = 2.0 + 44.0 * u ** 0.75
            a = (1 - u) ** 1.3 * 0.95
            th = np.linspace(0, 2 * math.pi, 70)
            P = np.stack([x + rho * np.cos(th), np.full(70, y_r), z + rho * np.sin(th)], 1)
            S_ = CAM.project(P)
            if np.any(S_[:, 2] < 5):
                continue
            wpx = float(np.clip(CAM.f * 1.0 * (1 - u * 0.5) / S_[:, 2].mean(), 2.0, 12.0))
            col = mix(np.array([1.0, 0.96, 0.78]), np.array([1.0, 0.82, 0.52]), 1 - u)
            i = 0
            n = len(th)
            while i < n - 2:
                Lg = rsk.randint(6, 14) + int(rsk.rand() * 4); gap = rsk.randint(2, 6)
                idx = np.arange(i, min(i + Lg, n)); i += Lg + gap
                if len(idx) < 3:
                    continue
                seg_ = S_[idx, :2]
                ink_poly(ctx, seg_, wpx * 1.9 * taper(len(seg_), 0.3, 0.3, 0.08) * (0.7 + 0.5 * rsk.rand()), (1.0, 0.8, 0.45), alpha=a * 0.28)
                ink_poly(ctx, seg_, wpx * taper(len(seg_), 0.3, 0.3, 0.08) * (0.7 + 0.5 * rsk.rand()), col, alpha=min(1.0, a * 1.15))


def draw_kelp(ctx, t):
    beds = kelp_beds()
    rs = RS(777)
    for (bx, bz, r) in beds:
        for k in range(26):
            a = rs.uniform(0, 2 * math.pi); rr = rs.uniform(0, r * 0.85)
            x, z = bx + rr * math.cos(a), bz + rr * math.sin(a)
            hgt = rs.uniform(4, 11)
            ph = rs.uniform(0, 6.28)
            pts = []
            for j in range(6):
                f_ = j / 5.0
                sway = math.sin(t * 1.6 + ph + f_ * 2.2) * 0.9 * f_ + 0.5 * math.sin(t * 0.9 + ph * 1.7) * f_
                pts.append(pr([x + sway, SEABED + hgt * f_, z + 0.4 * sway])[:2])
            wpx = float(CAM.scale_at(np.array([x, SEABED, z]))) * 0.5
            col = mix(C('#3f7a3a'), C('#a9c05a'), rs.rand())
            ink_poly(ctx, np.array(pts), np.linspace(wpx, wpx * 0.2, 6), col, alpha=0.85)


def glints(ctx, t, n=420):
    rs = RS(4242)
    for i in range(n):
        x = rs.uniform(0, PWD); y = rs.uniform(0, PHD)
        ph = rs.uniform(0, 6.28); sp = rs.uniform(1.5, 4.5)
        v = 0.5 + 0.5 * math.sin(t * sp + ph)
        if v < 0.82:
            continue
        r = rs.uniform(6, 22) * (v - 0.8) * 5
        star4(ctx, x, y, r, (1.0, 0.97, 0.8), rs, alpha=0.8)


def render_plate(f, t):
    under = Pl('s8_under').copy()
    # refraction: a slow living wobble of the seabed seen through the surface
    yy, xx = np.mgrid[0:PHD, 0:PWD].astype(np.float32)
    dx = 3.2 * np.sin(yy * 0.021 + t * 1.3) + 2.0 * np.sin(xx * 0.017 - t * 0.9 + yy * 0.01)
    dy = 2.2 * np.sin(xx * 0.019 + t * 1.1)
    under = cv2.remap(under, xx + dx, yy + dy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    cr, ca = Pl('s8_caustic%d' % ((f // 3) % 6))[..., :3], Pl('s8_caustic%d' % ((f // 3) % 6))[..., 3]
    img = over(under, cr, ca)
    # dynamic hand-drawn layer
    cv = Cv(PWD, PHD)
    ctx = cv.ctx
    draw_kelp(ctx, t)
    # the drowned shaft of the belfry
    shr, sha = Pl('s8_shaft')[..., :3], Pl('s8_shaft')[..., 3]
    a, al = cv.arr()
    img = over(img, a, al)
    img = over(img, shr * 0.55, sha * 0.55)
    # a golden veil over the drowned world (the water column)
    img = img * 0.86 + np.array([0.20, 0.17, 0.09], np.float32) * 0.5 * 0.0
    cv = Cv(PWD, PHD)
    ctx = cv.ctx
    light_columns(ctx, t)
    draw_bell_rings(ctx, t)
    draw_fish(ctx, t)
    # foam ring and ripples around the belfry on the surface
    bc = pr([BELFRY[0], 0.0, BELFRY[1]])[:2]
    sc = float(CAM.scale_at(np.array([BELFRY[0], 0.0, BELFRY[1]])))
    fx.plane_rings(ctx, bc[0], bc[1] + 6 * sc / 10, [4.4 * sc, 6.4 * sc + 2.0 * sc * ((t * 0.6) % 1), 9.5 * sc + 4 * sc * ((t * 0.6 + 0.5) % 1)],
                   [0.9, 0.55 * (1 - ((t * 0.6) % 1)), 0.4 * (1 - ((t * 0.6 + 0.5) % 1))], aspect=0.52, wid=5.0, col_hi=(1, 1, 0.95), col_lo=(0.3, 0.5, 0.4), seed=5)
    a, al = cv.arr()
    img = over(img, a, al)
    # the belfry above the surface
    br_, ba = Pl('s8_belfry')[..., :3], Pl('s8_belfry')[..., 3]
    img = over(img, br_, ba)
    cv = Cv(PWD, PHD)
    glints(cv.ctx, t)
    a, al = cv.arr()
    img = over(img, a, al)
    return img


def crest_layers():
    if 'crest' in _C:
        return _C['crest']
    out = []
    for k in range(8):
        cv = Cv(PWD, PHD)
        ctx = cv.ctx
        rb = RS(61)
        rs = RS(900 + k)
        for i in range(2400):
            x = rb.uniform(-60, PWD + 60); y = rb.uniform(-20, PHD + 20)
            ph = rb.uniform(0, 6.28)
            v = math.sin(2 * math.pi * k / 8 + ph)
            if v < -0.05:
                continue
            L = rb.uniform(30, 130) * (0.6 + y / PHD * 0.8)
            th_ = 1.6 + 2.6 * (y / PHD)
            x += 8 * math.sin(ph + k)
            pts = straight(x - L / 2, y, x + L / 2, y + rs.randn() * 0.8, bend=rs.randn() * 0.02, n=6)
            bristle(ctx, pts + np.array([0, th_ * 1.1]), th_ * 1.4, C('#2a6a60'), rs, nb=3, alpha=0.10 + 0.06 * v, ragged=0.4, step=7)
            bristle(ctx, pts, th_, C('#fff4c8'), rs, nb=3, alpha=0.16 + 0.22 * v, ragged=0.45, step=7)
        out.append(cv.arr())
    _C['crest'] = out
    return out


def god_rays(img, t):
    cv = Cv(PWD, PHD)
    ctx = cv.ctx
    rs = RS(88)
    for i in range(11):
        x0 = rs.uniform(-300, PWD + 200)
        wtop, wbot = rs.uniform(30, 90), rs.uniform(160, 330)
        dx = rs.uniform(420, 760)
        poly = np.array([(x0 - wtop, -100), (x0 + wtop, -100), (x0 + dx + wbot, PHD + 100), (x0 + dx - wbot, PHD + 100)])
        a = 0.035 + 0.03 * math.sin(t * 0.5 + i * 1.7)
        ctx.set_source_rgba(1.0, 0.93, 0.66, max(a, 0.0))
        poly_path(ctx, poly, True)
        ctx.fill()
    a, al = cv.arr()
    return img + a * 0.9


def grade_gold(img, amt=1.0):
    lum = img.mean(-1, keepdims=True)
    img = lum + (img - lum) * (1.0 + 0.38 * amt)
    img = img * np.array([1.05, 1.0, 0.94], np.float32) ** amt
    img = np.clip(img, 0, 1.2)
    return img


def render(f, t=None):
    t = f / FPS if t is None else t
    plate = render_plate(f, t)
    cr, ca = crest_layers()[(f // 3) % 8]
    plate = over(plate, cr, ca)
    plate = god_rays(plate, t)
    plate = grade_gold(plate)
    # golden bloom over the belfry
    bc = pr([BELFRY[0], 2.0, BELFRY[1]])[:2]
    yy, xx = np.mgrid[0:PHD, 0:PWD].astype(np.float32)
    plate = plate + np.exp(-(np.hypot(xx - bc[0], yy - bc[1]) / 380.0) ** 1.4)[..., None] * np.array([1.0, 0.78, 0.4], np.float32) * 0.09
    # camera move: slow push in while drifting toward the belfry
    u = seg(t, 0.0, 8.0)
    z = 0.79 + 0.16 * float(ease_io(u, 1.3))
    cx0 = PWD / 2 + 25 * u
    cy0 = PHD / 2 - 18 * u
    M = np.array([[z, 0, W / 2 - z * cx0], [0, z, H / 2 - z * cy0]], np.float32)
    img = cv2.warpAffine(plate, M, (W, H), flags=cv2.INTER_AREA if z < 1.0 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    return img


if __name__ == '__main__':
    import sys
    if sys.argv[1:] == ['build']:
        build()
    else:
        import time
        fr = [int(a) for a in sys.argv[1:]] or [30]
        for f in fr:
            t0 = time.time()
            img = render(f)
            print(f, time.time() - t0, flush=True)
            out = finish(img, f)
            cv2.imwrite(os.path.join(WORK, f's8_{f}.png'), cv2.cvtColor(u8(out), cv2.COLOR_RGB2BGR))
