"""Act 2: the dive, the comet, the colossus braces, the held breath."""
from .common import *

DIVE_START = np.array([620.0, 1500.0, 1560.0])


def _wake(pos_tip, back, t, length, radius, count, seed, core=(1.6, 2.2, 2.4), glow_amt=0.9):
    """flame-like energy wake made of toon puffs streaming back from the fist."""
    r = rnd(seed, count, 4)
    ph = (r[:, 0] + frame_t(t, 24) * (2.6 + r[:, 1])) % 1.0
    u, v = perp_frame(back)
    ang = r[:, 2] * 6.28
    spread = radius * (0.25 + ph * 1.25) * (0.3 + 0.7 * r[:, 3])
    p = np.asarray(pos_tip) + np.outer(ph * length, back) + u * (np.cos(ang) * spread)[:, None] + v * (np.sin(ang) * spread)[:, None]
    rad = radius * (0.55 - 0.4 * ph) * (0.6 + 0.8 * r[:, 1])
    return p, rad, ph


# ---------------------------------------------------------------- S5a
def s_dive(ctx, t, f):
    dur = 30 / FPS
    path = norm(ctx.P - DIVE_START)
    s = 560 * t + 360 * t * t
    Hp = DIVE_START + path * s
    camup = norm(np.array([0.0, 1.0, 0.0]) - path * path[1])
    side = norm(np.cross(path, camup))
    R = Wd.aim_y(path, facing=-camup)
    R = rot_axis_angle(np.array([path]), np.array([0.22 * math.sin(t * 2.2) - 0.1]))[0] @ R
    pull = ease_out(smooth(0.0, 0.9, t))
    offset = lerp(-path * 1.6 + camup * 1.3 + side * 2.1, -path * 2.9 + camup * 2.0 - side * 2.2, pull)
    jit = shake(t, 0.02 + 0.06 * smooth(0.5, 1.25, t), 23, 14)
    eye = Hp + offset + jit
    tgt = Hp + path * 3.0 - camup * 0.25 + jit * 0.4
    cam = Camera(eye, tgt, fov=52, up=tuple(camup), near=0.3, roll=-0.1 + 0.18 * t)
    env = cold_env(uLightDir=tuple(norm([-0.4, 0.75, 0.4])), uRimCol=(0.45, 0.85, 1.4), uRimDir=tuple(norm(path * 0.7 + side * 0.5)),
                   uRimPow=0.56, uRim2Col=(0.9, 0.2, 0.25), uRim2Dir=tuple(-side), uFogDensity=0.00022, uFogStart=500.0, uFogHeight=400.0,
                   line_fade=700.0, shadows=False,
                   pt_pos=[(*(Hp + R @ np.array([0.15, 1.35, 0.35])), 3.0), (0, 0, 0, 0), (0, 0, 0, 0), (0, 0, 0, 0)],
                   pt_col=[(0.25, 0.8, 1.2), (0, 0, 0), (0, 0, 0), (0, 0, 0)])
    pose = Wd.titan_pose('lookup')
    b = {}
    ctx.city.add(b)
    Wd.ground(b)
    ctx.titan.add(b, pose, t, magma=1.25, eyes=1.6)
    dyn = hero_figure(ctx, 'dive', t * 1.4, Hp, R, 1.0, wind_world=-path, wind_amp=1.5, gauntlet_glow=1.4, scarf=1.7)
    sky = cold_sky(ctx, uZenith=(0.03, 0.05, 0.17), uCirrus=0.5, uHorizon=(0.5, 0.42, 0.62))

    # cloud banks tearing past: each one a flattened heap of moonlit lobes
    n = 105
    r = rnd(110, n, 6)
    along = r[:, 0] * 1650 + 40
    centre = DIVE_START + np.outer(along, path)
    u, v = perp_frame(path)
    ang = r[:, 1] * 6.28
    rad = 30 + (r[:, 2] ** 0.7) * 300
    c_ = centre + u * (np.cos(ang) * rad)[:, None] + v * (np.sin(ang) * rad)[:, None]
    keep = (c_[:, 1] > 560) & (c_[:, 1] < 1420) & (rad > 80)
    c_, big = c_[keep], (9 + r[:, 3] * 26)[keep]
    per = 26
    q = rnd(112, len(c_) * per, 5)
    k = np.repeat(np.arange(len(c_)), per)
    disc = np.sqrt(q[:, 0]) * 1.9
    off = np.stack([np.cos(q[:, 1] * 6.28) * disc, (q[:, 2] - 0.35) * 0.55 * (1.6 - disc * 0.6), np.sin(q[:, 1] * 6.28) * disc * 0.8], 1)
    p = c_[k] + off * big[k][:, None]
    size = big[k] * (0.28 + 0.5 * q[:, 3] ** 2) * (1.15 - 0.28 * disc)
    puff = puff_set(p, size, ((0.085, 0.11, 0.29), (0.17, 0.22, 0.45), (0.4, 0.49, 0.78)), q[:, 4] * 9, oid=1050)
    ctx.scene(cam, sky, b, env, t, puff=puff, dynamic=dyn)
    # wind particles streaming past
    m = 520
    q = rnd(111, m, 4)
    span = 220.0
    zz = ((q[:, 0] * span - s) % span) - 30
    ang = q[:, 1] * 6.28
    rr = 2.6 + q[:, 2] ** 1.3 * 38
    p = Hp + np.outer(zz, path) + u * (np.cos(ang) * rr)[:, None] + v * (np.sin(ang) * rr)[:, None]
    lines = line3(p, p + np.outer(4.0 + 15 * q[:, 3], path), 0.018 + 0.03 * q[:, 3], (0.55, 0.75, 1.0), 0.55)
    # energy wake from the fist
    tip = Hp + R @ np.array([0.15, 1.34, 0.1])
    back = -path
    heat = smooth(0.1, 0.8, t)
    pw, rw, ph = _wake(tip + path * 0.1, back, t, 3.2 + 2.0 * heat, 0.62 + 0.2 * heat, 120, 112)
    wake = line3(pw, pw + np.outer(0.18 + 0.7 * ph, back), rw * 0.1, (0.18, 0.62, 1.0), 0.4 * (0.35 + heat))
    cone = []
    for j in range(46):
        a = j / 46 * 6.28 + frame_t(t) * 7.0
        o = u * math.cos(a) + v * math.sin(a)
        a0 = tip + path * 0.28
        a1 = tip + back * (0.55 + 0.25 * math.sin(j * 7.3 + f)) + o * 0.52
        a2 = tip + back * (2.1 + 0.9 * math.sin(j * 3.1 + f * 1.7)) + o * 0.95
        cone.append(line3(a0, a1, 0.014, (0.65, 0.95, 1.0), heat * 0.5))
        cone.append(line3(a1, a2, 0.009, (0.2, 0.6, 1.0), heat * 0.45))
    ctx.streaks(cam, lines, wake, *cone, glow(tip, 0.3 + 0.14 * heat, (0.45, 0.9, 1.0), 0.8), glow(tip, 1.1, (0.1, 0.4, 1.0), 0.2 * heat),
                glow((0, 175, 90), 110.0, (1.0, 0.25, 0.06), 0.38))
    tx, ty, _ = cam.project(ctx.P)
    ctx.comp.draw2d(lambda c: A.speed_lines(c, (tx, ty), f, count=150, inner=470, color='#cfe4ff', alpha=int(70 + 110 * smooth(0.2, 1.2, t)),
                                            width=6.0, seed=3), blend='add')
    fx, fy, _ = cam.project(tip)
    return dict(bloom=0.5, zoom=0.012 + 0.022 * smooth(0.6, 1.25, t), zoom_c=(tx / W, 1 - ty / H), ca=0.0022 + 0.002 * t, streak=0.15,
                heat=0.006 * heat, heat_c=(fx / W, 1 - fy / H), heat_r=0.12)


# ---------------------------------------------------------------- S5b
def s_comet(ctx, t, f):
    dur = 18 / FPS
    u_ = t / dur
    eye = np.array([-430.0, 112.0, 830.0]) + np.array([14.0, 3.0, -30.0]) * u_ + shake(t, 0.6 + 2.2 * u_, 18, 17)
    tgt = np.array([60.0, 390.0, 0.0])
    cam = Camera(eye, tgt, fov=50, near=4)
    c0 = np.array([760.0, 1010.0, -180.0])
    c1 = np.array([140.0, 440.0, 70.0])
    C = lerp(c0, c1, u_ ** 1.35 * 0.86)
    path = norm(c1 - c0)
    pose = Wd.blend_pose(Wd.titan_pose('lookup'), Wd.titan_pose('brace'), 0.4 * ease_io(u_))
    env = cold_env(pt_pos=[(*C, 900.0), (0, 165, 70, 170), (0, 0, 0, 0), (0, 0, 0, 0)],
                   pt_col=[(0.5, 1.15, 1.6), (0.95, 0.24, 0.07), (0, 0, 0), (0, 0, 0)], uRim2Col=(0.15, 0.55, 0.8),
                   uRim2Dir=tuple(norm(C - np.array([0, 200, 0]))), shadow_center=(0, 160, 80), shadow_radius=520)
    b = {}
    ctx.city.add(b, clear=(-430, 830, 120))
    Wd.ground(b)
    ctx.titan.add(b, pose, t, magma=1.2, eyes=1.7)
    sky = cold_sky(ctx, uSunDir=tuple(norm(C - eye)), uSunCol=(0.16, 0.5, 0.75), uSunGlow=0.11, uSunSize=0.0, uMoonR=0.0)
    ctx.scene(cam, sky, b, env, t)

    n = 90
    r = rnd(120, n, 4)
    ph = r[:, 0]
    p = C - np.outer(ph * 520 + 10, path) + unit(121, n) * (4 + ph * 34)[:, None]
    ctx.sprites(cam, sprite(p, 8 + (1 - ph) * 8 + ph * 24 * r[:, 1], (0.05, 0.18, 0.5), (0.45, 0.9, 1.1), r[:, 2] * 9,
                            0.7, r[:, 3] * 6, 1.2), hard=0.55)
    tail = C - path * 700
    arrs = [line3(C, tail, 5.5, (0.7, 0.95, 1.0), 0.9), line3(C, C - path * 470, 17.0, (0.15, 0.55, 1.0), 0.55),
            glow(C, 34, (0.9, 1.0, 1.0), 1.0), glow(C, 125, (0.2, 0.65, 1.0), 0.55)]
    m = 130
    q = rnd(122, m, 4)
    d = unit(123, m)
    start = C - np.outer(((q[:, 0] + t * 2.4) % 1.0) * 480, path) + d * (6 + 40 * q[:, 1])[:, None]
    arrs.append(line3(start, start - np.outer(30 + 120 * q[:, 2], path), 0.9, (0.45, 0.85, 1.0), 0.65))
    for k in range(3):
        rr = ((t * 1.6 + k / 3.0) % 1.0)
        arrs.append(ring3(C - path * (25 + rr * 150), path, 22 + rr * 105, 1.7 * (1 - rr) + 0.2, (0.6, 0.9, 1.0), (1 - rr) * 0.75))
    ctx.streaks(cam, *arrs)
    cx, cy, _ = cam.project(C)
    ctx.comp.draw2d(lambda c: (A.flare(c, (cx, cy), 28, '#e8fbff', 255, spikes=4, spike_len=11, rot=0.12),
                               A.flare(c, (cx, cy), 20, '#9fe4ff', 190, spikes=4, spike_len=6, rot=0.9)), blend='add')
    return dict(bloom=0.8, ray_pos=(cx / W, 1 - cy / H), ray_str=0.5, ray_col=(0.5, 0.85, 1.0), streak=0.3,
                zoom=0.008 + 0.02 * u_, zoom_c=(cx / W, 1 - cy / H))


# ---------------------------------------------------------------- S6
def s_braces(ctx, t, f):
    dur = 26 / FPS
    lift = ease_io(smooth(0.3, 1.02, t))
    eye = lerp(np.array([-76.0, 345.0, 196.0]), np.array([-96.0, 322.0, 222.0]), ease_io(t / dur))
    tgt = lerp(np.array([6.0, 268.0, 10.0]), np.array([36.0, 290.0, 30.0]), lift)
    roar = smooth(0.05, 0.3, t)
    jit = shake(t, 0.9 * roar + 1.2 * smooth(0.8, 1.08, t), 19, 21)
    cam = Camera(eye + jit, tgt + jit * 0.35, fov=44, roll=0.09 - 0.05 * lift, near=2)
    a = Wd.titan_pose('lookup')
    pose = Wd.blend_pose(a, Wd.titan_pose('brace'), lift)
    src = ctx.P - ctx.D * lerp(420.0, 140.0, ease_in(t / dur, 2))
    inten = 0.35 + 0.95 * ease_in(t / dur, 1.6)
    env = cold_env(pt_pos=[(*src, 620.0), (0, 232, 75, 70), (0, 0, 0, 0), (0, 0, 0, 0)],
                   pt_col=[tuple(np.array([0.45, 1.0, 1.4]) * inten), (1.1, 0.35, 0.05), (0, 0, 0), (0, 0, 0)],
                   uRim2Col=tuple(np.array([0.3, 0.8, 1.1]) * inten), uRim2Dir=tuple(norm([0.4, 1.0, 0.2])),
                   shadow_center=(20, 270, 30), shadow_radius=190, uLightCol=(0.7, 0.72, 0.95))
    b = {}
    ctx.city.add(b)
    Wd.ground(b)
    ctx.titan.add(b, pose, t, magma=1.1 + 0.8 * roar, eyes=1.3 + 0.8 * roar)
    debris(b, (0, 232, 20), t - 0.1, 90, 70, 4.0, (0.16, 0.13, 0.19), seed=130, gravity=55, r0=34)
    sky = cold_sky(ctx, uSunDir=tuple(norm(src - eye)), uSunCol=tuple(np.array([0.2, 0.55, 0.8]) * inten), uSunGlow=0.09,
                   uSunSize=0.0, uMoonR=0.0)
    ctx.scene(cam, sky, b, env, t)

    o, Hr, _ = ctx.titan.bones(pose)['skull']
    mouth = o + Hr @ np.array([0, 1.0, 32.0])
    mdir = norm(Hr @ np.array([0, 0.1, 1.0]))
    arrs = []
    for k in range(4):
        ph = (t * 2.3 + k / 4.0) % 1.0
        if t < 0.12:
            break
        arrs.append(ring3(mouth + mdir * (6 + ph * 70), mdir, 6 + ph * 55, 7.0 * (1 - ph) + 1.0, (1.0, 0.45, 0.18), (1 - ph) * 0.07 * roar, n=90, wobble=0.1, seed=k))
    arrs.append(radial_sparks(mouth, (t * 1.7) % 0.6, 90, 110, 6, 0.22, (1.0, 0.5, 0.15), 0.8 * roar, seed=131 + int(t * 1.7 / 0.6), drag=2.5))
    for sg in (-1, 1):
        e = o + Hr @ np.array([sg * 10.5, 18.2, 29.0])
        arrs.append(glow(e, 14 + 6 * roar, (1.0, 0.35, 0.08), 0.75))
    arrs.append(glow(mouth, 20, (1.0, 0.28, 0.05), 0.35 * roar))
    ctx.streaks(cam, *arrs)
    sx, sy, sd = cam.project(src)
    sx = clamp(sx, -200, W + 200) if sd > 0 else W * 0.75
    sy = clamp(sy, -200, H + 200) if sd > 0 else -100
    ctx.comp.draw2d(lambda c: A.flare(c, (sx, sy), 18 + 55 * ease_in(t / dur, 2), '#cdf4ff', int(160 + 90 * t / dur), spikes=4, spike_len=9, rot=0.1), blend='add')
    mx, my, _ = cam.project(mouth)
    if t > 0.55:
        ctx.comp.draw2d(lambda c: A.speed_lines(c, (mx, my), f, count=60, inner=760, color='#0a0820', alpha=int(190 * smooth(0.55, 0.9, t)), width=22, seed=9))
    return dict(bloom=0.68, ray_pos=(sx / W, 1 - sy / H), ray_str=0.45 * inten, ray_col=(0.55, 0.85, 1.0), streak=0.22,
                ca=0.002 + 0.004 * roar * (1 - t / dur), wave=(mx / W, 1 - my / H, (t * 1.5) % 0.8, 0.07), wave_str=0.022 * roar)


# ---------------------------------------------------------------- S7
def gap_of(t):
    x = clamp(t / (30 / FPS))
    return 0.55 + 30.0 * (1.0 - x) ** 3.1


def slow_time(t):
    """scene time that decelerates to a near stop."""
    return 0.34 * (1.0 - math.exp(-t / 0.34))


def gap_camera(ctx, t):
    x = clamp(t / (30 / FPS))
    k = ease_out(x, 2)
    gap = gap_of(t)
    eye = orbit(ctx.P, lerp(0.84, 1.1, k), lerp(0.42, 0.29, k), lerp(138.0, 82.0, k))
    tgt = ctx.P - strike_axis(ctx) * (gap * 0.52 + 9.5)
    return Camera(eye, tgt, fov=36, roll=lerp(-0.13, -0.05, k), near=2.0)


def strike_scene(ctx, cam, gap, t_anim, S=13.0, env=None, sky=None, with_titan=True, with_hero=True, with_city=True, extra_b=None,
                 crack=0.0, puff=None, titan_kw=None, scarf=2.4, axis=None, facing=FACE, tint=1.25):
    axis = strike_axis(ctx) if axis is None else axis
    tip = ctx.P - axis * gap
    pos, R = strike_placement(ctx, tip, S, axis, facing)
    b = {} if extra_b is None else extra_b
    if with_city:
        ctx.city.add(b)
        Wd.ground(b)
    if with_titan:
        kw = dict(magma=1.0, eyes=1.7)
        if crack > 0:
            kw.update(crack_center=ctx.P, crack_r=crack)
        kw.update(titan_kw or {})
        ctx.titan.add(b, CONTACT_POSE, t_anim, **kw)
    dyn = hero_figure(ctx, 'dive', t_anim, pos, R, S, wind_world=-axis, wind_amp=1.1, gauntlet_glow=1.5, scarf=scarf,
                      tint=tint) if with_hero else []
    return b, dyn, tip, pos, R


def s_gap(ctx, t, f):
    dur = 30 / FPS
    x = t / dur
    cam = gap_camera(ctx, t)
    gap = gap_of(t)
    ts = slow_time(t)
    tip = ctx.P - strike_axis(ctx) * gap
    build = ease_in(x, 2)
    env = cold_env(uLightDir=tuple(norm([0.4, 0.45, 0.8])), uLightCol=(0.55, 0.58, 0.85), uMidCol=(0.3, 0.3, 0.55),
                   uShadowCol=(0.1, 0.09, 0.24), uRimCol=(0.4, 0.95, 1.45), uRimDir=tuple(norm([0.35, 1.0, 0.1])), uRimPow=0.62,
                   uRim2Col=(1.05, 0.2, 0.12), uRim2Dir=tuple(norm([-0.4, -1.0, 0.25])),
                   pt_pos=[(*(tip + np.array([2.0, 0.5, 1.0])), 52.0), (*(ctx.P + np.array([14.0, -3.0, 5.0])), 55.0), (0, 0, 0, 0), (0, 0, 0, 0)],
                   pt_col=[tuple(np.array([0.35, 0.95, 1.4]) * (0.65 + 0.75 * build)), (0.75, 0.15, 0.06), (0, 0, 0), (0, 0, 0)],
                   shadow_center=tuple(ctx.P), shadow_radius=70, line_width=2.6)
    b, dyn, tip, pos, R = strike_scene(ctx, cam, gap, ts * 1.3, env=env)
    sky = dict(uZenith=(0.008, 0.012, 0.06), uMid=(0.03, 0.05, 0.17), uHorizon=(0.19, 0.15, 0.35), uBelow=(0.025, 0.025, 0.08),
               uStars=0.55, uCirrus=0.45, cumulus=ctx.clouds_a, uWind=(0.001, 0.0), uCloudShadow=(0.05, 0.06, 0.17),
               uCloudMid=(0.12, 0.15, 0.33), uCloudLight=(0.28, 0.34, 0.6), uCloudRim=(0.6, 0.65, 0.9), uMount=0.8)
    ctx.scene(cam, sky, b, env, ts, dynamic=dyn)

    m = 240
    q = rnd(140, m, 4)
    d = unit(141, m)
    p = ctx.P + np.array([0, 9.0, 0]) + d * (5 + 40 * q[:, 0] ** 0.6)[:, None] + np.outer(ts * (6 + 22 * q[:, 1]), -ctx.D)
    emb = line3(p, p - np.outer(0.05 + 0.7 * (1 - x) ** 2 * (0.4 + q[:, 2]), ctx.D), 0.09 + 0.1 * q[:, 3], (0.6, 0.9, 1.0), 0.75)
    arrs = [emb, glow(tip, 2.6 + 1.4 * build, (0.8, 1.0, 1.0), 0.85), glow(tip, 10 + 6 * build, (0.15, 0.55, 1.0), 0.36 + 0.2 * build),
            glow(ctx.P - ctx.D * 0.2, 7 + 5 * build, (1.0, 0.16, 0.06), 0.25 + 0.5 * build)]
    # arcs jumping the gap
    ctx.streaks(cam, *arrs)
    ax, ay, _ = cam.project(tip)
    bx, by, _ = cam.project(ctx.P)

    def fx(c):
        rng = np.random.default_rng(400 + f // 7)
        if x > 0.45:
            for i in range(int(1 + 3 * smooth(0.45, 1.0, x))):
                A.bolt(c, (ax + rng.uniform(-30, 30), ay + rng.uniform(-20, 20)), (bx + rng.uniform(-140, 140), by + rng.uniform(-25, 25)),
                       500 + f // 7 * 7 + i, width=2.8, color='#6fd8ff', alpha=220, rough=0.25, branches=1)
        A.flare(c, (ax, ay), 16 + 14 * build, '#e5fbff', 230, spikes=4, spike_len=8, rot=0.15)

    ctx.comp.draw2d(fx, blend='add')
    if x < 0.6:
        ctx.comp.draw2d(lambda c: A.speed_lines(c, (ax, ay), f, count=90, inner=520 + 500 * x, color='#9fd0ff', alpha=int(120 * (1 - x / 0.6)),
                                                width=5.0, seed=5), blend='add')
    mid = ((ax + bx) * 0.5 / W, 1 - (ay + by) * 0.5 / H)
    return dict(bloom=0.68, bars=0.115 * ease_io(smooth(0.0, 0.45, t)), vig=0.38 + 0.25 * build, ca=0.0018 + 0.002 * build,
                sat=1.06 - 0.16 * build, streak=0.2 + 0.3 * build, ray_pos=mid, ray_str=0.35 * build, ray_col=(0.7, 0.85, 1.0),
                zoom=0.004 * build, zoom_c=mid, exposure=1.0 - 0.08 * build, grain=0.045)
