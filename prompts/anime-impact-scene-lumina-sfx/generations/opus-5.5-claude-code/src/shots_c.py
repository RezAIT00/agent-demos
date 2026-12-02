"""Hand-drawn close-ups and impact frames."""
from scene import *
import faces
import shots_b
from shots_b import CLASH, GOLD, CYAN, lock_pose, LOCK, PUNCH_THRU

SHOT_FN = {}


def shot(name):
    def deco(fn):
        SHOT_FN[name] = fn
        return fn
    return deco


def sky_bg(cam_pos, tgt, fov=30, P=None, blur_s=6.0, t=0.0, peaks=True):
    cam = Cam(cam_pos, tgt, fov)
    E = env_layer(cam, t, P=P, world=False, peaks=peaks)
    return blur(E.f()[..., :3], blur_s), cam


# =========================================================== S03 Vael close-up
@shot('s03_vael')
def s03(i, n):
    t = i / 24
    u = i / (n - 1)
    bg, cam = sky_bg((9.5, 1.7, 0.8), (-30, 1.0, -12), 32, blur_s=7, t=t)
    L = Layer()
    op = ease_out(clamp((i - 12) / 5), 2)
    glow = 0.9 * math.exp(-max(0, i - 15) / 6) * (i >= 14) + 0.35 * op
    s = lerp(1.02, 1.1, ease_io(u))
    faces.face(L.c, 'vael', 1180 - 30 * u, 600, s, mirror=True, t=t, eyes_open=0.06 + 0.94 * op, glow=glow, mouth='closed', anger=0.4,
               wind=(1.3, 0), rim_col=(1, 0.72, 0.45))
    img = comp(bg, L)
    # foreground gauntlet edge with crawling lightning (out of focus)
    Lg = Layer()
    rng = np.random.default_rng(int(t * 12))
    for k in range(3 + int(3 * op)):
        a = (rng.uniform(40, 360), rng.uniform(860, 1000))
        b = (a[0] + rng.uniform(-200, 260), a[1] + rng.uniform(-260, 60))
        fx.lightning(Lg.c, a, b, seed=int(t * 12) * 9 + k, width=1.4, col=CYAN, alpha=0.8, branches=2, disp=0.35)
    img = img + Lg.f()[..., :3]
    if 14 <= i <= 16:
        img = img + np.array(CYAN, np.float32) * (0.25 if i == 14 else 0.1)
    return finish(img, i, None, glow_amt=0.6, vig=0.35)


# =========================================================== S04 Ren extreme close-up eye
@shot('s04_eye')
def s04(i, n):
    t = i / 24
    u = i / (n - 1)
    ign = ease_out(clamp((i - 9) / 7), 2)
    s = lerp(1.0, 1.14, ease_io(u))
    sh = shake_off(t, 3 * ign, freq=20, seed=4)
    L = Layer()
    c = L.c
    skin = hexc('#f4ceb4')
    skin_sh = hexc('#cf8f80')
    c.clear(C(skin))
    c.save()
    c.translate(960 + sh[0], 610 + sh[1])
    c.scale(s * 0.82, s * 0.82)
    # skin shading: socket, cheek, lid fold
    c.drawRect(skia.Rect(-1200, -700, 1200, 800), fillp((1, 1, 1), shader=lingrad((0, -600), (0, 600), [mix(skin_sh, skin, 0.4), skin, mix(skin, skin_sh, 0.25)])))
    c.drawOval(skia.Rect(-820, -520, 760, 470), fillp(skin_sh, 0.35, blur=60))
    c.drawPath(_lidfold(), fillp(skin_sh, 0.75))
    # brow
    faces.brow(c, -760, -520, 520, -470, 90, anger=0.9 * (0.3 + 0.7 * ign), col=hexc('#a7a0cf'))
    w, h = 1250, 900
    open_ = 1.0 - 0.18 * ign
    faces.eye(c, -40, 30, w, h, far=False, iris_col=('#ffb21c', '#8a3c00'), open_=open_, glow=ign, pupil=1.0 - 0.45 * ign,
              detail=True, fire=ign, t=t, look=(0.1, 0))
    # flame reflection sweeping over the cornea
    if ign > 0:
        sweep = lerp(-500, 500, clamp((i - 9) / 10))
        c.save()
        c.clipPath(_eye_clip(-40, 30, w, h * open_), skia.ClipOp.kIntersect, True)
        for k in range(5):
            x0 = sweep + k * 60
            c.drawPath(poly([(x0, -300), (x0 + 30, -300), (x0 - 60, 300), (x0 - 90, 300)]), fillp((1, 0.8, 0.4), 0.25 * ign, blend=ADD, blur=12))
        c.restore()
    # stray white hair strands crossing the top
    for k in range(4):
        x0 = -900 + k * 330 + math.sin(t * 6 + k) * 25
        p = _strand(x0, -720, x0 + 260, -260 + k * 40, 70 - k * 8)
        c.drawPath(p, strokep(faces.LINE, 10))
        c.drawPath(p, fillp(hexc('#eceaf6')))
        c.drawPath(shifted(p, -18, 20), fillp(hexc('#a7a0cf'), 0.0))
    c.restore()
    img = L.f()[..., :3]
    # warm rim and ignition flare
    img = img + ign * 0.12 * np.array(GOLD, np.float32)
    if 10 <= i <= 12:
        img = img + (0.35 if i == 10 else 0.15) * np.array((1, 0.85, 0.5), np.float32)
    return finish(img, i, None, glow_amt=0.6, glow_th=0.85, vig=0.45)


def _lidfold():
    return smooth([(-760, -150), (-300, -420), (300, -430), (720, -170), (650, -300), (250, -520), (-320, -520), (-700, -300)])


def _eye_clip(cx, cy, w, h):
    return smooth([(cx - w * 0.5, cy), (cx, cy - h * 0.6), (cx + w * 0.5, cy), (cx, cy + h * 0.5)])


def _strand(x0, y0, x1, y1, wd):
    p = skia.Path()
    p.moveTo(x0 - wd, y0)
    p.quadTo((x0 + x1) / 2 - wd * 0.5, (y0 + y1) / 2, x1, y1)
    p.quadTo((x0 + x1) / 2 + wd * 0.5, (y0 + y1) / 2, x0 + wd, y0)
    p.close()
    return p


# =========================================================== S09 contact
def fists_bg(t, col_a='#2a1430', col_b='#ff8a5a', lines=True, seed=0, center=(960, 540)):
    L = Layer()
    c = L.c
    c.drawRect(skia.Rect(0, 0, W, H), fillp((1, 1, 1), shader=radgrad(center, 1100, [col_b, mix(col_b, col_a, 0.6), col_a])))
    if lines:
        fx.speed_streaks(c, W, H, 0.0, n=60, seed=seed, col=(1, 0.9, 0.8), alpha=0.3, length=(400, 1300), width=(1, 4), t=t, speed=3000)
        fx.speed_streaks(c, W, H, math.pi, n=60, seed=seed + 1, col=(1, 0.9, 0.8), alpha=0.3, length=(400, 1300), width=(1, 4), t=t, speed=3000)
    return L


@shot('s09_contact')
def s09(i, n):
    t = i / 24
    k = clamp(i / 2)
    gap = 520 * (1 - ease_in(k, 2))
    B = fists_bg(t, seed=3)
    img = B.f()[..., :3]
    if i >= 3:
        img = img * (1 - 0.18 * (i - 2))
    F = Layer()
    sc = 0.95
    for g in ((0.55, 0.12), (0.3, 0.25)) if i < 2 else ():
        G = Layer()
        faces.ren_fist(G.c, 960 - gap - 160 * g[0], 560, sc)
        faces.gauntlet(G.c, 960 + gap + 160 * g[0], 560, sc)
        img = over(img, G.f() * g[1])
    faces.ren_fist(F.c, 960 - gap, 560, sc, light=(1, 0.8, 0.55))
    faces.gauntlet(F.c, 960 + gap, 560, sc)
    img = over(img, F.f())
    if i >= 2:
        S = Layer()
        r = [10, 22, 34, 46][min(3, i - 2)]
        S.c.drawCircle(960, 560, r * 3, fillp((1, 0.9, 0.8), 0.5, blend=ADD, blur=r))
        S.c.drawCircle(960, 560, r, fillp((1, 1, 1)))
        S.c.drawLine(960, 560 - r * 6, 960, 560 + r * 6, strokep((1, 1, 1), 3, 0.9))
        img = img + S.f()[..., :3]
    return finish(img, i, None, glow_amt=0.5, vig=0.4)


# =========================================================== S10 impact frames
def lock_silhouette(fill, line, cam=None, scale_lw=1.6, t=0.0):
    cam = cam or Cam((0.6, 0.35, 3.6), (0, 1.25, 0), 50, roll=math.radians(-8))
    light = rig.Light(key=(0, 1, 0), sil=fill, line=line, flat=1.0, line_mul=scale_lw)
    ents = [(REN, lock_pose(REN, t), None, (0, 0, 0)), (VAEL, lock_pose(VAEL, t), None, (0, 0, 0))]
    L, Js = char_layer(cam, light, ents, t)
    return L, cam


def ink_fists(fill, line, zoom=1.0, t=0.0, cracks=0.0):
    L = Layer()
    L.c.save()
    L.c.translate(960, 540)
    L.c.scale(zoom, zoom)
    L.c.translate(-960, -540)
    faces.ren_fist(L.c, 960, 540, 1.15, t=t, ink=(fill, line))
    faces.gauntlet(L.c, 960, 540, 1.15, t=t, ink=(fill, line), cracks=cracks)
    L.c.restore()
    return L


@shot('s10_frames')
def s10(i, n):
    t = i / 24
    sh = shake_off(t, 30, freq=30, seed=100 + i)
    W_, B_, R_ = (1, 1, 1), (0, 0, 0), hexc('#d4203a')
    if i in (0, 1):
        L = Layer()
        L.c.clear(C(W_))
        fx.focus_lines(L.c, (960, 540), W, H, n=220, inner=300 - 40 * i, seed=i, col=B_, alpha=1.0, width=(2, 18))
        img = over(L.f()[..., :3], ink_fists(W_, B_, 1.0 + 0.08 * i).f())
    elif i in (2, 3):
        base = np.zeros((H, W, 3), np.float32)
        S, cam = lock_silhouette(W_, W_, t=t)
        img = over(base, S.f())
        o = cam.proj(CLASH)
        G = Layer()
        G.c.drawCircle(o[0], o[1], 60 + 50 * (i - 2), fillp(R_))
        G.c.drawCircle(o[0], o[1], 24 + 20 * (i - 2), fillp(W_))
        fx.focus_lines(G.c, (o[0], o[1]), W, H, n=120, inner=380, seed=i + 7, col=W_, alpha=0.9, width=(1, 6))
        img = over(img, G.f())
    elif i in (4, 5):
        L = Layer()
        L.c.clear(C(R_))
        S, cam = lock_silhouette(B_, B_, t=t)
        o = cam.proj(CLASH)
        lines = fx.crack_tree(9 + i, n_main=12, length=1.0)
        for pts, d in lines:
            P_ = [(o[0] + p[0] * 1400, o[1] + p[1] * 1400) for p in pts]
            L.c.drawPath(poly(P_, False), strokep(W_, 3 + d * 3))
        img = over(L.f()[..., :3], S.f())
        G = Layer()
        G.c.drawCircle(o[0], o[1], 40, fillp(W_))
        img = over(img, G.f())
    elif i in (6, 7):
        base = shots_b.s11(0, 72)
        img = graded(np.clip(base, 0, 1), [(0.0, '#ffffff'), (0.25, '#ffe0e0'), (0.45, '#e0283c'), (0.7, '#30000a'), (1.0, '#000000')])
        if i == 7:
            img = shake_img(img, 0, 0, 0, 1.12)
    elif i == 8:
        L = Layer()
        L.c.clear(C(W_))
        img = over(L.f()[..., :3], ink_fists(W_, B_, 1.45, cracks=0.6).f())
    elif i == 9:
        L = Layer()
        L.c.clear(C(B_))
        fx.focus_lines(L.c, (960, 540), W, H, n=160, inner=500, seed=19, col=R_, alpha=1.0, width=(3, 20))
        img = over(L.f()[..., :3], ink_fists(B_, W_, 1.6, cracks=0.9).f())
    else:
        # the world re-forms in crimson: low angle on the lock with the blast sphere swelling
        k = (i - 10) / 5
        cam = Cam((0.9, 0.25, 3.3 + 0.3 * k), (0, 1.3, 0), 52, roll=math.radians(-10 + 4 * k))
        E = env_layer(cam, 0, clouds_kw=dict(push=shots_b.push_fn(40 + 60 * k), hole_r=30), sun_boost=0.6)
        env_img = graded(E.f()[..., :3], CRIMSON, gamma=1.9)
        light = sun_light(rim=0.6, points=[(CLASH, (1, 0.95, 0.85), 4.0, 1.8, 2.4)], shadow_mul=(1.0, 0.9, 0.95), key=(0.2, 0.7, 0.6))
        CL, Js = char_layer(cam, light, shots_b.lock_entries(0.0 + k * 0.2, keyb='s10'), 0.0)
        cl = CL.f()
        cl_rgb = graded(cl[..., :3] / np.maximum(cl[..., 3:4], 1e-3), CRIMSON, 0.35) * cl[..., 3:4]
        img = over(env_img, np.concatenate([cl_rgb, cl[..., 3:4]], -1))
        o = cam.proj(CLASH)
        G = Layer()
        rr = 30 + 900 * ease_out(k, 2)
        G.c.drawCircle(o[0], o[1], rr, fillp((1, 0.6, 0.5), 0.35 * (1 - k), blend=ADD))
        G.c.drawCircle(o[0], o[1], rr, strokep((1, 1, 1), 10 * (1 - k) + 2, 0.9))
        shots_b.orb_fx(G.c, cam, k * 0.2, 1.3, 8)
        fx.focus_lines(G.c, (o[0], o[1]), W, H, n=120, inner=300, seed=i, col=(1, 0.95, 0.9), alpha=0.5 * (1 - k), width=(2, 12))
        img = img + G.f()[..., :3]
        img = finish(img, i, None, glow_amt=0.55, glow_th=0.9, chroma_amt=0.004, vig=0.4)
    img = shake_img(img, sh[0], sh[1], sh[2], 1.06)
    return img


# =========================================================== S12 fists grinding
@shot('s12_fists')
def s12(i, n):
    t = i / 24
    u = i / (n - 1)
    sh = shake_off(t, 7, freq=26, seed=12)
    s = lerp(1.55, 1.9, ease_io(u))
    B = fists_bg(t, col_a='#0d0105', col_b='#b3122e', lines=False)
    c = B.c
    fx.focus_lines(c, (960, 540), W, H, n=150, inner=260, seed=int(t * 12), col=(0.02, 0, 0.01), alpha=0.85, width=(2, 16))
    fx.focus_lines(c, (960, 540), W, H, n=40, inner=320, seed=int(t * 12) + 50, col=(1, 0.75, 0.65), alpha=0.35, width=(1, 4))
    img = B.f()[..., :3]
    F = Layer()
    c = F.c
    c.save()
    c.translate(960 + sh[0], 540 + sh[1])
    c.rotate(sh[2] * 2 - 4)
    c.translate(-960, -540)
    tr = math.sin(t * 61) * 4
    faces.ren_fist(c, 960 + tr, 540, s, t=t, squash=0.6 + 0.2 * math.sin(t * 40), light=(1, 0.95, 0.8), torn=0.4 + 0.6 * u)
    faces.gauntlet(c, 960 + tr, 540, s, t=t, squash=0.6, cracks=ease_in(u, 1.3), light=(1, 0.95, 0.85))
    c.restore()
    fl = F.f()
    rgb = fl[..., :3] / np.maximum(fl[..., 3:4], 1e-3)
    rgb = graded(rgb, CRIMSON, 0.45, gamma=1.3)
    img = over(img, np.concatenate([rgb * fl[..., 3:4], fl[..., 3:4]], -1))
    G = Layer()
    c = G.c
    # skin ripple arcs travelling back up Ren's forearm
    for k in range(3):
        ph = (t * 2.2 + k / 3) % 1.0
        x = 960 - 120 * s - ph * 900
        c.drawArc(skia.Rect(x - 40, 540 - 150 * s, x + 40, 540 + 150 * s), -80, 160, False, strokep((1, 0.95, 0.9), 5, 0.6 * (1 - ph)))
    fx.energy_orb(c, (960, 540), 40 * s / 1.6 * (1 + 0.15 * math.sin(t * 45)), t)
    for k in range(6):
        a = (k / 6) * 2 * np.pi + t * 3
        b = (960 + math.cos(a) * 420, 540 + math.sin(a) * 300)
        fx.lightning(c, (960, 540), b, seed=int(t * 12) * 7 + k, width=1.3, col=CYAN if k % 2 else GOLD, alpha=0.9, branches=2, disp=0.38)
    fx.sparks(c, (960, 540), t % 0.5, seed=int(t / 0.5) + 3, n=120, speed=(600, 1900), life=(0.15, 0.45), col=(1, 0.85, 0.5), width=2.5, grav=200, dir_=-math.pi / 2, spread=2.0, emit=0.5)
    fx.sparks(c, (960, 540), t % 0.5, seed=int(t / 0.5) + 9, n=120, speed=(600, 1900), life=(0.15, 0.45), col=(0.6, 0.95, 1), width=2.5, grav=200, dir_=math.pi / 2, spread=2.0, emit=0.5)
    img = img + G.f()[..., :3]
    img = fx.heat_haze(img, t, amp=2.5, scale=30)
    return finish(img, i, None, glow_amt=0.55, glow_th=0.88, chroma_amt=0.003, vig=0.5, grain_amt=0.03)


# =========================================================== S14 faces split screen
@shot('s14_faces')
def s14(i, n):
    t = i / 24
    u = i / (n - 1)
    s = lerp(1.3, 1.42, ease_io(u))
    # divider (tilted, jagged)
    top_x, bot_x = 1060, 860
    rng = np.random.default_rng(int(t * 12))
    div = [(top_x, -10)]
    for k in range(1, 12):
        yy = k / 12 * (H + 20) - 10
        div.append((lerp(top_x, bot_x, k / 12) + rng.normal(0, 14), yy))
    div.append((bot_x, H + 10))
    left_poly = poly([(-10, -10)] + div + [(-10, H + 10)])
    right_poly = poly(div + [(W + 10, H + 10), (W + 10, -10)])
    out = np.zeros((H, W, 3), np.float32)
    for side in (0, 1):
        L = Layer()
        c = L.c
        col_b = '#c01730' if side == 0 else '#8a1240'
        cx = 560 if side == 0 else 1360
        c.drawRect(skia.Rect(0, 0, W, H), fillp((1, 1, 1), shader=radgrad((960, 540), 1200, [col_b, '#2a0410', '#080006'])))
        fx.focus_lines(c, (960, 540), W, H, n=110, inner=500, seed=int(t * 12) + side * 10, col=(0.02, 0, 0.01), alpha=0.8, width=(2, 14))
        if side == 0:
            faces.face(c, 'ren', cx - 40, 600, s, mirror=False, t=t, eyes_open=0.85, glow=1.0, mouth='grit', anger=1.0, wind=(1.4, 0),
                       light='impact', rim_col=(1, 0.95, 0.85), sweat=1.0, tremble=5)
        else:
            faces.face(c, 'vael', cx + 40, 600, s, mirror=True, t=t, eyes_open=1.1, glow=0.85, mouth='grit', anger=0.9, wind=(1.4, 0),
                       light='impact', rim_col=(0.8, 1, 1), cut=1.0, tremble=5)
        img_s = L.f()[..., :3]
        img_s = graded(img_s, CRIMSON, 0.35, gamma=1.2)
        M = Layer()
        M.c.drawPath(left_poly if side == 0 else right_poly, fillp((1, 1, 1)))
        m = M.f()[..., 3:4]
        out = out * (1 - m) + img_s * m
    G = Layer()
    G.c.drawPath(poly(div, False), strokep((1, 0.9, 0.8), 26, 0.5, blend=ADD, blur=12))
    G.c.drawPath(poly(div, False), strokep((1, 1, 1), 6))
    # eye glows bleed
    out = out + G.f()[..., :3]
    return finish(out, i, None, glow_amt=0.6, glow_th=0.85, chroma_amt=0.003, vig=0.4, grain_amt=0.03)


# =========================================================== S16 impact frames 2
def punch_silhouette(fill, line, t=0.45):
    cam = Cam((-0.6, 0.5, 3.4), (0.3, 1.2, 0), 52, roll=math.radians(10))
    pr, pv = shots_b.break_poses(t)
    light = rig.Light(key=(0, 1, 0), sil=fill, line=line, flat=1.0, line_mul=1.6)
    L, Js = char_layer(cam, light, [(REN, pr, None, (0, 0, 0)), (VAEL, pv, None, (0, 0, 0))], t)
    return L, cam, Js


@shot('s16_frames2')
def s16(i, n):
    t = i / 24
    sh = shake_off(t, 34, freq=30, seed=200 + i)
    W_, B_, G_ = (1, 1, 1), (0, 0, 0), hexc('#ffb02e')
    if i < 2:
        L = Layer()
        L.c.clear(C(W_))
        S, cam, Js = punch_silhouette(B_, B_)
        o = cam.proj(Js[0]['fistr'])
        fx.focus_lines(L.c, (o[0], o[1]), W, H, n=200, inner=240, seed=i + 40, col=B_, alpha=1.0, width=(2, 16))
        img = over(L.f()[..., :3], S.f())
    elif i < 4:
        L = Layer()
        L.c.clear(C(B_))
        S, cam, Js = punch_silhouette(W_, W_)
        o = cam.proj(Js[0]['fistr'])
        for pts, d in fx.crack_tree(30 + i, n_main=14):
            L.c.drawPath(poly([(o[0] + p[0] * 1500, o[1] + p[1] * 1500) for p in pts], False), strokep(G_, 3 + 2 * d))
        img = over(L.f()[..., :3], S.f())
    elif i < 6:
        L = Layer()
        L.c.clear(C(G_))
        S, cam, Js = punch_silhouette(B_, B_)
        img = over(L.f()[..., :3], S.f())
    else:
        k = (i - 6) / 5
        base = shots_b.s17(0, 72)
        img = base * ease_in(k, 1.5) + (1 - ease_in(k, 1.5)) * np.array((1, 0.97, 0.9), np.float32)
        L = Layer()
        fx.focus_lines(L.c, (960, 540), W, H, n=120, inner=200 + 900 * k, seed=i, col=(0.2, 0.1, 0.05), alpha=0.7 * (1 - k), width=(2, 12))
        img = over(img, L.f())
    img = shake_img(img, sh[0], sh[1], sh[2], 1.06)
    return img
