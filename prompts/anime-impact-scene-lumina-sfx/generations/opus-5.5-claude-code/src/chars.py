"""Pose library, cloth attachment + cached simulation, helpers to place characters in the world."""
import math
import functools
import numpy as np
from core import *
import rig
from rig import P, REN, VAEL, pose_mix, keyed

YAW_REN = math.pi / 2     # faces +X
YAW_VAEL = -math.pi / 2   # faces -X


def to_local(pose, ch, world_pt):
    Rr = euler(pose['rpitch'], pose['yaw'], pose['rroll'])
    return tuple((Rr.T @ (np.asarray(world_pt, float) - np.asarray(pose['root'], float))) / ch['scale'])


def with_root(pose, root, yaw=None, **kw):
    d = dict(pose)
    d['root'] = tuple(root)
    if yaw is not None:
        d['yaw'] = yaw
    d.update(kw)
    return d


# ------------------------------------------------------------------ key poses (local space)
IDLE = P(hip=(0, 0.96, 0), pel=(0.03, 0.2, 0.02), spine=(0.06, -0.15, -0.02), neck=(-0.04, -0.06, 0.02),
         hr=(0.27, 0.97, -0.02), hl=(-0.25, 0.98, 0.05), fr=(0.15, 0.075, -0.12), fl=(-0.12, 0.075, 0.16),
         tr=(0.3, -0.3, 1), tl=(-0.1, -0.3, 1), kr=(0.2, 0, 1), kl=(-0.1, 0, 1))

STANCE = P(hip=(0, 0.8, -0.04), pel=(0.16, 0.5, 0.0), spine=(0.26, -0.5, 0.02), neck=(-0.22, -0.1, 0),
           hl=(-0.02, 1.25, 0.48), hr=(0.24, 1.06, -0.12), el=(-0.6, -0.4, -0.3), er=(0.8, -0.3, -0.6),
           fl=(-0.13, 0.075, 0.5), fr=(0.24, 0.075, -0.52), tl=(0.15, -0.3, 1), tr=(0.6, -0.3, 0.8),
           kl=(-0.3, 0, 1), kr=(0.4, 0, 1), brow=1.0)

CROUCH = P(hip=(0, 0.62, -0.1), pel=(0.4, 0.4, 0.0), spine=(0.45, -0.4, 0.0), neck=(-0.55, -0.05, 0),
           hl=(-0.05, 0.95, 0.55), hr=(0.26, 0.85, -0.3), el=(-0.6, -0.4, -0.3), er=(0.8, -0.3, -0.6),
           fl=(-0.14, 0.075, 0.55), fr=(0.22, 0.075, -0.55), tl=(0.15, -0.3, 1), tr=(0.6, -0.3, 0.8),
           kl=(-0.3, 0, 1), kr=(0.4, 0, 1), brow=1.0, glow=1.0)

DASH_A = P(hip=(0, 0.78, 0), pel=(0.5, 0.25, 0), spine=(0.28, -0.3, 0), neck=(-0.7, -0.05, 0),
           hr=(0.3, 0.92, -0.45), er=(0.6, 0.2, -1), hl=(-0.18, 1.0, 0.45), el=(-0.6, -0.4, -0.2),
           fl=(-0.1, 0.45, 0.45), kl=(0, 0.3, 1), tl=(0, -0.8, 0.6),
           fr=(0.1, 0.55, -0.85), kr=(0, -0.3, 1), tr=(0, -0.2, -1), brow=1.0, glow=1.0, mouth=0.25)
DASH_B = P(hip=(0, 0.8, 0), pel=(0.48, 0.15, 0), spine=(0.26, -0.25, 0), neck=(-0.68, -0.03, 0),
           hr=(0.3, 0.95, -0.5), er=(0.6, 0.2, -1), hl=(-0.2, 1.05, 0.4), el=(-0.6, -0.4, -0.2),
           fl=(-0.08, 0.3, 0.2), kl=(0, 0.2, 1), tl=(0, -0.6, 0.8),
           fr=(0.1, 0.7, -0.7), kr=(0, -0.1, 1), tr=(0, -0.4, -1), brow=1.0, glow=1.0, mouth=0.25)

# airborne windup: fist cocked far back, other arm reaching
AIR_WIND = P(hip=(0, 1.1, 0), pel=(0.35, 0.65, 0.0), spine=(0.25, -0.75, 0.05), neck=(-0.55, 0.1, 0),
             hr=(0.42, 1.25, -0.55), er=(0.5, 0.6, -1), hl=(-0.15, 1.35, 0.55), el=(-0.6, -0.3, 0.0),
             fl=(-0.15, 0.55, 0.45), kl=(0, 0.4, 1), tl=(0.1, -0.7, 0.7),
             fr=(0.15, 0.6, -0.6), kr=(0.2, -0.4, 1), tr=(0, -0.5, -1), brow=1.0, glow=1.0, mouth=0.5)

# punch extended (right), weight forward
PUNCH = P(hip=(0, 0.86, 0.12), pel=(0.25, -0.55, 0.0), spine=(0.22, -0.45, 0.0), neck=(-0.3, 0.35, 0),
          hr=(0.02, 1.42, 0.82), er=(0.4, -0.6, -0.2), hl=(-0.26, 1.1, -0.15), el=(-0.7, -0.4, -0.4),
          fl=(-0.14, 0.075, 0.62), fr=(0.25, 0.075, -0.65), tl=(0.0, -0.3, 1), tr=(0.6, -0.3, 0.8),
          kl=(-0.2, 0, 1), kr=(0.3, 0, 1), brow=1.0, glow=1.0, mouth=0.6)

# vael blown back
BLOWN = P(hip=(0, 1.0, 0), pel=(-0.6, 0.0, 0.1), spine=(-0.55, 0.2, 0.1), neck=(-0.5, 0.2, 0.2),
          hr=(0.55, 1.5, -0.2), er=(0.5, -0.4, -1), hl=(-0.6, 1.4, -0.05), el=(-0.5, -0.4, -1),
          fl=(-0.15, 0.4, 0.55), kl=(0, 0.3, 1), tl=(0, -0.3, 1), fr=(0.15, 0.25, 0.6), kr=(0, 0.3, 1), tr=(0, -0.2, 1),
          eyes=1.15, mouth=0.4)


def mirror_pose(p):
    """swap left/right (for Vael leading with opposite side if wanted)"""
    q = dict(p)
    for a, b in (('hr', 'hl'), ('er', 'el'), ('fr', 'fl'), ('kr', 'kl'), ('tr', 'tl')):
        q[a] = (-p[b][0], p[b][1], p[b][2])
        q[b] = (-p[a][0], p[a][1], p[a][2])
    for k in ('pel', 'spine', 'neck'):
        q[k] = (p[k][0], -p[k][1], -p[k][2])
    return q


# ------------------------------------------------------------------ cloth rigs
def cloth_roots(ch, J):
    """name -> (rootA, rootB) world"""
    s = J['s']
    Rc, Rh, Rp = J['Rc'], J['Rh'], J['Rp']
    out = {}
    if ch['name'] == 'ren':
        nk = J['neck'] + Rc @ np.array([0, 0.0, -0.07]) * s
        out['scarf1'] = (nk + Rc @ np.array([-0.06, 0.0, 0]) * s, nk + Rc @ np.array([0.03, 0.0, 0]) * s)
        out['scarf2'] = (nk + Rc @ np.array([0.0, -0.03, 0]) * s, nk + Rc @ np.array([0.08, -0.04, 0]) * s)
    else:
        w = J['abd'] + Rp @ np.array([0, -0.05, 0]) * s
        out['tail1'] = (w + Rp @ np.array([-0.15, 0, -0.02]) * s, w + Rp @ np.array([-0.02, 0, -0.11]) * s)
        out['tail2'] = (w + Rp @ np.array([0.02, 0, -0.11]) * s, w + Rp @ np.array([0.15, 0, -0.02]) * s)
        out['tail3'] = (w + Rp @ np.array([-0.15, 0, 0.05]) * s, w + Rp @ np.array([-0.14, 0, -0.04]) * s)
        out['tail4'] = (w + Rp @ np.array([0.14, 0, -0.04]) * s, w + Rp @ np.array([0.15, 0, 0.05]) * s)
        hb = J['head'] + Rh @ np.array([0, 0.06, -0.1]) * s
        out['pony'] = (hb + Rh @ np.array([-0.035, 0, 0]) * s, hb + Rh @ np.array([0.035, 0, 0]) * s)
    return out


CLOTH_SPEC = {
    'scarf1': dict(n=13, seg=0.095, w=0.17), 'scarf2': dict(n=10, seg=0.09, w=0.15),
    'tail1': dict(n=8, seg=0.08, w=0.2), 'tail2': dict(n=8, seg=0.08, w=0.2),
    'tail3': dict(n=7, seg=0.08, w=0.15), 'tail4': dict(n=7, seg=0.08, w=0.15),
    'pony': dict(n=11, seg=0.075, w=0.12),
}


def simulate(ch, pose_fn, t0, t1, wind_fn, fps=24, sub=6, pre=1.0):
    """run cloth from t0-pre .. t1; return dict frame_index -> {name: state}"""
    out = {}
    dt = 1.0 / (fps * sub)
    t = t0 - pre
    J = rig.solve(ch, pose_fn(t0))
    roots = cloth_roots(ch, J)
    sims = {}
    for k, (a, b) in roots.items():
        sp = CLOTH_SPEC[k]
        w = np.asarray(wind_fn(t0), float)
        dn = norm(w + np.array([0, -6.0, 0])) if np.linalg.norm(w) > 0.1 else np.array([0, -1.0, 0])
        sims[k] = rig.Ribbon(sp['n'], sp['seg'], sp['w'], a, b, down=dn)
    nsteps = int(round((t1 - t + 1e-9) / dt))
    f_start = int(round(t0 * fps))
    for i in range(nsteps + 1):
        tt = t + i * dt
        pose = pose_fn(max(tt, t0))
        J = rig.solve(ch, pose)
        roots = cloth_roots(ch, J)
        w = np.asarray(wind_fn(tt), float)
        s_ = J['s']
        caps = [(J['hip'], J['neck'], 0.16 * s_), (J['hpl'], J['knl'], 0.1 * s_), (J['hpr'], J['knr'], 0.1 * s_)]
        for k, sim in sims.items():
            a, b = roots[k]
            sim.step(dt, a, b, w, tt, turb=1.0, seed=sum(map(ord, k)) % 97, caps=caps if not k.startswith('pony') else caps[:1])
        if tt >= t0 - 1e-9 and (i % sub == 0):
            fi = int(round(tt * fps))
            out[fi] = {k: s.state() for k, s in sims.items()}
    return out


_SIM_CACHE = {}


def cloth_at(key, ch, pose_fn, t0, t1, wind_fn, t):
    if key not in _SIM_CACHE:
        _SIM_CACHE[key] = simulate(ch, pose_fn, t0, t1, wind_fn)
    d = _SIM_CACHE[key]
    fi = int(round(t * 24))
    if fi in d:
        return d[fi]
    ks = sorted(d)
    return d[min(ks, key=lambda k: abs(k - fi))]


def char_items(ch, pose, ctx, cloth=None, wind=(0, 0, 0), t=0.0):
    J = rig.solve(ch, pose)
    return rig.build(ch, J, pose, ctx, cloth=cloth, wind=wind, t=t), J


def joints(ch, pose):
    return rig.solve(ch, pose)
