"""Act 1: the colossus, the fall, the eye, the fist."""
from .common import *


# ---------------------------------------------------------------- S1
def s_colossus(ctx, t, f):
    dur = 78 / FPS
    u = t / dur
    k = ease_io(u * 0.9 + 0.05)
    eye = lerp(np.array([-262.0, 124, 730]), np.array([-158.0, 168, 568]), k)
    tgt = lerp(np.array([12.0, 138, 0]), np.array([4.0, 204, 0]), ease_io(min(1, u * 1.1)))
    roar = smooth(2.2, 2.45, t) * (1 - smooth(3.0, 3.25, t))
    sh = shake(t, 1.7 * roar, 14, 3)
    cam = Camera(eye + sh, tgt + sh * 0.4, fov=40, near=3)
    pose = Wd.blend_pose(Wd.titan_pose('idle'), Wd.titan_pose('orb'), ease_io(smooth(1.45, 3.05, t)))
    eyes = smooth(0.5, 0.68, t) * (1.0 + 0.9 * math.exp(-max(t - 0.68, 0) * 4.0))
    env = cold_env(pt_pos=[(0, 165, 70, 170), (0, 0, 0, 0), (0, 0, 0, 0), (0, 0, 0, 0)],
                   pt_col=[(0.95, 0.24, 0.07), (0, 0, 0), (0, 0, 0), (0, 0, 0)], shadow_radius=520, shadow_center=(0, 130, 100))
    b = {}
    ctx.city.add(b, clear=(-215, 650, 200))
    Wd.ground(b)
    magma = 0.55 + 0.55 * smooth(0.4, 1.2, t)
    dyn = []
    puff = None
    orb_k = smooth(1.75, 3.2, t)
    palm, n = ctx.titan.palm_point(pose, 'R')
    orb_pos = palm + n * (14 + 8 * orb_k)
    if orb_k > 0:
        env['pt_pos'] = [(0, 165, 70, 170), (*orb_pos, 150 * orb_k + 40), (0, 0, 0, 0), (0, 0, 0, 0)]
        env['pt_col'] = [(0.95, 0.24, 0.07), tuple(np.array([1.3, 0.2, 0.1]) * orb_k), (0, 0, 0), (0, 0, 0)]
        r = 3 + 13 * orb_k + 1.2 * math.sin(t * 37)
        b.setdefault('sphere', []).append(one(orb_pos, r * 2, (0.1, 0, 0), (1.7, 0.28, 0.12), 6, 3300))
        b.setdefault('sphere', []).append(one(orb_pos + norm(cam.eye - orb_pos) * r * 0.75, r * 0.85, (0.1, 0, 0), (2.4, 1.2, 0.7), 6, 3301))
    ctx.titan.add(b, pose, t, magma=magma, eyes=eyes)
    ctx.scene(cam, cold_sky(ctx, uCirrus=0.65), b, env, t, puff=puff, dynamic=dyn)

    streaks = []
    # grit shaken loose from the shoulders
    n_ = 420
    r = rnd(40, n_, 4)
    x = (r[:, 0] - 0.5) * 300
    phase = (r[:, 1] + t * (0.16 + 0.12 * r[:, 2])) % 1.0
    p = np.stack([x, 205 - phase * 190 - np.abs(x) * 0.35, 30 + r[:, 3] * 50], 1)
    streaks.append(line3(p, p + np.array([0, 3.5, 0]), 0.35, (0.8, 0.45, 0.35), 0.45 * np.ones(1)[0]))
    if orb_k > 0:
        cnt = 190
        q = rnd(41, cnt, 3)
        d = unit(42, cnt)
        ph = (q[:, 0] + t * (1.1 + q[:, 1])) % 1.0
        rad = (1 - ph) * (30 + 55 * q[:, 2]) + 8
        head = orb_pos + d * rad[:, None]
        streaks.append(line3(head, head + d * (3 + 9 * ph)[:, None], 0.45, (1.0, 0.35, 0.15), orb_k * 0.9))
        streaks.append(glow(orb_pos, 28 + 52 * orb_k, (1.0, 0.18, 0.08), 0.75 * orb_k))
    for sg in (-1, 1):
        o, Hr, _ = ctx.titan.bones(pose)['skull']
        e = o + Hr @ np.array([sg * 10.5, 18.2, 29.0])
        streaks.append(glow(e, 16, (1.0, 0.3, 0.08), 0.6 * eyes))
    ctx.streaks(cam, *streaks)

    # birds scattering across the foreground
    def birds(c):
        for i in range(34):
            q = rnd(50 + i, 5)
            tt = t - 0.35 - q[0] * 0.9
            if tt < 0:
                continue
            x = 1500 - tt * (230 + q[1] * 260) - q[2] * 500
            y = 880 - tt * (110 + q[3] * 140) - q[4] * 260 + math.sin(tt * 5 + i) * 8
            s = 5 + q[1] * 9
            flap = math.sin(t * 17 + i * 2.1)
            c.drawPath(A.tapered([(x - s * 1.8, y - s * flap), (x - s * 0.6, y - s * 0.35 * flap), (x, y + s * 0.2)], [0.5, s * 0.42, s * 0.55]), A.fill('#0b0a1c', 235))
            c.drawPath(A.tapered([(x + s * 1.8, y - s * flap), (x + s * 0.6, y - s * 0.35 * flap), (x, y + s * 0.2)], [0.5, s * 0.42, s * 0.55]), A.fill('#0b0a1c', 235))

    ctx.comp.draw2d(birds)
    ex, ey, _ = cam.project(orb_pos if orb_k > 0.2 else (0, 165, 60))
    return dict(bloom=0.62, ray_pos=(ex / W, 1 - ey / H), ray_str=0.3 * orb_k, ray_col=(1.0, 0.3, 0.15),
                ca=0.0016 + 0.002 * roar)


# ---------------------------------------------------------------- S2
def s_above(ctx, t, f):
    dur = 36 / FPS
    Hp = np.array([0.0, 3000.0, 0.0])
    turn = ease_io(smooth(0.98, 1.5, t))
    y0 = norm([-0.9, 0.22, 0.2])
    y1 = norm([-0.25, -0.95, -0.1])
    axis_y = norm(lerp(y0, y1, turn))
    R = Wd.aim_y(axis_y, facing=norm(lerp(np.array([0.25, 0.9, 0.35]), np.array([-0.6, -0.1, 0.8]), turn)))
    drift = np.array([0.0, -ease_in(smooth(1.05, 1.5, t), 2) * 3.2, 0.0])
    pos = Hp + drift + np.array([0, math.sin(t * 2.0) * 0.04, 0])
    eye = Hp + lerp(np.array([1.35, -0.12, 4.0]), np.array([0.55, 0.05, 3.1]), ease_io(t / dur))
    tgt = Hp + np.array([-0.12, -0.04, 0]) + drift * 0.45
    cam = Camera(eye, tgt, fov=36, roll=-0.1 + 0.14 * t / dur, near=0.2)
    view = norm(tgt - eye)
    moon = norm(view + np.array([0.07, 0.1, 0.0]))
    sky = dict(uZenith=(0.012, 0.02, 0.085), uMid=(0.04, 0.08, 0.24), uHorizon=(0.2, 0.27, 0.5), uBelow=(0.05, 0.07, 0.18),
               uStars=1.0, uMoonDir=tuple(moon), uMoonR=0.165, uMoonCol=(0.86, 0.9, 1.0), uCirrus=0.35,
               uSea=1.0, uSeaY=2420.0, uSunDir=tuple(norm([moon[0], 0.2, moon[2]])), uSunGlow=0.0,
               uCloudShadow=(0.07, 0.1, 0.24), uCloudMid=(0.17, 0.23, 0.45), uCloudLight=(0.42, 0.52, 0.78),
               uCloudRim=(0.85, 0.9, 1.0), uMount=0.0, uStreakCloud=0.5)
    env = cold_env(uLightDir=tuple(norm([-0.5, 0.45, 0.7])), uLightCol=(0.62, 0.68, 0.95), uMidCol=(0.38, 0.42, 0.68),
                   uShadowCol=(0.17, 0.18, 0.38), uRimCol=(0.75, 0.95, 1.4), uRimDir=tuple(norm([moon[0] * 0.4, 0.8, -0.4])),
                   uRimPow=0.6, uRim2Col=(0.55, 0.75, 1.2), uRim2Dir=tuple(norm([-0.8, -0.1, -0.5])),
                   uFogDensity=0.0, line_fade=1e6, line_width=2.5, shadow_center=tuple(Hp), shadow_radius=3.0)
    dyn = hero_figure(ctx, Wd.hero_pose('float') if turn < 0.5 else Wd.hero_pose('dive'), t, pos, R, 1.0,
                      wind_world=lerp(np.array([0.5, 0.85, -0.1]), np.array([0.25, 0.95, 0.1]), turn),
                      wind_amp=0.55 + 0.8 * turn, dynamic=None, gauntlet_glow=0.6 + 0.8 * turn, scarf=2.3)
    ctx.scene(cam, sky, {}, env, t, dynamic=dyn)

    # thin cloud wisps rising past as the hero falls
    n = 16
    r = rnd(60, n, 5)
    speed = 1.2 + 9.0 * smooth(0.9, 1.5, t)
    y = ((r[:, 0] * 14 + t * speed * (0.5 + r[:, 1])) % 14) - 7
    p = Hp + np.stack([(r[:, 2] - 0.5) * 18, y, -3 - r[:, 3] * 14], 1)
    ctx.sprites(cam, sprite(p, 1.1 + r[:, 4] * 2.2, (0.1, 0.14, 0.32), (0.45, 0.55, 0.82), r[:, 0] * 9, 0.33, 0.1, 2.4), hard=0.1)
    # motes of light
    m = 120
    q = rnd(61, m, 4)
    p = Hp + np.stack([(q[:, 0] - 0.5) * 9, ((q[:, 1] * 8 + t * (0.3 + speed * 0.5)) % 8) - 4, (q[:, 2] - 0.6) * 6], 1)
    ctx.streaks(cam, line3(p, p + np.array([0, 0.012 + 0.04 * speed * 0.2, 0]), 0.006, (0.6, 0.85, 1.0), 0.7),
                glow(pos + R @ np.array([0.2, -0.1, 0.1]), 0.55, (0.2, 0.7, 1.0), 0.28 + 0.5 * turn))
    gx, gy, _ = cam.project(pos)
    if turn > 0.05:
        ctx.comp.draw2d(lambda c: A.flow_lines(c, (0.2, -1.0), f, count=int(60 * turn), color='#bfe8ff', alpha=int(120 * turn),
                                               avoid=(gx, gy, 300)), blend='add')
    return dict(bloom=0.7, diffuse=0.28, vig=0.45, zoom=0.012 * turn, zoom_c=(gx / W, 1 - gy / H))


# ---------------------------------------------------------------- S3
def s_eye(ctx, t, f):
    o = 0.0 if t < 0.3 else ease_out((t - 0.3) / 0.17, 3)
    ignite = smooth(0.72, 0.86, t)
    pulse = math.exp(-max(t - 0.8, 0) * 5.0) * (t > 0.8)
    push = 1.015 + 0.07 * ease_io(t / 1.5) + 0.05 * pulse
    sh = shake(t, 7.0 * pulse, 20, 8)
    look = (-0.25 + 0.25 * smooth(0.42, 0.6, t), 0.05 - 0.05 * smooth(0.42, 0.6, t))
    ctx.comp.clear()

    def base(c):
        c.translate(sh[0], sh[1])
        A.draw_eye(c, t, o, ignite, look=look, push=push)

    ctx.comp.draw2d(base)

    def glow_layer(c):
        c.translate(sh[0], sh[1])
        A.eye_glow(c, o, ignite, look=look, push=push)

    ctx.comp.draw2d(glow_layer, gain=1.2 + 0.4 * pulse, blend='add')

    def motes(c):
        for i in range(70):
            q = rnd(80 + i, 4)
            x = (q[0] * 2200 + t * (60 + 160 * q[2])) % 2100 - 90
            y = (q[1] * 1300 - t * (90 + 220 * q[3])) % 1200 - 60
            c.drawCircle(x, y, 1.5 + q[2] * 3.5, A.fill('#bfeaff', int(40 + 100 * q[3]), blur=1.5))

    ctx.comp.draw2d(motes, blend='add')
    return dict(bloom=0.55 + 0.35 * ignite, vig=0.58, diffuse=0.2, ca=0.0018 + 0.005 * pulse, zoom=0.03 * pulse,
                zoom_c=(0.548, 0.525), exposure=0.9 + 0.1 * ignite, streak=0.2, grain=0.04)


# ---------------------------------------------------------------- S4
def s_gauntlet(ctx, t, f):
    dur = 36 / FPS
    k = ease_io(t / dur)
    clench = math.exp(-max(t - 1.08, 0) * 4.5) * (t > 1.08)
    eye = lerp(np.array([3.7, 0.9, 3.5]), np.array([2.1, 0.55, 3.45]), k) + shake(t, 0.12 * clench + 0.008 * k, 21, 11)
    tgt = lerp(np.array([0.0, -0.15, 0.1]), np.array([0.0, 0.12, 0.15]), k)
    cam = Camera(eye, tgt, fov=36, roll=-0.22 + 0.1 * k, near=0.1)
    curl = []
    for i, t0 in enumerate((0.72, 0.58, 0.44, 0.3)):
        x = clamp((t - t0) / 0.2)
        curl.append(0.1 + 0.06 * i * 0.3 + (1.0 - 0.1) * (1 - (1 - x) ** 3) * 0.97 + 0.04 * math.sin(x * math.pi) * (x < 1))
    x = clamp((t - 0.92) / 0.16)
    curl.append(0.05 + 0.95 * (1 - (1 - x) ** 3))
    energy = 0.2 + 0.8 * smooth(0.3, 1.1, t) + 0.8 * clench
    b = {}
    Wd.gauntlet(b, curl, t, energy=energy)
    env = cold_env(uLightDir=tuple(norm([0.3, 0.7, 0.6])), uLightCol=(0.82, 0.86, 1.06), uMidCol=(0.5, 0.52, 0.8),
                   uShadowCol=(0.2, 0.19, 0.42), uRimCol=(0.5, 0.95, 1.35), uRimDir=tuple(norm([-0.6, 0.5, -0.6])),
                   uRim2Col=(0.9, 0.25, 0.35), uRim2Dir=tuple(norm([0.7, -0.6, -0.2])), uFogDensity=0.0, line_fade=1e6,
                   line_width=3.0, shadow_center=(0, -0.6, 0), shadow_radius=3.6, uEnergy=energy,
                   pt_pos=[(0.2, 0.5, 1.1, 3.2), (0.3, -0.9, 1.0, 2.2), (0, 0, 0, 0), (0, 0, 0, 0)],
                   pt_col=[tuple(np.array([0.2, 0.8, 1.1]) * energy * 0.4), tuple(np.array([0.2, 0.7, 1.0]) * energy * 0.28), (0, 0, 0), (0, 0, 0)])
    sky = dict(uZenith=(0.012, 0.02, 0.085), uMid=(0.035, 0.075, 0.22), uHorizon=(0.13, 0.17, 0.4), uBelow=(0.035, 0.045, 0.13),
               uStars=1.0, uCirrus=0.5, uWind=(0.35, 0.5), uMount=0.0, uStreakCloud=0.4, uMoonDir=tuple(norm(norm(tgt - eye) + cam.right * -0.42 + cam.up * 0.16)), uMoonR=0.085)
    ctx.scene(cam, sky, b, env, t)

    n = 12
    r = rnd(90, n, 5)
    y = ((r[:, 0] * 24 + t * (9 + 9 * r[:, 1])) % 24) - 12
    p = np.stack([3 + r[:, 2] * 12, y, 3 + r[:, 3] * 12], 1)
    p[::2, 0] -= 14
    p[::2, 2] += 3
    ctx.sprites(cam, sprite(p, 1.4 + r[:, 4] * 2.5, (0.08, 0.1, 0.27), (0.35, 0.43, 0.75), r[:, 0] * 9, 0.5, 1.57, 2.8), hard=0.15)
    # energy drawn inward to the fist
    m = 260
    q = rnd(91, m, 4)
    d = unit(92, m)
    ph = (q[:, 0] + t * (0.8 + q[:, 1] * 1.4)) % 1.0
    rad = (1 - ph ** 1.4) * (2.0 + 3.5 * q[:, 2]) + 0.65
    head = np.array([0, 0.45, 0.2]) + d * rad[:, None]
    gem = np.array([0.0, 0.5, 0.55])
    ctx.streaks(cam, line3(head, head + d * (0.08 + 0.4 * ph)[:, None], 0.008, (0.4, 0.9, 1.0), energy * 0.9),
                glow(gem, 0.5 + 0.6 * clench, (0.25, 0.8, 1.0), 0.16 * energy + 0.45 * clench),
                glow((0, -0.9, 0.5), 1.0, (0.1, 0.45, 1.0), 0.22 * energy))
    sx, sy, _ = cam.project(gem)

    def bolts(c):
        seed = f // 6
        rng = np.random.default_rng(300 + seed)
        n_b = int(1 + 3 * smooth(0.35, 1.1, t) + 3 * clench)
        pts3 = [(0, 0.6, 0.45), (0.55, 0.2, 0.2), (-0.45, 0.9, 0.3), (0.3, -0.9, 0.5), (-0.6, -1.6, 0.2), (0.2, 1.0, 0.5), (0.2, -0.2, 0.5)]
        for i in range(n_b):
            a = cam.project(pts3[int(rng.integers(len(pts3)))])[:2]
            ang = rng.uniform(0, 6.28)
            ln = rng.uniform(150, 480) * (0.6 + 0.6 * energy)
            bt = (a[0] + math.cos(ang) * ln, a[1] + math.sin(ang) * ln * 0.8)
            A.bolt(c, a, bt, seed * 31 + i, width=3.4 + 3 * clench, color='#46c8ff', core='#eaffff', alpha=215, branches=2)
        if clench > 0.02:
            A.flare(c, (sx, sy), 70 * clench + 20, '#c8f6ff', int(220 * min(1, clench * 1.5)), spikes=6, spike_len=6, rot=0.3)

    ctx.comp.draw2d(bolts, gain=1.15, blend='add')
    if t > 1.05:
        ctx.comp.draw2d(lambda c: A.speed_lines(c, (sx, sy), f, count=110, inner=420, color='#bfeaff', alpha=int(150 * (0.3 + clench)), width=5), blend='add')
    return dict(bloom=0.5, diffuse=0.16, ca=0.0018 + 0.007 * clench, zoom=0.05 * clench, zoom_c=(sx / W, 1 - sy / H), streak=0.18,
                wave=(sx / W, 1 - sy / H, max(t - 1.08, 0) * 2.2, 0.06), wave_str=0.025 * clench)
