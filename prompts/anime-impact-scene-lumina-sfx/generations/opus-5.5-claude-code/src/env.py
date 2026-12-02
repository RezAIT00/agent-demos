"""World: sunset sky, cloud sea, stone causeway with a round arena, distant peaks."""
import math
import numpy as np
import skia
import cv2
from core import *

SUN = norm(np.array([-0.35, 0.075, -1.0]))
CLOUD_Y = -42.0

PAL = dict(
    zenith='#141a45', high='#3b3577', mid='#8a4f8f', low='#ff8a66', hor='#ffd393', sun='#fff4d6',
    c_sh='#6a5a98', c_lit='#f7b08c', c_hi='#ffe4b8', c_haze='#f2a985', ocean='#0b1630',
    stone_top='#e7b993', stone_side='#c48469', stone_sh='#55466c', stone_line='#2e2238', stone_dark='#3d3152',
)


def pal(k, P=None):
    P = P or PAL
    return hexc(P[k])


# ------------------------------------------------------------------ sky
def sky(cam, P=None, step=2, sun_boost=1.0):
    """numpy sky gradient (h,w,3) float"""
    d = cam.ray_dirs(step)
    e = d[..., 1]
    stops = [(-0.2, pal('c_haze', P)), (0.0, pal('hor', P)), (0.05, pal('low', P)), (0.16, pal('mid', P)),
             (0.33, pal('high', P)), (0.65, pal('zenith', P))]
    xs = np.array([s_[0] for s_ in stops], np.float32)
    out = np.empty(d.shape[:2] + (3,), np.float32)
    for ch in range(3):
        out[..., ch] = np.interp(e, xs, np.array([s_[1][ch] for s_ in stops], np.float32))
    cosang = np.clip(d @ SUN.astype(np.float32), -1, 1)
    ang = np.arccos(cosang)
    sunc = np.array(pal('sun', P), np.float32)
    lowc = np.array(pal('low', P), np.float32)
    g1 = np.exp(-(ang / 0.25) ** 2)[..., None] * 0.55 * sun_boost
    g2 = np.exp(-(ang / 0.06) ** 2)[..., None] * 0.6 * sun_boost
    disk = np.clip((0.022 - ang) / 0.003, 0, 1)[..., None] * sun_boost
    out = out + lowc * g1 * 0.6 + sunc * g2
    out = out * (1 - disk) + sunc * 1.25 * disk
    if step > 1:
        out = cv2.resize(out, (cam.w, cam.h), interpolation=cv2.INTER_LINEAR)
    return out


# ------------------------------------------------------------------ cloud data
def _make_cloudsea():
    """billow clusters: (x, y, z, size, seed)"""
    rng = np.random.default_rng(42)
    pts = []
    for (n, r0, r1, sz, k) in [(420, 0, 300, (7, 16), 6), (700, 300, 1100, (14, 30), 6), (700, 1100, 3000, (28, 60), 5), (500, 3000, 7000, (60, 140), 4)]:
        rr = np.sqrt(rng.uniform(r0 ** 2, r1 ** 2, n))
        th = rng.uniform(0, 2 * np.pi, n)
        for i in range(n):
            cx, cz = rr[i] * math.cos(th[i]), rr[i] * math.sin(th[i])
            s0 = rng.uniform(*sz)
            tall = rng.random() < 0.12
            for j in range(k):
                ox, oz = rng.normal(0, 1.3) * s0, rng.normal(0, 0.9) * s0
                s = s0 * rng.uniform(0.55, 1.1) * (1.3 if tall and j == 0 else 1)
                y = CLOUD_Y + rng.normal(0, 0.2) * s0 + (s0 * 0.9 if tall and j == 0 else 0)
                pts.append((cx + ox, y, cz + oz, s, rng.integers(0, 1 << 30)))
    return np.array(pts)


CLOUDSEA = _make_cloudsea()


def puff_shape(seed, k=6):
    r = np.random.default_rng(int(seed))
    circ = []
    for i in range(k):
        a = (i / (k - 1) - 0.5) * 2.6 + r.normal(0, 0.12)
        circ.append((math.sin(a) * 1.0 + r.normal(0, 0.08), -abs(math.cos(a)) * 0.45 + r.normal(0, 0.1) + 0.12, 0.42 + 0.3 * r.random()))
    circ.append((r.normal(0, 0.15), -0.35, 0.62 + 0.15 * r.random()))
    circ.sort(key=lambda q: -q[1])
    return circ


_PUFFS = [puff_shape(i) for i in range(64)]


def cloud_items(cam, P=None, t=0.0, haze_k=1.0, drift=(0, 0), push=None, min_px=1.0, light_dir2=None, heat_col=(1.0, 0.45, 0.4)):
    """returns painter items (depth, fn) for the cloud sea"""
    P = P or PAL
    pts = CLOUDSEA
    xyz = pts[:, :3].copy()
    xyz[:, 0] += drift[0] * t
    xyz[:, 2] += drift[1] * t
    size = pts[:, 3].copy()
    heat = np.zeros(len(pts))
    if push is not None:
        dx, dz, dy, heat, keep = push(xyz, size)
        xyz[:, 0] += dx
        xyz[:, 2] += dz
        xyz[:, 1] += dy
        size = size * keep
    pc = cam.proj(xyz)
    depth = pc[:, 2]
    rad = size * cam.f / np.maximum(depth, 1e-3)
    m = 2.2
    vis = (depth > 2) & (rad > min_px) & (pc[:, 0] > -rad * m) & (pc[:, 0] < cam.w + rad * m) & (pc[:, 1] > -rad * m) & (pc[:, 1] < cam.h + rad * m)
    idx = np.where(vis)[0]
    sh, lit, hi, haze = pal('c_sh', P), pal('c_lit', P), pal('c_hi', P), pal('c_haze', P)
    sun_px = cam.proj(cam.pos + SUN * 1e5)
    hz_dir = cam.proj(cam.pos + cam.fwd * 100 + np.array([cam.right[0], 0, cam.right[2]]) * 10)[:2] - cam.proj(cam.pos + cam.fwd * 100)[:2]
    roll = math.atan2(hz_dir[1], hz_dir[0])
    items = []
    for i in idx:
        x, y, r, dist = pc[i, 0], pc[i, 1], rad[i], depth[i]
        hz = clamp((dist / 3400.0) ** 0.75 * haze_k)
        if light_dir2 is None:
            ld = np.array([sun_px[0] - x, sun_px[1] - y])
            ld = ld / (np.linalg.norm(ld) + 1e-6)
            ld = norm(ld * 0.7 + np.array([0, -1.0]))
        else:
            ld = light_dir2
        hh = float(heat[i])
        csh = mix(sh, haze, hz * 0.8)
        clit = mix(lit, haze, hz * 0.55)
        chi = mix(hi, haze, hz * 0.35)
        if hh > 0:
            csh = mix(csh, mul(heat_col, 0.35), hh * 0.6)
            clit = mix(clit, mul(heat_col, 0.75), hh * 0.6)
            chi = mix(chi, heat_col, hh * 0.7)
        shape = _PUFFS[int(pts[i, 4]) % 64]
        items.append((dist, _puff_fn(x, y, r, roll, shape, ld, csh, clit, chi)))
    return items


def _puff_fn(x, y, r, roll, shape, ld, csh, clit, chi):
    def fn(c):
        c.save()
        c.translate(x, y)
        c.rotate(math.degrees(roll))
        l0 = ld[0] * math.cos(-roll) - ld[1] * math.sin(-roll)
        l1 = ld[0] * math.sin(-roll) + ld[1] * math.cos(-roll)
        flat = 0.6
        p1, p2, p3 = fillp(csh), fillp(chi), fillp(clit)
        for (ox, oy, rr) in shape:
            c.drawCircle(ox * r, oy * r * flat, rr * r, p1)
        for (ox, oy, rr) in shape:
            c.drawCircle(ox * r + l0 * rr * r * 0.4, oy * r * flat + l1 * rr * r * 0.4, rr * r * 0.7, p2)
        for (ox, oy, rr) in shape:
            c.drawCircle(ox * r + l0 * rr * r * 0.31, oy * r * flat + l1 * rr * r * 0.31, rr * r * 0.71, p3)
        c.restore()
    return fn


def cloud_sea(c, cam, **kw):
    for d, fn in sorted(cloud_items(cam, **kw), key=lambda q: -q[0]):
        fn(c)


def cloud_floor(c, cam, P=None, hole_r=0.0, hole_c=(0, 0)):
    """flat base colour of the cloud sea below horizon (so gaps don't show sky)."""
    P = P or PAL
    hor = cam.proj(cam.pos + np.array([cam.fwd[0], 0, cam.fwd[2]]) * 1e5)
    # build the plane quad far away
    R = 9000.0
    cx, cz = cam.pos[0], cam.pos[2]
    quad = np.array([[cx - R, CLOUD_Y - 8, cz - R], [cx + R, CLOUD_Y - 8, cz - R], [cx + R, CLOUD_Y - 8, cz + R], [cx - R, CLOUD_Y - 8, cz + R]])
    sp, _ = proj_poly(cam, quad, 1.0)
    if sp is None:
        return
    path = poly(sp)
    if hole_r > 1:
        th = np.linspace(0, 2 * np.pi, 72, endpoint=False)
        ring = np.stack([hole_c[0] + hole_r * np.cos(th), np.full_like(th, CLOUD_Y - 8), hole_c[1] + hole_r * np.sin(th)], -1)
        hp, _ = proj_poly(cam, ring, 1.0)
        if hp is not None:
            path = pdiff(path, poly(hp))
    y0 = hor[1]
    shd = lingrad((0, y0), (0, y0 + cam.h * 0.6), [mix(pal('c_haze', P), pal('c_lit', P), 0.3), pal('c_sh', P)])
    c.drawPath(path, fillp((1, 1, 1), shader=shd))


def ocean(c, cam, P=None):
    P = P or PAL
    R = 12000.0
    y = -420.0
    cx, cz = cam.pos[0], cam.pos[2]
    quad = np.array([[cx - R, y, cz - R], [cx + R, y, cz - R], [cx + R, y, cz + R], [cx - R, y, cz + R]])
    sp, _ = proj_poly(cam, quad, 1.0)
    if sp is None:
        return
    hor = cam.proj(cam.pos + np.array([cam.fwd[0], 0, cam.fwd[2]]) * 1e5)
    shd = lingrad((0, hor[1]), (0, hor[1] + cam.h * 0.7), [mix(pal('ocean', P), pal('c_sh', P), 0.5), pal('ocean', P)])
    c.drawPath(poly(sp), fillp((1, 1, 1), shader=shd))


# ------------------------------------------------------------------ sky clouds (at infinity)
def _make_skyclouds():
    rng = np.random.default_rng(5)
    cl = []
    # towering cumulus near the horizon
    for i in range(16):
        az = rng.uniform(-1.4, 1.4) + math.atan2(SUN[0], -SUN[2]) * 0
        el = rng.uniform(0.01, 0.06)
        size = rng.uniform(0.05, 0.14)
        circles = []
        for j in range(rng.integers(8, 16)):
            u = rng.normal(0, 0.55)
            v = abs(rng.normal(0, 0.6)) + 0.2
            circles.append((u, v * (1.4 if i % 3 == 0 else 0.8), rng.uniform(0.25, 0.5)))
        cl.append(('cu', az, el, size, circles))
    # long streaky altostratus bands
    return cl


SKYCLOUDS = _make_skyclouds()


def dir_from(az, el):
    # az measured around -Z (toward the sun side)
    return np.array([math.sin(az) * math.cos(el), math.sin(el), -math.cos(az) * math.cos(el)])


def sky_clouds(c, cam, P=None, t=0.0, alpha=1.0, hole=None):
    P = P or PAL
    sun_px = cam.proj(cam.pos + SUN * 1e5)
    sh, lit, hi = pal('mid', P), pal('low', P), pal('hor', P)
    for item in SKYCLOUDS:
        if item[0] == 'cu':
            _, az, el, size, circles = item
            az += t * 0.002
            center = cam.pos + dir_from(az, el) * 1e5
            pc = cam.proj(center)
            if cam.to_cam(center)[2] < 0:
                continue
            R = size * cam.f
            if pc[0] < -R * 2 or pc[0] > cam.w + R * 2:
                continue
            ld = np.array([sun_px[0] - pc[0], sun_px[1] - pc[1]])
            ld = norm(ld / (np.linalg.norm(ld) + 1e-6) * 0.7 + np.array([0, -1.0]) * 0.5)
            closeness = clamp(1 - abs(az - math.atan2(SUN[0], -SUN[2])) / 1.2)
            csh = mix(sh, pal('high', P), 0.35)
            clit = mix(lit, pal('sun', P), closeness * 0.4)
            pth = union([_circ(pc[0] + u * R, pc[1] - v * R, r * R) for u, v, r in circles])
            c.drawPath(pth, fillp(csh, alpha))
            c.save()
            c.clipPath(pth, skia.ClipOp.kIntersect, True)
            c.drawPath(shifted(pth, ld[0] * R * 0.12, ld[1] * R * 0.12), fillp(clit, alpha))
            crescent(c, pth, -ld[0] * R * 0.04, -ld[1] * R * 0.04, fillp(pal('sun', P), alpha * (0.4 + 0.6 * closeness)))
            # base shadow
            c.drawRect(skia.Rect(pc[0] - R * 3, pc[1] + R * 0.05, pc[0] + R * 3, pc[1] + R * 2), fillp(csh, alpha * 0.6))
            c.restore()
        else:
            _, az, el, length, th_ = item
            az += t * 0.003
            a = cam.proj(cam.pos + dir_from(az - length / 2, el) * 1e5)
            b = cam.proj(cam.pos + dir_from(az + length / 2, el + 0.01) * 1e5)
            if cam.to_cam(cam.pos + dir_from(az, el))[2] < 0:
                continue
            w_ = th_ * cam.f
            col = mix(pal('low', P), pal('mid', P), clamp(el * 3))
            pts = capsule2d((a[0], a[1]), w_ * 0.3, (b[0], b[1]), w_ * 0.5, 8)
            c.drawPath(smooth(pts), fillp(col, alpha * 0.75))
            pts2 = capsule2d((a[0], a[1] - w_ * 0.25), w_ * 0.15, (b[0], b[1] - w_ * 0.3), w_ * 0.25, 8)
            c.drawPath(smooth(pts2), fillp(mix(col, pal('hor', P), 0.6), alpha * 0.7))


def _circ(x, y, r):
    p = skia.Path()
    p.addCircle(x, y, max(r, 0.1))
    return p


# ------------------------------------------------------------------ peaks
PEAKS = [(-0.9, 3200, 260, 0.9), (-0.55, 4200, 420, 1.0), (0.25, 3600, 300, 0.8), (0.75, 2600, 200, 1.1), (1.25, 3900, 380, 1.0),
         (-1.5, 2400, 160, 0.9), (2.4, 3000, 260, 0.9), (-2.6, 3300, 300, 1.0), (3.1, 3500, 340, 1.0)]


def peaks(c, cam, P=None):
    P = P or PAL
    rng = np.random.default_rng(3)
    for k, (az, dist, hgt, wf) in enumerate(PEAKS):
        base = np.array([math.sin(az) * dist, CLOUD_Y, -math.cos(az) * dist])
        tan = np.array([math.cos(az), 0, math.sin(az)])
        pts3 = []
        n = 9
        r = np.random.default_rng(k + 10)
        for i in range(n + 1):
            u = i / n * 2 - 1
            y = (1 - abs(u) ** 1.3) * hgt + r.normal(0, hgt * 0.06) * (1 - abs(u))
            pts3.append(base + tan * u * hgt * 1.6 * wf + np.array([0, max(0, y), 0]))
        pts3.append(base + tan * hgt * 1.6 * wf + np.array([0, -60, 0]))
        pts3.append(base - tan * hgt * 1.6 * wf + np.array([0, -60, 0]))
        sp, d = proj_poly(cam, np.array(pts3), 5)
        if sp is None:
            continue
        hz = clamp(dist / 5000)
        col = mix(pal('c_sh', P), pal('c_haze', P), 0.45 + hz * 0.3)
        pth = poly(sp)
        c.drawPath(pth, fillp(col))
        # lit side (toward sun) + snow
        peak_i = int(np.argmax([p[1] for p in pts3[:n + 1]]))
        if cam.to_cam(pts3[peak_i])[2] < 5:
            continue
        top = cam.proj(pts3[peak_i])[:2]
        c.save()
        c.clipPath(pth, skia.ClipOp.kIntersect, True)
        sun_px = cam.proj(cam.pos + SUN * 1e5)
        side = -1 if sun_px[0] < top[0] else 1
        tri = [top, (top[0] + side * cam.w, top[1] + cam.w * 0.9), (top[0] + side * 0.03 * cam.w, top[1] + cam.w)]
        c.drawPath(poly(tri), fillp(mix(pal('c_lit', P), pal('c_haze', P), hz * 0.5), 0.85))
        e0, e1 = cam.proj(pts3[0]), cam.proj(pts3[n])
        snow_h = abs(e0[0] - e1[0]) * 0.18
        c.drawPath(poly([top, (top[0] - snow_h, top[1] + snow_h * 0.9), (top[0] - snow_h * 0.4, top[1] + snow_h * 0.7),
                         (top[0], top[1] + snow_h * 1.0), (top[0] + snow_h * 0.5, top[1] + snow_h * 0.6), (top[0] + snow_h, top[1] + snow_h * 0.85)]),
                   fillp(mix(pal('c_hi', P), pal('c_haze', P), hz * 0.4), 0.9))
        c.restore()


# ------------------------------------------------------------------ causeway
ARENA_R = 11.0
DECK_W = 4.0  # half width
PILLARS = [x for x in range(-220, 221, 24) if abs(x) > 14]


def box_faces(c0, size, R=None):
    """returns list of (poly world (4,3), normal)"""
    cx, cy, cz = c0
    sx, sy, sz = size[0] / 2, size[1] / 2, size[2] / 2
    v = np.array([[x, y, z] for x in (-sx, sx) for y in (-sy, sy) for z in (-sz, sz)])
    if R is not None:
        v = v @ R.T
    v = v + np.array(c0)
    F = [((0, 1, 3, 2), (-1, 0, 0)), ((4, 6, 7, 5), (1, 0, 0)), ((0, 4, 5, 1), (0, -1, 0)), ((2, 3, 7, 6), (0, 1, 0)),
         ((0, 2, 6, 4), (0, 0, -1)), ((1, 5, 7, 3), (0, 0, 1))]
    out = []
    for idx, n in F:
        nn = np.array(n, float)
        if R is not None:
            nn = R @ nn
        out.append((v[list(idx)], nn))
    return out


def stone_col(n, P=None, light=SUN, tint=None):
    P = P or PAL
    if n[1] > 0.7:
        base = pal('stone_top', P)
    else:
        lit = np.dot(n, norm(np.array([light[0], 0.0, light[2]])))
        base = pal('stone_side', P) if lit > 0.15 else (mix(pal('stone_sh', P), pal('stone_side', P), 0.25) if lit > -0.3 else pal('stone_sh', P))
    if n[1] < -0.5:
        base = mul(pal('stone_sh', P), 0.8)
    return base


class World:
    """static causeway geometry, drawn with painter's sort."""

    def __init__(self):
        self.boxes = []
        # deck segments (broken gaps far out)
        segs = [(-230, -60), (-56, -ARENA_R + 0.5), (ARENA_R - 0.5, 54), (59, 230)]
        for a, b in segs:
            self.boxes.append(((a + b) / 2, -0.9, 0, b - a, 1.8, DECK_W * 2, 'deck'))
        # parapets with gaps
        rng = np.random.default_rng(9)
        for a, b in segs:
            x = a
            while x < b:
                L = rng.uniform(3.5, 9)
                L = min(L, b - x)
                if rng.random() > 0.18 and L > 1:
                    for zs in (-1, 1):
                        h = 0.75 if rng.random() > 0.15 else rng.uniform(0.25, 0.6)
                        self.boxes.append((x + L / 2, h / 2, zs * (DECK_W - 0.25), L - 0.15, h, 0.5, 'wall'))
                x += L + rng.uniform(0.1, 0.4)
        for px in PILLARS:
            self.boxes.append((px, -30, 0, 4.2, 58, 5.6, 'pillar'))
            self.boxes.append((px, -2.2, 0, 5.2, 1.2, DECK_W * 2 + 0.8, 'cap'))
        # arena drum
        self.debris_seed = 1

    def draw(self, c, cam, P=None, cracks=0.0, lift=None, t=0.0, arena_glow=0.0, lw=1.0):
        for d, fn in sorted(self.items(cam, P, lw=lw), key=lambda q: -q[0]):
            fn(c)

    def items(self, cam, P=None, lw=1.0, skip_arena=False):
        P = P or PAL
        line = pal('stone_line', P)
        faces = []
        for (x, y, z, sx, sy, sz, kind) in self.boxes:
            for pw, n in box_faces((x, y, z), (sx, sy, sz)):
                ctr = pw.mean(0)
                if np.dot(n, cam.pos - ctr) <= 0:
                    continue
                sp, d = proj_poly(cam, pw, 0.2)
                if sp is None:
                    continue
                if np.all(sp[:, 0] < -50) or np.all(sp[:, 0] > cam.w + 50) or np.all(sp[:, 1] < -50) or np.all(sp[:, 1] > cam.h + 50):
                    continue
                dist = np.linalg.norm(ctr - cam.pos)
                faces.append((d, sp, n, kind, pw, dist))
        # arena platform (cylinder) faces
        if not skip_arena:
            faces += self._arena_faces(cam)
        items = []
        for d, sp, n, kind, pw, dist in faces:
            items.append((d, self._face_fn(cam, P, d, sp, n, kind, pw, dist, line, lw)))
        if not skip_arena:
            items.append((float(np.linalg.norm(cam.pos)) - 0.5, lambda c: self._arena_top(c, cam, P, 0, 0, lw)))
        return items

    def _face_fn(self, cam, P, d, sp, n, kind, pw, dist, line, lw):
        def fn(c):
            col = stone_col(n, P)
            hz = clamp((dist - 60) / 900)
            col = mix(col, pal('c_haze', P), hz * 0.75)
            pth = poly(sp)
            if kind == 'pillar':
                top = cam.proj(pw[np.argmax(pw[:, 1])])
                bot = cam.proj(pw[np.argmin(pw[:, 1])])
                shd = lingrad((top[0], top[1]), (bot[0], bot[1]), [col, mix(col, pal('c_sh', P), 0.6)])
                c.drawPath(pth, fillp((1, 1, 1), shader=shd))
            else:
                c.drawPath(pth, fillp(col))
            px_size = cam.f / max(d, 0.1)
            l_w = clamp(px_size * 0.04, 0.4, 3.0) * lw
            c.drawPath(pth, strokep(mix(line, pal('c_haze', P), hz * 0.6), l_w))
            if px_size > 4 and kind in ('deck', 'pillar', 'cap', 'arena_side'):
                self._face_detail(c, cam, pw, n, kind, mix(line, col, 0.45 + hz * 0.4), px_size, P)
        return fn

    def _arena_faces(self, cam):
        out = []
        n = 48
        th = np.linspace(0, 2 * np.pi, n + 1)
        for i in range(n):
            a, b = th[i], th[i + 1]
            p = np.array([[ARENA_R * math.cos(a), 0, ARENA_R * math.sin(a)], [ARENA_R * math.cos(b), 0, ARENA_R * math.sin(b)],
                          [ARENA_R * 0.86 * math.cos(b), -5.5, ARENA_R * 0.86 * math.sin(b)], [ARENA_R * 0.86 * math.cos(a), -5.5, ARENA_R * 0.86 * math.sin(a)]])
            nrm = norm(np.array([math.cos((a + b) / 2), 0.15, math.sin((a + b) / 2)]))
            ctr = p.mean(0)
            if np.dot(nrm, cam.pos - ctr) <= 0:
                continue
            sp, d = proj_poly(cam, p, 0.2)
            if sp is None:
                continue
            out.append((d, sp, nrm, 'arena_side', p, np.linalg.norm(ctr - cam.pos)))
        return out

    def _face_detail(self, c, cam, pw, n, kind, col, px, P):
        # stone block courses on vertical faces, tile seams on deck tops
        a, b, cc, d = pw
        if kind == 'pillar' and abs(n[1]) < 0.5:
            rows = 14
            for i in range(1, rows):
                u = i / rows
                p0 = a + (b - a) * 0 + (d - a) * u
                p1 = b + (cc - b) * u
                self._line3(c, cam, p0, p1, col, max(0.4, min(2, px * 0.02)))
        if kind == 'deck' and n[1] > 0.7:
            L = np.linalg.norm(b - a)
            for x in np.arange(math.ceil(min(a[0], cc[0]) / 2.0) * 2.0, max(a[0], cc[0]), 2.0):
                self._line3(c, cam, np.array([x, 0.001, -DECK_W]), np.array([x, 0.001, DECK_W]), col, max(0.4, min(1.6, px * 0.015)))
            for z in (-DECK_W / 2, 0, DECK_W / 2):
                self._line3(c, cam, np.array([min(a[0], cc[0]), 0.001, z]), np.array([max(a[0], cc[0]), 0.001, z]), col, max(0.4, min(1.6, px * 0.015)))
        if kind == 'deck' and abs(n[2]) > 0.7:
            # arch spandrels under the deck drawn as dark arcs
            pass

    def _line3(self, c, cam, p0, p1, col, w):
        P_ = cam.to_cam(np.array([p0, p1]))
        if P_[0, 2] < 0.2 and P_[1, 2] < 0.2:
            return
        if P_[0, 2] < 0.2:
            t = (0.2 - P_[0, 2]) / (P_[1, 2] - P_[0, 2])
            p0 = p0 + (p1 - p0) * t
        elif P_[1, 2] < 0.2:
            t = (0.2 - P_[1, 2]) / (P_[0, 2] - P_[1, 2])
            p1 = p1 + (p0 - p1) * t
        q = cam.proj(np.array([p0, p1]))
        c.drawLine(q[0, 0], q[0, 1], q[1, 0], q[1, 1], strokep(col, w))

    def _arena_top(self, c, cam, P, cracks, glow, lw):
        n = 96
        th = np.linspace(0, 2 * np.pi, n, endpoint=False)
        ring = np.stack([ARENA_R * np.cos(th), np.zeros(n), ARENA_R * np.sin(th)], -1)
        sp, d = proj_poly(cam, ring, 0.2)
        if sp is None:
            return
        if np.dot((0, 1, 0), cam.pos) <= 0:
            return
        line = pal('stone_line', P)
        top = pal('stone_top', P)
        pth = poly(sp)
        c.drawPath(pth, fillp(top))
        c.save()
        c.clipPath(pth, skia.ClipOp.kIntersect, True)
        # concentric inlay rings + radial seams
        for k, rr in enumerate((2.2, 4.0, 6.5, 9.0, 10.4)):
            rg = np.stack([rr * np.cos(th), np.full(n, 0.002), rr * np.sin(th)], -1)
            q, _ = proj_poly(cam, rg, 0.2)
            if q is not None:
                c.drawPath(poly(q), strokep(mix(line, top, 0.35), (1.6 if k != 2 else 3.0) * lw))
        dark = mix(pal('stone_side', P), line, 0.25)
        inner = np.stack([2.2 * np.cos(th), np.full(n, 0.002), 2.2 * np.sin(th)], -1)
        q, _ = proj_poly(cam, inner, 0.2)
        if q is not None:
            c.drawPath(poly(q), fillp(mix(top, pal('stone_side', P), 0.35)))
        # sun-wheel inlay
        for k in range(16):
            a = k / 16 * 2 * np.pi
            r0, r1 = (4.0, 6.5) if k % 2 else (2.2, 9.0)
            self._line3(c, cam, np.array([r0 * math.cos(a), 0.002, r0 * math.sin(a)]), np.array([r1 * math.cos(a), 0.002, r1 * math.sin(a)]),
                        mix(line, top, 0.35), 1.4 * lw)
        c.restore()
        c.drawPath(pth, strokep(line, 1.5 * lw))
