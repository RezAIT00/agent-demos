"""08. SH140, The Rooftop. Two small backs on a ridge under the whole golden tree with the star over it (35 mm: with 65 the star would be outside the picture), then one very slow
arc round the west side while the lens grows to 65 mm: tree soft, tree sharp (f2716-2750), then their faces. In front of them from f2880, still creeping in for the slow blink, from below their faces, so that open sky stands behind them and not the gables of Main Street."""
import math

import numpy as np

from lib import dp, stage

F0, F1 = 2689, 2976


def seats():
    m, p, yaw = stage.ridge()
    return np.array(m), np.array(p), np.array([math.sin(yaw), -math.cos(yaw), 0.0])


def move():
    m, p, to_tree = seats()
    west = np.array([-to_tree[1], to_tree[0], 0.0])
    mid = (m + p) / 2
    a = np.radians(dp.curve([(2689, 157), (2715, 154), (2750, 138), (2790, 104), (2830, 70), (2872, 47), (2910, 39), (2976, 33)], F0, F1, 13)[:, 0])      # 180 = behind them, 90 = west, 0 = tree
    r = dp.curve([(2689, 7.9), (2720, 7.6), (2760, 6.4), (2810, 5.3), (2870, 4.7), (2976, 4.05)], F0, F1, 13)[:, 0]
    z = dp.curve([(2689, -1.35), (2720, -1.25), (2756, 0.2), (2784, 0.95), (2812, 0.95), (2850, 0.05), (2884, -0.50), (2976, -0.60)], F0, F1, 13)[:, 0]
    pos = mid + to_tree * (np.cos(a) * r)[:, None] + west * (np.sin(a) * r)[:, None] + np.array([0, 0, 1.0]) * z[:, None]
    f = np.arange(F0, F1 + 1)
    up = dp.curve([(2689, 1.25), (2724, 1.25), (2758, 0.85), (2800, 0.62), (2880, 0.66), (2976, 0.66)], F0, F1, 12)[:, 0]
    aim = mid + np.array([0, 0, 1.0]) * up[:, None]
    # until f2750 the tree stands on the left and they on the right, against the sky: in front of the tree an orange cat is one more bulb
    aim = aim + (west * 1.25 + to_tree * 0.55) * (1 - dp.ramp(f, 2730, 2792))[:, None]
    lens = dp.curve([(2689, 32), (2724, 33), (2800, 60), (2850, 65), (2976, 65)], F0, F1, 12)[:, 0]
    mv = dp.Move(F0, F1, pos, aim, lens=lens, fstop=[(2689, 4), (2760, 4), (2830, 3.2), (2976, 2.8)], breathe=0.004, seed=14)
    near = ((mid + (0, 0, 0.55) - mv.pos) * mv.fwd).sum(1)
    tree = np.maximum(((np.array((0, 0, 14.0)) - mv.pos) * mv.fwd).sum(1), 6.0)
    k = dp.ramp(f, 2704, 2722) * (1 - dp.ramp(f, 2744, 2764))
    mv.focus = np.exp(np.log(near) * (1 - k) + np.log(tree) * k)
    return mv


def apply(shot, scene, objs):
    from lib import dp_shutter
    dp.apply(shot, scene, move())
    dp_shutter.key(scene, move())                                  # as long as the background smears 12 pixels: he and the houses stay readable in the pan
