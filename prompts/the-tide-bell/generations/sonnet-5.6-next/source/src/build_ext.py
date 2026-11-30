"""build_ext.py - paint every plate of the exterior night scene once (deterministic)."""
import sys, time
from core import *
import ext, tower
from tower import Tower


def build(only=None):
    cam = ext.make_cam()
    t0 = time.time()

    def log(m):
        print(f'[ext {time.time()-t0:5.1f}s] {m}', flush=True)
    # ---- sky
    und = ext.sky_underpaint()
    cv = Cv(W, H); cv.set_rgb(und); ctx = cv.ctx; rs = RS(1)
    nz = fbm(H, W, 3, cell=200)

    def cf(xs, ys):
        ix = np.clip(xs.astype(int), 0, W - 1); iy = np.clip(ys.astype(int), 0, H - 1)
        return und[iy, ix] * (1 + 0.05 * nz[iy, ix][:, None])
    paint_field(ctx, (0, 0, W, ext.HORIZON + 10), cf, rs, angle=-2, bw=80, blen=300, alpha=0.55, dry=0.05, density=1.2)
    paint_field(ctx, (0, 0, W, ext.HORIZON + 10), cf, rs, angle=-1, bw=26, blen=160, alpha=0.4, dry=0.2, density=1.0)
    sky = cv.rgb()
    mimg, mmask, n = ext.moon_image()
    x0 = int(ext.MOON[0] - n / 2); y0 = int(ext.MOON[1] - n / 2)
    sky[y0:y0 + n, x0:x0 + n] = sky[y0:y0 + n, x0:x0 + n] * (1 - mmask[..., None]) + mimg * mmask[..., None]
    cv = Cv(W, H); cv.set_rgb(sky)
    big = ext.draw_stars(cv.ctx, RS(9))
    ext.clouds(cv.ctx, RS(10))
    sky = cv.rgb()
    sky = gouache_finish(sky, seed=3)
    np.save(os.path.join(PLATES, 'ext_sky.npy'), u8(sky))
    log('sky')
    for k in range(3):
        cvt = Cv(W, H); rr = RS(500 + k)
        for (x, y, r, col) in big:
            if rr.rand() < 0.6:
                star4(cvt.ctx, x, y, r * rr.uniform(3.0, 7.5), col, rr, alpha=rr.uniform(0.3, 0.75))
        a, al = cvt.arr()
        save_pm(os.path.join(PLATES, f'ext_twinkle{k}.npy'), a, al)
    # ---- sea
    su = ext.sea_underpaint(cam)
    cv = Cv(W, H); cv.set_rgb(su); ctx = cv.ctx
    nz2 = fbm(H, W, 4, cell=120)

    def cs(xs, ys):
        ix = np.clip(xs.astype(int), 0, W - 1); iy = np.clip(ys.astype(int), 0, H - 1)
        return su[iy, ix] * (1 + 0.06 * nz2[iy, ix][:, None])
    rs = RS(2)
    for (a_, b_, bw, bl) in ((ext.HORIZON - 3, ext.HORIZON + 60, 7, 90), (ext.HORIZON + 40, ext.HORIZON + 160, 14, 140), (ext.HORIZON + 140, H, 34, 240)):
        paint_field(ctx, (0, a_, W, b_), cs, rs, angle=0, bw=bw, blen=bl, alpha=0.5, dry=0.1, density=1.2)
    sea = cv.rgb()
    sea = gouache_finish(sea, seed=5)
    np.save(os.path.join(PLATES, 'ext_sea.npy'), u8(sea))
    log('sea')
    # ---- tower
    tcv, T, vis = tower.paint_tower(cam)
    trgb, ta = tcv.arr()
    trgb = tower.finish_tower(trgb, ta)
    tt = paper_tooth(H, W)
    trgb = trgb * (1 + tt[..., None] * 0.02)
    save_pm(os.path.join(PLATES, 'ext_tower.npy'), np.clip(trgb, 0, 1), ta)
    log('tower')
    # ---- waterline + front mask
    wl = []
    for f in (0, 1):
        for u in np.linspace(0, 1, 24):
            wl.append(T.pr(T.fp(f, u, 0.0)))
    wl = np.array(wl)
    order = np.argsort(wl[:, 0])
    wlx, wly = wl[order, 0], wl[order, 1]
    xs = np.arange(W)
    ybase = np.interp(xs, wlx, wly, left=np.nan, right=np.nan)
    yy = np.arange(H)[:, None]
    wob = fbm(1, W, 77, cell=18, octaves=2)[0] * 1.8
    inside = ~np.isnan(ybase)
    mask = ((yy > (np.nan_to_num(ybase) + wob)[None, :] - 1.0) & inside[None, :]).astype(np.float32)
    mask = cv2.GaussianBlur(mask, (0, 0), 1.0)
    np.save(os.path.join(PLATES, 'ext_wl.npy'), np.stack([wlx, wly], 1).astype(np.float32))
    np.save(os.path.join(PLATES, 'ext_frontmask.npy'), (mask * 255).astype(np.uint8))
    # ---- reflection of tower
    ywl = float(np.median(wly))
    refl = np.zeros_like(trgb); rea = np.zeros_like(ta)
    shift = int(round(ywl))
    for y in range(shift + 1, H):
        ys = 2 * shift - y
        if 0 <= ys < H:
            refl[y] = trgb[ys]; rea[y] = ta[ys]
    fade = np.clip(1 - (np.arange(H) - shift) / 260.0, 0, 1)[:, None] ** 1.3
    rea = rea * fade * 0.55 * mask
    refl = refl * fade[..., None] * 0.55 * mask[..., None]
    refl = cv2.GaussianBlur(refl, (0, 0), 1.5)
    rea = cv2.GaussianBlur(rea, (0, 0), 1.5)
    save_pm(os.path.join(PLATES, 'ext_refl.npy'), refl, rea)
    np.save(os.path.join(PLATES, 'ext_meta.npy'), np.array([ywl]))
    log('reflection')
    # ---- sunken rooftops seen faintly through the dark water
    cvr = Cv(W, H); rc = cvr.ctx; rr = RS(61)
    for i in range(46):
        x = rr.uniform(-34, 40); z = rr.uniform(34, 120)
        if abs(x - ext.TOWER_X) < 4 and z < 70:
            continue
        ytop = -rr.uniform(2.4, 9.0)
        w_, d_ = rr.uniform(4.5, 9.5), rr.uniform(5, 9)
        hgt = rr.uniform(2.4, 4.5)
        ang = rr.uniform(-0.3, 0.3)
        depth_fade = float(np.clip(1 - (-ytop - 2.4) / 8, 0.25, 1))
        corners = []
        for (dx, dz) in ((-w_ / 2, -d_ / 2), (w_ / 2, -d_ / 2), (w_ / 2, d_ / 2), (-w_ / 2, d_ / 2)):
            cx_, cz_ = dx * math.cos(ang) - dz * math.sin(ang), dx * math.sin(ang) + dz * math.cos(ang)
            corners.append((x + cx_, ytop, z + cz_))
        c = np.array(corners)
        ridge0 = (c[0] + c[3]) / 2 + np.array([0, hgt, 0]); ridge1 = (c[1] + c[2]) / 2 + np.array([0, hgt, 0])
        sc = cam.project(c)[:, :2]; r0 = cam.project(ridge0)[:2]; r1 = cam.project(ridge1)[:2]
        slope = np.array([sc[0], sc[1], r1, r0])
        col = mix(C('#16505e'), C('#2c7a86'), rr.uniform(0, 1)) * depth_fade
        rc.set_source_rgba(col[0], col[1], col[2], 0.55 * depth_fade)
        poly_path(rc, slope, True); rc.fill()
        for k in range(1, 6):
            t = k / 6
            p0 = sc[0] * (1 - t) + r0 * t; p1 = sc[1] * (1 - t) + r1 * t
            bristle(rc, straight(p0[0], p0[1], p1[0], p1[1], 0.01, 5), 2.5, C('#0b3340'), rr, nb=2, alpha=0.5 * depth_fade)
        bristle(rc, straight(r0[0], r0[1], r1[0], r1[1], 0.01, 5), 3.2, C('#9fd4d0'), rr, nb=3, alpha=0.5 * depth_fade)
        gw = np.array([sc[1], sc[2], r1])
        rc.set_source_rgba(col[0] * 0.55, col[1] * 0.55, col[2] * 0.55, 0.5 * depth_fade)
        poly_path(rc, gw, True); rc.fill()
    ra, rl = cvr.arr()
    ra = cv2.GaussianBlur(ra, (0, 0), 1.3); rl = cv2.GaussianBlur(rl, (0, 0), 1.3)
    sea_mask = smoothstep(ext.HORIZON + 40, ext.HORIZON + 140, np.arange(H))[:, None]
    save_pm(os.path.join(PLATES, 'ext_roofs.npy'), ra * sea_mask[..., None], rl * sea_mask)
    log('roofs')
    # ---- loops
    for k in range(8):
        c = ext.crest_layer(cam, 7, k, 8, 123)
        a, al = c.arr()
        save_pm(os.path.join(PLATES, f'ext_crest{k}.npy'), a, al)
    log('crests')
    for k in range(6):
        c = ext.glitter_layer(cam, 7, k, 6)
        a, al = c.arr()
        save_pm(os.path.join(PLATES, f'ext_glit{k}.npy'), a, al)
    log('glitter')


if __name__ == '__main__':
    build()
