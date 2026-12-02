"""Shared scene assembly: environment layer, character layer, lights, grades, timeline."""
import math
import numpy as np
import skia
import cv2
from core import *
import env
import rig
import fx
import chars
from chars import *

WORLD = env.World()

# ------------------------------------------------------------------ timeline (24 fps)
TIMELINE = [
    ('s01_vista', 84), ('s02_ots', 48), ('s03_vael', 36), ('s04_eye', 30), ('s05_power', 48),
    ('s06_launch', 18), ('s07a_dash', 24), ('s07b_vael', 20), ('s08_windup', 28), ('s09_contact', 6),
    ('s10_frames', 16), ('s11_wave', 72), ('s12_fists', 36), ('s13_orbit', 72), ('s14_faces', 30),
    ('s15_break', 24), ('s16_frames2', 12), ('s17_pillar', 72), ('s18_blown', 40), ('s19_stand', 48),
    ('s20_crane', 64), ('s21_black', 12),
]
STARTS = {}
_f = 0
for _n, _d in TIMELINE:
    STARTS[_n] = (_f, _d)
    _f += _d
TOTAL = _f


def shot_at(f):
    for n, d in TIMELINE:
        f0, _ = STARTS[n]
        if f0 <= f < f0 + d:
            return n, f - f0, d
    return TIMELINE[-1][0], 0, 1


# ------------------------------------------------------------------ palettes / grades
CRIMSON = [(0.0, '#050003'), (0.12, '#22020c'), (0.32, '#6d0618'), (0.55, '#d4203a'), (0.75, '#ff7a5a'), (0.9, '#ffd2b0'), (1.0, '#ffffff')]
VIOLET_GOLD = [(0.0, '#05040c'), (0.15, '#1a1236'), (0.35, '#4b2a6e'), (0.55, '#a8487a'), (0.72, '#f08a5a'), (0.88, '#ffd58a'), (1.0, '#fffaf0')]
NEG_RED = [(0.0, '#ffffff'), (0.35, '#ffd0c8'), (0.6, '#e0283c'), (1.0, '#0a0004')]

PAL_DUSK = dict(env.PAL)
PAL_AFTER = dict(env.PAL, zenith='#0d0b2a', high='#2a2160', mid='#6a3a86', low='#e2766a', hor='#ffc98a', sun='#fff2d0',
                 c_sh='#3e3470', c_lit='#d98a8a', c_hi='#ffd0a8', c_haze='#b77a8e', ocean='#2a2458')


def graded(img, stops, amt=1.0, gamma=1.0):
    g = grade_map(np.clip(img, 0, 1) ** gamma if gamma != 1.0 else img, stops)
    if amt >= 1:
        return g
    return img * (1 - amt) + g * amt


# ------------------------------------------------------------------ lights
def sun_light(rim=1.0, fill=0.35, warm=(1.0, 0.78, 0.5), shadow_mul=(0.9, 0.88, 1.05), points=(), key=None, line_mul=1.0, base_mul=(1, 1, 1)):
    sun = env.SUN
    k = norm(np.array([sun[0], 0.35, sun[2]])) if key is None else norm(key)
    rims = [(norm(np.array([sun[0], 0.25, sun[2]])), warm, 1.6, 0.9 * rim)] if rim > 0 else []
    return rig.Light(key=k, rims=rims, shadow_mul=shadow_mul, points=list(points), line_mul=line_mul, base_mul=base_mul)


# ------------------------------------------------------------------ layers
def env_layer(cam, t, P=None, clouds_kw=None, world=True, peaks=True, skycl=True, extra=None, sun_boost=1.0, floor=True,
              ocean=False, sky_img=None, world_lw=1.0):
    img = env.sky(cam, P, sun_boost=sun_boost) if sky_img is None else sky_img
    L = from_float(img)
    c = L.c
    if skycl:
        env.sky_clouds(c, cam, P, t=t)
    if peaks:
        env.peaks(c, cam, P)
    if ocean:
        env.ocean(c, cam, P)
    if floor:
        kw = clouds_kw or {}
        env.cloud_floor(c, cam, P, hole_r=kw.get('hole_r', 0.0))
    kw = dict(clouds_kw or {})
    kw.pop('hole_r', None)
    items = env.cloud_items(cam, P, t=t, **kw)
    if world:
        items += WORLD.items(cam, P, lw=world_lw)
    if extra:
        items += extra
    for d, fn in sorted(items, key=lambda q: -q[0]):
        fn(c)
    return L


def char_layer(cam, light, entries, t, extra=None, w=W, h=H):
    """entries: list of (ch, pose, cloth, wind). returns (Layer, joints list)"""
    L = Layer(w, h)
    ctx = rig.Ctx(cam, light)
    items = []
    Js = []
    for ch, pose, cloth, wind in entries:
        it, J = chars.char_items(ch, pose, ctx, cloth=cloth, wind=wind, t=t)
        items += it
        Js.append(J)
    if extra:
        items += extra
    rig.render_items(L.c, items)
    return L, Js


def comp(base_rgb, *layers):
    img = base_rgb
    for l in layers:
        if l is None:
            continue
        img = over(img, l.f() if isinstance(l, Layer) else l)
    return img


def proj2(cam, p):
    q = cam.proj(np.asarray(p, float))
    return q[0], q[1], q[2]


def sun_px(cam):
    return cam.proj(cam.pos + env.SUN * 1e5)


# ------------------------------------------------------------------ standard post
def finish(img, f, cam=None, rays=0.0, glow_amt=0.45, glow_th=0.9, chroma_amt=0.0015, vig=0.3, grain_amt=0.022, sat=1.0):
    if rays > 0 and cam is not None:
        sp = sun_px(cam)
        if cam.to_cam(cam.pos + env.SUN)[2] > 0:
            img = fx.god_rays(img, (sp[0], sp[1]), strength=rays * 0.6, thresh=0.93)
    if glow_amt > 0:
        img = glow(img, glow_th, glow_amt)
    if sat != 1.0:
        img = saturate(img, sat)
    if chroma_amt > 0:
        img = chroma(img, chroma_amt)
    if vig > 0:
        img = vignette(img, vig)
    img = soft_clip(img)
    if grain_amt > 0:
        img = grain(img, f, grain_amt)
    return img


def shake_off(t, amp, freq=18.0, seed=0):
    return (fbm1(t * freq, seed) * amp, fbm1(t * freq, seed + 7) * amp, fbm1(t * freq * 0.7, seed + 13) * amp * 0.08)


def placeholder(name, u):
    L = Layer()
    L.c.clear(C((0.1, 0.1, 0.12)))
    font = skia.Font(None, 64)
    L.c.drawString(f'{name}  {u:.2f}', 80, 540, font, fillp((1, 1, 1)))
    return L.f()[..., :3]
