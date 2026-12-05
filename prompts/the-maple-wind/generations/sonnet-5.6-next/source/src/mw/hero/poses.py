"""Key poses of the squirrel (sitting, curled, stretching, creeping, leaping,
tumbling).  Coordinates are in head units with y up; every pose carries the
same head rig so the character stays on-model."""
import math

import numpy as np

from ..cel import blob, curve, ellipse_pts, Cel
from .head import Face, Head
from .parts import (Ink, T, capsule_outline, fur_locks, limb, membrane, part, paw, ruff, tail,
                    tufted, smooth_closed)


def render(pose, origin, U, pal, light=(-0.45, 0.75), lw=None, seed=0, wind=(0.0, 0.0),
           reach=4.6, **kw):
    """Draw a pose on its own cel.  Returns (cel, anchors)."""
    ox, oy = origin
    if lw is None:
        lw = 2.4 + 1.5 * min(1.0, U / 320.0)
        if U < 70:
            lw = max(1.3, lw * (0.45 + 0.55 * U / 70.0))
    cel = Cel(ox - reach * U, oy - reach * U, 2 * reach * U, 2 * reach * U)
    ink = Ink(cel, pal, U, light, lw, seed, wind)
    anchors = pose(ink, ox, oy, **kw)
    return cel, anchors or {}


def _head(ink, pt, U, face, yaw=0.0, pitch=0.0, roll=0.0, whiskers=True):
    h = Head(pt[0], pt[1], U, yaw=yaw, pitch=pitch, roll=roll, face=face)
    return h.draw(ink.cel, ink.pal, light=ink.light, lw=ink.lw, seed=ink.seed, whiskers=whiskers)


# ====================================================================== sitting
def sitting(ink, ox, oy, face=None, yaw=0.0, pitch=0.0, roll=0.0, arms="chest", puff=0.0,
            breathe=0.0, tail_sway=0.0, head_dy=0.0, head_dx=0.0, turn=0.0, groom=0, flip=1,
            with_tail=True):
    face = face or Face()
    p = ink.pal
    U = ink.U
    face.puff = max(face.puff, puff * 0.9)
    t = T(ox, oy, U, flip=flip, sx=1.0 + puff * 0.10, sy=1.0 + breathe * 0.03)
    pf = puff
    if with_tail and arms != "groom":
        sw = tail_sway
        tail(ink, t, [(0.35, 0.22), (1.10, 0.22), (1.75 + 0.05 * sw, 0.75), (1.95 + 0.14 * sw, 1.65),
                      (1.72 + 0.26 * sw, 2.36), (1.34 + 0.34 * sw, 2.68)],
             [0.30, 0.72, 0.98 + 0.2 * pf, 1.00 + 0.25 * pf, 0.72 + 0.2 * pf, 0.26], seed=21)
    body = [(-0.48, 1.62), (-0.80, 1.26), (-0.98, 0.80), (-0.97, 0.34), (-0.68, 0.05), (0.0, 0.0),
            (0.68, 0.05), (0.97, 0.34), (0.98, 0.80), (0.80, 1.26), (0.48, 1.62), (0.0, 1.75)]
    body = [(x * (1 + 0.04 * pf), y * (1 + 0.02 * pf)) for x, y in body]
    ol = smooth_closed(body, t)
    tufts = [((-0.97, 0.80), 0.10 + 0.14 * pf, 0.22, -0.8), ((-0.98, 0.48), 0.09 + 0.12 * pf, 0.2, -0.8),
             ((0.97, 0.80), 0.10 + 0.14 * pf, 0.22, 0.8), ((0.98, 0.48), 0.09 + 0.12 * pf, 0.2, 0.8),
             ((-0.80, 1.26), 0.07 + 0.14 * pf, 0.2, -0.6), ((0.80, 1.26), 0.07 + 0.14 * pf, 0.2, 0.6)]
    if pf > 0:
        for k in range(14):
            a = -0.2 + k * (math.pi + 0.4) / 13
            tufts.append(((math.cos(a) * 0.95, 0.75 + math.sin(a) * 0.85), 0.13 * pf, 0.18, 0.4 * math.cos(a)))
    ol = tufted(ink, ol, tufts, t, jit=0.15)
    belly = smooth_closed([(-0.32, 1.74), (-0.50, 1.22), (-0.58, 0.72), (-0.43, 0.20), (0.0, 0.08),
                           (0.43, 0.20), (0.58, 0.72), (0.50, 1.22), (0.32, 1.74)], t)
    belly = tufted(ink, belly, [((-0.55, 0.85), 0.07, 0.16, -0.7), ((0.55, 0.85), 0.07, 0.16, 0.7),
                                ((-0.5, 0.55), 0.06, 0.15, -0.8), ((0.5, 0.55), 0.06, 0.15, 0.8)], t)
    cast = ruff(t, head_dx * 0.6, 1.46 + head_dy * 0.5, 0.70, 0.20, teeth=11, depth=0.11)
    part(ink, ol, p.fur, p.fur_sh, patches=[(belly, p.belly, p.belly_sh)], shade_amt=0.20, casts=[cast])
    for s in (-1, 1):
        membrane(ink, t, [(s * 0.68, 1.40), (s * 1.02, 1.06), (s * 1.14, 0.64), (s * 1.02, 0.38),
                          (s * 0.82, 0.28), (s * 0.90, 0.60), (s * 0.84, 1.00)], 1, 4,
                 pleats=[[(s * 0.86, 1.12), (s * 1.0, 0.82), (s * 0.98, 0.52)]], band=True)
        fur_locks(ink, t, [[(s * 0.60, 0.72), (s * 0.82, 0.70), (s * 0.93, 0.50), (s * 0.88, 0.20)]],
                  color=p.line, w=0.7)
    fur_locks(ink, t, [[(-0.12, 1.30), (-0.10, 1.19), (-0.05, 1.12)], [(0.05, 1.32), (0.04, 1.2), (0.09, 1.11)],
                       [(-0.30, 1.28), (-0.31, 1.19), (-0.28, 1.10)]], color=p.belly_sh, w=1.0)
    # hind feet
    for s in (-1, 1):
        c = t.pt(s * 0.52, 0.08)
        paw(ink, c, 0.215, math.pi / 2 + (-s * 0.5) * flip, spread=0.15, fingers=4)
    anchors = {}
    hands = []
    if arms == "chest":
        hands = [((0.66, 1.34), (0.56, 0.84), (0.24, 1.00), (0.17, 1.04), -2.75)] * 2
    elif arms == "hold":
        hands = [((0.68, 1.30), (0.62, 0.80), (0.30, 0.90), (0.22, 0.95), -2.9)] * 2
    elif arms == "open":
        hands = [((0.66, 1.34), (0.78, 0.98), (0.56, 1.05), (0.52, 1.14), -1.9)] * 2
    elif arms == "down":
        hands = [((0.62, 1.30), (0.50, 0.70), (0.36, 0.24), (0.34, 0.14), 1.57)] * 2
    elif arms == "groom":
        hands = [((0.66, 1.34), (0.70, 0.86), (0.36, 0.90 + 0.05 * groom), (0.28, 0.98 + 0.05 * groom), -2.4),
                 ((0.66, 1.34), (0.70, 0.86), (0.36, 0.90 - 0.05 * groom), (0.28, 0.98 - 0.05 * groom), -2.4)]
    elif arms == "yawn":
        # one paw rests, the other comes up to pat the mouth (drawn over the face)
        hands = [((0.66, 1.34), (0.56, 0.84), (0.25, 1.00), (0.18, 1.04), -2.75)]
    if arms == "groom" and with_tail:
        tail(ink, t, [(0.55, 0.22), (1.30, 0.36), (1.22, 0.78), (0.55, 0.84), (-0.15, 0.74), (-0.80, 0.82 + 0.03 * groom),
                      (-1.35, 1.10 + 0.06 * groom)],
             [0.28, 0.58, 0.72, 0.78, 0.80, 0.64, 0.24], seed=23)
    for i, s in enumerate((-1, 1)):
        if i >= len(hands):
            break
        sh, el, wr, pw, ang = hands[i]
        limb(ink, t, [(s * sh[0], sh[1]), (s * el[0], el[1]), (s * wr[0], wr[1])], [0.19, 0.145, 0.095],
             inner=p.belly, inner_side=s, open_root=0.28)
        a = ang if s < 0 else math.pi - ang
        a = math.pi - a if flip < 0 else a
        c = t.pt(s * pw[0], pw[1])
        paw(ink, c, 0.16, a, spread=0.5 if arms == "open" else 0.05)
        anchors["paw_l" if s < 0 else "paw_r"] = c
    hp = t.pt(head_dx, 2.12 + head_dy + breathe * 0.04)
    anchors.update(_head(ink, hp, U, face, yaw=yaw, pitch=pitch, roll=roll))
    anchors["head"] = hp
    if arms == "yawn":
        limb(ink, t, [(0.74, 1.12), (0.96, 1.24), (0.66, 1.50), (0.48, 1.60)], [0.20, 0.16, 0.115, 0.095],
             open_root=0.22)
        paw(ink, t.pt(0.40, 1.67), 0.19, math.pi + 0.62 if flip > 0 else -0.62, spread=0.15)
    return anchors


# ====================================================================== curled
def curled(ink, ox, oy, face=None, breathe=0.0, tail_lift=0.0, head_up=0.0, flip=1):
    face = face or Face(open=0.0, shut="sleep", mouth="none", ear_flat=0.18)
    p = ink.pal
    U = ink.U
    t = T(ox, oy, U, flip=flip, sy=1.0 + 0.035 * breathe)
    body = [(-1.28, 0.56), (-1.12, 1.18), (-0.52, 1.60), (0.36, 1.74), (1.16, 1.44), (1.55, 0.82),
            (1.40, 0.28), (0.55, 0.02), (-0.50, 0.0), (-1.10, 0.13)]
    ol = smooth_closed(body, t)
    ol = tufted(ink, ol, [((0.36, 1.74), 0.12, 0.28, 0.6), ((0.75, 1.66), 0.10, 0.24, 0.7),
                          ((1.16, 1.44), 0.14, 0.28, 0.8), ((1.52, 0.9), 0.10, 0.22, 0.8),
                          ((-0.2, 1.68), 0.08, 0.2, 0.5)], t, jit=0.2)
    part(ink, ol, p.fur, p.fur_sh, shade_amt=0.30)
    # haunch, back fur and the soft folded skin along the flank
    fur_locks(ink, t, [[(0.42, 1.20), (1.02, 1.02), (1.22, 0.56), (0.86, 0.22)]], color=p.line, w=0.75)
    membrane(ink, t, [(-0.30, 0.74), (0.35, 0.58), (0.92, 0.46), (1.02, 0.30), (0.45, 0.28), (-0.25, 0.42)], 3, 5,
             pleats=[[(-0.2, 0.62), (0.3, 0.46), (0.85, 0.40)]], band=False)
    fur_locks(ink, t, [[(0.55, 1.50), (0.78, 1.42), (0.98, 1.28)], [(0.2, 1.55), (0.45, 1.52), (0.62, 1.42)],
                       [(1.15, 1.12), (1.28, 0.96), (1.34, 0.76)], [(-0.05, 1.30), (0.18, 1.30), (0.36, 1.20)]],
              color=p.fur_hi, w=1.3)
    paw(ink, t.pt(0.66, 0.12), 0.23, math.pi if flip > 0 else 0.0, spread=0.1)
    hp = t.pt(-0.60, 0.84 + 0.55 * head_up + 0.015 * breathe)
    a = _head(ink, hp, U * 0.97, face, yaw=-0.20 * flip, pitch=-0.14 + 0.3 * head_up,
              roll=(0.24 - 0.2 * head_up) * flip)
    paw(ink, t.pt(-0.18, 0.30), 0.15, 2.3 if flip > 0 else 0.85, spread=0.1)
    lift = tail_lift
    tail(ink, t, [(1.38, 0.52), (1.18, 0.12), (0.36, -0.04), (-0.46, 0.02 + 0.1 * lift),
                  (-1.10, 0.20 + 0.35 * lift), (-1.46, 0.54 + 0.55 * lift), (-1.58, 0.96 + 0.65 * lift)],
         [0.30, 0.58, 0.78, 0.86, 0.78, 0.55, 0.20], seed=22)
    a["head"] = hp
    a["centre"] = t.pt(0.0, 0.85)
    return a


# ================================================================ cape stretch
def stretch(ink, ox, oy, face=None, spread=1.0, pitch=0.22, roll=0.0, sway=0.0):
    face = face or Face(open=0.0, shut="happy", mouth="smile", ear_flat=0.25)
    p = ink.pal
    U = ink.U
    t = T(ox, oy, U)
    k = spread

    def lerp(a, b):
        return (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)

    tail(ink, t, [(0.1, 0.55), (0.9, 0.2), (1.85, 0.25), (2.55, 0.75), (2.85 + sway * 0.1, 1.40)],
         [0.3, 0.65, 0.9, 0.80, 0.26], seed=24)
    wrist = lerp((0.85, 1.40), (2.24, 2.62))
    ankle = lerp((0.80, 0.20), (1.30, 0.14))
    for s in (-1, 1):
        mem = [(0.32, 1.92), lerp((0.7, 1.75), (1.22, 2.34)), wrist, lerp((0.98, 1.2), (2.16, 2.02)),
               lerp((1.0, 0.9), (1.74, 1.42)), lerp((0.98, 0.6), (1.62, 0.76)), ankle, (0.66, 0.40), (0.32, 0.5)]
        mem = [(s * x, y) for x, y in mem]
        membrane(ink, t, mem, 2, 6, color=p.memb_under, shade=p.memb_under_sh,
                 pleats=[[(s * 0.45, 1.50), (s * (0.5 + 0.5 * k), 1.62), (s * (0.6 + 1.2 * k), 1.5 + 0.55 * k)],
                         [(s * 0.50, 1.16), (s * (0.6 + 0.45 * k), 1.12), (s * (0.7 + 0.8 * k), 0.98 + 0.1 * k)],
                         [(s * 0.52, 0.82), (s * (0.6 + 0.3 * k), 0.70), (s * (0.65 + 0.6 * k), 0.45)]])
    for s in (-1, 1):
        elbow = lerp((0.85, 1.55), (1.32, 2.24))
        limb(ink, t, [(s * 0.42, 1.70), (s * elbow[0], elbow[1]), (s * wrist[0], wrist[1])], [0.25, 0.135, 0.085],
             inner=p.belly, inner_side=-s, open_root=0.25)
        a = math.atan2(-(wrist[1] - elbow[1]), s * (wrist[0] - elbow[0]))
        paw(ink, t.pt(s * (wrist[0] + 0.06), wrist[1] + 0.04), 0.17, a, spread=0.85)
        limb(ink, t, [(s * 0.38, 0.66), (s * 0.80, 0.45), (s * ankle[0], ankle[1])], [0.28, 0.16, 0.095],
             inner=p.belly, inner_side=s, open_root=0.25)
        paw(ink, t.pt(s * (ankle[0] + 0.08), ankle[1] - 0.04), 0.18, math.pi / 2 - s * 0.7, spread=0.6)
    torso = smooth_closed([(-0.46, 1.95), (-0.68, 1.45), (-0.63, 0.82), (-0.48, 0.40), (0.0, 0.28), (0.48, 0.40),
                           (0.63, 0.82), (0.68, 1.45), (0.46, 1.95), (0.0, 2.02)], t)
    belly = smooth_closed([(-0.30, 1.98), (-0.48, 1.40), (-0.43, 0.82), (-0.20, 0.45), (0.0, 0.40), (0.20, 0.45),
                           (0.43, 0.82), (0.48, 1.40), (0.30, 1.98)], t)
    belly = tufted(ink, belly, [((-0.45, 1.1), 0.08, 0.18, -0.8), ((0.45, 1.1), 0.08, 0.18, 0.8),
                                ((0.0, 0.4), 0.08, 0.2, 0.3)], t)
    part(ink, torso, p.fur, p.fur_sh, patches=[(belly, p.belly, p.belly_sh)], shade_amt=0.18,
         line_open=(0.12, 0.88), casts=[t(ellipse_pts(0.0, 1.80, 0.66, 0.24))])
    fur_locks(ink, t, [[(-0.08, 1.42), (-0.06, 1.30), (0.0, 1.22)], [(0.08, 1.45), (0.1, 1.33), (0.16, 1.25)],
                       [(-0.1, 0.72), (0.0, 0.66), (0.1, 0.72)]], color=p.belly_sh, w=1.0)
    hp = t.pt(0.0, 2.34)
    a = _head(ink, hp, U, face, pitch=pitch, roll=roll)
    a["head"] = hp
    return a


# ================================================================== side views
GAIT = [  # near-front x, far-front x, near-hind x, far-hind x, lifts, body bob
    ((1.30, 0.00), (0.42, 0.00), (-1.00, 0.00), (-0.28, 0.00), 0.00),
    ((1.08, 0.00), (0.76, 0.26), (-0.70, 0.24), (-0.48, 0.00), 0.07),
    ((0.52, 0.00), (1.22, 0.00), (-0.36, 0.00), (-0.96, 0.00), 0.00),
    ((0.86, 0.26), (0.96, 0.00), (-0.55, 0.00), (-0.70, 0.24), 0.07),
]


def creeping(ink, ox, oy, face=None, phase=0, flip=-1, ang=0.0, crouch=0.0, wiggle=0.0, press=0.0,
             head_yaw=None, head_pitch=0.0, head_dy=0.0, head_dx=0.0, tail_up=0.0, paws=None, grip=0.0):
    """Four paws on the bark.  crouch gathers to spring, press flattens in fright,
    grip wraps the arms down around the branch."""
    face = face or Face(brow="worry", mouth="tiny")
    p = ink.pal
    U = ink.U
    t = T(ox, oy, U, ang=ang, flip=flip)
    nf, ff, nh, fh, bob = GAIT[phase % 4]
    if paws is not None:
        nf, ff, nh, fh = paws
    c = crouch
    q = press

    def warp(pts):
        out = []
        for x, y in pts:
            yy = y
            yy -= 0.22 * c * max(0.0, x + 0.2) * min(1.0, y)
            yy += c * (0.30 * max(0.0, -x - 0.2) + wiggle * 0.16 * max(0.0, -x))
            yy = yy * (1.0 - 0.22 * q) + bob * min(1.0, abs(x) + 0.3) - 0.05 * q
            xx = x + wiggle * 0.07 * max(0.0, -x)
            out.append((xx, yy))
        return out

    tu = tail_up
    tail(ink, t, warp([(-1.02, 0.90), (-1.65, 0.96 + 0.28 * tu), (-2.22, 1.30 + 0.68 * tu),
                       (-2.88, 1.46 + 1.02 * tu + 0.2 * wiggle), (-3.38, 1.26 + 1.38 * tu + 0.45 * wiggle)]),
         [0.40, 0.76, 0.96, 0.82, 0.28], seed=25)
    # far legs, a tone darker
    far = p.tinted(mul=(0.80, 0.78, 0.84))
    keep = ink.pal
    ink.pal = far
    for hip, mid, foot, lift in (((-0.60, 0.80), (-0.40, 0.50), fh[0], fh[1]),
                                 ((0.42, 0.80), (0.40, 0.45), ff[0], ff[1])):
        S = limb(ink, t, warp([hip])[0:1] + [(mid[0] * 0.5 + foot * 0.5, mid[1] + lift * 0.6 - 0.1 * q)]
                 + [(foot + 0.12, 0.16 + lift - 0.35 * grip)], [0.27, 0.16, 0.11], open_root=0.2)
        paw(ink, t.pt(foot + 0.18, 0.12 + lift - 0.35 * grip), 0.17,
            math.atan2(0.2 + grip, flip * (1.0 - grip)), spread=0.25)
    ink.pal = keep
    body = [(-1.20, 0.58), (-1.17, 1.12), (-0.78, 1.57), (-0.15, 1.58), (0.38, 1.50), (0.78, 1.34),
            (0.96, 0.88), (0.72, 0.46), (0.16, 0.28), (-0.45, 0.28), (-0.94, 0.24)]
    ol = smooth_closed(warp(body), t)
    ol = tufted(ink, ol, [(warp([(-1.17, 1.12)])[0], 0.12, 0.24, -0.8 * flip),
                          (warp([(-0.15, 1.58)])[0], 0.08, 0.22, -0.7 * flip),
                          (warp([(-0.78, 1.57)])[0], 0.09, 0.22, -0.8 * flip),
                          (warp([(0.25, 1.53)])[0], 0.06, 0.18, -0.6 * flip)], t, jit=0.2)
    belly = smooth_closed(warp([(-0.98, 0.18), (-0.45, 0.26), (0.18, 0.26), (0.72, 0.43), (1.04, 0.86),
                                (0.68, 0.76), (0.16, 0.60), (-0.45, 0.56), (-0.88, 0.46)]), t)
    part(ink, ol, p.fur, p.fur_sh, patches=[(belly, p.belly, p.belly_sh)], shade_amt=0.22)
    membrane(ink, t, warp([(0.55, 0.82), (0.22, 0.60), (-0.12, 0.68), (-0.50, 0.60), (-0.88, 0.76), (-0.86, 0.34),
                           (-0.56, 0.18), (-0.18, 0.30), (0.20, 0.18), (0.60, 0.42)]), 5, 9,
             pleats=[warp([(0.40, 0.58), (-0.1, 0.46), (-0.66, 0.50)]), warp([(-0.12, 0.68), (-0.3, 0.46), (-0.56, 0.24)]),
                     warp([(0.22, 0.60), (0.24, 0.40), (0.20, 0.22)])])
    fur_locks(ink, t, [warp([(-0.38, 0.72), (-0.34, 1.14), (-0.70, 1.34), (-1.08, 1.08)])], color=p.line, w=0.75)
    fur_locks(ink, t, [warp([(-0.60, 1.36), (-0.36, 1.40), (-0.18, 1.32)]), warp([(0.08, 1.32), (0.28, 1.33), (0.46, 1.24)]),
                       warp([(-0.98, 0.96), (-0.88, 0.80), (-0.72, 0.74)])], color=p.fur_hi, w=1.3)
    # near legs
    for hip, mid, foot, lift in (((-0.76, 0.74), (-0.44, 0.42), nh[0], nh[1]),
                                 ((0.52, 0.72), (0.42, 0.38), nf[0], nf[1])):
        hw = warp([hip])[0]
        limb(ink, t, [hw, (mid[0] * 0.55 + foot * 0.45, mid[1] + lift * 0.55 - 0.12 * q), (foot, 0.16 + lift - 0.5 * grip)],
             [0.31, 0.175, 0.115], open_root=0.24)
        paw(ink, t.pt(foot + 0.08, 0.11 + lift - 0.55 * grip), 0.19,
            math.atan2(0.18 + grip, flip * (1.0 - grip * 0.9)), spread=0.3 + 0.4 * grip)
    hx, hy = warp([(1.08, 1.34)])[0]
    hp = t.pt(hx + head_dx, hy + head_dy - 0.1 * q)
    yaw = (head_yaw if head_yaw is not None else 0.74) * flip
    a = _head(ink, hp, U, face, yaw=yaw, pitch=head_pitch, roll=ang * 0.6)
    a["head"] = hp
    return a


# ======================================================================== leap
def leaping(ink, ox, oy, face=None, flip=-1, ang=0.25, open_=0.35, stretch_=0.84, head_yaw=0.70):
    face = face or Face(style="normal", brow="firm", mouth="o", gape=0.25, ear_flat=0.55)
    p = ink.pal
    U = ink.U
    t = T(ox, oy, U, ang=ang * flip, flip=flip)
    sx = stretch_
    k = open_
    tail(ink, t, [(-1.45 * sx, 0.05), (-2.20 * sx, 0.20), (-3.00 * sx, 0.12), (-3.75 * sx, 0.30), (-4.35 * sx, 0.18)],
         [0.36, 0.72, 0.86, 0.68, 0.22], seed=26)
    far = p.tinted(mul=(0.80, 0.78, 0.84))
    keep = ink.pal
    ink.pal = far
    limb(ink, t, [(0.8 * sx, 0.1), (1.6 * sx, 0.42), (2.25 * sx, 0.42)], [0.25, 0.14, 0.09], inner=far.belly, open_root=0.2)
    paw(ink, t.pt(2.36 * sx, 0.43), 0.16, math.atan2(-0.05, flip), spread=0.6)
    limb(ink, t, [(-1.0 * sx, 0.1), (-1.6 * sx, 0.45), (-2.25 * sx, 0.35)], [0.28, 0.15, 0.09], inner=far.belly, open_root=0.2)
    paw(ink, t.pt(-2.36 * sx, 0.33), 0.17, math.atan2(0.1, -flip), spread=0.4)
    ink.pal = keep
    mem = [(1.05 * sx, -0.05), (2.15 * sx, -0.42 - 0.18 * k), (1.30 * sx, -0.55 - 0.55 * k), (0.2, -0.50 - 0.50 * k),
           (-0.95 * sx, -0.55 - 0.55 * k), (-1.95 * sx, -0.60 - 0.20 * k), (-1.20 * sx, -0.05), (0.0, 0.05)]
    membrane(ink, t, mem, 1, 5, color=p.memb, pleats=[[(0.8 * sx, -0.2), (1.2, -0.35 - 0.25 * k), (1.75 * sx, -0.45 - 0.2 * k)],
                                                      [(-0.8, -0.2), (-1.2, -0.35 - 0.25 * k), (-1.7 * sx, -0.55 - 0.2 * k)]])
    body = [(-1.62 * sx, 0.02), (-1.20, 0.50), (-0.20, 0.60), (0.85, 0.56), (1.45, 0.28), (1.28, -0.20),
            (0.25, -0.38), (-0.95, -0.34)]
    ol = smooth_closed(body, t)
    ol = tufted(ink, ol, [((-1.2, 0.5), 0.14, 0.26, -0.9 * flip), ((-0.2, 0.6), 0.10, 0.24, -0.9 * flip),
                          ((-0.8, 0.58), 0.09, 0.22, -0.9 * flip)], t, jit=0.2)
    belly = smooth_closed([(-1.2, -0.45), (-0.3, -0.5), (0.8, -0.45), (1.5, -0.05), (1.45, 0.22), (0.9, 0.0),
                           (0.1, -0.08), (-0.8, -0.06)], t)
    part(ink, ol, p.fur, p.fur_sh, patches=[(belly, p.belly, p.belly_sh)], shade_amt=0.2)
    limb(ink, t, [(0.85 * sx, -0.05), (1.55 * sx, -0.42), (2.18 * sx, -0.46 - 0.16 * k)], [0.28, 0.15, 0.095],
         inner=p.belly, inner_side=1, open_root=0.22)
    paw(ink, t.pt(2.30 * sx, -0.47 - 0.16 * k), 0.18, math.atan2(0.15, flip), spread=0.75)
    limb(ink, t, [(-1.05 * sx, 0.0), (-1.45 * sx, -0.48), (-2.0 * sx, -0.62 - 0.18 * k)], [0.32, 0.17, 0.095],
         inner=p.belly, inner_side=-1, open_root=0.22)
    paw(ink, t.pt(-2.12 * sx, -0.64 - 0.18 * k), 0.19, math.atan2(0.35, -flip), spread=0.6)
    hp = t.pt(1.78 * sx, 0.46)
    a = _head(ink, hp, U, face, yaw=head_yaw * flip, pitch=0.02, roll=ang * flip * flip * 0.8 * (1 if flip > 0 else -1))
    a["head"] = hp
    return a


# ======================================================================== ball
def tumbling(ink, ox, oy, face=None, ang=0.0, limbs=0, head_yaw=0.35, flip=1, loose=1.0):
    """Curled and flailing; `ang` turns the whole ball, `limbs` picks a limb set."""
    face = face or Face(open=0.0, shut="squeeze", mouth="o", gape=0.2, ear_flat=0.9)
    p = ink.pal
    U = ink.U
    t = T(ox, oy, U, ang=ang, flip=flip)
    LIMBS = [  # (shoulder, elbow, hand)
        [((0.55, 0.15), (1.25, 0.55), (1.65, 1.15)), ((-0.45, 0.40), (-1.10, 0.75), (-1.75, 0.55)),
         ((0.45, -0.60), (1.10, -1.05), (1.80, -1.00)), ((-0.55, -0.45), (-0.95, -1.15), (-0.80, -1.80))],
        [((0.55, 0.15), (1.40, 0.15), (1.95, -0.30)), ((-0.45, 0.40), (-0.80, 1.15), (-0.55, 1.75)),
         ((0.45, -0.60), (0.55, -1.30), (1.05, -1.80)), ((-0.55, -0.45), (-1.30, -0.60), (-1.90, -0.30))],
        [((0.55, 0.15), (0.95, 0.95), (0.80, 1.70)), ((-0.45, 0.40), (-1.25, 0.35), (-1.80, -0.15)),
         ((0.45, -0.60), (1.35, -0.55), (1.85, -0.05)), ((-0.55, -0.45), (-0.55, -1.25), (-1.10, -1.65))],
    ]
    L = LIMBS[limbs % 3]
    tail(ink, t, [(-0.55, -0.55), (-1.35 * loose, -0.55), (-1.75 * loose, 0.30), (-1.25 * loose, 1.25 * loose),
                  (-0.25, 1.80 * loose), (0.65, 1.95 * loose)],
         [0.34, 0.72, 0.90, 0.86, 0.62, 0.22], seed=27)
    for i, (a, b, c) in enumerate(L):
        limb(ink, t, [a, b, c], [0.26, 0.15, 0.09], inner=p.belly, inner_side=1 if i % 2 else -1, open_root=0.15)
        d = np.array(c) - np.array(b)
        pa = t.pt(*(np.array(c) + d / (np.linalg.norm(d) + 1e-6) * 0.08))
        q = t.pt(*c) - t.pt(*b)
        paw(ink, pa, 0.18, math.atan2(q[1], q[0]), spread=0.8)
    membrane(ink, t, [(0.5, 0.2), (1.25, 0.2), (1.15, -0.5), (0.9, -0.95), (0.35, -0.7), (-0.1, -0.2)], 1, 3,
             color=p.memb_under, shade=p.memb_under_sh)
    body = [(-0.95, 0.15), (-0.70, 0.78), (0.0, 0.92), (0.72, 0.62), (0.92, -0.05), (0.62, -0.72),
            (-0.1, -0.95), (-0.76, -0.65)]
    ol = smooth_closed(body, t)
    tufts = []
    for k in range(9):
        a = k * 2 * math.pi / 9 + 0.2
        tufts.append(((math.cos(a) * 0.93, math.sin(a) * 0.9), 0.13, 0.28, 0.8 * flip))
    ol = tufted(ink, ol, tufts, t, jit=0.3)
    belly = smooth_closed([(0.0, 0.2), (0.8, 0.35), (1.0, -0.15), (0.6, -0.75), (-0.05, -0.9), (-0.2, -0.3)], t)
    part(ink, ol, p.fur, p.fur_sh, patches=[(belly, p.belly, p.belly_sh)], shade_amt=0.24)
    hp = t.pt(0.50, 0.62)
    a = _head(ink, hp, U * 0.96, face, yaw=head_yaw * flip, roll=ang * 0.9 - 0.25 * flip)
    a["head"] = hp
    a["centre"] = np.array([ox, oy])
    return a


# ============================================================= head at a hole
def peeking(ink, ox, oy, face=None, yaw=0.0, pitch=0.0, roll=0.0, rise=1.0, paws=True, breath=0.0, wrists=None):
    """wrists: two frame points the forearms reach down to (for hands that are
    drawn separately, over a ledge)."""
    face = face or Face()
    p = ink.pal
    U = ink.U
    t = T(ox, oy, U)
    chest = smooth_closed([(-0.62, 0.2), (-0.85, -0.5), (-0.9, -1.6), (0.9, -1.6), (0.85, -0.5), (0.62, 0.2), (0, 0.35)], t)
    chest = tufted(ink, chest, [((-0.82, -0.42), 0.10, 0.22, -0.8), ((-0.87, -0.74), 0.09, 0.2, -0.8),
                                ((0.82, -0.42), 0.10, 0.22, 0.8), ((0.87, -0.74), 0.09, 0.2, 0.8)], t)
    belly = smooth_closed([(-0.36, 0.3), (-0.55, -0.5), (-0.52, -1.7), (0.52, -1.7), (0.55, -0.5), (0.36, 0.3)], t)
    belly = tufted(ink, belly, [((-0.55, -0.55), 0.09, 0.2, -0.7), ((0.55, -0.55), 0.09, 0.2, 0.7),
                                ((-0.52, -0.9), 0.07, 0.18, -0.8), ((0.52, -0.9), 0.07, 0.18, 0.8)], t)
    part(ink, chest, p.fur, p.fur_sh, patches=[(belly, p.belly, p.belly_sh)], shade_amt=0.2,
         casts=[ruff(t, 0.0, 0.05, 0.84, 0.28, teeth=13, depth=0.14)], line=True)
    fur_locks(ink, t, [[(-0.14, -0.42), (-0.12, -0.54), (-0.05, -0.62)], [(0.08, -0.40), (0.06, -0.52), (0.12, -0.62)],
                       [(-0.34, -0.5), (-0.36, -0.6), (-0.32, -0.7)], [(0.30, -0.56), (0.31, -0.66), (0.27, -0.74)]],
              color=p.belly_sh, w=1.0)
    for s in (-1, 1):
        fur_locks(ink, t, [[(s * 0.66, -0.22), (s * 0.74, -0.56), (s * 0.70, -0.96)]], color=p.line, w=0.7)
    if wrists is not None:
        for s, w in zip((-1, 1), wrists):
            wx, wy = (w[0] - ox) / U, (oy - w[1]) / U
            sh = (s * 0.80, 0.02)
            el = (s * (abs(wx) + 0.30), wy + 0.34)
            limb(ink, t, [sh, el, (wx + s * 0.02, wy + 0.02)], [0.25, 0.19, 0.105], open_root=0.3)
            fur_locks(ink, t, [[(el[0] - s * 0.04, el[1] + 0.10), (el[0] + s * 0.03, el[1] - 0.02),
                                (el[0] + s * 0.01, el[1] - 0.12)]], color=p.line, w=0.7)
    hp = t.pt(0.0, 0.78 * rise)
    a = _head(ink, hp, U, face, yaw=yaw, pitch=pitch, roll=roll)
    if paws:
        for s in (-1, 1):
            c = t.pt(s * 0.60, -0.55 + 0.02 * breath)
            limb(ink, t, [(s * 0.84, -0.20), (s * 0.82, -0.62), (s * 0.62, -0.52)], [0.22, 0.17, 0.13],
                 inner=p.belly, inner_side=s, open_root=0.2)
            paw(ink, c + np.array([0, 0.03 * U]), 0.21, math.pi / 2 - s * 0.12, spread=0.2)
    a["head"] = hp
    return a


# ====================================================================== paws over an edge
def grip_paws(ink, ox, oy, spacing=0.6, size=0.22, tilt=0.12, lift=(0.0, 0.0), cuff=True, arm=None):
    """Two little hands curled over a ledge; (ox, oy) is the middle of the edge."""
    p = ink.pal
    U = ink.U
    t = T(ox, oy, U)
    for k, s in enumerate((-1, 1)):
        c = t.pt(s * spacing, lift[k])
        if arm is not None:
            # a whole forearm laid over the ledge: shoulder, elbow out, wrist
            (sx, sy), (ex, ey) = arm
            limb(ink, t, [(s * sx, sy), (s * ex, ey), (s * (spacing + 0.015), lift[k] + 0.045)], [0.045, 0.135, 0.10],
                 open_root=0.30)
            fur_locks(ink, t, [[(s * (ex - 0.07), ey + 0.07), (s * (ex + 0.005), ey), (s * (ex - 0.03), ey - 0.08)]],
                      color=p.line, w=0.7)
        elif cuff:
            limb(ink, t, [(s * (spacing + 0.07), lift[k] + 0.42), (s * (spacing + 0.04), lift[k] + 0.20),
                          (s * spacing, lift[k] + 0.04)], [0.22, 0.16, 0.12], open_root=0.5)
        paw(ink, c + np.array([0, 0.04 * U]), size, math.pi / 2 - s * tilt, spread=0.28)
    return {}


# ================================================================ hugging bark
def hugging(ink, ox, oy, face=None, flip=1, tremble=0.0, head_yaw=0.62, head_up=0.0, tail_up=0.0):
    """Flat on the bough with all four legs wrapped round it.  (ox, oy) is the
    top of the bark under the middle of the body."""
    face = face or Face(open=0.0, shut="squeeze", mouth="wavy", ear_flat=1.2)
    p = ink.pal
    U = ink.U
    t = T(ox, oy, U, flip=flip)
    j = tremble * 0.025
    tail(ink, t, [(-1.00, 0.46), (-1.70, 0.40 + j), (-2.35, 0.50 + 0.5 * tail_up), (-3.00, 0.42 + 0.8 * tail_up - j),
                  (-3.45, 0.12 + 1.0 * tail_up)], [0.36, 0.78, 0.96, 0.80, 0.24], seed=28)
    # far limbs reaching round the other side
    far = p.tinted(mul=(0.80, 0.78, 0.84))
    keep = ink.pal
    ink.pal = far
    paw(ink, t.pt(1.62, 0.10), 0.17, 1.25 if flip > 0 else 1.9, spread=0.7)
    paw(ink, t.pt(-0.30, 0.04), 0.17, 1.35 if flip > 0 else 1.8, spread=0.6)
    ink.pal = keep
    body = [(-1.30, 0.20), (-1.22, 0.66 + j), (-0.72, 1.02 + j), (-0.05, 0.94), (0.50, 0.86 - j), (0.96, 0.66),
            (1.02, 0.24), (0.55, -0.04), (-0.20, -0.08), (-0.92, -0.04)]
    ol = smooth_closed(body, t)
    tufts = [((-1.22, 0.66), 0.13, 0.26, -0.8 * flip), ((-0.72, 1.02), 0.12, 0.26, -0.8 * flip),
             ((-0.05, 0.94), 0.10, 0.22, -0.7 * flip), ((0.50, 0.86), 0.09, 0.2, -0.6 * flip)]
    ol = tufted(ink, ol, tufts, t, jit=0.3)
    belly = smooth_closed([(-0.9, -0.2), (-0.35, 0.12), (0.35, 0.14), (0.95, 0.30), (1.12, 0.0), (0.4, -0.25)], t)
    part(ink, ol, p.fur, p.fur_sh, patches=[(belly, p.belly, p.belly_sh)], shade_amt=0.24)
    membrane(ink, t, [(0.66, 0.34), (0.20, 0.22), (-0.30, 0.30), (-0.80, 0.22), (-0.66, -0.22), (-0.22, -0.10),
                      (0.20, -0.30), (0.62, -0.12), (0.92, -0.16)], 4, 7,
             pleats=[[(0.50, 0.24), (0.28, 0.0), (0.20, -0.24)], [(-0.36, 0.24), (-0.42, 0.02), (-0.50, -0.12)],
                     [(0.05, 0.20), (-0.10, 0.04), (-0.18, -0.08)]])
    fur_locks(ink, t, [[(-0.52, 0.40), (-0.42, 0.74), (-0.76, 0.86), (-1.10, 0.62)]], color=p.line, w=0.75)
    fur_locks(ink, t, [[(-0.55, 0.88), (-0.30, 0.86), (-0.10, 0.76)], [(0.12, 0.76), (0.32, 0.76), (0.48, 0.66)]],
              color=p.fur_hi, w=1.3)
    # near legs thrown right round the bough
    limb(ink, t, [(-0.86, 0.38), (-0.52, -0.02), (-0.66, -0.52 - j)], [0.30, 0.17, 0.11], open_root=0.3)
    paw(ink, t.pt(-0.65, -0.62 - j), 0.19, math.pi / 2 + 0.15 * flip, spread=0.75)
    limb(ink, t, [(0.58, 0.44), (1.10, 0.06), (1.00, -0.48 + j)], [0.26, 0.15, 0.10], open_root=0.3)
    paw(ink, t.pt(1.00, -0.58 + j), 0.18, math.pi / 2 - 0.1 * flip, spread=0.75)
    hp = t.pt(1.06 + j, 0.74 + 0.5 * head_up - j)
    a = _head(ink, hp, U, face, yaw=head_yaw * flip, pitch=-0.10 + 0.3 * head_up, roll=-0.10 * flip + 0.02 * tremble)
    a["head"] = hp
    return a
