"""07. SH020, Meet Marmalade: the flake on his nose, the sneeze (f561) as one comic blast of snow, the load of his hat (f572-577), the shake (f588-598), quiet snow behind him."""
import numpy as np

from core import world as W
from lib import fx_make as M
from lib.fx_make import mouth

A = M.A


def bough(fx, at=(-1.24, -9.12), tall=1.30):
    """The sneeze shakes the tree: a handful of snow falls on the black cat behind him (10: CRD_06, lands f566-570). No brushing off any more: he leans forward and laughs instead, and its clouds hung over his eye until f628 (00, 10: f611)."""
    r = np.random.default_rng(21)
    g = W.ground_z(*at)
    n = 46
    a, q = r.uniform(0, 6.283, n), 0.26 * np.sqrt(r.random(n))
    x, y = at[0] + q * np.cos(a), at[1] + q * np.sin(a)
    born = 562.5 + 3.5 * r.random(n) ** 1.4
    fx._pool("clump", np.stack([x, y, g + tall + r.uniform(0.95, 1.25, n)], 1), np.stack([r.normal(0, 0.15, n), r.normal(0, 0.15, n), r.uniform(-4.6, -3.2, n)], 1), born, r.uniform(12, 20, n), 0.012 + 0.030 * r.random(n) ** 2,
             np.where(q < 0.15, g + tall, g + tall - 0.34))
    for i, f in enumerate((566.5, 568.5)):
        fx.snow_burst(f"bough{i}", f, (at[0], at[1] - 0.05, g + tall), n=90, power=1.5, radius=0.13, direction=(0, -0.2, 1), cone=1.35, life=22, size=0.008, frames=1.5, cloud=0.5, hang=0.9, floor=g)
    fx.cue(567, "bough_snow", (at[0], at[1], g + tall), 0.35)


def apply(shot, scene, objs):
    fx = M.Fx(shot, scene, objs)
    fx.states()
    fl = objs.get("PRP_snowflake")
    if fl is not None:
        fl.scale = (0.75,) * 3                                                      # 0.075 m, as at the end of SH010
        fx.flake_glow(M.FLAKE_GLOW)
    rig = objs.get("CHR_marmalade")
    p, d = (A((0, -14.95, 0.80)), A((0, -1, -0.1)))
    p0, d0 = p, A((0, -0.92, 0.40))
    head = A((0, -14.5, 1.05))
    if rig is not None:
        keep = scene.frame_current
        p0, d0 = mouth(rig, 560)
        p, d = mouth(rig, 561)
        scene.frame_set(577)
        head = A(rig.matrix_world @ rig.pose.bones["head"].tail)
        scene.frame_set(keep)
    # the sneeze. The head slams down within one frame, so the blast begins where the mouth is on f560, straight at the lens, and rides down with it. Most of it comes from the low mouth
    # as a wide cone towards us, so that it sprays out of both sides of his face; it starts at 14 m/s and stops in the air like all good sneezes
    for i, (u, n, power, cone) in enumerate(((0.20, 300, 14.0, 0.50), (0.55, 1300, 18.0, 1.05), (0.85, 1900, 18.0, 1.20), (1.0, 1300, 11.0, 1.30))):
        dr = (1 - u) * A(d0) + u * A((0, -0.95, 0.10))
        fx.snow_burst(f"sneeze{i}", 560.05 + 0.18 * i, (1 - u) * A(p0) + u * A(p) + dr * (0.08 + 0.14 * u), n=n, power=power, radius=0.06, direction=dr, cone=cone, life=20, size=0.0070, frames=0.45, cloud=0.40, hang=0.55)
    fx.snow_burst("sneeze_ground", 562, (p[0], p[1] - 0.8, W.ground_z(p[0], p[1] - 0.8) + 0.02), n=260, power=3.0, radius=0.35, direction=(0, -0.75, 0.65), cone=0.9, life=20, size=0.009, frames=4, cloud=0.35, hang=0.35)
    # the snow on the brim lets go: a trickle first, then all of it
    r = np.random.default_rng(20)
    n = 120
    q = head + np.stack([r.normal(0, 0.09, n), -0.10 + r.normal(0, 0.05, n), r.normal(0.06, 0.02, n)], 1)
    fx._pool("powder", q, r.normal(0, 0.10, (n, 3)), 569 + 7 * r.random(n) ** 0.5, 16 + 8 * r.random(n), 0.004 + 0.006 * r.random(n), W.ground_z(0, -14.5) + 0.005)
    fx.snow_burst("hat_load", 577, head + A((0, -0.17, -0.10)), n=420, power=1.5, radius=0.13, direction=(0, -0.7, 0.5), cone=1.3, life=26, size=0.009, frames=2, puffs=False,
                  keep=lambda p, v: np.abs(p[:, 0] + 0.3 * v[:, 0] - head[0]) > 0.24)       # what falls in the middle has become the cap on his face; the rest passes left and right of his eyes
    if rig is not None:
        fx.hat_snow(rig, 577)
        fx.snow_mask(rig, 577, dict(cheek_l=589, cap_l=590, nose=592, cap_r=593, cap_m=595, cheek_r=596))      # two green blinks out of a white mask, then the shake takes it piece by piece
    for f in range(588, 600, 2):                                                    # he shakes like a wet dog
        s = 1 if (f // 2) % 2 else -1
        # clouds only from the first two throws, behind him and short: his face opens on f604 and must be free
        fx.snow_burst(f"shake{f}", f, head + A((0.12 * s, 0.02, -0.06)), n=110, power=2.6, radius=0.08, direction=(s, 0.10, 0.25), cone=0.7, life=24, size=0.0065, frames=2, puffs=f in (588, 590), cloud=0.5, hang=0.55)
    bough(fx)
    fx.snow(layers=("near", "mid", "far"), amount={"near": 0.25, "mid": 0.8, "far": 1.6}, clear=0.34, candy=5.0, share=0.3, sparkle=0.5, size=1.35)          # behind him it carries the colours of the strings; the cone before his face stays free
    fx.breaths({}, skip=range(560, 600))                                            # 09 cues f530 itself; one on f486 lay as a haze over his eye; none over the coat while the snow sits on his face
    fx.chimneys(most=14)
    fx.steps(skip=range(560, 600))                                                  # his stagger after the sneeze would hang as mist in front of the coat
    fx.finish()
    if rig is not None:
        fx.share_lamps(rig, [o for o in fx.col.objects if o.name.startswith(("FX_clumps", "FX_powder"))])
    fx.cue(561, "snow_blast", tuple(p0), 1.0)
    fx.cue(569, "snow_trickle", tuple(head), 0.3, until=576)
    fx.cue(588, "snow_shake", tuple(head), 0.7, until=600)
