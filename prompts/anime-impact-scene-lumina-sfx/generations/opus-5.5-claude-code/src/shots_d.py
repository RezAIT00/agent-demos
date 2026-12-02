"""Aftermath shots."""
from scene import *
import shots_b
from shots_b import PUNCH_THRU, GOLD, CYAN

SHOT_FN = {}


def shot(name):
    def deco(fn):
        SHOT_FN[name] = fn
        return fn
    return deco


R_FINAL = 3860.0
AFTER_PUSH = shots_b.push_fn(R_FINAL, lift=40, band=0.07, heat_w=0.15)


def beam_column(c, cam, a=1.0, width_m=3.0, base=(0, 0, 0)):
    b = cam.proj(np.asarray(base, float))
    tp = cam.proj(np.asarray(base, float) + np.array([0, 3000.0, 0]))
    if b[2] < 0.5:
        return
    wd = max(2.0, width_m * cam.f / b[2])
    for mult, col, al, bl in ((6, (1, 0.55, 0.3), 0.12, 4), (2, (1, 0.8, 0.55), 0.4, 1.2), (0.6, (1, 1, 0.95), 0.9, 0.2)):
        p = poly([(b[0] - wd * mult, b[1]), (tp[0] - wd * mult * 0.4, tp[1]), (tp[0] + wd * mult * 0.4, tp[1]), (b[0] + wd * mult, b[1])])
        c.drawPath(p, fillp(col, al * a, blend=ADD, blur=wd * bl))


def embers(c, t, seed=5, n=90, rise=60, col=(1, 0.7, 0.35), drift=20, size=0.6):
    rng = np.random.default_rng(seed)
    for k in range(n):
        x = (rng.uniform(-100, W + 100) + math.sin(t * rng.uniform(0.5, 2) + k) * drift) % (W + 200) - 100
        y = (rng.uniform(0, H) - t * rise * rng.uniform(0.6, 1.6)) % (H + 100) - 50
        r = rng.uniform(0.8, 3.0) * size
        fl = 0.5 + 0.5 * math.sin(t * rng.uniform(4, 12) + k)
        c.drawCircle(x, y, r * 2.5, fillp(col, 0.25 * fl, blend=ADD, blur=r * 2))
        c.drawCircle(x, y, r, fillp((1, 0.95, 0.8), 0.8 * fl, blend=ADD))


# =========================================================== S18 Vael blown away (slow motion)
def blown_pose(tt, n=40):
    u = clamp(tt * 24 / (n - 1))
    p = with_root(BLOWN, (lerp(2.2, 6.0, u), lerp(0.6, 1.3, u), 0), YAW_VAEL, mouth=0.5, eyes=1.1)
    p = dict(p)
    p['rpitch'] = lerp(-0.55, -1.05, u)
    p['rroll'] = lerp(0.0, 0.25, u)
    return p


@shot('s18_blown')
def s18(i, n):
    t = i / 24
    u = i / (n - 1)
    pose = blown_pose(t, n)
    J = joints(VAEL, pose)
    ctr = J['chest']
    cam = Cam((ctr[0] - lerp(1.3, 0.8, u), lerp(0.35, 0.55, u), 2.7), ctr + np.array([0.25, 0.15, 0]), 46, roll=math.radians(lerp(-12, -6, u)))
    wind = (-13, 3, 1.5)
    cl = cloth_at(('s18', 'vael'), VAEL, lambda tt: blown_pose(tt, n), 0, n / 24 + 0.1, lambda tt: wind, t)
    light = sun_light(rim=1.0, warm=(1, 0.8, 0.5), points=[((-2, 2, 0), GOLD, 3.0, 1.3, 9.0)], key=(-0.8, 0.5, 0.4))
    shards = fx.Debris(60, ctr + np.array([-0.4, 0, 0]), seed=81, speed=(0.3, 1.6), up=(-0.4, 0.6), size=(0.015, 0.06), spread=0.25, gravity=0.0)
    extra = shards.items(cam, t + 0.2, (hexc('#c7d2ee'), hexc('#3a4060')), hexc('#120f1e'), glowcol=CYAN)
    E = env_layer(cam, t, P=PAL_AFTER, clouds_kw=dict(push=AFTER_PUSH, hole_r=R_FINAL * 0.9), ocean=True, sun_boost=0.8)
    bg = graded(E.f()[..., :3], VIOLET_GOLD, 0.55, gamma=1.3)
    bg = blur(bg, 2.0) * 0.85
    CL, _ = char_layer(cam, light, [(VAEL, pose, cl, wind)], t, extra=extra)
    img = comp(bg, CL)
    S = Layer()
    fx.speed_streaks(S.c, W, H, math.radians(180), n=30, seed=4, col=(1, 0.9, 0.8), alpha=0.25, length=(300, 900), width=(1, 3), t=t, speed=600)
    embers(S.c, t, seed=8, n=18, rise=-30, col=(0.6, 0.95, 1), size=0.7)
    img = comp(img, S)
    return finish(img, i, None, glow_amt=0.55, glow_th=0.88, vig=0.4)


# =========================================================== S19 Ren standing in the aftermath
STAND = P(hip=(0, 0.92, 0.05), pel=(0.06, -0.1, 0.0), spine=(0.08, -0.05, 0.0), neck=(0.05, 0.0, 0),
          hr=(0.24, 0.95, 0.1), er=(0.4, -0.2, -1), hl=(-0.25, 0.97, 0.05), el=(-0.4, -0.2, -1),
          fl=(-0.14, 0.075, 0.25), fr=(0.16, 0.075, -0.2), tl=(-0.1, -0.3, 1), tr=(0.3, -0.3, 1), kl=(-0.1, 0, 1), kr=(0.2, 0, 1),
          brow=0.3, glow=0.3, mouth=0.0)


def stand_pose(tt, n=48):
    u = clamp(tt * 24 / (n - 1))
    k = ease_io(clamp((u - 0.15) / 0.7), 2.2)
    p = pose_mix(PUNCH_THRU, STAND, k)
    p['glow'] = lerp(1.0, 0.25, k)
    p['mouth'] = lerp(0.6, 0.0, k)
    p['brow'] = lerp(1.0, 0.4, k)
    return with_root(p, (-0.36, 0, 0), YAW_REN)


@shot('s19_stand')
def s19(i, n):
    t = i / 24
    u = i / (n - 1)
    pose = stand_pose(t, n)
    cam = Cam((lerp(1.9, 1.75, u), lerp(0.35, 0.55, u), lerp(1.75, 1.6, u)), (-0.45, lerp(1.25, 1.35, u), 0), 46, roll=math.radians(lerp(6, 3, u)))
    wind = (-5, 4, -6)
    cl = cloth_at(('s19', 'ren'), REN, lambda tt: stand_pose(tt, n), 0, n / 24 + 0.1, lambda tt: wind, t)
    cl = {k: v[:, : (8 if k == 'scarf1' else 6)] for k, v in cl.items()}
    J = joints(REN, pose)
    light = sun_light(rim=1.5, warm=(1, 0.75, 0.45), points=[(J['fistr'] + np.array([0.1, 0.05, 0]), GOLD, 2.0, 0.8 * (1 - u * 0.6), 1.2)])
    E = env_layer(cam, t, P=PAL_AFTER, clouds_kw=dict(push=AFTER_PUSH, hole_r=R_FINAL * 0.9), ocean=True, sun_boost=1.0)
    bg = graded(E.f()[..., :3], VIOLET_GOLD, 0.45, gamma=1.2)
    c = E.c
    D = Layer()
    fx.draw_cracks_ground(D.c, cam, (0, 0, 0), 9.0, 1.0, 5, hexc('#1a0a12'), (1, 0.6, 0.3), glow_amt=0.6 * (1 - u * 0.5), width=3.0)
    bg = over(bg, D.f())
    CL, _ = char_layer(cam, light, [(REN, pose, cl, wind)], t)
    img = comp(bg, CL)
    # steam from the fist
    S = Layer()
    fp = cam.proj(J['fistr'])
    rng = np.random.default_rng(3)
    for k in range(26):
        ph = (t * 0.8 + k / 26) % 1.0
        x = fp[0] + rng.normal(0, 12) + ph * 60 + math.sin(t * 3 + k) * 20 * ph
        y = fp[1] - ph * 380
        r = 6 + ph * 40
        S.c.drawCircle(x, y, r, fillp((1, 0.92, 0.85), 0.09 * (1 - ph) * (1 - 0.5 * u), blur=r * 0.6))
    embers(S.c, t, seed=11, n=34, rise=70)
    img = comp(img, S)
    return finish(img, i, cam, rays=0.4, glow_amt=0.55, glow_th=0.88, vig=0.35)


# =========================================================== S20 final crane / reveal
@shot('s20_crane')
def s20(i, n):
    t = i / 24
    u = i / (n - 1)
    k = ease_io(u, 2.4)
    pose = stand_pose(48 / 24.0, 48)
    p0 = np.array([-2.6, 1.6, 2.3])
    p1 = np.array([30.0, 165.0, 270.0])
    pos = p0 + (p1 - p0) * k
    pos[1] = lerp(1.6, 165, ease_in(u, 1.7) * 0.4 + k * 0.6)
    t1 = pos + np.array([-0.114 * 0.985, -0.17, -0.99 * 0.985]) * 100
    tgt = np.array([-0.4, 1.3, 0]) * (1 - k) + t1 * k
    cam = Cam(pos, tgt, lerp(46, 60, k), roll=math.radians(lerp(3, -3, k)))
    wind = (-5, 4, -6)
    cl = cloth_at(('s20', 'ren'), REN, lambda tt: pose, 0, n / 24 + 0.1, lambda tt: wind, t)
    cl = {kk: v[:, : (8 if kk == 'scarf1' else 6)] for kk, v in cl.items()}
    light = sun_light(rim=1.4, warm=(1, 0.75, 0.45))
    rubble = fx.Debris(80, (0, 0.05, 0), seed=97, speed=(0, 0.1), up=(0, 0), size=(0.1, 0.8), spread=8, gravity=0)
    extra = rubble.items(cam, 0.0, (hexc('#e7b993'), hexc('#6a4a5e')), hexc('#2e2238'), motion=False)
    E = env_layer(cam, t, P=PAL_AFTER, clouds_kw=dict(push=AFTER_PUSH, hole_r=R_FINAL * 0.9), ocean=True, sun_boost=1.0, extra=extra)
    D = Layer()
    fx.draw_cracks_ground(D.c, cam, (0, 0, 0), 9.0, 1.0, 5, hexc('#1a0a12'), (1, 0.6, 0.3), glow_amt=0.4, width=3.0)
    bg = graded(E.f()[..., :3], VIOLET_GOLD, 0.45, gamma=1.2)
    bg = over(bg, D.f())
    # sun glitter path on the exposed sea
    G = Layer()
    sp = sun_px(cam)
    sea_h = cam.proj(cam.pos + np.array([env.SUN[0], 0, env.SUN[2]]) * 1e5)
    rng = np.random.default_rng(int(t * 12))
    for j in range(160):
        yy = sea_h[1] + abs(rng.normal(0, 1)) * 260 + 6
        xx = sp[0] + rng.normal(0, 1) * (8 + (yy - sea_h[1]) * 0.35)
        G.c.drawLine(xx - 8, yy, xx + 8, yy, strokep((1, 0.8, 0.55), 1.6, 0.55, blend=ADD))
    bg = bg + G.f()[..., :3] * clamp(k * 2)
    CL, _ = char_layer(cam, light, [(REN, pose, cl, wind)], t)
    img = comp(bg, CL)
    S = Layer()
    embers(S.c, t, seed=13, n=int(36 * (1 - k * 0.6)), rise=70 + 200 * k)
    img = comp(img, S)
    return finish(img, i, cam, rays=0.5, glow_amt=0.55, glow_th=0.88, vig=0.35)


@shot('s21_black')
def s21(i, n):
    return np.zeros((H, W, 3), np.float32)
