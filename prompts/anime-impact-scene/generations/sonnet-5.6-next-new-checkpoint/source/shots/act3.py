"""Act 3: THE IMPACT - ink frames, suspended instant, punch-through."""
from .common import *
from .act2 import gap_camera, strike_scene

IMPACT_S = 13.0


def _impact_cam(ctx, zoom=1.0, off=(0.0, 0.0)):
    shift = np.array([0.0, off[1], off[0]])
    eye = orbit(ctx.P, 1.1, 0.29, 82.0 * zoom) + shift
    tgt = ctx.P - strike_axis(ctx) * 8.6 * (0.4 + 0.6 * zoom) + shift
    return Camera(eye, tgt, fov=36, roll=-0.05, near=1.5)


# ---------------------------------------------------------------- impact plates (masks + line art from the 3D scene)
def _plate(ctx, cam, which, crack=0.0):
    """(mask, lines) of the hero or the titan seen from cam."""
    env = cold_env(uLightCol=(1.0, 1.0, 1.0), uMidCol=(0.5, 0.5, 0.5), uShadowCol=(0.1, 0.1, 0.1), uRimCol=(1, 1, 1),
                   pt_pos=[(*(ctx.P - ctx.D * 3), 70.0), (0, 0, 0, 0), (0, 0, 0, 0), (0, 0, 0, 0)],
                   pt_col=[(1.2, 1.2, 1.2), (0, 0, 0), (0, 0, 0), (0, 0, 0)], uFogDensity=0.0, ink=(0, 0, 0), line_width=3.0,
                   line_fade=1e6, shadow_center=tuple(ctx.P), shadow_radius=70)
    b, dyn, tip, pos, R = strike_scene(ctx, cam, -0.4, 0.4, with_city=False, with_titan=(which == 'titan'), with_hero=(which == 'hero'),
                                       crack=crack)
    ctx.r3d.render(cam, b, env, dynamic=dyn, time=0.4)
    raw = np.frombuffer(ctx.r3d.out.read(components=4, dtype='f2'), np.float16).reshape(H, W, 4)[::-1].astype(np.float32)
    mask = np.clip(raw[:, :, 3], 0, 1)
    lum = np.clip(raw[:, :, 0] * 0.3 + raw[:, :, 1] * 0.55 + raw[:, :, 2] * 0.15, 0, 1)
    return mask, lum


def _stamp(c, mask, color, alpha=1.0, offset=(0, 0)):
    h = color.lstrip('#')
    rgb = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)
    a = np.clip(mask * alpha, 0, 1)
    img = np.zeros((H, W, 4), np.uint8)
    img[:, :, :3] = (rgb[None, None, :] * a[:, :, None]).astype(np.uint8)
    img[:, :, 3] = (a * 255).astype(np.uint8)
    c.drawImage(skia.Image.fromarray(img, colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kPremul_AlphaType), offset[0], offset[1])


def _edges(mask, lum, thick=2):
    g = (np.clip(lum * mask, 0, 1) * 255).astype(np.uint8)
    e = cv2.Canny(g, 40, 110)
    m = cv2.Canny((mask * 255).astype(np.uint8), 50, 150)
    e = cv2.dilate(e, np.ones((thick, thick), np.uint8))
    m = cv2.dilate(m, np.ones((thick * 3, thick * 3), np.uint8))
    return np.maximum(e, m).astype(np.float32) / 255.0


def _halo(mask, r):
    """a band r pixels wide around a silhouette, so the striker never merges into the stone."""
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r * 2 + 1, r * 2 + 1))
    return np.clip(cv2.dilate(mask, k) - mask, 0, 1)


# ---------------------------------------------------------------- S8
def s_impact(ctx, t, f):
    i = int(round(t * FPS))
    if i < 14:
        zoom = (1.0 if i < 5 else (0.84 if i < 10 else 0.7))
        jolt = [(0, 0), (1.1, -0.8), (-0.8, 0.5), (0.4, -0.3), (0.0, 0.0)][min(i % 5, 4)]
        cam = _impact_cam(ctx, zoom, jolt)
        cx, cy, _ = cam.project(ctx.P - ctx.D * 0.2)
        hm, hl = _plate(ctx, cam, 'hero')
        tm, tl = _plate(ctx, cam, 'titan', crack=0 if i < 5 else (22 if i < 10 else 45))
        ctx.comp.clear()
        if i < 5:           # PLATE A : black ink on paper
            def a(c):
                c.clear(A.C('#f1ebde'))
                A.speed_lines(c, (cx, cy), f, count=240, inner=150, color='#0b0710', alpha=255, width=13, seed=1, inner_jit=1.2, hold=1)
                _stamp(c, tm, '#0b0710')
                _stamp(c, _edges(tm, tl, 2) * (1 - np.clip(1.5 * (tm < 0.5), 0, 1)), '#f1ebde', 0.85)
                _stamp(c, np.clip((tl - 0.55) * 5, 0, 1) * tm, '#f1ebde')
                A.burst_shape(c, (cx, cy), 80 + i * 26, 360 + i * 105, 17, '#0b0710', 10, jitter=0.5, sx=1.35, sy=0.8)
                A.burst_shape(c, (cx, cy), 48 + i * 16, 215 + i * 62, 15, '#f1ebde', 30, jitter=0.5, sx=1.35, sy=0.8)
                _stamp(c, _halo(hm, 11), '#f1ebde')
                _stamp(c, hm, '#0b0710')
                _stamp(c, np.clip((hl - 0.62) * 5, 0, 1) * hm, '#f1ebde')
                A.burst_shape(c, (cx, cy), 16, 105 + i * 12, 9, '#0b0710', 55, jitter=0.4)
                A.burst_shape(c, (cx, cy), 7, 55 + i * 6, 8, '#d3123c', 66, jitter=0.4)
                A.shards(c, (cx, cy), f, 130, '#0b0710', 230 + i * 22, 900 + i * 40, 42, seed=3)

            ctx.comp.draw2d(a)
            return dict(bloom=0.06, diffuse=0.0, grain=0.06, vig=0.18, ca=0.004, exposure=0.97, sat=1.0, contrast=1.0, streak=0.0, bars=0.115)
        if i < 10:          # PLATE B : white scratch-art on black
            def bplate(c):
                c.clear(A.C('#050309'))
                A.speed_lines(c, (cx, cy), f, count=130, inner=300, color='#8d1230', alpha=255, width=11, seed=11, inner_jit=1.4, hold=1)
                _stamp(c, tm, '#050309')
                _stamp(c, _edges(tm, tl, 2), '#e9e2d6', 0.5)
                _stamp(c, np.clip((tl - 0.62) * 4, 0, 1) * tm, '#c4163c')
                k = i - 5
                A.burst_shape(c, (cx, cy), 55 + k * 18, 330 + k * 80, 14, '#c4163c', 80, jitter=0.55, sx=1.5, sy=0.7)
                A.burst_shape(c, (cx, cy), 38 + k * 12, 210 + k * 55, 12, '#f4efe6', 90, jitter=0.55, sx=1.5, sy=0.7)
                _stamp(c, _halo(hm, 16), '#050309')
                _stamp(c, hm, '#050309')
                _stamp(c, _edges(hm, hl, 3), '#f4efe6')
                _stamp(c, _halo(hm, 4), '#f4efe6')
                rng = np.random.default_rng(5)
                for j in range(9):
                    ang = rng.uniform(0, 6.28)
                    A.bolt(c, (cx, cy), (cx + math.cos(ang) * rng.uniform(300, 900), cy + math.sin(ang) * rng.uniform(200, 560)), 85 + j,
                           width=7, color='#e0e0ff', alpha=255, rough=0.22, branches=2)
                A.burst_shape(c, (cx, cy), 14, 85 + k * 10, 8, '#050309', 95, jitter=0.4)

            ctx.comp.draw2d(bplate)
            return dict(bloom=0.25, diffuse=0.05, grain=0.065, vig=0.25, ca=0.006, sat=1.05, contrast=1.02, streak=0.04, bars=0.115)

        # PLATE C : crimson, the silhouettes alone
        def cplate(c):
            c.clear(A.C('#8e0b2c'))
            k = i - 10
            A.speed_lines(c, (cx, cy), f, count=170, inner=210, color='#230413', alpha=255, width=15, seed=21, inner_jit=1.1, hold=2)
            A.burst_shape(c, (cx, cy), 220 + k * 40, 620 + k * 80, 21, '#d51f38', 101, jitter=0.4, sx=1.5, sy=0.75)
            A.burst_shape(c, (cx, cy), 120 + k * 30, 380 + k * 70, 17, '#ff9a3c', 111, jitter=0.45, sx=1.45, sy=0.72)
            _stamp(c, tm, '#12020c')
            _stamp(c, np.clip((tl - 0.5) * 4, 0, 1) * tm, '#d51f38')
            _stamp(c, _halo(hm, 12), '#ff9a3c')
            _stamp(c, _halo(hm, 5), '#fff3d8')
            _stamp(c, hm, '#12020c')
            _stamp(c, np.clip((hl - 0.6) * 4, 0, 1) * hm, '#ffb458')
            A.burst_shape(c, (cx, cy), 34 + k * 8, 150 + k * 38, 11, '#fff3d8', 121, jitter=0.5)
            A.shards(c, (cx, cy), f, 90, '#12020c', 160 + k * 30, 800 + k * 40, 55, seed=40)

        ctx.comp.draw2d(cplate)
        return dict(bloom=0.3, diffuse=0.1, grain=0.06, vig=0.3, ca=0.005, streak=0.08, bars=0.115)

    # the world detonates into its new colours
    k = (i - 14) / 8.0
    cam = _impact_cam(ctx, 0.88 + 0.16 * ease_out(k), tuple(shake(t, 1.0 * (1 - k) + 0.25, 24, 31)[:2]))
    _suspended(ctx, cam, 0.0 + 0.08 * k, f, t, burst=k)
    cx, cy, _ = cam.project(ctx.P)
    c_ = (cx / W, 1 - cy / H)
    return dict(bloom=0.95 - 0.4 * k, contrast=1.08, diffuse=0.16, wave=(*c_, 0.08 + 0.55 * k, 0.07), wave_str=0.06 * (1 - k) + 0.008, zoom=0.07 * (1 - k) + 0.006,
                zoom_c=c_, ca=0.008 * (1 - k) + 0.002, ray_pos=c_, ray_str=0.65 - 0.3 * k, ray_col=(1.0, 0.8, 0.45), exposure=1.02 - 0.04 * k,
                bars=0.115, streak=0.3, streak_col=(1.0, 0.7, 0.4), sat=1.1)


# ---------------------------------------------------------------- the suspended instant (shared)
def _suspended(ctx, cam, tau, f, t, burst=1.0, drive=0.0):
    """Impact held in time. tau: how far the blast has evolved (0..1)."""
    P, D = ctx.P, ctx.D
    H_ = strike_axis(ctx)
    face = np.array(FACE)
    grow = ease_out(min(1.0, 0.18 + burst * 0.25 + tau), 2.0)
    view = norm(P - cam.eye)
    flat_view = norm(np.array([view[0], 0.0, view[2]]))
    crack = 14 + 132 * ease_out(tau, 1.7) + 6 * burst
    core_r = 1.5 + 0.2 * math.sin(t * 9.0) + 2.6 * drive
    hmid = P - H_ * 12.0
    env = hot_env(pt_pos=[(*(P - D * 5), 52.0 + 30 * drive), (*(P + np.array([0, -34.0, 28.0])), 75.0), (*(hmid + face * 13 - H_ * 4), 27.0),
                          (*(hmid - face * 10 - H_ * 7), 30.0)],
                  pt_col=[(1.25, 0.8, 0.3), (0.55, 0.1, 0.12), (0.75, 0.42, 0.42), (1.5, 1.0, 0.5)], shadow_center=tuple(P), shadow_radius=90,
                  uLightDir=tuple(norm([-0.55, 0.65, 0.3])), uLightCol=(1.05, 0.5, 0.34), uMidCol=(0.5, 0.15, 0.24),
                  uShadowCol=(0.17, 0.035, 0.13), uRimCol=(1.4, 0.72, 0.2), uCrackCol=(1.0, 0.45, 0.06), uCrackGlow=0.85,
                  line_width=2.8, uRimDir=tuple(norm([0.2, 1.0, -0.3])), hot_pos=tuple(P - D * 3), hot_col=(0.55, 0.3, 0.08),
                  hot_range=75.0, uFogDensity=0.0005, uFogStart=260.0)
    b = {}
    b, dyn, tip, pos, R = strike_scene(ctx, cam, 0.7 - 1.4 * drive - 0.3 * tau, 0.4 + tau * 0.35, crack=crack, extra_b=b,
                                       titan_kw=dict(magma=1.2, eyes=1.9, dent=(P, D, 17.0 + 7.0 * tau + 6 * drive, 5.5 + 3 * tau + 2 * drive)),
                                       axis=H_, facing=tuple(face), tint=1.7)
    # frozen wreckage, thrown outward and up, kept off the lens
    deb = {}
    debris(deb, P, 0.05 + tau * 0.85 + burst * 0.05, 260, 52, 1.7, (0.24, 0.11, 0.15), seed=200, gravity=2.0, axis=D, flat=0.55, r0=10.0, up=14)
    debris(deb, P - D * 2, 0.1 + tau * 0.5, 36, 38, 3.8, (0.22, 0.1, 0.14), seed=201, gravity=1.0, axis=D, flat=0.85, r0=22.0, up=5, oid=800)
    for key, lst in deb.items():
        for data in lst:
            rel = data[:, [3, 7, 11]] - cam.eye
            depth = rel @ cam.fwd
            sidew = np.linalg.norm(rel - np.outer(depth, cam.fwd), axis=1)
            data = data[(depth > 30) | (sidew > depth * 0.3 + 3)]
            if len(data):
                b.setdefault(key, []).append(data)
    centre = P - D * 1.2
    side_ = norm(cam.eye - centre)
    b.setdefault('sphere', []).append(one(centre + side_ * 0.5, core_r * 0.8, (0.2, 0.1, 0.0), (1.6, 1.25, 0.65), 6, 3400))
    # smoke rolling off the far side and underside of the hand
    u, v = perp_frame(D)
    n = 230
    r = rnd(210, n, 4)
    ang = np.linspace(0, 6.28, n) + r[:, 0] * 0.2
    rad = (27 + 24 * grow) * (0.82 + 0.4 * r[:, 1])
    p = P + D * (2.0 + r[:, 2] * 15.0)[:, None] + u * (np.cos(ang) * rad)[:, None] + v * (np.sin(ang) * rad)[:, None]
    size = (1.4 + 3.2 * grow) * (0.35 + r[:, 3] ** 2)
    keep = ((p - P) @ flat_view) > -6.0
    p, size, r = p[keep], size[keep], r[keep]
    young = r[:, 1] < 0.22
    puff = np.concatenate([puff_set(p[young], size[young] * 0.8, FIRE_YOUNG, r[young, 0] * 7, glow=0.1, oid=1001),
                           puff_set(p[~young], size[~young], FIRE_MID, r[~young, 0] * 7, glow=0.0, oid=1001)])
    sky = hot_sky(ctx, uSunDir=tuple(norm(P - D * 12 - cam.eye)), uSunCol=(0.6, 0.34, 0.12), uSunGlow=0.07, uSunSize=0.0,
                  uZenith=(0.06, 0.008, 0.09), uMid=(0.34, 0.025, 0.13), uHorizon=(0.93, 0.28, 0.1),
                  uRingDir=tuple(view), uRingR=0.12 + 0.34 * ease_out(tau + burst * 0.15), uRingStr=1.0, uRingW=0.07, uWind=(0.001, 0.0))
    ctx.scene(cam, sky, b, env, 0.5 + tau * 0.2, puff=puff, dynamic=dyn)

    arrs = [glow(centre + side_ * 4, core_r * 1.1, (1.0, 0.93, 0.7), 0.6), glow(centre + side_ * 4, core_r * 3.4 + 2, (1.0, 0.5, 0.1), 0.2),
            glow(centre, 46 + 20 * drive, (0.9, 0.18, 0.06), 0.1)]
    # shock rings, frozen and creeping outward
    for k, (r0, sp, wdt, colr, al, lift) in enumerate(((17, 36, 0.16, (1.0, 0.95, 0.75), 0.85, 0.8), (28, 56, 0.1, (1.0, 0.6, 0.2), 0.75, -2.0),
                                                     (9, 14, 0.14, (1.0, 0.8, 0.45), 0.4, 25.0))):
        rr = r0 + sp * ease_out(tau * 0.85 + burst * 0.18, 1.6)
        arrs.append(ring3(P - H_ * lift, H_ if lift > 5 else D, rr, wdt * (1.2 - 0.5 * tau), colr, al, n=200, wobble=0.012, seed=k))
        arrs.append(ring3(P - H_ * lift, H_ if lift > 5 else D, rr * 0.965, wdt * 4.0, colr, al * 0.09, n=120, wobble=0.02, seed=k + 9))
    arrs.append(radial_sparks(P - D * 1.0, 0.12 + tau * 0.7 + burst * 0.1, 300, 85, 4.0, 0.06, (1.0, 0.75, 0.3), 0.9, seed=220, axis=D, flat=0.4, r0=4.0))
    arrs.append(radial_sparks(P - D * 1.0, 0.2 + tau * 0.45, 46, 130, 17.0, 0.11, (1.0, 0.92, 0.7), 0.6, seed=221, axis=D, flat=0.65, r0=7.0, drag=1.8))
    ctx.streaks(cam, *arrs)
    # the contact itself is never hidden: a held, jagged star burst drawn over everything
    cx, cy, dist_ = cam.project(P - D * 1.5)
    k_ = 82.0 / max(float(dist_), 1.0) * (0.75 + 0.25 * burst + 0.35 * drive)

    def star(c):
        step = f // 8
        A.burst_shape(c, (cx, cy), 34 * k_, 180 * k_, 13, '#ff8a1e', 910 + step % 3, alpha=150, jitter=0.5, sx=1.35, sy=0.8)
        A.burst_shape(c, (cx, cy), 20 * k_, 96 * k_, 11, '#ffd266', 920 + step % 3, alpha=230, jitter=0.5, sx=1.3, sy=0.82)
        A.burst_shape(c, (cx, cy), 11 * k_, 40 * k_, 9, '#fffbe8', 930 + step % 3, alpha=255, jitter=0.45, sx=1.2, sy=0.85)

    ctx.comp.draw2d(star, blend='add', gain=0.9)
    # the striker is laid back over the blast: a dark, rim-lit shape against white-hot
    ctx.r3d.render(cam, {}, env, dynamic=dyn, time=0.5 + tau * 0.2)
    ctx.comp.over(ctx.r3d.out.color_attachments[0])
    knuckle = tip - D * 0.3
    ctx.streaks(cam, glow(knuckle, 3.2 + 2.5 * drive, (1.0, 0.82, 0.42), 0.55),
                radial_sparks(knuckle, 0.1 + tau * 0.3, 60, 40, 2.2, 0.05, (1.0, 0.9, 0.6), 0.9, seed=222, axis=D, flat=0.85, r0=2.5), depth=False)
    return tip, centre


# ---------------------------------------------------------------- S9
ORBIT = dict(az=(0.25, 1.4), rad=(58.0, 72.0), el=(0.26, 0.07), look=(10.5, 9.0), fov=(43.0, 47.0))


MACRO = (19, 37)          # frames inside the orbit given to the fist itself; both cuts land on a heartbeat


def _macro_fist(ctx, t, f):
    """The same frozen instant, inches away: the knuckle plate crushing into the stone."""
    P, D = ctx.P, ctx.D
    H_ = strike_axis(ctx)
    x = clamp((t - MACRO[0] / FPS) / ((MACRO[1] - MACRO[0]) / FPS))
    up = -D
    u_, v_ = perp_frame(D)
    view = norm(np.array([math.sin(0.35), 0.0, math.cos(0.35)]))
    jit = shake(t, 0.05 + 0.5 * math.exp(-x * 5.0), 22, 47)
    eye = P + view * lerp(25.0, 20.5, ease_out(x)) + up * lerp(7.5, 6.0, x) + jit
    cam = Camera(eye, P - H_ * lerp(3.9, 3.4, x) + jit * 0.4, fov=36, roll=-0.1 - 0.05 * x, near=0.5)

    S = 3.3
    tip = P - H_ * (0.25 - 0.9 * ease_out(x))           # still sinking
    R = Wd.aim_y(H_, facing=tuple(-view + np.array([0.45, 0.0, 0.0])))
    b = {}
    Wd.gauntlet(b, [1.0] * 5, t * 0.3, energy=1.5, R=R, origin=tip - H_ * 0.78 * S, scale=S)

    # the stone under it, bowed and splitting
    n = 420
    r = rnd(530, n, 6)
    rad = 1.2 + np.sqrt(r[:, 0]) * 44
    a = r[:, 1] * 6.28
    sink = 3.6 * np.exp(-(rad / 9.0) ** 2) * (0.7 + 0.5 * x)
    lift = 2.2 * np.exp(-((rad - 9.0 - 3.0 * x) / 3.5) ** 2) * (0.5 + x) * r[:, 2]
    size = 1.3 + 3.4 * r[:, 3] ** 2 + rad * 0.045
    pos = P + np.outer(np.cos(a) * rad, u_) + np.outer(np.sin(a) * rad, v_) + np.outer(lift - sink - size * 0.34 - 0.4, up)
    keep = ((pos - P) @ view) < 15.0
    data = instances(rot_axis_angle(unit(531, n), (r[:, 4] - 0.5) * 1.5), pos, np.stack([size, size * 0.62, size * 0.9], 1),
                     np.array((0.2, 0.12, 0.17)), (0, 0, 0), 1, 600, 0.0, 0.0)
    data[:, 19] = 600 + np.arange(n) % 80
    data[:, 20] = r[:, 5]
    Wd.rock_batches(b, data[keep], np.arange(n)[keep])
    debris(b, P + up * 0.5, 0.12 + 0.35 * x, 90, 20, 0.8, (0.14, 0.07, 0.11), seed=532, gravity=3.0, axis=D, flat=0.55, r0=3.5, up=9, oid=700)

    env = hot_env(pt_pos=[(*(P + up * 1.6), 24.0), (*(P + view * 9 + up * 9), 28.0), (*(P - view * 8 + up * 8 + u_ * 6), 26.0), (0, 0, 0, 0)],
                  pt_col=[(0.85, 0.48, 0.15), (0.5, 0.26, 0.36), (1.0, 0.42, 0.16), (0, 0, 0)], shadow_center=tuple(P), shadow_radius=40,
                  uLightDir=tuple(norm([-0.5, 0.65, 0.45])), uLightCol=(1.0, 0.55, 0.42), uMidCol=(0.52, 0.2, 0.3), uShadowCol=(0.2, 0.05, 0.17),
                  uCrackCenter=tuple(P), uCrackRadius=11.0 + 22.0 * ease_out(x), uCrackCol=(1.0, 0.5, 0.08), uCrackGlow=0.8, line_width=3.0,
                  uEnergy=1.4, uEnergyCol=(0.4, 0.95, 1.1), uFogDensity=0.0, line_fade=1e6)
    sky = hot_sky(ctx, uSunDir=tuple(norm(P - eye)), uSunCol=(0.7, 0.4, 0.14), uSunGlow=0.12, uZenith=(0.05, 0.006, 0.08),
                  uMid=(0.36, 0.03, 0.14), uHorizon=(0.9, 0.27, 0.1), uMount=0.0, uWind=(0.001, 0.0),
                  uRingDir=tuple(norm(P - eye)), uRingR=0.34 + 0.06 * x, uRingStr=1.0, uRingW=0.08)
    ctx.scene(cam, sky, b, env, 0.7)

    contact = P - H_ * 0.2 + view * 1.5
    ring_r = 3.5 + 9.0 * ease_out(x)
    ctx.streaks(cam, glow(contact, 2.6, (1.0, 0.92, 0.7), 0.7), glow(contact, 8.0, (1.0, 0.45, 0.08), 0.28),
                ring3(P - H_ * 0.8, H_, ring_r, 0.07, (1.0, 0.92, 0.72), 0.85, n=200, wobble=0.015, seed=3),
                ring3(P - H_ * 0.4, H_, ring_r * 1.55, 0.04, (1.0, 0.62, 0.22), 0.7, n=200, wobble=0.02, seed=4),
                radial_sparks(contact, 0.06 + 0.4 * x, 260, 34, 1.7, 0.022, (1.0, 0.78, 0.32), 0.95, seed=533, axis=D, flat=0.45, r0=1.4),
                radial_sparks(contact, 0.1 + 0.2 * x, 34, 55, 6.0, 0.045, (1.0, 0.94, 0.74), 0.7, seed=534, axis=D, flat=0.7, r0=2.6, drag=1.8),
                depth=False)
    cx, cy, _ = cam.project(contact)

    def fx(c):
        A.burst_shape(c, (cx, cy), 60, 290, 13, '#ff8a1e', 940, alpha=110, jitter=0.5, sx=1.4, sy=0.7)
        A.burst_shape(c, (cx, cy), 34, 150, 11, '#ffd266', 941, alpha=190, jitter=0.5, sx=1.35, sy=0.72)
        rng = np.random.default_rng(942 + f // 8)
        for i in range(6):
            ang = rng.uniform(0, 6.28)
            ln = rng.uniform(260, 620)
            A.bolt(c, (cx, cy), (cx + math.cos(ang) * ln, cy + math.sin(ang) * ln * 0.62), 950 + (f // 8) * 11 + i, width=4.2, color='#ffb02e',
                   core='#fff8e0', alpha=225, rough=0.2, branches=2)

    ctx.comp.draw2d(fx, blend='add', gain=0.9)
    # the gauntlet stays in front of its own blast
    gb = {}
    Wd.gauntlet(gb, [1.0] * 5, t * 0.3, energy=1.5, R=R, origin=tip - H_ * 0.78 * S, scale=S)
    ctx.r3d.render(cam, gb, env, time=0.7)
    ctx.comp.over(ctx.r3d.out.color_attachments[0])
    ctx.streaks(cam, glow(contact, 1.5, (1.0, 0.95, 0.8), 0.8), depth=False)
    ctx.comp.draw2d(lambda c: A.speed_lines(c, (cx, cy), f, count=90, inner=620, color='#1c0414', alpha=200, width=11, seed=61))
    c_ = (cx / W, 1 - cy / H)
    pulse = math.exp(-(t - MACRO[0] / FPS) * 9.0)
    return dict(bloom=0.46, diffuse=0.12, contrast=1.1, sat=1.12, vig=0.52, bars=0.115, ca=0.0022 + 0.004 * pulse, zoom=0.006 + 0.035 * pulse,
                zoom_c=c_, wave=(*c_, 0.1 + 0.5 * x, 0.09), wave_str=0.018 * (1 - x) + 0.004, ray_pos=c_, ray_str=0.34, ray_col=(1.0, 0.72, 0.35),
                streak=0.28, streak_col=(1.0, 0.65, 0.35))


def s_instant(ctx, t, f):
    if MACRO[0] <= int(round(t * FPS)) < MACRO[1]:
        return _macro_fist(ctx, t, f)
    dur = 60 / FPS
    x = t / dur
    th = lerp(*ORBIT['az'], ease_io(x * 0.92 + 0.02))
    rad = lerp(*ORBIT['rad'], ease_out(x, 2.2))
    el = lerp(*ORBIT['el'], ease_io(x))
    build = ease_in(smooth(0.74, 1.0, x), 2)
    beat = math.exp(-((t - 0.55) * 11) ** 2) + math.exp(-((t - 0.78) * 11) ** 2) + math.exp(-((t - 1.55) * 11) ** 2)
    eye = orbit(ctx.P, th, el, rad * (1 - 0.035 * beat - 0.1 * build))
    tgt = ctx.P - ctx.D * lerp(*ORBIT['look'], x)
    jit = shake(t, 0.07 + 0.55 * build, 22, 41)
    cam = Camera(eye + jit, tgt + jit * 0.4, fov=lerp(*ORBIT['fov'], x), roll=lerp(-0.04, -0.2, ease_io(x)), near=1.5)
    tau = 0.08 + 0.42 * x + 0.12 * build
    tip, centre = _suspended(ctx, cam, tau, f, t, burst=1.0, drive=build)
    cx, cy, _ = cam.project(centre)
    c_ = (cx / W, 1 - cy / H)

    def arcs(c):
        rng = np.random.default_rng(600 + f // 8)
        for i in range(int(4 + 8 * build)):
            ang = rng.uniform(0, 6.28)
            ln = rng.uniform(170, 520) * (1 + 0.6 * build)
            A.bolt(c, (cx, cy), (cx + math.cos(ang) * ln, cy + math.sin(ang) * ln * 0.7), 700 + (f // 8) * 13 + i,
                   width=3.4 + 3 * build, color='#ffb02e', core='#fff8e0', alpha=235, rough=0.22, branches=2)
        A.flare(c, (cx, cy), 5 + 30 * build + 7 * beat, '#fff2cc', 150, spikes=8, spike_len=7, rot=0.2 + t * 0.15)

    ctx.comp.draw2d(arcs, gain=1.1, blend='add')
    ctx.comp.draw2d(lambda c: A.speed_lines(c, (cx, cy), f, count=90, inner=640, color='#1c0414', alpha=int(150 + 100 * build), width=9 + 6 * build, seed=33, hold=3))
    return dict(bloom=0.4 + 0.34 * build, diffuse=0.14, contrast=1.1, wave=(*c_, 0.12 + 0.3 * x, 0.1), wave_str=0.012 + 0.008 * beat, ca=0.0022 + 0.004 * beat + 0.005 * build,
                zoom=0.006 + 0.028 * beat + 0.05 * build, zoom_c=c_, ray_pos=c_, ray_str=0.3 + 0.52 * build, ray_col=(1.0, 0.72, 0.35),
                bars=0.115, streak=0.22 + 0.3 * build, streak_col=(1.0, 0.65, 0.35), sat=1.12, vig=0.5, exposure=0.98 + 0.1 * build)


# ---------------------------------------------------------------- S10
GROUND_ZERO = np.array([40.0, 0.0, 55.0])


def s_through(ctx, t, f):
    dur = 48 / FPS
    P, D = ctx.P, ctx.D
    k = ease_out(smooth(0.0, 1.25, t), 2.4)
    eye = lerp(orbit(P, 1.0, 0.1, 125.0), np.array([300.0, 262.0, 585.0]), k)
    tgt = lerp(P - np.array([0.0, 22.0, 0.0]), np.array([24.0, 190.0, 20.0]), k)
    slam = math.exp(-t * 3.2)
    boom = math.exp(-max(t - 0.98, 0) * 2.6) * (t > 0.98)
    jit = shake(t, 4.5 * slam + 9.0 * boom + 0.8, 21, 51)
    cam = Camera(eye + jit, tgt + jit * 0.55, fov=lerp(42, 49, k), roll=lerp(-0.2, 0.05, k) + 0.025 * noise1(t * 14, 5) * (slam + boom), near=2)
    # the fist keeps going: through the palm, down through the chest, into the earth
    path_pts = [P, np.array([46.0, 190.0, 45.0]), GROUND_ZERO + np.array([0, 6.0, 0])]
    u = ease_in(smooth(0.0, 1.0, t), 1.4)
    if u < 0.5:
        tip = lerp(path_pts[0], path_pts[1], u * 2)
    else:
        tip = lerp(path_pts[1], path_pts[2], (u - 0.5) * 2)
    wave_t = t - 0.98
    env = hot_env(pt_pos=[(*(tip), 240.0), (*(GROUND_ZERO + np.array([0, 40.0, 0])), 700.0 * clamp(wave_t * 3) + 1), (0, 0, 0, 0), (0, 0, 0, 0)],
                  pt_col=[(1.3, 0.85, 0.35), (1.35, 0.7, 0.25), (0, 0, 0), (0, 0, 0)], shadow_center=(20, 170, 50), shadow_radius=420,
                  uCrackGlow=0.38 + 0.5 * smooth(0.2, 0.9, t), uCrackCol=(1.0, 0.42, 0.05), uCrater=max(wave_t, 0) * 480.0, uWaveR=max(wave_t, 0) * 620.0, uCrackCenter=tuple(P), uCrackRadius=150 + 260 * t,
                  hot_pos=tuple(GROUND_ZERO + np.array([0, 30.0, 0])), hot_col=(0.8, 0.4, 0.1), hot_range=420.0)
    b = {}
    ctx.city.add(b, wave_t=wave_t if wave_t > 0 else None, blast=GROUND_ZERO, speed=620.0, push=0.8)
    Wd.ground(b)
    ctx.titan.add(b, CONTACT_POSE, t, magma=1.2 + 0.6 * smooth(0.1, 0.5, t), eyes=max(0.0, 1.8 - t), shatter=t + 0.02, impact=P, wave_speed=235.0, scatter=0.95)
    debris(b, P, t + 0.05, 260, 150, 4.6, (0.24, 0.1, 0.13), seed=300, gravity=30, r0=14, drag=1.4)
    debris(b, GROUND_ZERO + np.array([0, 8.0, 0]), wave_t, 420, 260, 6.5, (0.2, 0.09, 0.13), seed=301, gravity=48, r0=20, up=210, drag=0.9, oid=820)
    S = lerp(12.0, 22.0, smooth(0.0, 0.8, t))
    dyn = []
    if wave_t < 0.05:
        path = norm(path_pts[1] - path_pts[0]) if u < 0.5 else norm(path_pts[2] - path_pts[1])
        R = Wd.aim_y(path, facing=(0.75, 0.0, -0.66))
        dyn = hero_figure(ctx, 'dive', t, tip - R @ (FIST_LOCAL * S), R, S, wind_world=-path, wind_amp=1.3, gauntlet_glow=0.35, tint=0.8)
    puff = []
    # impact cloud around the broken hand
    n = 170
    r = rnd(310, n, 4)
    d = unit(311, n)
    age = t
    p = P + d * (8 + 85 * ease_out(age / 1.6) * (0.35 + r[:, 0]))[:, None]
    p[:, 1] += age * 12 * r[:, 1]
    size = (3.5 + 12 * ease_out(age / 1.1)) * (0.4 + r[:, 2])
    ramp = FIRE_YOUNG if t < 0.45 else (FIRE_MID if t < 1.2 else SMOKE)
    puff.append(puff_set(p, size * 0.82, ramp, r[:, 3] * 9, glow=max(0.0, 0.5 - t * 0.5), oid=1002, dissolve=clamp(t - 0.9) * 0.55))
    if wave_t > 0:
        n = 460
        r = rnd(312, n, 4)
        d = unit(313, n)
        d[:, 1] = np.abs(d[:, 1])
        R_ = 30 + 300 * ease_out(wave_t / 1.0, 2.0)
        p = GROUND_ZERO + d * (R_ * (0.88 + 0.2 * r[:, 0]))[:, None]
        size = R_ * (0.055 + 0.075 * r[:, 1])
        boil = np.sin(d[:, 0] * 7.0 + 1.0) * np.sin(d[:, 1] * 8.0 + wave_t * 3) * np.sin(d[:, 2] * 6.0 + 2.0)
        for mask, ramp_, gl_ in ((boil > 0.06 + wave_t * 0.05, FIRE_YOUNG, 0.22), ((boil <= 0.06 + wave_t * 0.05) & (boil >= -0.1), FIRE_MID, 0.0),
                                 (boil < -0.1, SMOKE, 0.0)):
            puff.append(puff_set(p[mask], size[mask], ramp_, r[mask, 2] * 9, glow=gl_ * max(0.0, 1.0 - wave_t), oid=1003))
        b.setdefault('sphere', []).append(one(GROUND_ZERO, R_ * 1.66, (0.2, 0.05, 0.0), (1.35, 0.72, 0.22), 6, 3500))
    sky = hot_sky(ctx, uSunDir=tuple(norm((GROUND_ZERO + np.array([0, 150.0, 0]) if wave_t > 0 else tip) - eye)), uSunCol=(0.85, 0.48, 0.18),
                  uSunGlow=0.14, uRingDir=tuple(norm(np.array([40.0, 620.0, 0]) - eye)), uRingR=0.18 + 0.22 * t, uRingStr=0.9, uRingW=0.1)
    ctx.scene(cam, sky, b, env, t, puff=np.concatenate(puff), dynamic=dyn)

    arrs = []
    # the lance of light following the fist down
    top = P - D * 60
    beam_a = clamp(t * 5) * (1.0 - smooth(1.45, 2.0, t))
    pts = [top, P] + ([np.array([46.0, 190.0, 45.0])] if u >= 0.5 else []) + [tip]
    flick = 1.0 + 0.12 * math.sin(t * 71)
    for a_, b_ in zip(pts[:-1], pts[1:]):
        arrs += [line3(a_, b_, 3.8 * flick, (1.0, 0.96, 0.8), 0.9 * beam_a), line3(a_, b_, 13.0 * flick, (1.0, 0.58, 0.14), 0.5 * beam_a),
                 line3(a_, b_, 32.0, (0.9, 0.2, 0.06), 0.16 * beam_a)]
    m = 110
    q = rnd(320, m, 4)
    uu, vv = perp_frame(D)
    yy = (q[:, 0] + t * 3.0) % 1.0
    ang = q[:, 1] * 6.28
    base = P - D * 55 + np.outer(yy * clamp(t * 2) * 330, D) + uu * (np.cos(ang) * (6 + 22 * q[:, 2]))[:, None] + vv * (np.sin(ang) * (6 + 22 * q[:, 2]))[:, None]
    arrs.append(line3(base, base + np.outer(10 + 40 * q[:, 3], D), 0.7, (1.0, 0.78, 0.35), 0.8 * beam_a))
    arrs.append(glow(tip, 11 + 5 * slam, (1.0, 0.7, 0.3), 0.55 * beam_a + 0.1))
    arrs.append(glow(P, 30 + 100 * ease_out(t / 0.5), (1.0, 0.5, 0.12), 0.55 * math.exp(-t * 4.0)))
    for kk in range(3):
        age = t - kk * 0.13
        if 0 < age < 1.1:
            arrs.append(ring3(P - D * 2, D, 20 + 290 * ease_out(age / 1.1, 2.0), 1.1 * (1 - age / 1.1) + 0.15, (1.0, 0.8, 0.5), (1 - age / 1.1) * 0.7, n=240, wobble=0.04, seed=kk))
    arrs.append(radial_sparks(P, t, 520, 330, 16, 0.55, (1.0, 0.72, 0.25), 0.85, seed=321, drag=1.5, gravity=24, r0=10))
    if wave_t > 0:
        arrs.append(ring3(GROUND_ZERO + np.array([0, 5.0, 0]), (0, 1, 0), 40 + wave_t * 640, 7.0, (1.0, 0.8, 0.5), math.exp(-wave_t * 1.2), n=300))
        arrs.append(glow(GROUND_ZERO + np.array([0, 30.0, 0]), 70 + 250 * ease_out(wave_t / 0.9), (1.0, 0.68, 0.28), 0.55 * math.exp(-wave_t * 1.7)))
        arrs.append(radial_sparks(GROUND_ZERO, wave_t, 380, 700, 30, 0.9, (1.0, 0.8, 0.4), 0.85, seed=322, drag=1.6, gravity=60, r0=30))
    ctx.streaks(cam, *arrs)
    if dyn:             # the striker, a dark shape riding the head of the lance
        ctx.r3d.render(cam, {}, env, dynamic=dyn, time=t)
        ctx.comp.over(ctx.r3d.out.color_attachments[0])
        ctx.streaks(cam, glow(tip, 5.0, (1.0, 0.86, 0.5), 0.6), depth=False)
    tx, ty, _ = cam.project(tip)
    gx, gy, _ = cam.project(GROUND_ZERO + np.array([0, 60.0, 0]))
    px, py, _ = cam.project(P)
    focus = (gx / W, 1 - gy / H) if wave_t > 0 else (tx / W, 1 - ty / H)
    ctx.comp.draw2d(lambda c: A.speed_lines(c, (focus[0] * W, (1 - focus[1]) * H), f, count=100, inner=600, color='#1c0414',
                                            alpha=int(220 * min(1.0, slam + boom + 0.15)), width=11, seed=44))
    return dict(bloom=0.46 + 0.2 * slam + 0.22 * boom, contrast=1.08, diffuse=0.14, wave=(px / W, 1 - py / H, t * 1.0, 0.09), wave_str=0.04 * math.exp(-t * 1.8),
                wave2=(gx / W, 1 - gy / H, max(wave_t, 0) * 1.15, 0.08), wave2_str=0.045 * boom, zoom=0.05 * slam + 0.05 * boom,
                zoom_c=focus, ca=0.002 + 0.006 * max(slam, boom), ray_pos=focus, ray_str=0.4 + 0.25 * boom, ray_col=(1.0, 0.75, 0.4),
                bars=0.115 * (1 - ease_out(smooth(0.0, 0.2, t))), streak=0.3, streak_col=(1.0, 0.65, 0.35), flash=0.16 * boom,
                flash_col=(1.0, 0.86, 0.6), sat=1.1)
