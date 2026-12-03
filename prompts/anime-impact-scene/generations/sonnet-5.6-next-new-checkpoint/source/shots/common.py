"""Shared scene context, palettes and effect emitters."""
import math
import numpy as np
import cv2
import skia

from engine.core import (GL, W, H, FPS, Camera, norm, lerp, clamp, smooth, ease_out, ease_in, ease_io, shake, noise1,
                         instances, one, rot_axis_angle, basis_from_y, rot_x, rot_y, rot_z)
from engine.render3d import Renderer3D, default_env, puffs, streak, sprite
from engine.sky import Sky, cloud_ring
from engine.post import Compositor
from engine import world as Wd
from engine import art2d as A

CONTACT_POSE = Wd.titan_pose('brace')


class Ctx:
    def __init__(self):
        self.gl = GL()
        self.r3d = Renderer3D(self.gl)
        Wd.register_meshes(self.r3d)
        self.sky = Sky(self.gl)
        self.comp = Compositor(self.gl)
        self.city = Wd.City()
        self.titan = Wd.Titan()
        self.clouds_a = cloud_ring(5)
        self.clouds_b = cloud_ring(21, n=12, hscale=1.15)
        self.clouds_far = cloud_ring(9, base=-0.012, n=13, hscale=0.55, haze=0.2)
        P, n = self.titan.palm_point(CONTACT_POSE, 'R')
        self.P = P                    # point of impact on the raised palm
        self.D = -norm(n)             # direction of the blow

    def scene(self, cam, skyp, batches, env, time, puff=None, dynamic=None):
        self.sky.draw(cam, self.comp.scene, skyp, time)
        self.r3d.render(cam, batches, env, puffs=puff, dynamic=dynamic, time=time)
        self.comp.over(self.r3d.out.color_attachments[0])

    def streaks(self, cam, *arrs, depth=True):
        arrs = [a for a in arrs if a is not None and len(a)]
        if arrs:
            self.r3d.streaks(cam, self.comp.scene, np.concatenate(arrs), use_depth=depth)

    def sprites(self, cam, data, hard=0.5, depth=True):
        self.r3d.sprites(cam, self.comp.scene, data, use_depth=depth, hard=hard)


# ====================================================================== palettes
def cold_env(**kw):
    return default_env(**kw)


def cold_sky(ctx, **kw):
    d = dict(cumulus=ctx.clouds_a, uMoonR=0.04, uMoonDir=(-0.55, 0.42, -1.0), uStars=0.7)
    d.update(kw)
    return d


def hot_env(**kw):
    d = dict(uLightDir=tuple(norm([-0.25, 0.55, 0.75])), uLightCol=(1.38, 0.86, 0.52), uMidCol=(0.86, 0.36, 0.34),
             uShadowCol=(0.3, 0.075, 0.18), uRimCol=(1.35, 0.72, 0.22), uRimDir=tuple(norm([0.7, 0.6, -0.4])),
             uRim2Col=(0.55, 0.05, 0.22), uRim2Dir=tuple(norm([-0.8, -0.2, -0.3])), uBounce=(0.9, 0.25, 0.08),
             uFogCol=(0.9, 0.34, 0.17), uFogColHi=(0.36, 0.06, 0.17), uWinLit=0.0, uGroundCol=(0.17, 0.06, 0.09),
             uMagmaCol=(1.0, 0.3, 0.04), uMagmaHot=(1.0, 0.85, 0.35), uEnergyCol=(1.0, 0.75, 0.25),
             ink=(0.05, 0.005, 0.03))
    d.update(kw)
    return default_env(**d)


def hot_sky(ctx, **kw):
    d = dict(cumulus=ctx.clouds_b, uZenith=(0.11, 0.015, 0.12), uMid=(0.52, 0.05, 0.16), uHorizon=(1.0, 0.45, 0.13),
             uBelow=(0.25, 0.04, 0.08), uCloudShadow=(0.27, 0.03, 0.16), uCloudMid=(0.7, 0.14, 0.23),
             uCloudLight=(1.0, 0.48, 0.22), uCloudRim=(1.0, 0.9, 0.58), uMountCol=(0.2, 0.02, 0.1), uRingCol=(1.0, 0.82, 0.45),
             uStars=0.0)
    d.update(kw)
    return d


def dawn_env(**kw):
    d = dict(uLightDir=tuple(norm([-0.4, 0.34, -0.72])), uLightCol=(1.15, 0.85, 0.62), uMidCol=(0.6, 0.48, 0.62),
             uShadowCol=(0.25, 0.24, 0.45), uRimCol=(1.35, 0.95, 0.6), uRimDir=tuple(norm([-0.5, 0.45, -0.7])),
             uRim2Col=(0.1, 0.2, 0.4), uRim2Dir=(1.0, 0.0, 0.2), uBounce=(0.4, 0.3, 0.3), uFogCol=(0.97, 0.76, 0.62),
             uFogColHi=(0.55, 0.66, 0.84), uFogDensity=0.0007, uFogStart=80.0, uFogHeight=150.0, uWinLit=0.0,
             uGroundCol=(0.2, 0.17, 0.2), uMagma=0.25, uEnergyCol=(0.45, 0.95, 1.0), ink=(0.05, 0.03, 0.08))
    d.update(kw)
    return default_env(**d)


def dawn_sky(ctx, **kw):
    d = dict(cumulus=ctx.clouds_far, uZenith=(0.11, 0.23, 0.53), uMid=(0.34, 0.55, 0.81), uHorizon=(0.98, 0.76, 0.55),
             uBelow=(0.55, 0.44, 0.45), uCloudShadow=(0.46, 0.46, 0.68), uCloudMid=(0.76, 0.69, 0.82),
             uCloudLight=(0.98, 0.84, 0.8), uCloudRim=(1.0, 0.94, 0.76), uMountCol=(0.28, 0.34, 0.52),
             uRingCol=(1.0, 0.93, 0.8), uStars=0.0, uCirrus=0.75)
    d.update(kw)
    return d


FIRE_YOUNG = ((0.88, 0.2, 0.06), (1.0, 0.56, 0.1), (1.0, 0.93, 0.62))
FIRE_MID = ((0.36, 0.045, 0.1), (0.8, 0.17, 0.08), (1.0, 0.6, 0.18))
SMOKE = ((0.13, 0.03, 0.11), (0.33, 0.08, 0.14), (0.74, 0.26, 0.17))
DUSTC = ((0.2, 0.07, 0.13), (0.45, 0.17, 0.16), (0.82, 0.43, 0.24))


# ====================================================================== emitters
def rnd(seed, n, k=1):
    return np.random.default_rng(seed).random((n, k)) if k > 1 else np.random.default_rng(seed).random(n)


def unit(seed, n):
    v = np.random.default_rng(seed).normal(size=(n, 3))
    return norm(v)


def perp_frame(axis):
    a = norm(axis)
    h = np.array([0.0, 0, 1.0]) if abs(a[2]) < 0.9 else np.array([1.0, 0, 0])
    u = norm(np.cross(a, h))
    v = np.cross(a, u)
    return u, v


def puff_set(pos, radius, ramp, seed, glow=0.0, oid=1000, dissolve=0.0):
    return puffs(np.asarray(pos), radius, np.asarray(ramp[0]), np.asarray(ramp[1]), np.asarray(ramp[2]),
                 seed, glow, oid, dissolve)


def glow(pos, radius, color, alpha):
    """soft radial light billboard."""
    p = np.atleast_2d(np.asarray(pos, float))
    return streak(p, p, np.broadcast_to(radius, len(p)), color, alpha, soft=1.0)


def line3(a, b, width, color, alpha, soft=0.0):
    a = np.atleast_2d(np.asarray(a, float))
    b = np.atleast_2d(np.asarray(b, float))
    return streak(a, b, np.broadcast_to(width, len(a)), color, alpha, soft)


def ring3(center, axis, radius, width, color, alpha, n=140, wobble=0.0, seed=0):
    u, v = perp_frame(axis)
    a = np.linspace(0, 2 * math.pi, n + 1)
    r = radius * (1.0 + wobble * (np.random.default_rng(seed).random(n + 1) - 0.5))
    r[-1] = r[0]
    pts = np.asarray(center) + np.outer(np.cos(a) * r, u) + np.outer(np.sin(a) * r, v)
    return streak(pts[:-1], pts[1:], width, color, alpha, -1.0)


def radial_sparks(center, t, count, speed, length, width, color, alpha, seed=0, axis=None, flat=0.0, r0=0.0, drag=1.2, gravity=0.0):
    d = unit(seed, count)
    if axis is not None:
        ax = norm(axis)
        d = norm(d - ax * (d @ ax)[:, None] * flat)
    s = speed * (0.25 + 0.95 * rnd(seed + 1, count))
    dist = r0 + s * (1 - np.exp(-drag * t)) / drag
    head = np.asarray(center) + d * dist[:, None]
    head[:, 1] -= gravity * t * t
    tail = head - d * (length * (0.3 + rnd(seed + 2, count)))[:, None]
    return streak(head, tail, width * (0.4 + rnd(seed + 3, count)), color, alpha, 0.0)


def debris(batches, center, t, count, speed, size, color, seed=0, gravity=14.0, axis=None, flat=0.0, r0=2.0, drag=0.9,
           up=0.0, oid=700, glowc=(0, 0, 0)):
    """closed-form flying rock chunks."""
    if t < 0:
        return
    d = unit(seed, count)
    if axis is not None:
        ax = norm(axis)
        d = norm(d - ax * (d @ ax)[:, None] * flat)
    rr = rnd(seed + 5, count, 4)
    s = speed * (0.2 + rr[:, 0])
    dist = r0 * (0.3 + rr[:, 1]) + s * (1 - math.exp(-drag * t)) / drag
    pos = np.asarray(center) + d * dist[:, None]
    pos[:, 1] += up * rr[:, 2] * t - gravity * t * t
    sz = size * (0.18 + rr[:, 3] ** 3 * 1.6)
    R = rot_axis_angle(unit(seed + 9, count), rr[:, 1] * 6.28 + t * (rr[:, 2] - 0.5) * 9)
    data = instances(R, pos, np.stack([sz, sz * 0.6, sz * 0.85], 1), color, glowc, 1, oid, 0.0, 0.0)
    data[:, 19] = oid + np.arange(count) % 90
    data[:, 20] = rr[:, 0]
    Wd.rock_batches(batches, data, np.arange(count))


def hero_figure(ctx, pose, t, pos, R, scale, wind_world=(0, 1, 0), wind_amp=1.0, glow_amt=0.0, glow_col=(0.3, 0.8, 1.0),
                gauntlet_glow=1.0, scarf=2.1, dynamic=None, tint=1.0):
    dyn = [] if dynamic is None else dynamic
    wl = R.T @ norm(wind_world)
    parts = Wd.hero_meshes(Wd.hero_pose(pose) if isinstance(pose, str) else pose, t, wind=wl, wind_amp=wind_amp,
                           scarf_len=scarf, gauntlet_glow=gauntlet_glow)
    Wd.add_hero(dyn, parts, pos, R=R, scale=scale, glow=glow_amt, glow_col=glow_col, tint=tint)
    return dyn


FIST_LOCAL = np.array([0.15, 1.31, 0.1])


def strike_placement(ctx, tip, scale, axis=None, facing=(0.3, 0.0, 0.95)):
    """position/rotation for the diving hero so that the gauntlet knuckles sit at `tip`."""
    R = Wd.aim_y(ctx.D if axis is None else axis, facing=facing)
    pos = np.asarray(tip) - R @ (FIST_LOCAL * scale)
    return pos, R


# the blow lands on a slant so the body reads as a diagonal across the frame
TILT_AZ, FACE_AZ, TILT = 0.9, 0.55, 0.78
FACE = (math.sin(FACE_AZ), 0.0, math.cos(FACE_AZ))


def strike_axis(ctx):
    right = np.array([math.cos(TILT_AZ), 0.0, -math.sin(TILT_AZ)])
    return norm(ctx.D + right * TILT)


def orbit(c, az, el, r):
    """point at azimuth/elevation/radius around c."""
    return np.asarray(c) + np.array([math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)]) * r


def frame_t(t, rate=12):
    """hold effects animation on twos."""
    return math.floor(t * rate) / rate
