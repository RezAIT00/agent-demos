"""Hand-built close-up drawings: 3/4 faces, extreme close-up eye, fists in profile.

All faces are authored facing screen-right in a local unit space (head ~600 tall, origin at head centre);
mirror with scale(-1,1) for the other direction.
"""
import math
import numpy as np
import skia
from core import *

LINE = '#1b1222'


def _sm(pts, close=True, t=1.0):
    return smooth(pts, close, t)


# ------------------------------------------------------------------ face geometry
FACE = [(40, -250), (140, -190), (188, -95), (184, -35), (204, 30), (196, 95), (172, 152), (136, 205), (92, 248), (58, 262),
        (18, 256), (-60, 222), (-140, 160), (-172, 60), (-184, -60), (-150, -200)]
NECK = [(-112, 150), (-130, 520), (95, 520), (70, 236)]
JAW_SHADOW = [(-112, 150), (-60, 222), (18, 256), (58, 262), (70, 300), (-30, 300), (-118, 250)]


def eye(c, cx, cy, w, h, far=False, iris_col=('#ffb21c', '#9a4a00'), open_=1.0, glow=0.0, pupil=1.0, look=(0.0, 0.0),
        detail=False, lw=1.0, t=0.0, line=LINE, wet=1.0, fire=0.0):
    """anime eye facing screen-right. near eye: outer corner left. far eye: outer corner right."""
    sgn = -1 if not far else 1          # direction of outer corner
    hh = h * max(0.04, open_)
    oc = (cx + sgn * w * 0.5, cy + h * 0.06)            # outer corner
    ic = (cx - sgn * w * 0.46, cy + h * 0.12)           # inner corner
    top_mid = (cx + sgn * w * 0.05, cy - hh * 0.62)
    top_q = (cx + sgn * w * 0.33, cy - hh * 0.5)
    top_i = (cx - sgn * w * 0.28, cy - hh * 0.38)
    bot_mid = (cx, cy + hh * 0.48)
    bot_o = (cx + sgn * w * 0.32, cy + hh * 0.36)
    bot_i = (cx - sgn * w * 0.3, cy + hh * 0.36)
    upper = [ic, top_i, top_mid, top_q, oc]
    lower = [oc, bot_o, bot_mid, bot_i, ic]
    eye_path = _sm(upper + lower[1:-1], True, 0.9)
    base_col, dark_col = hexc(iris_col[0]), hexc(iris_col[1])
    # sclera
    c.drawPath(eye_path, fillp((0.99, 0.97, 0.95)))
    c.save()
    c.clipPath(eye_path, skia.ClipOp.kIntersect, True)
    # lid shadow on the sclera
    c.drawPath(shifted(_sm(upper + [(oc[0], oc[1] - h), (ic[0], ic[1] - h)], True), 0, hh * 0.22), fillp((0.78, 0.74, 0.85)))
    # iris
    irx, iry = w * (0.26 if not far else 0.22), h * 0.46
    ix, iy = cx + sgn * w * 0.04 + look[0] * w * 0.15, cy + h * 0.02 + look[1] * h * 0.1
    rect = skia.Rect(ix - irx, iy - iry, ix + irx, iy + iry)
    sh = lingrad((ix, iy - iry), (ix, iy + iry), [mix(dark_col, (0, 0, 0), 0.35), dark_col, base_col, mix(base_col, (1, 1, 1), 0.25 + glow * 0.4)],
                 [0.0, 0.3, 0.72, 1.0])
    c.drawOval(rect, fillp((1, 1, 1), shader=sh))
    if detail:
        rng = np.random.default_rng(3)
        for k in range(70):
            a = k / 70 * 2 * np.pi + rng.normal(0, 0.03)
            r0, r1 = rng.uniform(0.3, 0.45), rng.uniform(0.75, 0.97)
            col = mix(dark_col, base_col, rng.uniform(0.2, 1)) if rng.random() > 0.3 else mix(base_col, (1, 1, 1), 0.5)
            c.drawLine(ix + math.cos(a) * irx * r0, iy + math.sin(a) * iry * r0, ix + math.cos(a) * irx * r1, iy + math.sin(a) * iry * r1,
                       strokep(col, max(0.8, irx * 0.012), 0.55))
        if fire > 0:
            for k in range(9):
                a = rng.uniform(0, 2 * np.pi)
                L_ = rng.uniform(0.3, 0.7)
                ph = math.sin(t * 9 + k) * 0.1
                c.drawLine(ix + math.cos(a) * irx * 0.4, iy + math.sin(a) * iry * 0.4, ix + math.cos(a + ph) * irx * (0.4 + L_ * 0.55),
                           iy + math.sin(a + ph) * iry * (0.4 + L_ * 0.55), strokep((1, 0.85, 0.4), irx * 0.03, fire * 0.8, blend=ADD))
    # limbal ring
    c.drawOval(rect, strokep(mix(dark_col, (0, 0, 0), 0.5), max(1.0, irx * 0.07)))
    # glow ring
    if glow > 0:
        c.drawOval(skia.Rect(ix - irx * 0.72, iy - iry * 0.72, ix + irx * 0.72, iy + iry * 0.72),
                   strokep(mix(base_col, (1, 1, 1), 0.6), irx * 0.08, glow * 0.9, blend=ADD, blur=irx * 0.04))
    # pupil
    pr = 0.38 * pupil
    c.drawOval(skia.Rect(ix - irx * pr, iy - iry * pr * 1.05, ix + irx * pr, iy + iry * pr * 1.05), fillp(mix(line, dark_col, 0.2)))
    # highlights
    c.drawOval(skia.Rect(ix - sgn * irx * 0.55 - irx * 0.3, iy - iry * 0.62, ix - sgn * irx * 0.55 + irx * 0.3, iy - iry * 0.12),
               fillp((1, 1, 1), 0.95 * wet))
    c.drawCircle(ix + sgn * irx * 0.4, iy + iry * 0.45, irx * 0.12, fillp((1, 1, 1), 0.85 * wet))
    if detail:
        c.drawCircle(ix + sgn * irx * 0.1, iy - iry * 0.55, irx * 0.06, fillp((1, 1, 1), 0.9))
        c.drawOval(skia.Rect(ix - irx * 0.75, iy + iry * 0.3, ix + irx * 0.75, iy + iry * 0.95), fillp(base_col, 0.25 + 0.4 * glow, blend=ADD))
    c.restore()
    # upper lash line - thick, tapering, with flick at the outer corner
    lash = skia.Path()
    th = h * 0.11 * lw
    pts_top = [ic, top_i, top_mid, top_q, oc]
    outer = [(x, y) for x, y in pts_top]
    inner = [(x, y + th * k) for (x, y), k in zip(pts_top, (0.2, 0.55, 0.85, 1.0, 0.9))]
    flick = (oc[0] + sgn * w * 0.09, oc[1] + h * 0.1)
    lash_path = _sm(outer + [flick] + inner[::-1], True, 0.7)
    c.drawPath(lash_path, fillp(line))
    c.drawPath(_sm(outer, False), strokep(line, max(1, th * 0.35)))
    # lash spikes at outer corner
    for k, (dx, dy) in enumerate(((0.06, -0.14), (0.11, -0.05), (0.13, 0.05))):
        b0 = (oc[0] - sgn * w * 0.04 * k, oc[1] - h * 0.05 - h * 0.04 * (2 - k))
        c.drawPath(poly([(b0[0], b0[1] - th * 0.4), (b0[0] + sgn * w * dx, b0[1] + h * dy), (b0[0], b0[1] + th * 0.5)]), fillp(line))
    # lower lid (thin, outer two thirds)
    c.drawPath(_sm([oc, bot_o, bot_mid], False), strokep(line, max(1, th * 0.28)))
    # double-lid crease
    crease = [(x, y - h * 0.2 - (0.04 * h if i == 2 else 0)) for i, (x, y) in enumerate([top_i, top_mid, top_q])]
    c.drawPath(_sm(crease, False), strokep(mix(line, (0.8, 0.5, 0.45), 0.3), max(1, th * 0.2), 0.8))
    if detail:
        for k in range(12):
            u = k / 11
            x = lerp(top_i[0], oc[0], u)
            y = lerp(top_i[1], oc[1], u) - math.sin(u * math.pi) * hh * 0.25
            c.drawLine(x, y, x + sgn * w * (0.03 + 0.05 * u), y - h * (0.06 + 0.04 * u), strokep(line, max(1, th * 0.12)))


def brow(c, x0, y0, x1, y1, thick, anger=0.0, line=LINE, col=None):
    mid = ((x0 + x1) / 2, (y0 + y1) / 2 - thick * 0.6 + anger * thick * 0.5)
    y0a = y0 + anger * thick * 1.4
    pts_top = [(x0, y0a - thick * 0.3), mid, (x1, y1 - thick * 0.2)]
    pts_bot = [(x1, y1 + thick * 0.15), (mid[0], mid[1] + thick), (x0, y0a + thick * 0.7)]
    p = _sm(pts_top + pts_bot, True, 0.8)
    c.drawPath(p, fillp(col if col is not None else line))
    c.drawPath(p, strokep(line, thick * 0.12))


def face(c, who, cx, cy, s, mirror=False, t=0.0, eyes_open=1.0, glow=0.0, mouth='closed', anger=0.6, wind=(1.0, 0.0),
         light='dusk', rim_col=(1, 0.75, 0.45), key_col=None, sweat=0.0, cut=0.0, look=(0, 0), tremble=0.0):
    """draw a full 3/4 head + neck + hair. who: 'ren' | 'vael'"""
    ren = who == 'ren'
    skin = hexc('#f6d3b9') if ren else hexc('#efd6c8')
    skin_sh = hexc('#d0907f') if ren else hexc('#b78e93')
    hair = hexc('#eceaf6') if ren else hexc('#24212f')
    hair_sh = hexc('#a7a0cf') if ren else hexc('#0d0c14')
    hair_hi = hexc('#ffffff') if ren else hexc('#6a6fc4')
    iris = ('#ffb21c', '#8a3c00') if ren else ('#8ff0ff', '#1f5a9e')
    if light == 'impact':
        skin_sh = mix(skin_sh, (0.45, 0.08, 0.15), 0.55)
        skin = mix(skin, (1, 0.85, 0.75), 0.2)
    c.save()
    c.translate(cx + tremble * math.sin(t * 61), cy + tremble * math.cos(t * 53))
    c.scale(-s if mirror else s, s)
    wx = wind[0] * (1 if not mirror else -1)
    # --- back hair mass
    if ren:
        spikes = [(-60, -250, -260, -470, 70), (-140, -210, -380, -330, 70), (-180, -120, -440, -170, 64), (-190, -20, -420, 40, 58),
                  (-170, 60, -360, 190, 50), (-20, -270, -120, -520, 60), (60, -270, 60, -500, 55), (120, -250, 240, -430, 50)]
    else:
        spikes = [(-80, -240, -420, 120, 90), (-160, -160, -520, 300, 90), (-190, -40, -470, 460, 85), (-170, 80, -360, 560, 70),
                  (-40, -260, -360, -80, 80), (40, -270, -220, -260, 70), (-130, 120, -250, 620, 60)]
    hp_paths = []
    for k, (bx, by, tx, ty, wd) in enumerate(spikes):
        sway = math.sin(t * (9 + k) + k * 1.7) * 18 * abs(wx) + wx * 25
        tx2, ty2 = tx + sway * (0.6 if ren else 1.2), ty + math.cos(t * 7 + k) * 10 * abs(wx)
        n = np.array([-(ty2 - by), tx2 - bx])
        n = n / (np.linalg.norm(n) + 1e-6) * wd
        mid = ((bx + tx2) / 2 + n[0] * 0.25, (by + ty2) / 2 + n[1] * 0.25)
        p = skia.Path()
        p.moveTo(bx + n[0], by + n[1])
        p.quadTo(mid[0] + n[0] * 0.6, mid[1] + n[1] * 0.6, tx2, ty2)
        p.quadTo(mid[0] - n[0] * 0.4, mid[1] - n[1] * 0.4, bx - n[0], by - n[1])
        p.close()
        hp_paths.append(p)
    cap = _sm([(-195, 40), (-205, -120), (-150, -235), (-40, -292), (80, -285), (170, -215), (205, -120), (120, -150), (-60, -120), (-150, -20)])
    back = union(hp_paths + [cap])
    c.drawPath(back, strokep(LINE, 9))
    c.drawPath(back, fillp(hair_sh))
    c.save()
    c.clipPath(back, skia.ClipOp.kIntersect, True)
    c.drawPath(shifted(back, 28, 22), fillp(hair))
    c.restore()
    # --- neck
    neck = poly(NECK)
    c.drawPath(neck, strokep(LINE, 8))
    c.drawPath(neck, fillp(skin))
    c.drawPath(poly([(-112, 150), (-122, 520), (-30, 520), (-60, 300)]), fillp(skin_sh))
    # collar / clothing
    if ren:
        coll = _sm([(-210, 330), (-120, 300), (0, 330), (110, 310), (200, 360), (240, 640), (-260, 640)])
        c.drawPath(coll, strokep(LINE, 9))
        c.drawPath(coll, fillp(hexc('#d8213a')))
        c.drawPath(_sm([(-200, 420), (0, 400), (220, 440)], False), strokep(hexc('#7d0d24'), 14))
        c.drawPath(_sm([(-180, 370), (0, 355), (200, 390)], False), strokep(hexc('#7d0d24'), 8))
    else:
        coll = poly([(-260, 340), (-130, 300), (-40, 470), (40, 300), (180, 330), (260, 640), (-300, 640)])
        c.drawPath(coll, strokep(LINE, 9))
        c.drawPath(coll, fillp(hexc('#dfe2ea')))
        c.drawPath(poly([(-130, 300), (-40, 470), (40, 300), (10, 640), (-90, 640)]), fillp(hexc('#1c1c25')))
        c.drawPath(poly([(-260, 340), (-130, 300), (-150, 640), (-300, 640)]), fillp(hexc('#8f93ad')))
    # --- jaw shadow on neck
    c.save()
    c.clipPath(neck, skia.ClipOp.kIntersect, True)
    c.drawPath(_sm(JAW_SHADOW), fillp(skin_sh))
    c.restore()
    # --- ear
    ear = _sm([(-150, -30), (-195, -45), (-210, 20), (-190, 85), (-150, 90)])
    c.drawPath(ear, strokep(LINE, 7))
    c.drawPath(ear, fillp(skin_sh))
    c.drawPath(_sm([(-165, 0), (-190, 10), (-182, 55), (-160, 60)], False), strokep(mix(LINE, skin_sh, 0.4), 4))
    # --- face
    fp = _sm(FACE)
    c.drawPath(fp, strokep(LINE, 10))
    c.drawPath(fp, fillp(skin))
    c.save()
    c.clipPath(fp, skia.ClipOp.kIntersect, True)
    # cel shadows: far cheek edge under cheekbone, temple, under bangs
    c.drawPath(_sm([(-200, -300), (-120, -150), (-110, 40), (-140, 160), (-60, 240), (-300, 300)]), fillp(skin_sh))
    c.drawPath(_sm([(196, 40), (180, 100), (150, 160), (205, 160)]), fillp(skin_sh, 0.9))
    c.drawPath(_sm([(-200, -250), (-20, -170), (90, -175), (190, -140), (220, -300)]), fillp(skin_sh))
    # blush
    c.drawOval(skia.Rect(-60, 60, 40, 105), fillp((1, 0.5, 0.5), 0.18, blur=10))
    if light == 'impact':
        # hard under-light from the clash: hot edge on the jaw and far cheek
        crescent(c, fp, -26, -18, fillp((1, 0.9, 0.7), 0.95))
    crescent(c, fp, -16, 6, fillp(rim_col, 0.9))
    if cut > 0:
        c.drawLine(-60, 120, -10, 95, strokep((0.75, 0.05, 0.12), 6 * cut))
        c.drawLine(-50, 118, -20, 105, strokep((1, 0.5, 0.5), 2 * cut))
    c.restore()
    # --- eyes, brows, nose, mouth
    ang = anger
    eye(c, -45, -12, 150, 112, far=False, iris_col=iris, open_=eyes_open, glow=glow, pupil=1 - 0.5 * glow, look=look, t=t)
    eye(c, 128, -14, 92, 104, far=True, iris_col=iris, open_=eyes_open, glow=glow, pupil=1 - 0.5 * glow, look=look, t=t)
    if glow > 0:
        for ex, ey, r_ in ((-40, -10, 55), (125, -12, 38)):
            c.drawCircle(ex, ey, r_ * 1.6, fillp(hexc(iris[0]), glow * 0.55, blend=ADD, blur=r_))
    brow_col = hair_sh if ren else LINE
    brow(c, -130, -95, 15, -88, 20, anger=-ang * 0.3, col=brow_col)
    brow(c, 90, -86, 178, -100, 17, anger=ang * 0.6, col=brow_col)
    # nose
    c.drawPath(_sm([(150, 10), (166, 58), (176, 78)], False), strokep(LINE, 4))
    c.drawPath(poly([(176, 78), (150, 92), (160, 80)]), fillp(skin_sh))
    c.drawLine(138, 96, 156, 98, strokep(LINE, 4))
    # mouth
    if mouth == 'closed':
        c.drawPath(_sm([(88, 160), (120, 156), (152, 150)], False), strokep(LINE, 5))
        c.drawLine(105, 180, 135, 178, strokep(skin_sh, 4))
    elif mouth == 'grit':
        m = _sm([(30, 140), (100, 128), (162, 132), (166, 178), (100, 195), (36, 186)], True, 0.6)
        c.drawPath(m, strokep(LINE, 9))
        c.drawPath(m, fillp((0.33, 0.06, 0.1)))
        c.save()
        c.clipPath(m, skia.ClipOp.kIntersect, True)
        c.drawRect(skia.Rect(20, 120, 180, 160), fillp((0.98, 0.97, 0.94)))
        c.drawRect(skia.Rect(20, 166, 180, 210), fillp((0.95, 0.93, 0.9)))
        for x in (55, 85, 115, 142):
            c.drawLine(x, 128, x + 2, 158, strokep(mix(LINE, (1, 1, 1), 0.5), 3))
            c.drawLine(x + 6, 168, x + 4, 195, strokep(mix(LINE, (1, 1, 1), 0.5), 3))
        c.drawLine(20, 162, 180, 162, strokep(LINE, 4))
        c.restore()
    elif mouth == 'shout':
        m = _sm([(40, 135), (100, 125), (160, 130), (150, 230), (100, 250), (50, 220)], True, 0.7)
        c.drawPath(m, strokep(LINE, 9))
        c.drawPath(m, fillp((0.3, 0.04, 0.08)))
        c.save()
        c.clipPath(m, skia.ClipOp.kIntersect, True)
        c.drawRect(skia.Rect(30, 115, 180, 150), fillp((0.98, 0.97, 0.94)))
        c.drawOval(skia.Rect(60, 200, 150, 260), fillp((0.75, 0.25, 0.3)))
        c.restore()
    if sweat > 0:
        sp = _sm([(195, -150), (205, -110), (195, -90), (185, -110)])
        c.drawPath(sp, fillp((0.85, 0.95, 1), 0.8 * sweat))
        c.drawPath(sp, strokep(LINE, 3, 0.7 * sweat))
    # --- front hair (bangs)
    if ren:
        bangs = [(-120, -230, -150, -60, 55), (-60, -250, -40, -80, 58), (10, -260, 60, -95, 56), (80, -250, 150, -110, 50),
                 (140, -220, 205, -90, 40), (-170, -170, -200, 40, 50), (-30, -240, -110, -40, 40)]
    else:
        bangs = [(-130, -230, -200, 120, 60), (-70, -255, -110, 60, 55), (-10, -262, 30, -20, 46), (60, -258, 110, 40, 50),
                 (120, -235, 215, 90, 45), (160, -200, 235, 170, 40), (-170, -150, -230, 260, 50)]
    bp = []
    for k, (bx, by, tx, ty, wd) in enumerate(bangs):
        sway = math.sin(t * (11 + k) + k * 2.1) * 14 * abs(wx) + wx * 18
        tx2, ty2 = tx + sway, ty + math.cos(t * 8 + k) * 6 * abs(wx)
        n = np.array([-(ty2 - by), tx2 - bx])
        n = n / (np.linalg.norm(n) + 1e-6) * wd
        mid = ((bx + tx2) / 2 - n[0] * 0.15, (by + ty2) / 2 - n[1] * 0.15)
        p = skia.Path()
        p.moveTo(bx + n[0], by + n[1])
        p.quadTo(mid[0] + n[0] * 0.7, mid[1] + n[1] * 0.7, tx2, ty2)
        p.quadTo(mid[0] - n[0] * 0.5, mid[1] - n[1] * 0.5, bx - n[0], by - n[1])
        p.close()
        bp.append(p)
    top = _sm([(-190, -150), (-150, -250), (-40, -298), (90, -290), (180, -225), (200, -170), (90, -215), (-60, -215)])
    front = union(bp + [top])
    c.drawPath(front, strokep(LINE, 8))
    c.drawPath(front, fillp(hair))
    c.save()
    c.clipPath(front, skia.ClipOp.kIntersect, True)
    c.drawPath(shifted(front, -24, 26), fillp(hair_sh))
    c.drawPath(shifted(front, 22, 0), fillp(hair_sh, 0.0))
    # angel-ring highlight zigzag
    zz = []
    for k in range(9):
        x = -170 + k * 42
        zz.append((x, -205 + (14 if k % 2 else -10) + x * 0.08))
    for k in range(8, -1, -1):
        x = -170 + k * 42
        zz.append((x, -190 + (16 if k % 2 else -4) + x * 0.08))
    c.drawPath(poly(zz), fillp(hair_hi, 0.85 if ren else 0.75))
    crescent(c, front, -14, 10, fillp(rim_col, 0.85))
    c.restore()
    for p in bp[:4]:
        c.save()
        c.clipPath(front, skia.ClipOp.kIntersect, True)
        c.drawPath(p, strokep(LINE, 2.5, 0.35))
        c.restore()
    c.restore()


# ------------------------------------------------------------------ fists (profile)
def ren_fist(c, x, y, s, t=0.0, squash=0.0, light=(1, 0.8, 0.5), dark=False, torn=0.0, ink=None):
    """Ren's bandaged right fist, knuckles pointing +x, contact point at (x, y)."""
    skin, skin_sh = hexc('#f6d3b9'), hexc('#c9877a')
    wrap, wrap_sh = hexc('#efe7d6'), hexc('#a8998c')
    line = LINE
    if ink is not None:
        skin = skin_sh = wrap = wrap_sh = ink[0]
        line = ink[1]
    c.save()
    c.translate(x - 64 * s, y)
    c.scale(s * (1 - 0.06 * squash), s * (1 + 0.04 * squash))
    # forearm (bandaged), going off to the left
    arm = _sm([(-1400, -140), (-420, -120), (-250, -110), (-250, 120), (-420, 128), (-1400, 150)], True, 0.6)
    c.drawPath(arm, strokep(line, 12))
    c.drawPath(arm, fillp(wrap))
    c.save()
    c.clipPath(arm, skia.ClipOp.kIntersect, True)
    c.drawRect(skia.Rect(-1500, 40, 0, 200), fillp(wrap_sh))
    for k in range(14):
        x0 = -1350 + k * 80
        c.drawLine(x0, -160, x0 + 60, 170, strokep(mix(line, wrap_sh, 0.5), 5))
    c.restore()
    # fist body
    body = _sm([(-300, -120), (-150, -150), (-20, -138), (40, -100), (62, -40), (64, 30), (52, 100), (10, 140), (-120, 150), (-290, 120)], True, 0.8)
    c.drawPath(body, strokep(line, 12))
    c.drawPath(body, fillp(skin))
    c.save()
    c.clipPath(body, skia.ClipOp.kIntersect, True)
    c.drawPath(shifted(body, -30, 46), fillp(skin_sh, 0.0))
    c.drawRect(skia.Rect(-400, 60, 200, 300), fillp(skin_sh))
    # finger segments (curled fingers seen from the side): stacked bands on the front
    for k, yy in enumerate((-110, -45, 20, 85)):
        seg = _sm([(-90, yy - 8), (30, yy - 16), (62, yy + 18), (30, yy + 52), (-90, yy + 50)], True, 0.7)
        c.drawPath(seg, strokep(line, 5))
        c.drawPath(seg, fillp(skin if k < 2 else skin_sh))
        c.drawLine(-80, yy + 22, -20, yy + 20, strokep(mix(line, skin_sh, 0.5), 3))
    # knuckle highlights
    crescent(c, body, 14, 14, fillp(light, 0.9))
    c.restore()
    # thumb
    thumb = _sm([(-210, 40), (-90, 30), (-10, 52), (-5, 92), (-90, 100), (-220, 95)], True, 0.7)
    c.drawPath(thumb, strokep(line, 9))
    c.drawPath(thumb, fillp(skin))
    c.drawPath(_sm([(-30, 60), (-12, 72), (-30, 86)], False), strokep(line, 4))
    # wrist bandage wraps over the hand
    wr = _sm([(-330, -128), (-250, -130), (-215, 0), (-240, 128), (-330, 125)], True, 0.6)
    c.drawPath(wr, strokep(line, 9))
    c.drawPath(wr, fillp(wrap))
    for k in range(4):
        c.drawLine(-320 + k * 25, -125, -300 + k * 25, 125, strokep(mix(line, wrap_sh, 0.4), 4))
    if torn > 0:
        for k in range(3):
            ph = t * 14 + k * 2
            pts = [(-300 - k * 120, -120)]
            for j in range(1, 7):
                pts.append((-300 - k * 120 - j * 70 * torn, -130 - j * 22 * torn + math.sin(ph + j) * 30 * torn))
            strip = poly(pts + [(p[0], p[1] + 34) for p in pts[::-1]])
            c.drawPath(strip, strokep(line, 5))
            c.drawPath(strip, fillp(wrap))
    c.restore()


def gauntlet(c, x, y, s, t=0.0, squash=0.0, cracks=0.0, light=(0.7, 0.95, 1.0), glow=1.0, ink=None, seed=3):
    """Vael's armoured right fist, knuckles pointing -x (drawn mirrored), contact point at (x, y)."""
    metal, metal_sh, metal_hi = hexc('#6d7592'), hexc('#2c3045'), hexc('#c9d4f2')
    seam = hexc('#5ff3ff')
    line = LINE
    if ink is not None:
        metal = metal_sh = metal_hi = ink[0]
        line = ink[1]
        seam = ink[1]
    c.save()
    c.translate(x + 72 * s, y)
    c.scale(-s * (1 - 0.06 * squash), s * (1 + 0.04 * squash))
    arm = _sm([(-1400, -150), (-460, -140), (-260, -125), (-260, 130), (-460, 145), (-1400, 160)], True, 0.6)
    c.drawPath(arm, strokep(line, 12))
    c.drawPath(arm, fillp(metal_sh))
    c.save()
    c.clipPath(arm, skia.ClipOp.kIntersect, True)
    for k in range(6):
        x0 = -1300 + k * 190
        plate = _sm([(x0, -170), (x0 + 175, -160), (x0 + 185, 0), (x0 + 175, 170), (x0, 180)], True, 0.5)
        c.drawPath(plate, fillp(metal))
        c.drawPath(plate, strokep(line, 7))
        c.drawRect(skia.Rect(x0 + 20, -120, x0 + 160, -80), fillp(metal_hi, 0.7))
        c.drawCircle(x0 + 30, 120, 9, fillp(metal_hi))
        c.drawLine(x0 + 182, -150, x0 + 182, 160, strokep(seam, 6, glow))
    c.restore()
    body = _sm([(-300, -132), (-150, -158), (-10, -142), (50, -100), (70, -40), (72, 34), (60, 104), (16, 148), (-120, 160), (-300, 130)], True, 0.75)
    c.drawPath(body, strokep(line, 12))
    c.drawPath(body, fillp(metal_sh))
    c.save()
    c.clipPath(body, skia.ClipOp.kIntersect, True)
    for k, yy in enumerate((-118, -50, 18, 86)):
        seg = _sm([(-110, yy - 10), (36, yy - 18), (74, yy + 18), (36, yy + 56), (-110, yy + 52)], True, 0.5)
        c.drawPath(seg, fillp(metal if k < 3 else metal_sh))
        c.drawPath(seg, strokep(line, 6))
        c.drawRect(skia.Rect(-90, yy - 2, 20, yy + 10), fillp(metal_hi, 0.85))
        c.drawLine(-110, yy + 52, 40, yy + 52, strokep(seam, 5, glow * 0.9))
    crescent(c, body, 16, 16, fillp(light, 0.9))
    c.restore()
    cuff = _sm([(-330, -150), (-245, -150), (-210, 0), (-245, 150), (-330, 150)], True, 0.5)
    c.drawPath(cuff, strokep(line, 9))
    c.drawPath(cuff, fillp(metal))
    c.drawLine(-235, -120, -220, 120, strokep(seam, 7, glow))
    if cracks > 0:
        rng = np.random.default_rng(seed)
        for k in range(7):
            p = np.array([60.0, rng.uniform(-120, 120)])
            a = math.pi + rng.normal(0, 0.5)
            pts = [p.copy()]
            L = 520 * cracks * rng.uniform(0.5, 1.0)
            for j in range(8):
                a += rng.normal(0, 0.35)
                p = p + np.array([math.cos(a), math.sin(a)]) * L / 8
                pts.append(p.copy())
            pa = poly(pts, False)
            c.drawPath(pa, strokep(line, 9))
            c.drawPath(pa, strokep((0.85, 1, 1), 5, min(1, cracks * 1.5)))
            c.drawPath(pa, strokep(seam, 16, 0.4 * cracks, blend=ADD, blur=8))
    c.restore()
