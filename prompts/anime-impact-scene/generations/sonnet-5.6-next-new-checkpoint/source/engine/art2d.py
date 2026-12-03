"""Hand-built 2D art in skia: the eye close-up, speed lines, lightning, flares,
impact-frame ink work and the title card."""
import math
import numpy as np
import skia
from .core import W, H, lerp, clamp, ease_io, ease_out, noise1


def C(h, a=255):
    h = h.lstrip('#')
    return skia.Color(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), int(a))


def fill(color, a=255, blur=0.0, mode=None, shader=None):
    p = skia.Paint(AntiAlias=True, Color=C(color, a))
    if blur > 0:
        p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    if mode is not None:
        p.setBlendMode(mode)
    if shader is not None:
        p.setShader(shader)
    return p


def stroke(color, width, a=255, blur=0.0, cap=True):
    p = fill(color, a, blur)
    p.setStyle(skia.Paint.kStroke_Style)
    p.setStrokeWidth(width)
    if cap:
        p.setStrokeCap(skia.Paint.kRound_Cap)
    p.setStrokeJoin(skia.Paint.kRound_Join)
    return p


def path(cmds):
    p = skia.Path()
    for c in cmds:
        k = c[0]
        if k == 'M':
            p.moveTo(c[1], c[2])
        elif k == 'L':
            p.lineTo(c[1], c[2])
        elif k == 'C':
            p.cubicTo(*c[1:])
        elif k == 'Q':
            p.quadTo(*c[1:])
        elif k == 'Z':
            p.close()
    return p


def bez(p0, p1, p2, p3, n=40):
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2, p3 = (np.array(v, float) for v in (p0, p1, p2, p3))
    return (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3


def tapered(points, widths):
    """Filled calligraphic stroke along a polyline with per-point width."""
    P = np.asarray(points, float)
    d = np.gradient(P, axis=0)
    d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
    n = np.stack([-d[:, 1], d[:, 0]], axis=1)
    w = np.asarray(widths, float)[:, None] * 0.5
    L = P + n * w
    R = P - n * w
    p = skia.Path()
    p.moveTo(*L[0])
    for q in L[1:]:
        p.lineTo(*q)
    for q in R[::-1]:
        p.lineTo(*q)
    p.close()
    return p


def lg(p0, p1, colors, pos=None):
    return skia.GradientShader.MakeLinear([skia.Point(*p0), skia.Point(*p1)], colors, pos)


def rg(c, r, colors, pos=None):
    return skia.GradientShader.MakeRadial(skia.Point(*c), r, colors, pos)


# ====================================================================== EYE
def _lids(o):
    """upper and lower lid control points for openness o (0 closed .. 1 wide)."""
    inner = (438, 652)
    outer = (1592, 446)
    up_open = [(640, 372), (1168, 236)]
    up_closed = [(756, 724), (1236, 718)]
    u = [(lerp(a[0], b[0], o), lerp(a[1], b[1], o)) for a, b in zip(up_closed, up_open)]
    low = [(lerp(1300, 1300, o), lerp(716, 764, o)), (lerp(780, 790, o), lerp(746, 792, o))]
    return inner, u, outer, low


def draw_eye(c, t, o, ignite, look=(0.0, 0.0), push=1.0):
    inner, u, outer, low = _lids(o)
    c.save()
    c.translate(960, 540)
    c.scale(push, push)
    c.translate(-960, -540)
    # skin
    c.drawRect(skia.Rect.MakeLTRB(-200, -200, 2120, 1280),
               fill('#000000', shader=lg((0, 0), (1920, 1080), [C('#b98f9f'), C('#a27a91'), C('#6c5278')], [0, 0.5, 1.0])))
    # cel shadow planes
    c.drawPath(path([('M', -200, -200), ('L', 2120, -200), ('L', 2120, 230), ('C', 1660, 20, 1180, 80, 820, 250),
                     ('C', 560, 372, 380, 420, 300, 610), ('C', 250, 730, 200, 900, 60, 1280), ('L', -200, 1280), ('Z',)]),
               fill('#6a4a6e', 150))
    c.drawPath(path([('M', -200, 120), ('C', 120, 240, 300, 420, 262, 640), ('C', 236, 780, 96, 920, -200, 1100), ('Z',)]), fill('#43304f', 220))
    c.drawPath(path([('M', 250, 600), ('C', 312, 730, 330, 830, 250, 930), ('C', 214, 972, 168, 982, 120, 968),
                     ('C', 214, 900, 242, 790, 250, 600), ('Z',)]), fill('#c99aa8', 90))
    c.drawPath(path([('M', 300, 920), ('C', 330, 952, 322, 986, 280, 1000)]), stroke('#3a2742', 9, 220))
    # cheek light + blush hatching
    c.drawOval(skia.Rect.MakeLTRB(980, 840, 1560, 1010), fill('#d8858f', 70, blur=50))
    for i in range(13):
        x = 1060 + i * 34 + (i % 3) * 5
        c.drawPath(tapered([(x + 26, 872 + (i % 2) * 6), (x, 940 + (i % 3) * 8)], [0.5, 4.5]), fill('#8f4f6a', 130))
    # socket shade
    c.drawPath(path([('M', 430, 640), ('C', 560, 260, 1260, 130, 1660, 420), ('C', 1300, 262, 700, 330, 430, 640), ('Z',)]),
               fill('#74506f', 150, blur=6))

    eye = path([('M', *inner), ('C', *u[0], *u[1], *outer), ('C', *low[0], *low[1], *inner), ('Z',)])
    if o > 0.015:
        c.save()
        c.clipPath(eye, doAntiAlias=True)
        c.drawPath(eye, fill('#000000', shader=lg((0, 240), (0, 800), [C('#8f8cb4'), C('#d9dcee'), C('#f2f1f8'), C('#c9bfd6')], [0, 0.45, 0.75, 1])))
        # iris
        cx = 1052 + look[0] * 60
        cy = 505 + look[1] * 40
        R = 238.0
        glow = ignite
        c.drawCircle(cx, cy, R + 9, fill('#10122e', 120, blur=7))
        base = [C('#9ff6ff' if glow > 0.5 else '#79b9e8'), C('#16a9d6' if glow > 0.5 else '#2a5f9e'), C('#0b2a63'), C('#070d28')]
        c.drawCircle(cx, cy + 10, R, fill('#000000', shader=rg((cx, cy + 70), R * 1.12, base, [0.0, 0.42, 0.74, 1.0])))
        c.save()
        circ = skia.Path()
        circ.addCircle(cx, cy + 10, R)
        c.clipPath(circ, doAntiAlias=True)
        rng = np.random.default_rng(12)
        for i in range(230):
            a = rng.uniform(0, 2 * math.pi)
            r0 = rng.uniform(0.34, 0.55) * R
            r1 = rng.uniform(0.62, 0.98) * R
            w = rng.uniform(2, 9)
            bright = rng.random()
            colr = '#d6ffff' if bright > 0.72 else ('#35d3ee' if bright > 0.4 else '#08173f')
            al = int(60 + 130 * rng.random() * (0.55 + 0.45 * glow))
            p0 = (cx + math.cos(a) * r0, cy + 10 + math.sin(a) * r0)
            p1 = (cx + math.cos(a + 0.02) * r1, cy + 10 + math.sin(a + 0.02) * r1)
            c.drawPath(tapered([p0, p1], [w, 0.4]), fill(colr, al))
        # lower crescent of light
        c.drawPath(path([('M', cx - R * 0.78, cy + R * 0.34), ('C', cx - R * 0.34, cy + R * 0.99, cx + R * 0.38, cy + R * 0.99, cx + R * 0.8, cy + R * 0.3),
                         ('C', cx + R * 0.36, cy + R * 0.69, cx - R * 0.36, cy + R * 0.71, cx - R * 0.78, cy + R * 0.34), ('Z',)]),
                   fill('#bdfcff', int(120 + 110 * glow), blur=3))
        # pupil with ignition ring
        pr = R * lerp(0.3, 0.2, glow)
        c.drawCircle(cx, cy + 8, pr * 1.0, fill('#030616', int(235 - 120 * glow), blur=2.5))
        c.drawCircle(cx, cy + 8, pr * 0.52, fill('#02030c', 255))
        if glow > 0.01:
            c.save()
            c.translate(cx, cy + 8)
            c.rotate(t * 40)
            c.drawCircle(0, 0, R * 0.52, stroke('#e9ffff', 5, int(235 * glow)))
            c.drawCircle(0, 0, R * 0.72, stroke('#8ef4ff', 2.5, int(200 * glow)))
            for k in range(8):
                c.save()
                c.rotate(k * 45)
                c.drawPath(path([('M', 0, -R * 0.52), ('L', 13, -R * 0.67), ('L', 0, -R * 0.9), ('L', -13, -R * 0.67), ('Z',)]), fill('#f2ffff', int(240 * glow)))
                c.drawPath(path([('M', -7, -pr * 1.12), ('L', 7, -pr * 1.12), ('L', 0, -pr * 1.55), ('Z',)]), fill('#c4fdff', int(220 * glow)))
                c.restore()
            c.restore()
        # reflection of the colossus
        c.save()
        c.translate(cx + 2, cy + 66)
        s = 1.22
        c.scale(s, s)
        refl = path([('M', -132, 116), ('L', -104, 30), ('L', -70, 6), ('L', -42, 2), ('L', -30, -26), ('L', -62, -46), ('L', -66, -94),
                     ('L', -46, -58), ('L', -18, -46), ('L', 0, -54), ('L', 20, -46), ('L', 48, -60), ('L', 68, -98), ('L', 64, -46),
                     ('L', 32, -26), ('L', 44, 2), ('L', 74, 8), ('L', 108, 34), ('L', 136, 116), ('Z',)])
        c.drawPath(refl, fill('#0a0618', int(235 - 35 * glow)))
        c.drawCircle(-11, -28, 6.5, fill('#ff5a2a', 255))
        c.drawCircle(12, -28, 6.5, fill('#ff5a2a', 255))
        c.drawCircle(1, 36, 15, fill('#ff6a22', 200, blur=7))
        c.drawCircle(1, 36, 7, fill('#ffd08a', 230))
        c.restore()
        c.restore()
        c.drawCircle(cx, cy + 10, R, stroke('#050a22', 14))
        # lid shadow over sclera and iris
        c.drawPath(path([('M', *inner), ('C', *u[0], *u[1], *outer), ('C', u[1][0], u[1][1] + 128, u[0][0], u[0][1] + 118, *inner), ('Z',)]),
                   fill('#1b1340', 135))
        # highlights
        c.drawPath(path([('M', cx - 150, cy - 74), ('C', cx - 148, cy - 132, cx - 74, cy - 146, cx - 54, cy - 112),
                         ('C', cx - 42, cy - 74, cx - 82, cy - 34, cx - 120, cy - 38), ('C', cx - 144, cy - 42, cx - 150, cy - 56, cx - 150, cy - 74), ('Z',)]),
                   fill('#ffffff', 250))
        c.drawCircle(cx + 112, cy + 96, 25, fill('#ffffff', 235))
        c.drawCircle(cx + 78, cy + 138, 9, fill('#ffffff', 200))
        c.restore()
    # lid crease
    cr = path([('M', 540, lerp(600, 470, o)), ('C', 740, lerp(560, 282, o), 1180, lerp(500, 168, o), 1540, lerp(390, 306, o))])
    c.drawPath(cr, stroke('#5a3a5c', 8, 210))
    # upper lash line: thick tapered wedge
    up = bez(inner, u[0], u[1], outer, 60)
    w = 8 + 58 * np.sin(np.linspace(0.05, 0.93, 60) * math.pi * 0.62 + 0.0) ** 1.6
    w[-6:] *= np.linspace(1.0, 0.45, 6)
    c.drawPath(tapered(up + np.array([0, -10]), w), fill('#150c22'))
    ox, oy = outer
    for i, (dx, dy, lw) in enumerate(((150, -92, 40), (172, -26, 30), (120, 26, 18))):
        c.drawPath(tapered(bez((ox - 70 - i * 30, oy - 26 + i * 12), (ox, oy - 40), (ox + dx * 0.6, oy + dy * 0.4), (ox + dx, oy + dy)),
                           np.linspace(lw, 0.5, 40)), fill('#150c22'))
    for i in range(9):
        k = 16 + i * 5
        p = up[k]
        ang = -math.pi / 2 + (i - 3) * 0.17
        ln = 42 + 30 * math.sin(i * 1.7) ** 2
        if o < 0.35:
            ang = math.pi / 2 + (i - 4) * 0.13
        c.drawPath(tapered(bez(p + np.array([0, -14]), p + np.array([math.cos(ang) * ln * 0.5, math.sin(ang) * ln * 0.5 - 8]),
                               p + np.array([math.cos(ang) * ln + 14, math.sin(ang) * ln]), p + np.array([math.cos(ang) * ln + 36, math.sin(ang) * ln - 6])),
                           np.linspace(15, 0.3, 40)), fill('#150c22'))
    # lower lid
    lo = bez(outer, low[0], low[1], inner, 60)
    wl = np.concatenate([np.linspace(16, 9, 22), np.linspace(8, 1.0, 14), np.zeros(24)])
    c.drawPath(tapered(lo[:36], wl[:36]), fill('#2a1830'))
    c.drawPath(path([('M', 1220, 828), ('C', 1060, 858, 880, 850, 740, 812)]), stroke('#7a5070', 5, 190))
    # eyebrow
    knit = 18 * ignite
    brow = bez((395, 318 + knit), (680, 190 + knit * 0.5), (1120, 74), (1690, 128), 50)
    bw = np.concatenate([np.linspace(30, 74, 14), np.linspace(74, 46, 20), np.linspace(46, 3, 16)])
    c.drawPath(tapered(brow, bw), fill('#1c1430'))
    for i in range(26):
        k = 3 + i * 1.6
        p = brow[int(k)]
        c.drawPath(tapered([p + np.array([-6, bw[int(k)] * 0.4]), p + np.array([64, -bw[int(k)] * 0.55 - 6])], [7, 0.4]), fill('#3a2c55', 220))
    # frown line
    c.drawPath(path([('M', 342, 262), ('C', 384, 320, 398, 372, 396, 424)]), stroke('#4a2f52', 8, int(120 + 120 * ignite)))

    # hair
    sway = math.sin(t * 3.1)
    locks = [
        ((60, -140), (250, 120), (150, 420), (40, 860), 250), ((310, -140), (420, 90), (352, 300), (236, 520), 150),
        ((520, -140), (560, 40), (520, 140), (392, 262), 120), ((760, -140), (800, -20), (760, 80), (668, 168), 118),
        ((1180, -140), (1310, 60), (1330, 240), (1262, 470), 92), ((1420, -140), (1620, 100), (1650, 400), (1590, 700), 190),
        ((1640, -140), (1860, 160), (1900, 520), (1820, 1060), 260), ((1930, -120), (2010, 260), (2040, 640), (1990, 1200), 300),
        ((-80, -60), (60, 300), (-20, 640), (-60, 1000), 270), ((900, -140), (960, -30), (940, 40), (872, 112), 90),
    ]
    for i, (p0, p1, p2, p3, wd) in enumerate(locks):
        ph = math.sin(t * 2.6 + i * 1.3)
        q1 = (p1[0] + ph * 10, p1[1])
        q2 = (p2[0] + ph * 26 + sway * 8, p2[1] + ph * 8)
        q3 = (p3[0] + ph * 52 + sway * 14, p3[1] + ph * 18)
        pts = bez(p0, q1, q2, q3, 40)
        wid = wd * (1.0 - np.linspace(0, 1, 40) ** 1.7)
        c.drawPath(tapered(pts + np.array([22, 30]), wid * 0.9), fill('#2c1d40', 80, blur=7))
        c.drawPath(tapered(pts, wid), fill('#141230'))
        c.drawPath(tapered(pts, wid), stroke('#05040e', 4))
        c.drawPath(tapered(pts[4:34] + np.array([wd * 0.17, -4]), wid[4:34] * 0.2 * np.sin(np.linspace(0, math.pi, 30))), fill('#39467e'))
        c.drawPath(tapered(pts[8:30] - np.array([wd * 0.2, 0]), 7 * np.sin(np.linspace(0, math.pi, 22))), fill('#7fa6e8', 210))
    c.restore()


def eye_glow(c, o, ignite, look=(0, 0), push=1.0):
    if ignite <= 0.001 or o < 0.2:
        return
    c.save()
    c.translate(960, 540)
    c.scale(push, push)
    c.translate(-960, -540)
    inner, u, outer, low = _lids(o)
    c.save()
    c.clipPath(path([('M', *inner), ('C', *u[0], *u[1], *outer), ('C', *low[0], *low[1], *inner), ('Z',)]), doAntiAlias=True)
    cx, cy = 1052 + look[0] * 60, 513 + look[1] * 40
    c.drawCircle(cx, cy, 200, fill('#000000', shader=rg((cx, cy), 200, [C('#27d9ff', int(110 * ignite)), C('#27d9ff', 0)])))
    c.drawCircle(cx, cy, 124, stroke('#a8f8ff', 5, int(130 * ignite), blur=7))
    c.restore()
    # lens flare line
    c.drawPath(tapered([(cx - 760, cy + 8), (cx, cy + 6), (cx + 760, cy + 4)], [0.2, 13 * ignite, 0.2]), fill('#7fe9ff', int(150 * ignite), blur=3))
    c.drawCircle(cx - 100, cy - 90, 22 * ignite, fill('#ffffff', 220, blur=12))
    c.restore()


# ====================================================================== effects
def speed_lines(c, center, frame, count=150, inner=380.0, color='#ffffff', alpha=200, width=7.0, seed=0, inner_jit=0.6, hold=2):
    # the lines keep their angles and only breathe in length: redrawing them all every few frames
    # strobes large parts of the picture
    rng = np.random.default_rng(1000 + seed)
    live = np.random.default_rng(5000 + seed + (frame // max(hold, 4)) * 7919)
    cx, cy = center
    far = math.hypot(W, H) * 1.1
    for i in range(count):
        a = rng.uniform(0, 2 * math.pi)
        r0 = inner * (1 + rng.uniform(0, inner_jit) ** 1.0 * 1.6) * live.uniform(0.9, 1.12)
        w = width * rng.uniform(0.25, 1.7) ** 1.5
        d = np.array([math.cos(a), math.sin(a)])
        n = np.array([-d[1], d[0]])
        p0 = np.array([cx, cy]) + d * r0
        p1 = np.array([cx, cy]) + d * far
        pth = skia.Path()
        pth.moveTo(*p0)
        pth.lineTo(*(p1 + n * w))
        pth.lineTo(*(p1 - n * w))
        pth.close()
        c.drawPath(pth, fill(color, int(alpha * rng.uniform(0.35, 1.0))))


def flow_lines(c, direction, frame, count=70, color='#ffffff', alpha=130, length=500.0, width=3.0, seed=0, avoid=None):
    """parallel wind streaks moving along `direction`."""
    rng = np.random.default_rng(77 + seed)
    d = np.array(direction, float)
    d /= np.linalg.norm(d)
    n = np.array([-d[1], d[0]])
    span = math.hypot(W, H)
    for i in range(count):
        off = rng.uniform(-span / 2, span / 2)
        phase = (rng.uniform(0, 1) + (frame // 1) * rng.uniform(0.11, 0.29)) % 1.0
        s = (phase - 0.5) * span * 1.6
        base = np.array([W / 2, H / 2]) + n * off + d * s
        if avoid is not None and np.linalg.norm(base - np.array(avoid[:2])) < avoid[2]:
            continue
        ln = length * rng.uniform(0.35, 1.5)
        c.drawPath(tapered([base - d * ln / 2, base, base + d * ln / 2], [0.1, width * rng.uniform(0.5, 1.8), 0.1]),
                   fill(color, int(alpha * rng.uniform(0.4, 1.0))))


def _jag(a, b, rough, rng, depth=6):
    pts = [np.array(a, float), np.array(b, float)]
    amp = rough
    for _ in range(depth):
        nxt = [pts[0]]
        for p, q in zip(pts[:-1], pts[1:]):
            m = (p + q) / 2
            d = q - p
            n = np.array([-d[1], d[0]])
            ln = np.linalg.norm(n)
            if ln > 1e-6:
                m = m + n / ln * rng.uniform(-1, 1) * amp * np.linalg.norm(d)
            nxt += [m, q]
        pts = nxt
        amp *= 0.8
    return pts


def bolt(c, a, b, seed, width=6.0, color='#7ff0ff', core='#ffffff', alpha=255, rough=0.2, branches=3):
    rng = np.random.default_rng(seed)
    pts = _jag(a, b, rough, rng)
    n = len(pts)
    wid = width * np.linspace(1.0, 0.15, n) * (0.75 + 0.5 * rng.random(n))
    path_ = tapered(np.array(pts), wid)
    c.drawPath(tapered(np.array(pts), wid * 3.4), fill(color, int(alpha * 0.45), blur=width * 1.6))
    c.drawPath(path_, fill(color, alpha))
    c.drawPath(tapered(np.array(pts), wid * 0.45), fill(core, alpha))
    for k in range(branches):
        i = int(rng.integers(n // 6, n - 4))
        p = pts[i]
        d = np.array(b, float) - np.array(a, float)
        ang = rng.uniform(-1.1, 1.1)
        rot = np.array([[math.cos(ang), -math.sin(ang)], [math.sin(ang), math.cos(ang)]])
        q = p + rot @ d * rng.uniform(0.15, 0.35)
        sub = _jag(p, q, rough * 1.2, rng, 4)
        c.drawPath(tapered(np.array(sub), np.linspace(wid[i] * 0.7, 0.1, len(sub))), fill(color, int(alpha * 0.85)))


def flare(c, center, radius, color='#ffffff', alpha=255, spikes=4, spike_len=3.5, rot=0.0):
    cx, cy = center
    c.drawCircle(cx, cy, radius * 2.2, fill('#000000', shader=rg((cx, cy), radius * 2.2, [C(color, int(alpha * 0.8)), C(color, int(alpha * 0.25)), C(color, 0)], [0, 0.35, 1])))
    for k in range(spikes):
        a = rot + k * 2 * math.pi / spikes
        L = radius * spike_len * (1.0 if k % 2 == 0 else 0.55)
        d = np.array([math.cos(a), math.sin(a)])
        c.drawPath(tapered([(cx, cy), (cx + d[0] * L * 0.4, cy + d[1] * L * 0.4), (cx + d[0] * L, cy + d[1] * L)], [radius * 0.22, radius * 0.07, 0.1]),
                   fill(color, int(alpha * 0.9)))


def burst_shape(c, center, r_in, r_out, n, color, seed, alpha=255, jitter=0.45, sx=1.0, sy=1.0, rot=0.0):
    """jagged star polygon: the classic ink impact burst."""
    rng = np.random.default_rng(seed)
    p = skia.Path()
    cx, cy = center
    for i in range(n * 2):
        a = rot + i * math.pi / n + rng.uniform(-0.5, 0.5) * math.pi / n
        r = r_out * rng.uniform(1 - jitter, 1 + jitter) if i % 2 == 0 else r_in * rng.uniform(0.75, 1.25)
        x, y = cx + math.cos(a) * r * sx, cy + math.sin(a) * r * sy
        if i == 0:
            p.moveTo(x, y)
        else:
            p.lineTo(x, y)
    p.close()
    c.drawPath(p, fill(color, alpha))


def shards(c, center, frame, count, color, r0, r1, size, seed=0, alpha=255):
    rng = np.random.default_rng(seed)
    cx, cy = center
    for i in range(count):
        a = rng.uniform(0, 2 * math.pi)
        r = rng.uniform(r0, r1)
        s = size * rng.uniform(0.2, 1.0) ** 2 + 3
        d = np.array([math.cos(a), math.sin(a)])
        n = np.array([-d[1], d[0]])
        o = np.array([cx, cy]) + d * r
        p = skia.Path()
        p.moveTo(*(o + d * s * rng.uniform(1.2, 3.2)))
        p.lineTo(*(o + n * s * rng.uniform(0.2, 0.7)))
        p.lineTo(*(o - d * s * rng.uniform(0.2, 0.9)))
        p.lineTo(*(o - n * s * rng.uniform(0.2, 0.7)))
        p.close()
        c.drawPath(p, fill(color, alpha))


# ====================================================================== title
_font_cache = {}


def _face(names):
    fm = skia.FontMgr()
    for n in names:
        tf = fm.matchFamilyStyle(n, skia.FontStyle.Bold())
        if tf is not None and tf.getFamilyName():
            return tf
    return skia.Typeface()


def title(c, alpha, t):
    if alpha <= 0:
        return
    if 'jp' not in _font_cache:
        _font_cache['jp'] = _face(['Yu Gothic', 'MS Gothic'])
        _font_cache['en'] = _face(['Bahnschrift', 'Franklin Gothic'])
    big = skia.Font(_font_cache['jp'], 236)
    big.setEdging(skia.Font.Edging.kAntiAlias)
    cx = 1420
    for i, ch in enumerate('一撃'):
        k = clamp(t * 2.2 - i * 0.55)
        if k <= 0:
            continue
        s = 1.0 + (1 - ease_out(k)) * 0.35
        w = big.measureText(ch)
        c.save()
        c.translate(cx, 300 + i * 258)
        c.scale(s, s)
        glyphs = big.textToGlyphs(ch)
        gp = big.getPath(glyphs[0])
        if gp is not None:
            gp.offset(-w / 2, 84)
            c.drawPath(gp, stroke('#fff7ea', 20, int(235 * alpha * k), blur=8))
            c.save()
            c.clipRect(skia.Rect.MakeLTRB(-200, -200, 200, -150 + 330 * ease_out(clamp(k * 1.2))))
            c.drawPath(gp, fill('#1b1236', int(255 * alpha * k)))
            c.restore()
        c.restore()
    # seal stamp and romaji
    k = clamp(t * 1.6 - 1.0)
    if k > 0:
        c.save()
        c.translate(1592, 622)
        c.rotate(-4)
        pop = 1.0 + (1 - ease_out(clamp(k * 2.0))) * 0.6
        c.scale(pop, pop)
        c.drawRoundRect(skia.Rect.MakeLTRB(-40, -40, 40, 40), 9, 9, fill('#d42f45', int(255 * alpha * clamp(k * 3))))
        c.drawRoundRect(skia.Rect.MakeLTRB(-33, -33, 33, 33), 5, 5, stroke('#fff7ea', 2.5, int(220 * alpha * clamp(k * 3))))
        seal = skia.Font(_font_cache['jp'], 50)
        seal.setEdging(skia.Font.Edging.kAntiAlias)
        c.drawString('拳', -seal.measureText('拳') / 2, 18, seal, fill('#fff7ea', int(255 * alpha * clamp(k * 3))))
        c.restore()
        en = skia.Font(_font_cache['en'], 44)
        en.setEdging(skia.Font.Edging.kAntiAlias)
        text = 'ONE STRIKE'
        gap = 17
        total = sum(en.measureText(ch) + gap for ch in text) - gap
        x = cx - total / 2
        for ch in text:
            c.drawString(ch, x, 710, en, fill('#fff7ea', int(255 * alpha * k), blur=7))
            c.drawString(ch, x, 710, en, fill('#fff7ea', int(255 * alpha * k), blur=3))
            c.drawString(ch, x, 710, en, fill('#1b1236', int(255 * alpha * k)))
            x += en.measureText(ch) + gap
