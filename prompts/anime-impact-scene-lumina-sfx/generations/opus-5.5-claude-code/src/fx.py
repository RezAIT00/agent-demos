"""Effects animation: speed lines, anime fire, lightning, shockwaves, debris, sparks, cracks, impact-frame looks."""
import math
import numpy as np
import skia
import cv2
from core import *


# ------------------------------------------------------------------ speed lines
def focus_lines(c, center, w, h, n=140, inner=260, seed=0, col=(0, 0, 0), alpha=1.0, width=(2, 14), jitter=1.0, inner_var=0.35):
    rng = np.random.default_rng(seed)
    R = math.hypot(w, h)
    cx, cy = center
    for i in range(n):
        a = rng.uniform(0, 2 * np.pi)
        r0 = inner * (1 + rng.uniform(-inner_var, inner_var * 2) * jitter)
        wd = rng.uniform(*width) * (0.5 + r0 / inner * 0.5)
        da = wd / R
        p = poly([(cx + math.cos(a) * r0, cy + math.sin(a) * r0),
                  (cx + math.cos(a + da) * R, cy + math.sin(a + da) * R),
                  (cx + math.cos(a - da) * R, cy + math.sin(a - da) * R)])
        c.drawPath(p, fillp(col, alpha))


def speed_streaks(c, w, h, ang, n=60, seed=0, col=(1, 1, 1), alpha=0.6, length=(200, 900), width=(1, 5), t=0.0, speed=4000, band=None):
    rng = np.random.default_rng(seed)
    dx, dy = math.cos(ang), math.sin(ang)
    nx, ny = -dy, dx
    D = math.hypot(w, h)
    for i in range(n):
        off = rng.uniform(-D / 2, D / 2)
        if band is not None:
            off = rng.uniform(*band)
        L = rng.uniform(*length)
        ph = (rng.uniform(0, D * 2) + t * speed * rng.uniform(0.7, 1.3)) % (D * 2) - D
        x0 = w / 2 + nx * off + dx * ph
        y0 = h / 2 + ny * off + dy * ph
        wd = rng.uniform(*width)
        p = poly([(x0, y0), (x0 - dx * L + nx * wd, y0 - dy * L + ny * wd), (x0 - dx * L - nx * wd, y0 - dy * L - ny * wd)])
        c.drawPath(p, fillp(col, alpha * rng.uniform(0.4, 1)))


# ------------------------------------------------------------------ fire aura (anime style tongues)
def flame_tongues(c, anchors, t, scale=1.0, up=(0, -1), seed=0, cols=('#ff5a1a', '#ffb02e', '#fff1b8'), alpha=1.0, n_per=3,
                  length=(60, 160), width=(18, 40), twos=True, wind=(0, 0), blend=None):
    """anchors: list of (x,y,weight). draws layered flame tongues"""
    if twos:
        t = math.floor(t * 12) / 12.0
    rng = np.random.default_rng(seed)
    ux, uy = up
    layers = [(cols[0], 1.0), (cols[1], 0.7), (cols[2], 0.38)]
    tongues = []
    for (x, y, wgt) in anchors:
        for k in range(n_per):
            ph = rng.uniform(0, 100)
            spd = rng.uniform(2.5, 5.0)
            life = (t * spd + ph) % 1.0
            L = rng.uniform(*length) * scale * wgt * (0.35 + 0.65 * math.sin(life * math.pi))
            Wd = rng.uniform(*width) * scale * wgt * (1 - life * 0.5)
            sway = math.sin(t * 7 + ph) * 0.35 + rng.normal(0, 0.15)
            ox = rng.normal(0, 1) * Wd * 0.6
            oy = rng.normal(0, 1) * Wd * 0.4 - life * L * 0.5
            tongues.append((x + ox, y + oy, L, Wd, sway))
    for col, k in layers:
        p = fillp(col, alpha, blend=blend)
        for (x, y, L, Wd, sway) in tongues:
            l_ = L * k
            w_ = Wd * k
            tx = x + (ux + wind[0]) * l_ + (-uy) * sway * l_ * 0.4
            ty = y + (uy + wind[1]) * l_ + ux * sway * l_ * 0.4
            nx, ny = -uy, ux
            pth = skia.Path()
            pth.moveTo(x + nx * w_, y + ny * w_)
            pth.cubicTo(x + nx * w_ * 1.1 + ux * l_ * 0.4, y + ny * w_ * 1.1 + uy * l_ * 0.4,
                        tx + nx * w_ * 0.3 - ux * l_ * 0.25, ty + ny * w_ * 0.3 - uy * l_ * 0.25, tx, ty)
            pth.cubicTo(tx - nx * w_ * 0.2 - ux * l_ * 0.3, ty - ny * w_ * 0.2 - uy * l_ * 0.3,
                        x - nx * w_ * 1.1 + ux * l_ * 0.35, y - ny * w_ * 1.1 + uy * l_ * 0.35, x - nx * w_, y - ny * w_)
            pth.cubicTo(x - nx * w_ * 0.8 - ux * w_ * 0.9, y - ny * w_ * 0.8 - uy * w_ * 0.9,
                        x + nx * w_ * 0.8 - ux * w_ * 0.9, y + ny * w_ * 0.8 - uy * w_ * 0.9, x + nx * w_, y + ny * w_)
            c.drawPath(pth, p)


# ------------------------------------------------------------------ lightning
def bolt_points(a, b, rng, disp=0.25, depth=6):
    pts = [np.asarray(a, float), np.asarray(b, float)]
    d = disp
    for _ in range(depth):
        new = [pts[0]]
        for p, q in zip(pts, pts[1:]):
            m = (p + q) / 2
            v = q - p
            nrm = np.array([-v[1], v[0]])
            m = m + nrm * rng.normal(0, d)
            new += [m, q]
        pts = new
        d *= 0.55
    return pts


def lightning(c, a, b, seed, width=4.0, col=(0.6, 0.95, 1.0), core=(1, 1, 1), alpha=1.0, branches=3, disp=0.22, glow=True):
    rng = np.random.default_rng(seed)
    pts = bolt_points(a, b, rng, disp)
    path = poly(pts, False)
    if glow:
        c.drawPath(path, strokep(col, width * 4, alpha * 0.25, blend=ADD, blur=width * 2.5))
    c.drawPath(path, strokep(col, width * 1.5, alpha, join=skia.Paint.kMiter_Join, cap=skia.Paint.kButt_Cap))
    c.drawPath(path, strokep(core, width * 0.6, alpha, join=skia.Paint.kMiter_Join, cap=skia.Paint.kButt_Cap))
    for k in range(branches):
        i = rng.integers(len(pts) // 5, len(pts) - 2)
        p = pts[i]
        v = np.asarray(b) - np.asarray(a)
        L = np.linalg.norm(v) * rng.uniform(0.15, 0.4)
        ang = math.atan2(v[1], v[0]) + rng.normal(0, 0.8)
        q = p + np.array([math.cos(ang), math.sin(ang)]) * L
        bp = poly(bolt_points(p, q, rng, disp, 5), False)
        c.drawPath(bp, strokep(col, width * 1.0, alpha * 0.8))
        c.drawPath(bp, strokep(core, width * 0.35, alpha * 0.8))


# ------------------------------------------------------------------ shockwave rings (3D on a plane)
def ring_pts(cam, center, radius, y=None, n=96, normal=(0, 1, 0)):
    c0 = np.asarray(center, float)
    nrm = norm(normal)
    u = norm(np.cross(nrm, (1, 0, 0) if abs(nrm[0]) < 0.9 else (0, 0, 1)))
    v = np.cross(nrm, u)
    th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    P = c0 + radius * (np.cos(th)[:, None] * u + np.sin(th)[:, None] * v)
    return P


def shock_ring(c, cam, center, radius, thickness, col, alpha=1.0, normal=(0, 1, 0), glow=True, n=120):
    P = ring_pts(cam, center, radius, normal=normal, n=n)
    pc = cam.to_cam(P)
    if np.any(pc[:, 2] < 0.3):
        # partially behind camera: draw only front part
        pass
    sp = cam.proj(P)
    ok = pc[:, 2] > 0.3
    if ok.sum() < 3:
        return
    seg = []
    paths = []
    for i in range(n + 1):
        j = i % n
        if ok[j]:
            seg.append(sp[j, :2])
        else:
            if len(seg) > 1:
                paths.append(seg)
            seg = []
    if len(seg) > 1:
        paths.append(seg)
    for sgm in paths:
        pth = poly(sgm, False)
        d = np.mean([cam.to_cam(center)[2], 1])
        tw = max(1.0, thickness * cam.f / max(np.linalg.norm(np.asarray(center) - cam.pos), 1))
        if glow:
            c.drawPath(pth, strokep(col, tw * 3.0, alpha * 0.35, blend=ADD, blur=tw))
        c.drawPath(pth, strokep(col, tw, alpha))
        c.drawPath(pth, strokep((1, 1, 1), tw * 0.35, alpha))


# ------------------------------------------------------------------ debris
class Debris:
    def __init__(self, n, origin, seed, speed=(8, 30), up=(0.4, 1.2), size=(0.15, 0.7), spread=1.0, gravity=9.8, drag=0.0, cone=None):
        rng = np.random.default_rng(seed)
        self.n = n
        self.o = np.asarray(origin, float) + rng.normal(0, 1, (n, 3)) * np.array([spread, 0.1, spread])
        ang = rng.uniform(0, 2 * np.pi, n)
        if cone is not None:
            ang = cone[0] + rng.normal(0, cone[1], n)
        sp = rng.uniform(*speed, n)
        upv = rng.uniform(*up, n)
        self.v = np.stack([np.cos(ang) * sp, upv * sp, np.sin(ang) * sp], -1)
        self.size = rng.uniform(*size, n)
        self.rot0 = rng.uniform(0, 6.28, n)
        self.rotv = rng.normal(0, 6, n)
        self.shape = [self._shape(rng) for _ in range(n)]
        self.g = gravity
        self.drag = drag

    @staticmethod
    def _shape(rng):
        k = rng.integers(4, 7)
        a = np.sort(rng.uniform(0, 2 * np.pi, k))
        r = rng.uniform(0.55, 1.0, k)
        return np.stack([np.cos(a) * r, np.sin(a) * r], -1)

    def pos(self, t):
        if self.drag > 0:
            k = (1 - math.exp(-self.drag * t)) / self.drag
        else:
            k = t
        p = self.o + self.v * k
        p[:, 1] -= 0.5 * self.g * t * t
        return p

    def items(self, cam, t, cols, line, lw=1.0, motion=True, light2=(0.3, -1), glowcol=None):
        P = self.pos(t)
        P2 = self.pos(max(0, t - 1 / 48))
        pc = cam.proj(P)
        pc2 = cam.proj(P2)
        out = []
        for i in range(self.n):
            if pc[i, 2] < 0.3:
                continue
            r = self.size[i] * cam.f / pc[i, 2]
            if r < 0.6 or r > 3000:
                continue
            ang = self.rot0[i] + self.rotv[i] * t
            sh = self.shape[i]
            ca, sa = math.cos(ang), math.sin(ang)
            pts = [(pc[i, 0] + (x * ca - y * sa) * r, pc[i, 1] + (x * sa + y * ca) * r) for x, y in sh]
            mv = pc[i, :2] - pc2[i, :2]
            out.append((pc[i, 2], self._fn(pts, cols, line, max(0.6, min(3, r * 0.12)) * lw, mv if motion else None, r, light2, glowcol)))
        return out

    @staticmethod
    def _fn(pts, cols, line, lw, mv, r, l2, glowcol):
        def fn(c):
            pth = poly(pts)
            if mv is not None and np.linalg.norm(mv) > r * 0.8:
                # motion smear
                tail = shifted(pth, -mv[0], -mv[1])
                c.drawPath(merge_paths([pth, tail, hull_of(pts, mv)]), fillp(cols[1], 0.5))
            c.drawPath(pth, strokep(line, lw * 2))
            c.drawPath(pth, fillp(cols[1]))
            c.save()
            c.clipPath(pth, skia.ClipOp.kIntersect, True)
            c.drawPath(shifted(pth, l2[0] * r * 0.45, l2[1] * r * 0.45), fillp(cols[0]))
            if glowcol is not None:
                crescent(c, pth, -l2[0] * r * 0.25, -l2[1] * r * 0.25, fillp(glowcol, 0.9))
            c.restore()
        return fn


def hull_of(pts, mv):
    a = np.array(pts)
    b = a - np.asarray(mv)[None]
    h = cv2.convexHull(np.concatenate([a, b]).astype(np.float32)).reshape(-1, 2)
    return poly(h)


# ------------------------------------------------------------------ sparks
def sparks(c, origin, t, seed, n=80, speed=(400, 1400), life=(0.2, 0.7), col=(1, 0.85, 0.5), width=2.5, grav=900, dir_=None, spread=3.2, alpha=1.0, emit=0.6):
    rng = np.random.default_rng(seed)
    ox, oy = origin
    for i in range(n):
        t0 = rng.uniform(0, emit)
        age = t - t0
        lf = rng.uniform(*life)
        if age < 0 or age > lf:
            continue
        a = (dir_ if dir_ is not None else rng.uniform(0, 2 * np.pi)) + rng.normal(0, spread / 3)
        sp = rng.uniform(*speed)
        vx, vy = math.cos(a) * sp, math.sin(a) * sp
        x = ox + vx * age
        y = oy + vy * age + 0.5 * grav * age * age
        tail = 0.035
        x2 = ox + vx * (age - tail)
        y2 = oy + vy * (age - tail) + 0.5 * grav * (age - tail) ** 2
        k = 1 - age / lf
        c.drawLine(x2, y2, x, y, strokep(col, width * (0.5 + k), alpha * k, blend=ADD))
        c.drawLine(x2 + (x - x2) * 0.5, y2 + (y - y2) * 0.5, x, y, strokep((1, 1, 1), width * 0.5 * (0.5 + k), alpha * k, blend=ADD))


# ------------------------------------------------------------------ cracks
def crack_tree(seed, n_main=9, length=1.0, branch=0.45, depth=3):
    """returns list of polylines in unit space (radial from origin)"""
    rng = np.random.default_rng(seed)
    lines = []

    def grow(p, ang, L, d):
        pts = [p]
        steps = 7
        for s in range(steps):
            ang += rng.normal(0, 0.28)
            p = p + np.array([math.cos(ang), math.sin(ang)]) * L / steps
            pts.append(p)
            if d > 0 and rng.random() < branch * 0.3:
                grow(p, ang + rng.choice([-1, 1]) * rng.uniform(0.4, 1.1), L * rng.uniform(0.3, 0.55), d - 1)
        lines.append((np.array(pts), d))

    for i in range(n_main):
        a = i / n_main * 2 * np.pi + rng.normal(0, 0.2)
        grow(np.zeros(2), a, length * rng.uniform(0.6, 1.0), depth)
    return lines


def draw_cracks_ground(c, cam, center, radius, prog, seed, col_line, col_glow, glow_amt=1.0, width=3.0, y=0.003):
    lines = crack_tree(seed)
    c0 = np.asarray(center, float)
    for pts, d in lines:
        n = len(pts)
        k = int(max(2, round(n * clamp(prog * (1.2 if d >= 3 else 0.9)))))
        if prog <= 0:
            return
        sub = pts[:k]
        P = np.stack([c0[0] + sub[:, 0] * radius, np.full(len(sub), y), c0[2] + sub[:, 1] * radius], -1)
        pc = cam.to_cam(P)
        if np.any(pc[:, 2] < 0.3):
            continue
        sp = cam.proj(P)[:, :2]
        pth = poly(sp, False)
        wd = width * (0.4 + 0.25 * d)
        if glow_amt > 0:
            c.drawPath(pth, strokep(col_glow, wd * 4, glow_amt * 0.5, blend=ADD, blur=wd * 2))
        c.drawPath(pth, strokep(col_line, wd * 1.6))
        if glow_amt > 0:
            c.drawPath(pth, strokep(col_glow, wd * 0.7, glow_amt))


# ------------------------------------------------------------------ energy orb
def energy_orb(c, center, r, t, cols=('#ffb02e', '#5ff3ff'), seed=0, alpha=1.0):
    x, y = center
    rng = np.random.default_rng(seed + int(t * 12))
    c.drawCircle(x, y, r * 2.2, fillp((1, 0.6, 0.55), 0.14 * alpha, blend=ADD, blur=r * 1.0))
    for k in range(8):
        a = rng.uniform(0, 2 * np.pi)
        rr = r * rng.uniform(1.05, 1.6)
        p0 = (x + math.cos(a) * r * 0.9, y + math.sin(a) * r * 0.9)
        p1 = (x + math.cos(a + rng.uniform(-0.5, 0.5)) * rr * 1.3, y + math.sin(a + rng.uniform(-0.5, 0.5)) * rr * 1.3)
        col = hexc(cols[k % 2])
        lightning(c, p0, p1, seed=int(t * 12) * 17 + k, width=max(0.8, r * 0.025), col=col, alpha=alpha * 0.9, branches=1, disp=0.35, glow=False)
    c.drawCircle(x, y, r, fillp((1, 1, 1), alpha))
    c.drawCircle(x, y, r * 1.25, strokep((1, 0.97, 0.9), r * 0.15, alpha * 0.8, blend=ADD, blur=r * 0.1))


# ------------------------------------------------------------------ post looks
def god_rays(img, src_xy, strength=0.5, decay=0.96, n=24, thresh=0.75, length=0.35):
    """radial blur of bright pixels from a screen point."""
    h, w = img.shape[:2]
    small = cv2.resize(img, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
    l = small.max(axis=2)
    m = np.clip((l - thresh) / (1 - thresh + 1e-6), 0, 1)[..., None] * small
    cx, cy = src_xy[0] / 4, src_xy[1] / 4
    acc = np.zeros_like(m)
    wsum = 0
    wgt = 1.0
    for i in range(n):
        s = 1 - length * i / n
        M = np.array([[s, 0, cx * (1 - s)], [0, s, cy * (1 - s)]], np.float32)
        acc += cv2.warpAffine(m, M, (m.shape[1], m.shape[0]), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT) * wgt
        wsum += wgt
        wgt *= decay
    acc /= wsum
    acc = cv2.resize(acc, (w, h), interpolation=cv2.INTER_LINEAR)
    return img + acc * strength


def ink_frame(img, thresh=0.5, fg=(0, 0, 0), bg=(1, 1, 1), soft=0.04):
    l = 0.2126 * img[..., 0] + 0.7152 * img[..., 1] + 0.0722 * img[..., 2]
    k = np.clip((l - thresh) / soft + 0.5, 0, 1)[..., None]
    return np.asarray(bg, np.float32) * k + np.asarray(fg, np.float32) * (1 - k)


def invert(img):
    return 1 - np.clip(img, 0, 1)


def displace_ring(img, center, radius, width, amp):
    """screen-space shock ripple"""
    h, w = img.shape[:2]
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    dx, dy = xs - center[0], ys - center[1]
    d = np.sqrt(dx * dx + dy * dy) + 1e-3
    k = np.exp(-((d - radius) / width) ** 2) * amp
    sx = xs - dx / d * k
    sy = ys - dy / d * k
    return cv2.remap(img, sx.astype(np.float32), sy.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def heat_haze(img, t, amp=3.0, scale=60, mask=None):
    h, w = img.shape[:2]
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    ox = np.sin(ys / scale + t * 9) * amp + np.sin(xs / (scale * 1.7) + t * 5) * amp * 0.5
    oy = np.cos(xs / scale + t * 7) * amp
    if mask is not None:
        ox *= mask
        oy *= mask
    return cv2.remap(img, (xs + ox).astype(np.float32), (ys + oy).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def hatch_overlay(c, w, h, ang, spacing, width, col, alpha, region=None):
    dx, dy = math.cos(ang), math.sin(ang)
    D = math.hypot(w, h)
    n = int(D * 2 / spacing)
    p = strokep(col, width, alpha)
    for i in range(n):
        off = -D + i * spacing
        x0, y0 = w / 2 - dy * off - dx * D, h / 2 + dx * off - dy * D
        x1, y1 = x0 + dx * 2 * D, y0 + dy * 2 * D
        c.drawLine(x0, y0, x1, y1, p)
