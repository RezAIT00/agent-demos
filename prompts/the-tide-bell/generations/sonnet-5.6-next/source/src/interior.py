"""interior.py - the belfry's flooded stairwell (shots 2/3): window with the night sea, the sill with the
otter's nest and treasures, the stair, the pool.  Gouache plate + small hand-drawn props."""
import math
import numpy as np
from core import *
from tower import paint_stone_quad, seaweed
import ext

PW, PH = 2048, 1900
WIN_CX, WIN_R = 480, 350
WIN_SPRING, WIN_SILL = 430, 835
WATER_Y = 1470
INK_BG = C('#0d1c26')


def wall_color(x, y):
    """moody blue-green stone, wetter and greener lower down, glowing near the window."""
    base = C('#2a4b5b')
    depth = smoothstep(450, 1500, y)
    col = mix(base, C('#10232d'), depth * 0.6)
    glow = math.exp(-(math.hypot(x - WIN_CX - 120, (y - 480) * 0.9) / 560.0) ** 2)
    col = mix(col, C('#4b7a87'), glow * 0.6)
    edge = smoothstep(1300, 2048, x) * 0.5
    col = col * (1 - edge * 0.55)
    # barnacle/algae band near the water
    wet = smoothstep(WATER_Y - 220, WATER_Y, y)
    col = mix(col, C('#264a42'), wet * 0.5)
    return col


def paint_wall(ctx, rs, box, skip, colfn, course=(54, 84), width=(110, 250)):
    x0, y0, x1, y1 = box
    y = y0 - rs.uniform(0, 40)
    while y < y1:
        h = rs.uniform(*course)
        x = x0 - rs.uniform(0, 90)
        while x < x1:
            ww = rs.uniform(*width)
            cx, cy = x + ww / 2, y + h / 2
            if not skip(cx, cy, ww, h):
                q = np.array([(x, y), (x + ww, y + rs.randn() * 1.6), (x + ww, y + h), (x, y + h + rs.randn() * 1.6)])
                col = colfn(cx, cy) * (1 + rs.randn() * 0.10)
                r = rs.rand()
                if r < 0.08:
                    col = mix(col, C('#4a7a6c'), 0.4)
                elif r < 0.13:
                    col = mix(col, C('#2a3550'), 0.4)
                paint_stone_quad(ctx, rs, q, np.clip(col, 0, 1), strokes=4)
            x += ww
        y += h


def arch_pts(cx, spring, r, n=40, bottom=None):
    pts = [(cx - r, bottom)] if bottom else []
    pts.append((cx - r, spring))
    for k in range(1, n):
        th = math.pi * k / n
        pts.append((cx - r * math.cos(th), spring - r * math.sin(th)))
    pts.append((cx + r, spring))
    if bottom:
        pts.append((cx + r, bottom))
    return np.array(pts)


# ---------------------------------------------------------------- props
def spiral_shell(ctx, cx, cy, r, rot, kind, rs, pal):
    """hand-drawn shell: kind 0 flat spiral, 1 conical turret, 2 conch with ridges."""
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(rot)
    ink = C('#2a1a1c')
    lit, mid, shd = pal
    if kind == 0:
        # whorls of a log spiral
        pts = []
        turns = 2.7
        for t in np.linspace(0, turns * 2 * math.pi, 120):
            rr = r * (0.10 + 0.9 * (t / (turns * 2 * math.pi)) ** 0.95)
            pts.append((rr * math.cos(t), rr * math.sin(t) * 0.92))
        outline = np.array(pts)
        body = [(r * 1.02 * math.cos(a), r * 0.96 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 40)]
        ctx.set_source_rgb(*mid)
        poly_path(ctx, np.array(body), True); ctx.fill()
        ctx.save()
        poly_path(ctx, np.array(body), True); ctx.clip()
        ctx.set_source_rgb(*shd)
        ctx.arc(r * 0.25, r * 0.28, r * 1.05, 0, 2 * math.pi); ctx.fill()
        ctx.set_source_rgb(*mid)
        ctx.arc(-r * 0.05, -r * 0.05, r * 1.0, 0, 2 * math.pi); ctx.fill()
        ctx.set_source_rgba(*lit, 0.9)
        ctx.arc(-r * 0.32, -r * 0.35, r * 0.45, 0, 2 * math.pi); ctx.fill()
        ctx.restore()
        ink_poly(ctx, outline, np.full(len(outline), max(1.2, r * 0.035)), ink, alpha=0.85)
        ink_poly(ctx, np.array(body), np.full(len(body), max(1.3, r * 0.04)), ink, closed=True)
    elif kind == 1:
        # turret: stacked, narrowing whorls
        n = rs.randint(5, 7)
        for i in range(n):
            t = i / (n - 1)
            rw = r * (1.0 - 0.82 * t)
            yy = r * (0.9 - 1.75 * t)
            hh = r * 0.46 * (1 - 0.25 * t)
            ell = [(rw * math.cos(a), yy + hh * 0.5 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 28)]
            c = mix(mid, lit, 0.4 * (1 - t)) * (0.92 + 0.12 * rs.rand())
            ctx.set_source_rgb(*c)
            poly_path(ctx, np.array(ell), True); ctx.fill()
            ctx.set_source_rgba(*shd, 0.8)
            poly_path(ctx, np.array([(x_ + rw * 0.35, y_ + 1) for x_, y_ in ell]), True); ctx.save(); poly_path(ctx, np.array(ell), True); ctx.clip(); ctx.fill(); ctx.restore()
            ink_poly(ctx, np.array(ell), np.full(len(ell), max(1.1, r * 0.03)), ink, closed=True, alpha=0.9)
        # spine lit streak
        ctx.set_source_rgba(*lit, 0.8)
        ctx.set_line_width(max(1.5, r * 0.07)); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ctx.move_to(-r * 0.35, r * 0.7); ctx.line_to(-r * 0.12, -r * 0.6); ctx.stroke()
    else:
        # conch: fat oval with a spiral cap and radial ridges
        body = [(r * 1.15 * math.cos(a), r * 0.75 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 44)]
        ctx.set_source_rgb(*mid)
        poly_path(ctx, np.array(body), True); ctx.fill()
        ctx.save()
        poly_path(ctx, np.array(body), True); ctx.clip()
        ctx.set_source_rgb(*shd)
        ctx.arc(r * 0.35, r * 0.45, r * 1.1, 0, 2 * math.pi); ctx.fill()
        ctx.set_source_rgb(*mid)
        ctx.arc(-r * 0.05, -r * 0.1, r * 1.05, 0, 2 * math.pi); ctx.fill()
        ctx.set_source_rgba(*lit, 0.9)
        ctx.arc(-r * 0.4, -r * 0.3, r * 0.5, 0, 2 * math.pi); ctx.fill()
        ctx.set_source_rgba(*ink, 0.55)
        ctx.set_line_width(max(1.0, r * 0.03))
        for k in range(-4, 5):
            ctx.move_to(r * 0.12 * k - r * 0.1, -r * 0.75)
            ctx.curve_to(r * 0.35 * k * 0.5, -r * 0.2, r * 0.35 * k * 0.5, r * 0.2, r * 0.13 * k, r * 0.75)
            ctx.stroke()
        ctx.restore()
        ink_poly(ctx, np.array(body), np.full(len(body), max(1.3, r * 0.045)), ink, closed=True)
        cap = [(r * 0.95 + 0.38 * r * math.cos(a), 0.30 * r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 24)]
        ctx.set_source_rgb(*lit)
        poly_path(ctx, np.array(cap), True); ctx.fill()
        ink_poly(ctx, np.array(cap), np.full(len(cap), max(1.1, r * 0.035)), ink, closed=True)
    ctx.restore()


def sea_glass(ctx, cx, cy, r, col, rs):
    """frosted glass chunk: soft translucent body, hard highlight, inner glow."""
    n = 14
    ang = np.linspace(0, 2 * math.pi, n, endpoint=False)
    rr = r * (0.82 + 0.25 * rs.rand(n))
    pts = np.stack([cx + rr * np.cos(ang) * 1.15, cy + rr * np.sin(ang) * 0.85], 1)
    pts = catmull(pts, 6, closed=True)
    # glow on the surface it sits on
    ctx.set_source_rgba(col[0], col[1], col[2], 0.20)
    ctx.arc(cx, cy + r * 0.5, r * 1.9, 0, 2 * math.pi); ctx.fill()
    ctx.set_source_rgb(*(col * 0.55))
    poly_path(ctx, pts, True); ctx.fill()
    ctx.save()
    poly_path(ctx, pts, True); ctx.clip()
    ctx.set_source_rgb(*col)
    ctx.arc(cx - r * 0.18, cy - r * 0.18, r * 1.0, 0, 2 * math.pi); ctx.fill()
    ctx.set_source_rgba(*np.clip(col * 1.45 + 0.15, 0, 1), 0.9)
    ctx.arc(cx - r * 0.3, cy - r * 0.32, r * 0.5, 0, 2 * math.pi); ctx.fill()
    ctx.restore()
    ctx.set_source_rgba(1, 1, 1, 0.95)
    ctx.save(); ctx.translate(cx - r * 0.38, cy - r * 0.42); ctx.rotate(-0.6)
    ctx.scale(1.0, 0.45); ctx.arc(0, 0, r * 0.23, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    ink_poly(ctx, pts, np.full(len(pts), max(1.0, r * 0.05)), np.clip(col * 0.35, 0, 1), closed=True, alpha=0.8)


def teacup(ctx, cx, cy, s, rs):
    """a cracked, chipped porcelain cup lying a little tilted; blue leaf pattern."""
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(-0.22)
    ink = C('#2a2f3a')
    bowl = np.array([(-0.50 * s, -0.40 * s), (-0.46 * s, 0.05 * s), (-0.30 * s, 0.32 * s), (0.0, 0.40 * s), (0.30 * s, 0.32 * s),
                     (0.46 * s, 0.05 * s), (0.50 * s, -0.40 * s)])
    pts = catmull(bowl, 8)
    ctx.set_source_rgb(*C('#e8e6dc'))
    poly_path(ctx, pts, True); ctx.fill()
    ctx.save(); poly_path(ctx, pts, True); ctx.clip()
    ctx.set_source_rgb(*C('#a9b6bd'))
    ctx.arc(0.45 * s, 0.25 * s, 0.75 * s, 0, 2 * math.pi); ctx.fill()
    ctx.set_source_rgb(*C('#dfe2d9'))
    ctx.arc(-0.05 * s, 0.0, 0.78 * s, 0, 2 * math.pi); ctx.fill()
    # blue willow-ish band
    ctx.set_source_rgba(*C('#3f6aa8'), 0.9)
    ctx.set_line_width(max(1.2, s * 0.035))
    ctx.move_to(-0.5 * s, -0.12 * s); ctx.curve_to(-0.2 * s, -0.04 * s, 0.2 * s, -0.2 * s, 0.5 * s, -0.12 * s); ctx.stroke()
    for k in range(7):
        x = -0.42 * s + k * 0.14 * s
        ctx.save(); ctx.translate(x, 0.12 * s); ctx.rotate(-0.8 + 0.3 * rs.randn())
        ctx.scale(1, 0.4); ctx.arc(0, 0, s * 0.07, 0, 2 * math.pi); ctx.restore(); ctx.fill()
    ctx.restore()
    # rim ellipse
    rim = [(0.5 * s * math.cos(a), -0.40 * s + 0.11 * s * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 36)]
    ctx.set_source_rgb(*C('#f4f1e6'))
    poly_path(ctx, np.array(rim), True); ctx.fill()
    ctx.set_source_rgb(*C('#2c3d48'))
    inner = [(0.43 * s * math.cos(a), -0.40 * s + 0.085 * s * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 36)]
    poly_path(ctx, np.array(inner), True); ctx.fill()
    ink_poly(ctx, np.array(rim), np.full(36, max(1.2, s * 0.03)), ink, closed=True, alpha=0.9)
    ink_poly(ctx, pts, np.full(len(pts), max(1.3, s * 0.035)), ink, alpha=0.9)
    # handle
    h = bezier((0.49 * s, -0.30 * s), (0.82 * s, -0.36 * s), (0.82 * s, 0.1 * s), (0.42 * s, 0.14 * s), 18)
    ink_poly(ctx, h, np.full(18, s * 0.11), ink, alpha=0.95)
    ink_poly(ctx, h, np.full(18, s * 0.075), C('#e4e2d7'), alpha=1.0)
    # crack and chip
    ck = np.array([(-0.05 * s, -0.40 * s), (-0.09 * s, -0.22 * s), (0.0, -0.10 * s), (-0.06 * s, 0.06 * s), (0.02 * s, 0.18 * s)])
    ink_poly(ctx, ck, np.array([1.8, 1.6, 1.4, 1.1, 0.7]) * max(1, s / 60), C('#30333c'), alpha=0.95)
    chip = [(0.30 * s, -0.43 * s), (0.36 * s, -0.36 * s), (0.42 * s, -0.43 * s)]
    ctx.set_source_rgb(*C('#2c3d48'))
    poly_path(ctx, np.array(chip), True); ctx.fill()
    ctx.restore()


def kelp_nest(ctx, rs, cx, cy, w, h):
    """woven mat of kelp ribbons, amber and olive, with a shallow bowl in the middle."""
    # dark underside
    pts = [(cx + w / 2 * math.cos(a) * (1 + 0.04 * math.sin(a * 5)), cy + h / 2 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 60)]
    ctx.set_source_rgb(*C('#14231c'))
    poly_path(ctx, np.array(pts), True); ctx.fill()
    cols = [C('#2d4a2a'), C('#4d6a30'), C('#7a6a30'), C('#5a4a26'), C('#38583a'), C('#8a7a3a')]
    for layer in range(5):
        for k in range(55):
            a = rs.uniform(0, 2 * math.pi)
            rr = math.sqrt(rs.uniform(0.15, 1.0))
            x = cx + math.cos(a) * rr * w * 0.5
            y = cy + math.sin(a) * rr * h * 0.5
            L = rs.uniform(w * 0.10, w * 0.30)
            ang = a + math.pi / 2 + rs.randn() * 0.7
            p0 = np.array([x - math.cos(ang) * L / 2, y - math.sin(ang) * L / 2 * 0.45])
            p1 = np.array([x + math.cos(ang) * L / 2, y + math.sin(ang) * L / 2 * 0.45])
            col = cols[rs.randint(len(cols))] * rs.uniform(0.7, 1.15) * (0.7 + 0.1 * layer)
            wd = rs.uniform(7, 16)
            seg = bezier(p0, p0 + (p1 - p0) * 0.3 + np.array([0, rs.randn() * 9]), p0 + (p1 - p0) * 0.7 + np.array([0, rs.randn() * 9]), p1, 12)
            ink_poly(ctx, seg, wd * taper(12, 0.2, 0.25, 0.3), np.clip(col, 0, 1), alpha=0.95)
            ink_poly(ctx, seg + np.array([0, -wd * 0.25]), wd * 0.35 * taper(12, 0.2, 0.25, 0.1), np.clip(col * 1.35, 0, 1), alpha=0.55)
    # little air bladders (pods) on the kelp
    for k in range(14):
        a = rs.uniform(0, 2 * math.pi); rr = math.sqrt(rs.uniform(0.3, 1.0))
        x = cx + math.cos(a) * rr * w * 0.45; y = cy + math.sin(a) * rr * h * 0.45
        ctx.set_source_rgb(*C('#6a7a34'))
        ctx.arc(x, y, rs.uniform(4, 7), 0, 2 * math.pi); ctx.fill()
        ctx.set_source_rgba(*C('#c7c070'), 0.8)
        ctx.arc(x - 1.5, y - 1.8, 1.8, 0, 2 * math.pi); ctx.fill()


# ---------------------------------------------------------------- plate
def build_plate(seed=212):
    import time
    t0 = time.time()
    rs = RS(seed)
    cv = Cv(PW, PH, fill=tuple(C('#16303a')))
    ctx = cv.ctx
    # 1) underpaint + broad strokes
    yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
    und = np.zeros((PH, PW, 3), np.float32)
    for k in range(3):
        und[..., k] = 0
    t = np.clip(yy / PH, 0, 1)
    und = (C('#27424e')[None, None, :] * (1 - t[..., None] * 0.65) + C('#0e1f29')[None, None, :] * (t[..., None] * 0.65)).astype(np.float32)
    glow = np.exp(-(np.hypot(xx - WIN_CX, (yy - 420) * 0.9) / 700.0) ** 2)
    und += glow[..., None] * np.array([0.04, 0.09, 0.10], np.float32)
    cv.set_rgb(np.clip(und, 0, 1))
    # 2) wall stones everywhere except the window opening
    wa = arch_pts(WIN_CX, WIN_SPRING, WIN_R + 6, 30, bottom=WIN_SILL)

    def in_window(x, y):
        if y > WIN_SILL or abs(x - WIN_CX) > WIN_R + 4:
            return False
        if y >= WIN_SPRING:
            return True
        dx = x - WIN_CX
        return (dx * dx + (y - WIN_SPRING) ** 2) < (WIN_R + 4) ** 2

    def skip(cx, cy, ww, h):
        if cy > WATER_Y + 5:
            return True
        # stair mass (drawn separately)
        return in_window(cx, cy) and in_window(cx - ww / 2, cy) and in_window(cx + ww / 2, cy) and True
    paint_wall(ctx, rs, (-60, -20, PW + 60, WATER_Y + 40), skip, wall_color, course=(58, 96), width=(100, 260))
    # unify the tiled stones with big dry-brush passes (shadow and moonlit), like a painter would
    dark_rs = RS(seed + 3)
    wnz = fbm(PH, PW, seed + 4, cell=260, octaves=3)

    def over_col(xs, ys):
        ix = np.clip(xs.astype(int), 0, PW - 1); iy = np.clip(ys.astype(int), 0, PH - 1)
        v = wnz[iy, ix][:, None]
        out = np.array([wall_color(x, y) for x, y in zip(xs, ys)]) * (0.55 + 0.25 * v)
        return np.clip(out, 0, 1)
    paint_field(ctx, (0, 0, PW, WATER_Y), over_col, dark_rs, angle=82, bw=70, blen=260, alpha=0.30, dry=0.45, density=0.8,
                mask_fn=lambda xs, ys: ~np.array([in_window(x, y) for x, y in zip(xs, ys)]))
    # moisture drips, cracks, moss tufts
    for k in range(40):
        x = dark_rs.uniform(0, PW); y = dark_rs.uniform(80, WATER_Y - 200)
        if in_window(x, y):
            continue
        L = dark_rs.uniform(60, 330)
        pts = straight(x, y, x + dark_rs.randn() * 6, y + L, dark_rs.randn() * 0.04, 12)
        bristle(ctx, pts, dark_rs.uniform(4, 11), C('#07141b'), dark_rs, nb=4, alpha=0.30, dry=0.5)
    for k in range(26):
        x = dark_rs.uniform(0, PW); y = dark_rs.uniform(60, WATER_Y - 120)
        if in_window(x, y):
            continue
        pts = [np.array([x, y])]
        for j in range(dark_rs.randint(3, 7)):
            pts.append(pts[-1] + np.array([dark_rs.randn() * 14, dark_rs.uniform(10, 34)]))
        pts = np.array(pts)
        ink_poly(ctx, pts, np.linspace(2.4, 0.7, len(pts)), C('#050e14'), alpha=0.75)
    for k in range(30):
        x = dark_rs.uniform(0, PW); y = dark_rs.uniform(300, WATER_Y)
        if in_window(x, y):
            continue
        for j in range(dark_rs.randint(5, 12)):
            ctx.set_source_rgba(*(mix(C('#2f5a3c'), C('#6a9a5a'), dark_rs.rand())), 0.55)
            ctx.arc(x + dark_rs.randn() * 20, y + dark_rs.randn() * 10, dark_rs.uniform(3, 9), 0, 2 * math.pi); ctx.fill()
    # moonlight bounced off the pool onto the stair wall: soft silver parallelograms with brushed edges
    for (px_, py_, pw_, ph_, sh_) in ((1180, 620, 330, 700, 160), (1620, 760, 260, 560, 120), (820, 1000, 280, 420, -60), (1900, 520, 200, 800, 90)):
        poly_ = np.array([(px_, py_), (px_ + pw_, py_ - 40), (px_ + pw_ + sh_, py_ + ph_), (px_ + sh_, py_ + ph_ + 40)])
        ctx.set_source_rgba(0.55, 0.85, 0.9, 0.075)
        poly_path(ctx, poly_, True); ctx.fill()
        ctx.save(); poly_path(ctx, poly_, True); ctx.clip()
        paint_field(ctx, (px_, py_ - 60, px_ + pw_ + abs(sh_), py_ + ph_ + 60), lambda xs, ys: np.tile(C('#8fcfd6'), (len(xs), 1)), dark_rs, angle=84, bw=34, blen=160, alpha=0.10, dry=0.5, density=0.7)
        ctx.restore()
    print('wall', time.time() - t0, flush=True)
    # 3) the window: the night sea seen through the arch (a crop of the exterior painting)
    sky = np.load(os.path.join(PLATES, 'ext_sky.npy')).astype(np.float32) / 255.0
    sea = np.load(os.path.join(PLATES, 'ext_sea.npy')).astype(np.float32) / 255.0
    m = smoothstep(ext.HORIZON - 2, ext.HORIZON + 3, np.arange(H)).astype(np.float32)[:, None, None]
    view = sky * (1 - m) + sea * m
    crop = view[40:40 + 760, 330:330 + 760]
    crop = cv2.resize(crop, (760, 760), interpolation=cv2.INTER_AREA)
    wx0, wy0 = WIN_CX - 380, WIN_SPRING - 380 - 10
    cv_w = Cv(PW, PH)
    cv_w.set_rgb(np.zeros((PH, PW, 3), np.float32))
    arr_w = np.zeros((PH, PW, 3), np.float32)
    arr_w[wy0:wy0 + 760, wx0:wx0 + 760] = crop * 0.92
    wm = np.zeros((PH, PW), np.float32)
    wcv = Cv(PW, PH)
    wcv.ctx.set_source_rgb(1, 1, 1)
    poly_path(wcv.ctx, wa, True); wcv.ctx.fill()
    wmask = wcv.arr()[1]
    base = cv.rgb()
    base = base * (1 - wmask[..., None]) + arr_w * wmask[..., None]
    cv = Cv(PW, PH); cv.set_rgb(base); ctx = cv.ctx
    # window reveal (thickness): lit inner jambs
    inner = arch_pts(WIN_CX, WIN_SPRING, WIN_R - 26, 30, bottom=WIN_SILL - 30)
    ctx.set_source_rgba(*C('#07141c'), 0.55)
    poly_path(ctx, np.concatenate([wa, inner[::-1]]), True)
    ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); ctx.fill(); ctx.set_fill_rule(cairo.FILL_RULE_WINDING)
    # voussoirs ring
    nv = 15
    for k in range(nv):
        t0_, t1_ = math.pi * k / nv, math.pi * (k + 1) / nv
        q = []
        for (tt, rr) in ((t0_, WIN_R + 2), (t1_, WIN_R + 2), (t1_, WIN_R + 72), (t0_, WIN_R + 72)):
            q.append((WIN_CX - rr * math.cos(tt), WIN_SPRING - rr * math.sin(tt)))
        paint_stone_quad(ctx, rs, np.array(q), wall_color(WIN_CX, 300) * 1.35 * rs.uniform(0.9, 1.1), strokes=4)
    for side in (-1, 1):
        y = WIN_SPRING
        while y < WIN_SILL:
            h = rs.uniform(70, 110)
            x0 = WIN_CX + side * (WIN_R + 2); x1 = WIN_CX + side * (WIN_R + 72)
            q = np.array([(min(x0, x1), y), (max(x0, x1), y), (max(x0, x1), min(y + h, WIN_SILL)), (min(x0, x1), min(y + h, WIN_SILL))])
            paint_stone_quad(ctx, rs, q, wall_color(WIN_CX, 450) * 1.3 * rs.uniform(0.9, 1.1), strokes=4)
            y += h
    # sill slab
    sill = np.array([(WIN_CX - WIN_R - 70, WIN_SILL - 6), (WIN_CX + WIN_R + 70, WIN_SILL - 6), (WIN_CX + WIN_R + 90, WIN_SILL + 58), (WIN_CX - WIN_R - 90, WIN_SILL + 58)])
    paint_stone_quad(ctx, rs, sill, C('#4c7480'), strokes=6)
    ctx.set_source_rgba(*C('#a9d6dc'), 0.30)
    ctx.set_line_width(3)
    ctx.move_to(sill[0][0] + 10, sill[0][1] + 2); ctx.line_to(sill[1][0] - 10, sill[1][1] + 2); ctx.stroke()
    print('window', time.time() - t0, flush=True)
    # 4) timber beam and the old frayed rope at top right
    for (x0, y0, x1, y1, c) in ((900, 96, 2100, 196, '#2a1f1c'),):
        ctx.set_source_rgb(*C('#241a18'))
        poly_path(ctx, np.array([(x0, y0 + 4), (x1, y0), (x1, y1), (x0 + 14, y1 + 6)]), True)
        ctx.fill()
        ctx.save()
        poly_path(ctx, np.array([(x0, y0 + 4), (x1, y0), (x1, y1), (x0 + 14, y1 + 6)]), True)
        ctx.clip()
        for k in range(30):
            y = y0 + (y1 - y0) * k / 30
            bristle(ctx, straight(x0 - 40, y + rs.randn() * 2, x1 + 40, y + rs.randn() * 2, 0.002, 14), (y1 - y0) / 30 * 2.2,
                    C(c) * rs.uniform(0.7, 1.5) + np.array([0.03, 0.025, 0.01]) * (1 - k / 30), rs, nb=4, alpha=0.8, dry=0.15, ragged=0.05)
        ctx.restore()
        # grain knots
        for k in range(10):
            ctx.set_source_rgba(0.05, 0.03, 0.03, 0.6)
            ctx.save(); ctx.translate(x0 + rs.uniform(0, 1) * (x1 - x0), rs.uniform(y0 + 15, y1 - 15)); ctx.scale(2.2, 1)
            ctx.arc(0, 0, rs.uniform(5, 11), 0, 2 * math.pi); ctx.restore(); ctx.fill()
        ctx.set_source_rgba(*C('#7ba8b4'), 0.5); ctx.set_line_width(3)
        ctx.move_to(x0, y0 + 2); ctx.line_to(x1, y0 + 2); ctx.stroke()
    # rope knotted to the beam
    kx, ky = 1530, 196
    rope_col = C('#8c7448')
    rp = [np.array([kx, ky]), np.array([kx + 8, ky + 90]), np.array([kx - 6, ky + 200]), np.array([kx + 14, ky + 310]), np.array([kx + 6, ky + 380])]
    rpath = catmull(np.array(rp), 10)
    ink_poly(ctx, rpath, np.full(len(rpath), 20), C('#1a1410'))
    ink_poly(ctx, rpath, np.full(len(rpath), 15), rope_col)
    for k in range(0, len(rpath) - 3, 3):
        ctx.set_source_rgba(*C('#3a2c1a'), 0.9); ctx.set_line_width(2.4)
        a = rpath[k]; ctx.move_to(a[0] - 7, a[1] + 2); ctx.line_to(a[0] + 7, a[1] + 7); ctx.stroke()
    for k in range(9):    # frayed end
        e = rpath[-1] + np.array([rs.uniform(-12, 12), rs.uniform(2, 36)])
        ink_poly(ctx, np.array([rpath[-1], (rpath[-1] + e) / 2 + np.array([rs.randn() * 3, 0]), e]), np.array([4, 3, 1.2]), mix(rope_col, C('#c9b78a'), rs.rand()))
    # big knot around the beam
    knot = [(kx + 28 * math.cos(a), ky + 10 + 22 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 22)]
    ctx.set_source_rgb(*rope_col); poly_path(ctx, np.array(knot), True); ctx.fill()
    ink_poly(ctx, np.array(knot), np.full(22, 3), C('#1a1410'), closed=True)
    for k in range(4):
        ctx.set_source_rgba(*C('#3a2c1a'), 0.9); ctx.set_line_width(2.4)
        ctx.move_to(kx - 20 + k * 11, ky - 2); ctx.line_to(kx - 12 + k * 11, ky + 22); ctx.stroke()
    # 5) the stair descending into the pool (side-on steps, individually chipped)
    DX, DY, NS = 150, 90, 6
    sx, sy = 1900, WATER_Y - DY * NS
    poly = [(sx + 120, sy)]
    for i in range(NS):
        poly.append((sx - DX * i, sy + DY * i)); poly.append((sx - DX * (i + 1), sy + DY * i))
        poly.append((sx - DX * (i + 1), sy + DY * (i + 1)))
    poly += [(sx - DX * NS, WATER_Y + 80), (PW + 120, WATER_Y + 80), (PW + 120, sy)]
    poly = np.array(poly)
    ctx.set_source_rgb(*C('#0a171f'))
    poly_path(ctx, poly, True); ctx.fill()
    ctx.save()
    poly_path(ctx, poly, True); ctx.clip()
    def stair_col(x, y):
        return C('#1a3541') * (1.0 - 0.45 * smoothstep(1000, 1500, y)) * (1 - 0.4 * smoothstep(1700, 2100, x))
    paint_wall(ctx, rs, (sx - DX * NS - 40, sy - 30, PW + 60, WATER_Y + 60), lambda *a: False, stair_col, course=(80, 112), width=(170, 300))
    ctx.restore()
    for i in range(NS):
        x0 = sx - DX * (i + 1)
        x1 = sx - DX * i + (120 if i == 0 else 0)
        top = sy + DY * i
        wet = smoothstep(WATER_Y - 260, WATER_Y, top)
        c = mix(C('#4a7c88'), C('#2a524e'), wet * 0.6) * rs.uniform(0.92, 1.08)
        tread = np.array([(x0 - 4, top - 5), (x1 + 2, top - 5), (x1 + 8, top + 26), (x0 - 10, top + 26)])
        paint_stone_quad(ctx, rs, tread, np.clip(c, 0, 1), strokes=6)
        ctx.set_source_rgba(*C('#c4eaee'), 0.55); ctx.set_line_width(3); ctx.set_line_cap(cairo.LINE_CAP_ROUND)
        ctx.move_to(x0 + 8, top - 4); ctx.line_to(x1 - 8, top - 4); ctx.stroke()
        ctx.set_source_rgba(*C('#050c12'), 0.7); ctx.set_line_width(3.5)
        ctx.move_to(x0 - 10, top + 26); ctx.line_to(x0 - 10, top + DY + 2); ctx.stroke()
    # 6) wall base at the waterline: wet band, barnacles, weed
    for k in range(130):
        x = rs.uniform(0, PW); y = WATER_Y - rs.uniform(0, 90) ** 1.0 * rs.uniform(0.3, 1)
        for j in range(rs.randint(2, 6)):
            xx_, yy_ = x + rs.randn() * 12, y + rs.randn() * 8
            r = rs.uniform(1.5, 4.2)
            ctx.set_source_rgba(0.05, 0.1, 0.12, 0.7); ctx.arc(xx_ + 1, yy_ + 1.5, r * 1.1, 0, 2 * math.pi); ctx.fill()
            c = mix(C('#a9bcb8'), C('#e0eae4'), rs.rand()) * rs.uniform(0.7, 0.95)
            ctx.set_source_rgb(*c); ctx.arc(xx_, yy_, r, 0, 2 * math.pi); ctx.fill()
            ctx.set_source_rgba(0.1, 0.14, 0.16, 0.9); ctx.arc(xx_, yy_ - r * 0.1, r * 0.38, 0, 2 * math.pi); ctx.fill()
    for k in range(34):
        x = rs.uniform(0, PW)
        seaweed(ctx, rs, np.array([x, WATER_Y - rs.uniform(10, 90)]), rs.uniform(50, 190), rs.uniform(7, 16), cols=(C('#10281f'), C('#2c5a3c'), C('#59885a')))
    # weed hanging from the sill and window arch
    for k in range(12):
        x = WIN_CX + rs.uniform(-WIN_R - 60, WIN_R + 60)
        seaweed(ctx, rs, np.array([x, WIN_SILL + 40]), rs.uniform(60, 250), rs.uniform(7, 14))
    for k in range(9):
        a = rs.uniform(0.15, 0.85) * math.pi
        x = WIN_CX - (WIN_R + 72) * math.cos(a); y = WIN_SPRING - (WIN_R + 72) * math.sin(a)
        seaweed(ctx, rs, np.array([x, y]), rs.uniform(70, 260), rs.uniform(8, 15))
    print('stairs', time.time() - t0, flush=True)
    # 7) the nest and the treasures on the sill
    kelp_nest(ctx, rs, WIN_CX, WIN_SILL - 38, 700, 112)
    # treasures lined up along the front of the nest
    items = [('shell', 0, 226, 0.0, 38), ('glass', C('#3fb7a5'), 300, 0, 23), ('shell', 2, 384, 0.12, 40), ('cup', None, 480, 0, 70),
             ('glass', C('#e0a642'), 580, 0, 20), ('shell', 1, 650, -0.25, 38), ('glass', C('#4c7fd0'), 722, 0, 25), ('shell', 0, 786, 0.6, 28)]
    pals = [(C('#f1dbbd'), C('#c99a76'), C('#7e5a4f')), (C('#f4e4cf'), C('#d6b48e'), C('#8a6a5a')), (C('#e6d9d0'), C('#b69a9a'), C('#6c5560'))]
    y_line = WIN_SILL - 42
    for (kind, arg, x, rot, r) in items:
        if kind == 'shell':
            spiral_shell(ctx, x, y_line - r * 0.45, r, rot, arg, rs, pals[rs.randint(3)])
        elif kind == 'glass':
            sea_glass(ctx, x, y_line - r * 0.4, r, arg, rs)
        else:
            teacup(ctx, x, y_line - 22, r * 1.25, rs)
    print('props', time.time() - t0, flush=True)
    base = cv.rgb()
    # 8) the pool (water) -- own painting below WATER_Y
    wcv = Cv(PW, PH - WATER_Y + 40)
    ww, wh = PW, PH - WATER_Y + 40
    yy2, xx2 = np.mgrid[0:wh, 0:ww].astype(np.float32)
    tt = np.clip(yy2 / wh, 0, 1)
    wund = (C('#14424c')[None, None] * (1 - tt[..., None]) + C('#04141c')[None, None] * tt[..., None]).astype(np.float32)
    # moonlight pool cast through the window: a skewed oval of silver on the water
    lp = np.exp(-(((xx2 - 640) / 430.0) ** 2 + ((yy2 - 190) / 120.0) ** 2) ** 1.0)
    wund += lp[..., None] * np.array([0.25, 0.42, 0.42], np.float32)
    wcv.set_rgb(np.clip(wund, 0, 1))
    wctx = wcv.ctx
    rs2 = RS(seed + 9)

    def wcf(xs, ys):
        ix = np.clip(xs.astype(int), 0, ww - 1); iy = np.clip(ys.astype(int), 0, wh - 1)
        return wund[iy, ix]
    paint_field(wctx, (0, 0, ww, wh), wcf, rs2, angle=0, bw=22, blen=200, alpha=0.5, dry=0.1, density=1.2)
    # submerged stair continuing underwater (soft, stepped silhouette)
    x_s = sx - DX * NS
    sp = [(x_s + 120, 40)]
    for i in range(6):
        sp.append((x_s - DX * i, 40 + DY * i)); sp.append((x_s - DX * (i + 1), 40 + DY * i)); sp.append((x_s - DX * (i + 1), 40 + DY * (i + 1)))
    sp += [(x_s - DX * 6, wh + 40), (PW + 80, wh + 40), (PW + 80, 40)]
    wctx.set_source_rgba(*C('#0b3440'), 0.5)
    poly_path(wctx, np.array(sp), True); wctx.fill()
    for i in range(5):
        x0 = x_s - DX * (i + 1); top = 40 + DY * i
        wctx.set_source_rgba(*C('#5ab0b4'), 0.26 * (1 - i / 6)); wctx.set_line_width(4)
        wctx.move_to(x0, top); wctx.line_to(x0 + DX, top); wctx.stroke()
    pool = wcv.rgb()
    pool = gouache_finish(pool, seed=8)
    np.save(os.path.join(PLATES, 'int_pool.npy'), u8(pool))
    # light shafts through the window (additive), saved separately
    base = gouache_finish(base, seed=7)
    np.save(os.path.join(PLATES, 'int_wall.npy'), u8(base))
    print('done', time.time() - t0, flush=True)


if __name__ == '__main__':
    build_plate()
