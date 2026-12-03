"""Act 4: the dome, the shock front, dawn."""
from .common import *
from .act3 import GROUND_ZERO


def _fib_dome(n):
    i = np.arange(n) + 0.5
    y = i / n
    r = np.sqrt(1 - y * y)
    th = i * 2.399963
    return np.stack([r * np.cos(th), y, r * np.sin(th)], 1)


# ---------------------------------------------------------------- S11
def s_dome(ctx, t, f):
    dur = 60 / FPS
    G = GROUND_ZERO
    arrive = math.exp(-max(t - 1.05, 0) * 2.3) * smooth(1.0, 1.1, t)
    eye = lerp(np.array([-800.0, 330.0, 1540.0]), np.array([-760.0, 352.0, 1470.0]), ease_io(t / dur))
    jit = shake(t, 17.0 * arrive + 0.8, 18, 61)
    cam = Camera(eye + jit, np.array([40.0, 335.0, 0.0]) + jit * 0.5, fov=43, roll=0.012 * noise1(t * 13, 2) * arrive, near=8)
    R_ = 270 + 295 * ease_out(t / 2.0, 2.2) + 55 * t
    heat = math.exp(-t * 0.75)
    env = hot_env(pt_pos=[(*(G + np.array([0, 160.0, 0])), 2200.0), (0, 0, 0, 0), (0, 0, 0, 0), (0, 0, 0, 0)],
                  pt_col=[tuple(np.array([1.25, 0.68, 0.25]) * (0.35 + 0.75 * heat)), (0, 0, 0), (0, 0, 0), (0, 0, 0)],
                  shadow_center=(0, 100, 0), shadow_radius=1100, uCrater=R_ * 1.15, uCrackGlow=1.1 * heat + 0.2, uWaveR=260 + 640 * t,
                  uFogDensity=0.00022, uFogStart=700.0, line_fade=1600.0, line_width=2.0, hot_pos=tuple(G + np.array([0, 60.0, 0])),
                  hot_col=tuple(np.array([0.9, 0.5, 0.15]) * (0.3 + heat)), hot_range=R_ * 2.2, uLightDir=tuple(norm([-0.45, 0.6, 0.65])))
    b = {}
    ctx.city.add(b, wave_t=t + 0.55, blast=G, speed=640.0, push=0.75)
    Wd.ground(b)
    ctx.titan.add(b, CONTACT_POSE, t, magma=1.4, eyes=0.0, shatter=t + 1.35, impact=ctx.P, wave_speed=260.0, core=False,
                  scatter=1.55, color=(0.15, 0.08, 0.13))
    debris(b, G + np.array([0, 40.0, 0]), t + 0.5, 520, 360, 9.0, (0.17, 0.07, 0.11), seed=400, gravity=34, r0=140, up=200, drag=0.7, oid=830)
    b.setdefault('sphere', []).append(one(G, R_ * 1.72, (0.25, 0.04, 0.03), tuple(np.array([1.5, 0.78, 0.25]) * (0.3 + 0.85 * heat)), 6, 3600))

    puff = []
    n = 1300
    r = rnd(410, n, 4)
    d = _fib_dome(n)
    d = norm(d + (r[:, :3] - 0.5) * 0.16)
    d[:, 1] = np.abs(d[:, 1])
    lump = 1.0 + 0.09 * np.sin(d[:, 0] * 9 + t * 2.0) * np.sin(d[:, 2] * 8) + 0.06 * np.sin(d[:, 1] * 17 + t * 3)
    p = G + d * (R_ * lump * (0.93 + 0.12 * r[:, 0]))[:, None]
    size = R_ * (0.04 + 0.055 * r[:, 1] ** 1.5)
    boil = (np.sin(d[:, 0] * 6.0 + 1.0) * np.sin(d[:, 1] * 7.0 + t) * np.sin(d[:, 2] * 5.0 + 2.0))
    lvl = boil + (0.38 - d[:, 1]) * 0.42             # glowing underneath, sooty crown
    hot_zone = lvl > 0.09 + t * 0.06
    dark = lvl < -0.09 + t * 0.06
    mid = ~hot_zone & ~dark
    puff.append(puff_set(p[hot_zone], size[hot_zone], FIRE_YOUNG, r[hot_zone, 2] * 9, glow=0.4 * heat, oid=1010))
    puff.append(puff_set(p[mid], size[mid], FIRE_MID, r[mid, 2] * 9, glow=0.05 * heat, oid=1010))
    puff.append(puff_set(p[dark], size[dark] * 1.1, SMOKE, r[dark, 2] * 9, glow=0.0, oid=1010))
    # rising stem and cap
    n = 300
    r = rnd(411, n, 4)
    top = R_ * 0.9 + 430 * ease_out(t / dur, 1.5)
    stem = r[:, 0] < 0.45
    yy = np.where(stem, R_ * 0.7 + r[:, 1] * (top - R_ * 0.7), top + (r[:, 1] - 0.5) * 120)
    ang = r[:, 2] * 6.28 + t * 0.5
    capr = 60 + 300 * ease_out(t / dur)
    rad = np.where(stem, 45 + 40 * r[:, 3], capr * np.sqrt(r[:, 3]))
    p = G + np.stack([np.cos(ang) * rad, yy, np.sin(ang) * rad], 1)
    size = np.where(stem, 38 + 22 * r[:, 1], 50 + 45 * r[:, 1] * (1.2 - r[:, 3]))
    young = (r[:, 1] < 0.35) & (t < 1.4)
    puff.append(puff_set(p[young], size[young], FIRE_YOUNG, r[young, 2] * 9, glow=0.2 * heat, oid=1011))
    puff.append(puff_set(p[~young], size[~young], FIRE_MID, r[~young, 2] * 9, glow=0.0, oid=1011))
    # ground-hugging pressure ring
    n = 900
    r = rnd(412, n, 4)
    Rr = 300 + 760 * ease_out(t / 2.6, 1.7) + 90 * t
    ang = np.linspace(0, 6.28, n) + r[:, 0] * 0.05
    rad = Rr * (0.94 + 0.12 * r[:, 1])
    p = G + np.stack([np.cos(ang) * rad, 6 + 45 * r[:, 2] ** 2, np.sin(ang) * rad], 1)
    puff.append(puff_set(p, 16 + 30 * r[:, 3] + t * 8, DUSTC, r[:, 0] * 9, glow=0.0, oid=1012))
    sky = hot_sky(ctx, uSunDir=tuple(norm(G + np.array([0, R_ * 0.5, 0]) - eye)), uSunCol=tuple(np.array([0.85, 0.46, 0.16]) * (0.35 + 0.9 * heat)),
                  uSunGlow=0.17, uRingDir=tuple(norm(G + np.array([0, top + 80, 0]) - eye)), uRingR=0.1 + 0.46 * ease_out(t / 2.2, 2.0),
                  uRingStr=1.0, uRingW=0.085, uCirrus=0.8, uStars=0.0)
    ctx.scene(cam, sky, b, env, t, puff=np.concatenate(puff))

    arrs = [glow(G + np.array([0, R_ * 0.42, 0]), R_ * 1.55, (1.0, 0.55, 0.18), 0.34 * heat + 0.05),
            glow(G + np.array([0, R_ * 0.3, 0]), R_ * 0.7, (1.0, 0.9, 0.6), 0.7 * math.exp(-t * 2.2))]
    arrs.append(ring3(G + np.array([0, 8.0, 0]), (0, 1, 0), 300 + 900 * ease_out(t / 2.4, 1.6), 9.0, (1.0, 0.83, 0.55), 0.75 * math.exp(-t * 0.55), n=360, wobble=0.015))
    arrs.append(radial_sparks(G + np.array([0, 80.0, 0]), t + 0.25, 600, 1150, 42, 1.5, (1.0, 0.72, 0.3), 0.8, seed=420, drag=1.4, gravity=45, r0=R_ * 0.7))
    # lightning crawling inside the cloud column
    ctx.streaks(cam, *arrs)
    cx, cy, _ = cam.project(G + np.array([0, R_ * 0.45, 0]))
    c_ = (cx / W, 1 - cy / H)
    if t < 1.6:
        def bolts(c):
            rng = np.random.default_rng(800 + f // 4)
            for i in range(3):
                a = cam.project(G + np.array([rng.uniform(-200, 200), top + rng.uniform(-90, 60), rng.uniform(-100, 100)]))[:2]
                z = cam.project(G + np.array([rng.uniform(-420, 420), top + rng.uniform(-260, 160), rng.uniform(-200, 200)]))[:2]
                A.bolt(c, a, z, 900 + (f // 4) * 5 + i, width=3.0, color='#ff9a4a', core='#fff4e0', alpha=int(230 * (1 - t / 1.6)), rough=0.24, branches=2)

        ctx.comp.draw2d(bolts, blend='add')
    return dict(bloom=0.62 + 0.25 * heat, ray_pos=c_, ray_str=0.5 * heat + 0.12, ray_col=(1.0, 0.7, 0.35), wave=(*c_, max(t - 0.55, 0) * 0.95, 0.07),
                wave_str=0.035 * math.exp(-max(t - 0.55, 0) * 1.7) * (t > 0.55), ca=0.0016 + 0.007 * arrive, zoom=0.03 * arrive, zoom_c=c_,
                streak=0.22, streak_col=(1.0, 0.65, 0.35), sat=1.1, exposure=1.0 + 0.07 * math.exp(-t * 3.0), vig=0.42)


# ---------------------------------------------------------------- S12
def s_front(ctx, t, f):
    dur = 36 / FPS
    G = np.array([0.0, 0.0, 55.0])
    cam_z = 600.0
    front = 130 + 370 * t + 25 * t * t          # distance of the shock front from ground zero
    reach = cam_z - G[2]
    near = smooth(reach - 260, reach - 30, front)
    over = smooth(reach - 55, reach + 40, front)
    jit = shake(t, 0.25 + 1.7 * near, 24, 71)
    eye = np.array([5.0, 8.5, cam_z]) + np.array([0, 0, 5.0]) * over + jit
    tgt = np.array([-2.0, 48.0 + 10 * near, 200.0]) + jit * 2.5
    cam = Camera(eye, tgt, fov=56, roll=0.03 * noise1(t * 15, 9) * (0.3 + near) - 0.04, near=0.4)
    env = hot_env(pt_pos=[(0.0, 40.0, G[2] + front + 25, 520.0), (0.0, 18.0, cam_z - 40, 80.0), (0, 0, 0, 0), (0, 0, 0, 0)],
                  pt_col=[(1.5, 0.74, 0.22), (0.5, 0.18, 0.22), (0, 0, 0), (0, 0, 0)], shadows=True, shadow_center=(0.0, 20.0, 470.0), shadow_radius=150.0,
                  uLightDir=tuple(norm([0.3, 0.55, -0.78])), uWinLit=0.22, uWinCol=(0.9, 0.36, 0.1), uWinCol2=(1.0, 0.62, 0.22),
                  uRimCol=(1.4, 0.8, 0.28), uRimDir=tuple(norm([0.0, 0.5, -0.8])), uCrater=front * 0.85, uWaveR=front + 12,
                  uFogDensity=0.0016, uFogStart=60.0, uFogHeight=150.0, hot_pos=(0.0, 20.0, G[2] + front + 20), hot_col=(0.75, 0.35, 0.1), hot_range=380.0,
                  uLightCol=(1.25, 0.68, 0.42), uMidCol=(0.66, 0.28, 0.34), uShadowCol=(0.31, 0.11, 0.24), uBoxRim=0.0)
    b = {}
    ctx.city.add(b, wave_t=(front - 0) / 520.0, blast=G, speed=520.0, push=0.85)
    Wd.ground(b)
    col = (0.19, 0.08, 0.12)

    def put(mesh, p_, sc, c, mat=0, oid=720, R=None, emis=(0, 0, 0), seed=0.3):
        b.setdefault(mesh, []).append(one(p_, sc, c, emis, mat, oid, R=R, seed=seed))

    # abandoned cars, flipped as the front reaches them
    n = 34
    r = rnd(430, n, 6)
    for i in range(n):
        x = (-1 if i % 2 else 1) * (2.2 + 3.3 * r[i, 1])
        z = 270 + r[i, 2] * 305
        hit = max((front - (z - G[2])) / 370.0, 0.0)
        pos = np.array([x + (r[i, 3] - 0.5) * 24 * hit, 0.75 + max(40 * hit * r[i, 4] - 30 * hit * hit, 0), z + hit * (50 + 110 * r[i, 5])])
        Rm = rot_axis_angle(unit(431 + i, 1), np.array([hit * (2 + 9 * r[i, 3])]))[0] @ rot_y((r[i, 0] - 0.5) * 0.5)
        paint = np.array([(0.5, 0.14, 0.14), (0.14, 0.2, 0.42), (0.5, 0.42, 0.34), (0.12, 0.1, 0.16)][i % 4])
        put('rbox', pos, (1.9, 0.75, 4.4), paint, 5, 700 + i, Rm)
        put('rbox', pos + Rm @ np.array([0, 0.62, -0.25]), (1.7, 0.7, 2.3), (0.1, 0.07, 0.14), 5, 760 + i, Rm)
        for wx in (-0.92, 0.92):
            for wz in (-1.45, 1.45):
                put('cyl', pos + Rm @ np.array([wx - 0.18, -0.34, wz]), (0.72, 0.36, 0.72), (0.03, 0.02, 0.05), 0, 790 + i, Rm @ rot_z(-math.pi / 2))
        put('box', pos + Rm @ np.array([0, 0.05, 2.22]), (1.5, 0.16, 0.06), (0.2, 0.1, 0.05), 6, 730, Rm, emis=(0.9, 0.45, 0.15))
    # lamp posts, signal gantries, shop signs, cables
    for i in range(18):
        zz = 580 - i * 22.0
        bend = clamp((front - (zz - G[2])) / 60.0) * 1.15
        Rl = rot_x(bend)
        for sx in (-6.4, 6.4):
            base = np.array([sx, 0.0, zz])
            put('box', base + Rl @ np.array([0, 4.5, 0]), (0.24, 9.0, 0.24), (0.1, 0.04, 0.09), 0, 720 + i, Rl)
            put('box', base + Rl @ np.array([-np.sign(sx) * 1.0, 9.0, 0]), (2.2, 0.18, 0.28), (0.1, 0.04, 0.09), 0, 721, Rl)
            put('box', base + Rl @ np.array([-np.sign(sx) * 1.9, 8.82, 0]), (0.7, 0.16, 0.4), (0.2, 0.1, 0.05), 6, 722, Rl, emis=(1.1, 0.7, 0.3))
        if i % 3 == 1:
            put('box', np.array([0.0, 11.5 - bend * 4, zz - 4]), (13.6, 0.22, 0.22), (0.08, 0.03, 0.07), 0, 723, rot_z(bend * 0.3))
            for sx in (-2.6, 0.4, 3.2):
                put('rbox', np.array([sx, 10.7 - bend * 4.5, zz - 4]), (0.55, 1.45, 0.5), (0.07, 0.04, 0.08), 0, 724, rot_z(bend * 0.9))
                put('sphere', np.array([sx, 11.05 - bend * 4.5, zz - 3.7]), 0.34, (0.1, 0, 0), 6, 725, emis=(1.8, 0.18, 0.1))
    srng = np.random.default_rng(436)
    for i in range(60):
        sx = (-1 if i % 2 else 1)
        zz = srng.uniform(290, 590)
        hh = srng.uniform(2.5, 8.0)
        yy = srng.uniform(4.5, 22.0)
        bend = clamp((front - (zz - G[2])) / 50.0)
        Rl = rot_z(sx * bend * 0.9) @ rot_x(bend * 0.8)
        pos = np.array([sx * (6.7 - bend * 2.5), yy - bend * bend * 6, zz + bend * 16])
        put('box', pos, (0.35, hh, 1.5), (0.3, 0.09, 0.13) if i % 3 else (0.14, 0.16, 0.34), 0, 740 + i % 40, Rl)
        put('box', pos - np.array([sx * 0.2, 0, 0]), (0.06, hh * 0.84, 1.1), (0.3, 0.15, 0.1), 6, 741, Rl,
            emis=tuple(np.array([(0.55, 0.16, 0.08), (0.12, 0.2, 0.5), (0.6, 0.42, 0.14)][i % 3])))
    # kerbs, crossing stripes and loose slabs
    for sx in (-6.9, 6.9):
        put('box', np.array([sx, 0.2, 430.0]), (1.4, 0.4, 340.0), (0.28, 0.14, 0.17), 0, 750)
    for zz in (548.0, 462.0, 374.0):
        for i in range(9):
            put('box', np.array([-4.8 + i * 1.2, 0.03, zz]), (0.62, 0.05, 3.6), (0.75, 0.55, 0.45), 0, 751)
    sr = rnd(437, 240, 5)
    sz = 0.18 + sr[:, 2] ** 3 * 1.3
    sp_ = np.stack([np.where(sr[:, 0] < 0.5, -1, 1) * (3.5 + 3.0 * sr[:, 1]), sz * 0.25, 260 + sr[:, 3] * 330], 1)
    sdata = instances(rot_axis_angle(unit(438, 240), sr[:, 4] * 6.28), sp_, np.stack([sz, sz * 0.6, sz * 0.85], 1), np.array(col), (0, 0, 0), 1, 860, 0.0, 0.0)
    sdata[:, 19] = 860 + np.arange(240) % 40
    sdata[:, 20] = sr[:, 4]
    Wd.rock_batches(b, sdata, np.arange(240))
    # flying wreckage ahead of the front
    m = 340
    q = rnd(432, m, 6)
    t0 = q[:, 0] * 1.2
    age = np.maximum(t - t0, 0)
    start = np.stack([(q[:, 1] - 0.5) * 90, 4 + q[:, 2] ** 2 * 90, G[2] + 130 + 370 * t0 + 25 * t0 * t0 - 20], 1)
    pos = start + np.stack([(q[:, 3] - 0.5) * 40 * age, (q[:, 4] - 0.35) * 55 * age - 14 * age ** 2, (430 + 420 * q[:, 5]) * age], 1)
    live = (t > t0) & (pos[:, 2] < cam_z + 12) & (np.hypot(pos[:, 0] - eye[0], pos[:, 1] - eye[1]) > 4.5)
    if live.any():
        k = int(live.sum())
        sz = (0.7 + (q[live, 4] ** 3) * 6.5)
        Rm = rot_axis_angle(unit(433, m)[live], age[live] * (4 + 8 * q[live, 3]))
        data = instances(Rm, pos[live], np.stack([sz, sz * 0.55, sz * 0.8], 1), col, (0, 0, 0), 1, 840, 0.0, 0.0)
        data[:, 19] = 840 + np.arange(k) % 80
        data[:, 20] = q[live, 1]
        Wd.rock_batches(b, data, np.arange(k))

    # the wall of fire and dust: heads of cauliflower, lit from underneath
    puff = []

    def billows(centres, radii, per, seed, oid, heat, limit):
        m = len(radii)
        d = unit(seed, m * per)
        d[:, 2] = np.abs(d[:, 2])                       # only the side facing the lens
        q = rnd(seed + 1, m * per, 3)
        k = np.repeat(np.arange(m), per)
        rc = radii[k]
        pos = centres[k] + d * (rc * (0.72 + 0.3 * q[:, 0]))[:, None]
        size = rc * (0.22 + 0.24 * q[:, 1] ** 2)
        lvl = -d[:, 1] + (heat[k] - 0.5) * 1.3 + (q[:, 2] - 0.5) * 0.35
        keep = (pos[:, 2] < limit) & (pos[:, 1] > -1.0)
        for mask, ramp_, gl_ in ((lvl > 0.62, FIRE_YOUNG, 0.14), ((lvl <= 0.62) & (lvl > -0.12), FIRE_MID, 0.0), (lvl <= -0.12, SMOKE, 0.0)):
            m_ = mask & keep
            puff.append(puff_set(pos[m_], size[m_], ramp_, q[m_, 2] * 9, glow=gl_, oid=oid))
        core = (centres[:, 2] < limit - 2)
        puff.append(puff_set(centres[core], radii[core] * 0.8, FIRE_MID, radii[core], glow=0.05, oid=oid + 1))

    boilt = frame_t(t)
    r = rnd(440, 26, 5)
    c = np.stack([(r[:, 0] - 0.5) * 17, 2.0 + r[:, 1] ** 1.4 * 34, G[2] + front * 0.97 - 26 * r[:, 2] + 6], 1)
    c[:, 1] += 2.0 * np.sin(boilt * 8 + r[:, 3] * 20)
    c[:, 2] += 5.0 * np.sin(boilt * 9 + r[:, 4] * 20)
    billows(c, (3.4 + 4.6 * r[:, 3]) * (1 + 0.25 * t), 46, 441, 1020, r[:, 4], cam_z - 16)
    r = rnd(443, 44, 5)
    c = np.stack([(r[:, 0] - 0.5) * 430, 8.0 + r[:, 1] ** 1.3 * 175, G[2] + front * 0.97 - 55 - 40 * r[:, 2]], 1)
    c[:, 1] += 5.0 * np.sin(boilt * 6 + r[:, 3] * 20)
    billows(c, (17 + 22 * r[:, 3]) * (1 + 0.2 * t), 52, 444, 1030, r[:, 4] * 0.75, cam_z - 40)
    # the front swallowing the camera: tight clusters sweeping past the lens
    nn = 34
    r = rnd(461, nn, 5)
    start = reach - 120 + r[:, 0] * 150
    adv = (front - start) / 120.0
    ang = r[:, 1] * 6.28
    rad = 3.0 + 10.0 * r[:, 2] ** 0.8
    pz = cam_z - 48 + adv * 68
    c = np.stack([eye[0] + np.cos(ang) * rad * (1.4 + adv * 0.4), eye[1] + np.sin(ang) * rad * 0.85, pz], 1)
    rr_ = 1.2 + 2.2 * r[:, 3]
    live = (adv > 0) & (pz + rr_ < cam_z - 6)
    if live.any():
        billows(c[live], rr_[live], 34, 462, 1040, r[live, 4] * 0.65, cam_z - 4.5)
    puff = np.concatenate(puff)
    sky = hot_sky(ctx, uSunDir=tuple(norm(np.array([0, 140.0, 55.0]) - eye)), uSunCol=(0.9, 0.5, 0.18), uSunGlow=0.2,
                  uRingDir=(0.0, 0.6, -0.8), uRingR=0.55, uRingStr=0.8, uRingW=0.1)
    ctx.scene(cam, sky, b, env, t, puff=puff)

    arrs = [glow((0, 18, min(G[2] + front - 10, cam_z - 60)), 90, (1.0, 0.6, 0.2), 0.42)]
    mm = 480
    q = rnd(450, mm, 5)
    zz = ((q[:, 0] * 500 + t * (500 + 500 * q[:, 1])) % 500) + (cam_z - 480)
    p = np.stack([(q[:, 2] - 0.5) * 44, q[:, 3] * 28, zz], 1)
    arrs.append(line3(p, p - np.array([0, -0.2, 1.0]) * (2 + 9 * q[:, 4] * (0.2 + near))[:, None], 0.045 + 0.06 * q[:, 4], (1.0, 0.65, 0.25), 0.8 * (0.3 + 0.7 * near)))
    ctx.streaks(cam, *arrs)
    # embers and splinters ripping across the lens
    if near > 0.2:
        nn = 90
        r = rnd(460, nn, 6)
        zz = cam_z - 6 - ((r[:, 0] * 30 - t * 90) % 30)
        p = np.stack([eye[0] + (r[:, 1] - 0.5) * 20, eye[1] + (r[:, 2] - 0.5) * 11, zz], 1)
        ctx.streaks(cam, line3(p, p - np.stack([(r[:, 3] - 0.5) * 0.5, (r[:, 4] - 0.5) * 0.4, 0.6 + 2.4 * r[:, 5]], 1), 0.02 + 0.03 * r[:, 5],
                               (1.0, 0.68, 0.24), clamp((near - 0.2) * 1.4)), depth=False)
    gx, gy, _ = cam.project((0, 40, G[2]))
    ctx.comp.draw2d(lambda c: A.speed_lines(c, (gx, gy), f, count=130, inner=520 - 200 * near, color='#250412', alpha=int(110 + 130 * near), width=8 + 8 * near, seed=55))
    dark = smooth(reach - 5, reach + 110, front)
    return dict(bloom=0.5 - 0.22 * near, contrast=1.1, ray_pos=(gx / W, 1 - gy / H), ray_str=0.42 * (1 - near), ray_col=(1.0, 0.72, 0.4), zoom=0.008 + 0.05 * near,
                zoom_c=(gx / W, 1 - gy / H), ca=0.002 + 0.006 * near, exposure=1.06 - 0.5 * dark, fade=smooth(dur - 0.2, dur - 0.04, t),
                sat=1.1, vig=0.4 + 0.2 * near, streak=0.15, streak_col=(1.0, 0.65, 0.35))


# ---------------------------------------------------------------- S13
class _Ruins:
    cache = None

    @staticmethod
    def build(city):
        if _Ruins.cache is not None:
            return _Ruins.cache
        rng = np.random.default_rng(99)
        d = city.box
        base = d[:, 0:3].astype(float).copy()
        size = d[:, 3:6].astype(float).copy()
        rel = base - np.array([GROUND_ZERO[0], 0, GROUND_ZERO[2]])
        rel[:, 1] = 0
        dist = np.linalg.norm(rel, axis=1)
        sev = np.clip(1.2 - dist / 850.0, 0, 1)
        n = len(d)
        radial = rel / np.maximum(dist, 1)[:, None]
        ax = np.cross(np.array([0.0, 1, 0]), radial) + 1e-9
        ang = sev ** 1.4 * rng.uniform(0.15, 1.1, n)
        c, s = np.cos(d[:, 6]), np.sin(d[:, 6])
        R = np.zeros((n, 3, 3))
        R[:, 0, 0], R[:, 0, 2], R[:, 1, 1], R[:, 2, 0], R[:, 2, 2] = c, s, 1, -s, c
        R = rot_axis_angle(ax, ang) @ R
        size[:, 1] *= 1.0 - sev * rng.uniform(0.35, 0.92, n)
        base[:, 1] *= 1.0 - sev * 0.85
        off = np.einsum('nij,nj->ni', R, np.stack([np.zeros(n), size[:, 1] * 0.5, np.zeros(n)], 1))
        keep = ~((dist < 190) | ((rng.random(n) < sev * 0.45)))
        keep &= np.hypot(base[:, 0] - 0.0, base[:, 2] - 640.0) > 75
        out = instances(R, base + off, size, d[:, 7:10] * 1.5, (0, 0, 0), 2, 10, 0.0, 0.0)
        out[:, 18] = np.where(d[:, 11] > 1.5, 2, 0)
        out[:, 19] = 10 + np.arange(n) % 900
        out[:, 20] = d[:, 10]
        _Ruins.cache = out[keep]
        return _Ruins.cache


TOWER = np.array([0.0, 96.0, 640.0])


def s_dawn(ctx, t, f):
    dur = 144 / FPS
    k = ease_io(t / dur)
    H0 = TOWER + np.array([0.0, 0.94, 0.0])
    eye = H0 + lerp(np.array([4.3, 2.0, 9.6]), np.array([1.85, 0.46, 5.5]), k)
    tgt = H0 + lerp(np.array([2.2, -0.25, -2.0]), np.array([1.35, 0.16, -2.0]), k)
    cam = Camera(eye, tgt, fov=38, near=0.2, far=40000.0)
    sundir = norm(np.array([-0.36, 0.105, -1.0]))
    env = dawn_env(shadow_center=tuple(H0), shadow_radius=14.0, line_width=2.4, line_fade=450.0,
                   uCrater=270.0, uCrackGlow=0.35 * (1 - 0.7 * smooth(0, 5, t)), uCrackCol=(1.0, 0.5, 0.15), uRimPow=0.62,
                   hot_pos=(0.0, 0.0, 0.0))
    b = {}
    b.setdefault('box', []).append(_Ruins.build(ctx.city))
    Wd.ground(b)
    # the broken tower top underfoot
    def put(mesh, off, sc, c, mat=1, R=None, oid=600, seed=0.2, emis=(0, 0, 0)):
        b.setdefault(mesh, []).append(one(TOWER + np.array(off, float), sc, c, emis, mat, oid, R=R, seed=seed))

    stone = (0.25, 0.2, 0.28)
    put('box', (0, -48.3, 0.3), (7.0, 96, 6.4), (0.24, 0.23, 0.34), 2, oid=601)
    put('box', (0, -0.28, 0.3), (7.4, 0.42, 6.8), (0.2, 0.17, 0.25), 1, oid=602)
    srng = np.random.default_rng(78)
    for ix in range(9):
        for iz in range(8):
            if srng.random() < 0.07:
                continue
            x, z = -3.28 + ix * 0.82 + srng.uniform(-0.03, 0.03), -2.7 + iz * 0.86 + srng.uniform(-0.03, 0.03)
            broken = (iz == 0) or ix in (0, 8) or srng.random() < 0.12
            tilt = rot_x(srng.uniform(-0.13, 0.13) * broken) @ rot_z(srng.uniform(-0.13, 0.13) * broken) @ rot_y(srng.uniform(-0.03, 0.03))
            shade = np.array([0.34, 0.27, 0.34]) * srng.uniform(0.7, 1.18)
            put('box', (x, -0.05 - 0.02 * broken, z), (0.78, 0.09, 0.82), shade, 1, R=tilt, oid=700 + ix * 8 + iz, seed=srng.random())
    rng = np.random.default_rng(77)
    for i in range(90):
        x, z = rng.uniform(-3.7, 3.7), rng.uniform(-3.1, 3.5)
        sz = rng.uniform(0.08, 0.34) * (1.7 if (abs(x) > 2.6 or z < -2.2) else 0.8)
        if math.hypot(x, z) < 0.75 or (z > 1.0 and abs(x - 1.4) < 1.7):
            sz *= 0.4
        put('rock%d' % (i % 10), (x, sz * 0.18, z), (sz, sz * 0.65, sz * 0.9), stone, 1, R=rot_y(rng.uniform(0, 6)) @ rot_x(rng.uniform(-0.4, 0.4)), oid=610 + i % 40, seed=rng.random())
    for i in range(13):
        x = rng.uniform(-3.6, 3.6)
        ln = rng.uniform(0.35, 1.5) * (1.0 if abs(x) > 1.2 else 0.35)
        put('cyl', (x, 0, -3.0), (0.045, ln, 0.045), (0.3, 0.16, 0.14), 5, R=rot_z(rng.uniform(-0.6, 0.6)) @ rot_x(rng.uniform(-0.5, 0.2)), oid=660 + i)
    for (x, z, h_) in ((-3.2, -2.2, 2.3), (-3.3, -1.2, 1.1), (3.3, -2.4, 0.8)):
        put('box', (x, h_ / 2, z), (0.5, h_, 0.55), stone, 1, R=rot_z(0.06 * (1 if x < 0 else -1)), oid=680)

    # the fallen head of the colossus, half buried in the crater
    J = Wd.titan_pose('idle')
    J.update(head=(-86.0, 56.0, 236.0), headpitch=0.2, headyaw=0.5)
    only_head = [n_ for n_ in ctx.titan.order if n_ != 'skull']
    eyes = max(0.0, 0.85 * (1 - smooth(1.2, 3.4, t)) * (0.8 + 0.2 * math.sin(t * 9)))
    ctx.titan.add(b, J, t, magma=0.2 * (1 - 0.6 * smooth(0, 4, t)), core=False, eyes=eyes, skip=only_head + [], color=(0.26, 0.21, 0.28))
    # the mound it came to rest on
    mr = rnd(499, 260, 6)
    mp = np.array([-86.0, 0.0, 232.0]) + np.stack([(mr[:, 0] - 0.5) * 150, mr[:, 1] ** 2 * 30, (mr[:, 2] - 0.5) * 110], 1)
    ms = 6 + mr[:, 3] ** 2 * 24
    md = instances(rot_axis_angle(unit(498, 260), mr[:, 4] * 6.28), mp, np.stack([ms, ms * 0.65, ms * 0.9], 1), np.array([0.24, 0.18, 0.25]), (0, 0, 0), 1, 900, 0.0, 0.0)
    md[:, 19] = 900 + np.arange(260) % 50
    md[:, 20] = mr[:, 5]
    Wd.rock_batches(b, md, np.arange(260))
    # rubble field
    n = 1500
    r = rnd(500, n, 6)
    ang = r[:, 0] * 6.28
    rad = 18 + r[:, 1] ** 0.8 * 330
    ridge = np.exp(-((rad - 235) / 40.0) ** 2)
    sz = (1.2 + r[:, 2] ** 4 * 17) * (1 + ridge * 0.9)
    p = np.stack([np.cos(ang) * rad + GROUND_ZERO[0], sz * 0.22 + ridge * 7 * r[:, 3], np.sin(ang) * rad + GROUND_ZERO[2]], 1)
    far_enough = np.hypot(p[:, 0] - TOWER[0], p[:, 2] - TOWER[2]) > 40
    Rm = rot_axis_angle(unit(501, n), r[:, 4] * 6.28)
    data = instances(Rm, p, np.stack([sz, sz * 0.62, sz * 0.9], 1), np.array([0.26, 0.2, 0.27]), (0, 0, 0), 1, 650, 0.0, 0.0)
    data[:, 19] = 650 + np.arange(n) % 60
    data[:, 20] = r[:, 5]
    Wd.rock_batches(b, data[far_enough], np.arange(int(far_enough.sum())))

    # hero, standing, back to camera
    wind = norm(np.array([-1.0, 0.1, 0.16]))
    R = rot_y(math.pi - 0.2)
    P_ = Wd.hero_pose('stand')
    breathe = math.sin(t * 2.2) * 0.006
    for key in ('sh_l', 'sh_r', 'el_l', 'el_r', 'head', 'hd_l', 'hd_r'):
        v = P_[key]
        P_[key] = (v[0], v[1] + breathe, v[2])
    dyn = hero_figure(ctx, P_, t * 0.62, H0, R, 1.0, wind_world=wind, wind_amp=0.75 + 0.2 * math.sin(t * 1.3), gauntlet_glow=0.45 * (1 - 0.6 * smooth(0, 4, t)), scarf=2.5)

    sky = dawn_sky(ctx, uSunDir=tuple(sundir), uSunCol=(0.9, 0.62, 0.34), uSunSize=0.022, uSunGlow=0.07,
                   uRingDir=tuple(norm([0.17, 0.2, -1.0])), uRingR=0.2 + 0.025 * k, uRingStr=1.0, uRingW=0.05, uWind=(0.004, 0.001), uStreakCloud=1.0)
    ctx.scene(cam, sky, b, env, t, dynamic=dyn)

    # smoke columns rising from the ruins
    cols = [(-230.0, 190.0, 0.85), (190.0, -80.0, 1.35), (-330.0, -220.0, 1.1), (300.0, 210.0, 0.62), (30.0, -10.0, 0.75)]
    sp = []
    for ci, (x, z, s) in enumerate(cols):
        m = 34
        r = rnd(510 + ci, m, 4)
        ph = (r[:, 0] + t * 0.025) % 1.0
        p = np.stack([x + ph ** 1.5 * 90 * s + (r[:, 1] - 0.5) * 18, 6 + ph * 230 * s, z + (r[:, 2] - 0.5) * 18], 1)
        sp.append(sprite(p, (5 + ph * 24) * s * (0.55 + r[:, 3] * 0.9), (0.33, 0.27, 0.45), (0.86, 0.66, 0.66), r[:, 3] * 9, 0.56, (r[:, 1] - 0.5) * 0.7, 1.1))
    ctx.sprites(cam, np.concatenate(sp), hard=0.65)
    # smoke curling off the gauntlet
    fist = H0 + R @ (np.array(P_['hd_r']) + np.array([0.03, -0.06, 0.0]))
    m = 26
    r = rnd(530, m, 4)
    ph = (r[:, 0] + t * 0.34) % 1.0
    p = fist + np.stack([-ph * 0.9 - 0.05 * np.sin(ph * 12 + r[:, 1] * 6), ph * 0.75 + 0.03 * np.sin(ph * 17 + r[:, 2] * 6), (r[:, 2] - 0.5) * 0.12], 1)
    fade_ = np.sin(ph * math.pi) * (1 - 0.5 * smooth(1, 5, t))
    spr = sprite(p, 0.035 + ph * 0.16, (0.6, 0.5, 0.62), (1.0, 0.9, 0.82), r[:, 3] * 9, 1.0, r[:, 1] * 6, 1.4)
    spr[:, 5] = fade_ * 0.42
    ctx.sprites(cam, spr, hard=0.2)
    # drifting ash and embers
    m = 520
    q = rnd(540, m, 5)
    span = np.array([26.0, 13.0, 24.0])
    p0 = (q[:, :3] * span + np.outer(t * (0.35 + q[:, 3]), [-1.1, -0.16, 0.15])) % span
    p = H0 + p0 - np.array([13.0, 4.0, 17.0])
    p[:, 1] += np.sin(t * 1.7 + q[:, 4] * 20) * 0.12
    ember = q[:, 4] < 0.16
    arrs = [line3(p[~ember], p[~ember] + np.array([0.028, 0.006, 0]), 0.007 + 0.012 * q[~ember, 3], (1.0, 0.9, 0.78), 0.5),
            line3(p[ember], p[ember] + np.array([0.05, 0.02, 0]), 0.012, (1.0, 0.46, 0.12), 0.95),
            glow(p[ember], 0.065, (1.0, 0.4, 0.1), 0.4)]
    if eyes > 0.05:
        o, Hr, _ = ctx.titan.bones(J)['skull']
        for sg in (-1, 1):
            arrs.append(glow(o + Hr @ np.array([sg * 10.5, 18.2, 32.0]), 11, (1.0, 0.35, 0.08), 0.55 * eyes))
    ctx.streaks(cam, *arrs)
    sx, sy, _ = cam.project(cam.eye + sundir * 5000)
    ctx.comp.draw2d(lambda c: A.flare(c, (sx, sy), 30, '#fff1d6', 150, spikes=6, spike_len=10, rot=0.25 + t * 0.012), blend='add')

    def dust_flare(c):
        for i, (off, rad, a) in enumerate(((0.35, 46, 34), (0.62, 20, 55), (0.9, 85, 22), (1.35, 34, 36))):
            x = sx + (W / 2 - sx) * off * 2
            y = sy + (H / 2 - sy) * off * 2
            c.drawCircle(x, y, rad, A.fill(['#ffd7a0', '#bfe0ff', '#ffb2a0', '#d8c8ff'][i], a, blur=2))

    ctx.comp.draw2d(dust_flare, blend='add')
    title_t = t - 2.75
    if title_t > 0:
        ctx.comp.draw2d(lambda c: A.title(c, ease_out(title_t * 1.2), title_t))
    fade = max(1.0 - smooth(0.0, 1.15, t), smooth(dur - 0.75, dur - 0.05, t))
    return dict(bloom=0.45, diffuse=0.2, ray_pos=(sx / W, 1 - sy / H), ray_str=0.5, ray_col=(1.0, 0.8, 0.55), fade=fade, vig=0.4,
                sat=1.08, contrast=1.1, exposure=0.93, ca=0.0012, streak=0.2, streak_col=(1.0, 0.82, 0.6), thresh=0.86, grain=0.03)
