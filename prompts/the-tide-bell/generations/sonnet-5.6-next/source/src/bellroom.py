"""bellroom.py - the bell chamber of the tower: arch window onto the moonlit sea, the post, the great
timber beam and the bell's wheel.  Shared by shot 4 and the clinging/humming cuts of shot 5."""
import math
import numpy as np
from core import *
from tower import paint_stone_quad, seaweed
from interior import paint_wall, arch_pts
import ext

# metric camera for the chamber (bell is 2.6 m tall)
CAM = Cam((0.0, 3.7, -9.0), (0.0, 3.7, 0.0), 52.0)
PXM = 233.0
BEAM_Y = 5.42
BELL_X, BELL_TOP, BELL_H = 0.9, 5.05, 2.6
POST_X = -1.34

WIN = dict(cx=1480, spring=520, r=430, bottom=1152)      # arch window behind the bell


def wall_col(x, y):
    base = C('#1c3642')
    depth = smoothstep(150, 1152, y)
    col = mix(base, C('#0b1a23'), depth * 0.7)
    glow = math.exp(-(math.hypot(x - WIN['cx'], (y - 520) * 0.8) / 520.0) ** 2)
    col = mix(col, C('#3f7080'), glow * 0.55)
    edge = smoothstep(0, 400, 400 - x) * 0.5
    return col * (1 - edge * 0.5)


def build(seed=808):
    import time
    t0 = time.time()
    rs = RS(seed)
    cv = Cv(W, H)
    ctx = cv.ctx
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    und = np.zeros((H, W, 3), np.float32)
    t = np.clip(yy / H, 0, 1)
    und = (C('#25414e')[None, None] * (1 - t[..., None] * 0.7) + C('#0a1820')[None, None] * (t[..., None] * 0.7)).astype(np.float32)
    cv.set_rgb(und)

    def in_win(x, y):
        if abs(x - WIN['cx']) > WIN['r']:
            return False
        if y >= WIN['spring']:
            return True
        dx = x - WIN['cx']
        return dx * dx + (y - WIN['spring']) ** 2 < WIN['r'] ** 2

    def skip(cx, cy, ww, h):
        return in_win(cx, cy) and in_win(cx - ww / 2, cy) and in_win(cx + ww / 2, cy)
    paint_wall(ctx, rs, (-60, -20, W + 60, H + 40), skip, wall_col, course=(70, 112), width=(130, 300))
    # dry-brush unification
    wnz = fbm(H, W, seed + 1, cell=240, octaves=3)

    def over_col(xs, ys):
        ix = np.clip(xs.astype(int), 0, W - 1); iy = np.clip(ys.astype(int), 0, H - 1)
        v = wnz[iy, ix][:, None]
        return np.clip(np.array([wall_col(x, y) for x, y in zip(xs, ys)]) * (0.55 + 0.25 * v), 0, 1)
    paint_field(ctx, (0, 0, W, H), over_col, rs, angle=84, bw=70, blen=260, alpha=0.26, dry=0.45, density=0.8,
                mask_fn=lambda xs, ys: ~np.array([in_win(x, y) for x, y in zip(xs, ys)]))
    for k in range(40):
        x = rs.uniform(0, W); y = rs.uniform(60, H - 100)
        if in_win(x, y):
            continue
        pts = straight(x, y, x + rs.randn() * 6, y + rs.uniform(60, 280), rs.randn() * 0.04, 12)
        bristle(ctx, pts, rs.uniform(4, 11), C('#07141b'), rs, nb=4, alpha=0.28, dry=0.5)
    for k in range(22):
        x = rs.uniform(0, W); y = rs.uniform(60, H - 100)
        if in_win(x, y):
            continue
        pts = [np.array([x, y])]
        for j in range(rs.randint(3, 7)):
            pts.append(pts[-1] + np.array([rs.randn() * 14, rs.uniform(10, 34)]))
        ink_poly(ctx, np.array(pts), np.linspace(2.4, 0.7, len(pts)), C('#050e14'), alpha=0.7)
    base = cv.rgb()
    # window view: the night sea and the huge moon
    sky = np.load(os.path.join(PLATES, 'ext_sky.npy')).astype(np.float32) / 255.0
    sea = np.load(os.path.join(PLATES, 'ext_sea.npy')).astype(np.float32) / 255.0
    m = smoothstep(ext.HORIZON - 2, ext.HORIZON + 3, np.arange(H)).astype(np.float32)[:, None, None]
    view = sky * (1 - m) + sea * m
    wx0 = WIN['cx'] - 430
    wy0 = WIN['spring'] - 430
    vw = np.zeros((H, W, 3), np.float32)
    crop = view[0:1152, 300:300 + 860]
    # place so the horizon sits at ~y=820 in the frame
    shift = 820 - ext.HORIZON
    ys0 = max(0, shift); ys1 = min(H, shift + H)
    vw[ys0:ys1, wx0:wx0 + 860] = crop[ys0 - shift:ys1 - shift][:, :860]
    wcv = Cv(W, H)
    pts = arch_pts(WIN['cx'], WIN['spring'], WIN['r'], 40, bottom=H + 10)
    wcv.ctx.set_source_rgb(1, 1, 1)
    poly_path(wcv.ctx, pts, True); wcv.ctx.fill()
    wmask = wcv.arr()[1]
    base = base * (1 - wmask[..., None]) + vw * 0.95 * wmask[..., None]
    cv = Cv(W, H); cv.set_rgb(base); ctx = cv.ctx
    # window reveal and voussoirs
    inner = arch_pts(WIN['cx'], WIN['spring'], WIN['r'] - 34, 40, bottom=H + 10)
    ctx.set_source_rgba(*C('#06121a'), 0.6)
    poly_path(ctx, np.concatenate([pts, inner[::-1]]), True)
    ctx.set_fill_rule(cairo.FILL_RULE_EVEN_ODD); ctx.fill(); ctx.set_fill_rule(cairo.FILL_RULE_WINDING)
    nv = 17
    for k in range(nv):
        a0, a1 = math.pi * k / nv, math.pi * (k + 1) / nv
        q = [(WIN['cx'] - rr * math.cos(tt), WIN['spring'] - rr * math.sin(tt)) for (tt, rr) in
             ((a0, WIN['r'] + 2), (a1, WIN['r'] + 2), (a1, WIN['r'] + 84), (a0, WIN['r'] + 84))]
        paint_stone_quad(ctx, rs, np.array(q), wall_col(WIN['cx'], 200) * 1.45 * rs.uniform(0.9, 1.1), strokes=4)
    for side in (-1, 1):
        y = WIN['spring']
        while y < H:
            h = rs.uniform(90, 130)
            x0 = WIN['cx'] + side * (WIN['r'] + 2); x1 = WIN['cx'] + side * (WIN['r'] + 84)
            q = np.array([(min(x0, x1), y), (max(x0, x1), y), (max(x0, x1), y + h), (min(x0, x1), y + h)])
            paint_stone_quad(ctx, rs, q, wall_col(WIN['cx'], 500) * 1.35 * rs.uniform(0.9, 1.1), strokes=4)
            y += h
    for k in range(10):
        a = rs.uniform(0.1, 0.9) * math.pi
        x = WIN['cx'] - (WIN['r'] + 84) * math.cos(a); y = WIN['spring'] - (WIN['r'] + 84) * math.sin(a)
        seaweed(ctx, rs, np.array([x, y]), rs.uniform(80, 280), rs.uniform(8, 15))
    # the great timber beam across the top
    by0, by1 = 92, 212
    beam = np.array([(-20, by0 + 6), (W + 20, by0), (W + 20, by1), (-20, by1 + 8)])
    ctx.set_source_rgb(*C('#221816'))
    poly_path(ctx, beam, True); ctx.fill()
    ctx.save(); poly_path(ctx, beam, True); ctx.clip()
    for k in range(34):
        y = by0 + (by1 - by0) * k / 34
        bristle(ctx, straight(-40, y + rs.randn() * 2, W + 40, y + rs.randn() * 2, 0.002, 18), (by1 - by0) / 34 * 2.2,
                C('#2a1f1c') * rs.uniform(0.65, 1.5) + np.array([0.03, 0.025, 0.01]) * (1 - k / 34), rs, nb=4, alpha=0.8, dry=0.15, ragged=0.05)
    for k in range(14):
        ctx.set_source_rgba(0.05, 0.03, 0.03, 0.6)
        ctx.save(); ctx.translate(rs.uniform(0, W), rs.uniform(by0 + 20, by1 - 20)); ctx.scale(2.4, 1)
        ctx.arc(0, 0, rs.uniform(5, 12), 0, 2 * math.pi); ctx.restore(); ctx.fill()
    ctx.restore()
    ctx.set_source_rgba(*C('#79a8b4'), 0.5); ctx.set_line_width(3)
    ctx.move_to(0, by0 + 5); ctx.line_to(W, by0 + 1); ctx.stroke()
    ctx.set_source_rgba(*C('#020608'), 0.5); ctx.set_line_width(5)
    ctx.move_to(0, by1 + 6); ctx.line_to(W, by1 + 2); ctx.stroke()
    # the post
    px = int(CAM.project(np.array([POST_X, 3.0, 0.0]))[0])
    post = np.array([(px - 64, by1 - 4), (px + 64, by1 - 4), (px + 70, H + 10), (px - 70, H + 10)])
    ctx.set_source_rgb(*C('#1e1614'))
    poly_path(ctx, post, True); ctx.fill()
    ctx.save(); poly_path(ctx, post, True); ctx.clip()
    for k in range(18):
        x = px - 64 + 128 * k / 18
        bristle(ctx, straight(x + rs.randn() * 2, by1 - 10, x + rs.randn() * 3, H + 10, 0.002, 18), 128 / 18 * 2.2,
                C('#2a1f1c') * rs.uniform(0.65, 1.5) + np.array([0.025, 0.02, 0.01]) * (1 - k / 18), rs, nb=4, alpha=0.85, dry=0.2, ragged=0.05)
    ctx.restore()
    ctx.set_source_rgba(*C('#79a8b4'), 0.45); ctx.set_line_width(3)
    ctx.move_to(px - 64, by1); ctx.line_to(px - 70, H); ctx.stroke()
    for k in range(8):      # moss/weed on the post
        seaweed(ctx, rs, np.array([px + rs.uniform(-60, 60), rs.uniform(300, 1000)]), rs.uniform(40, 140), rs.uniform(5, 10))
    img = base_to_rgb(cv)
    img = gouache_finish(img, seed=9)
    np.save(os.path.join(PLATES, 'bellroom.npy'), u8(img))
    print('bellroom', time.time() - t0, flush=True)


def base_to_rgb(cv):
    return cv.rgb()


if __name__ == '__main__':
    build()
