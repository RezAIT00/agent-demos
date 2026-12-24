"""08. SH070, The Last Flame. 85 mm, close. Marmalade right of the middle with an empty place beside him; the lens drifts to that place, and there is Pip (f1345-1392);
back to him as he looks down at the flame and up at the star. Far enough for the ears on f1409, then in, to end on his eyes.
We look south, so his right side (lantern, Pip, +X) is on the LEFT of the picture."""
import numpy as np

from lib import dp, hero_path as hp


def move():
    pos = [(1297, (-0.30, -10.55, 0.93)), (1332, (-0.28, -10.72, 0.92)), (1350, (0.00, -11.30, 0.66)), (1366, (0.10, -11.72, 0.52)), (1386, (0.10, -11.90, 0.50)), (1394, (0.04, -11.70, 0.62)), (1404, (-0.12, -11.05, 0.86)), (1416, (-0.16, -10.95, 0.92)),
           (1440, (-0.12, -12.05, 0.95))]
    aim = [(1297, (0.10, -14.5, 0.945)), (1330, (0.13, -14.5, 0.965)), (1348, (0.60, -14.45, 0.43)), (1364, (0.67, -14.42, 0.35)), (1387, (0.66, -14.42, 0.345)), (1402, (0.12, -14.48, 0.93)), (1416, (0.04, -14.5, 0.985)), (1440, (0.015, -14.4, 0.945))]
    m = dp.Move(1297, 1440, pos, aim, lens=85, fstop=2.8, focus=[(1297, 3.72), (1330, 3.55), (1350, 2.95), (1364, 2.60), (1388, 2.44), (1402, 3.05), (1416, 3.32), (1440, 2.12)], smooth=6, how="mono", breathe=0.003, seed=7)
    # on Pip f1350-1390 by the keys above, otherwise on Marmalade's eyes, wherever 09 has them
    F = np.arange(1297, 1441)
    k = dp.ramp(F, 1338, 1350) - dp.ramp(F, 1390, 1402)
    m.focus = ((hp.track("eyes", 1297, 1440, 2) - m.pos) * m.fwd).sum(1) * (1 - k) + m.focus * k
    return m


def apply(shot, scene, objs):
    dp.apply(shot, scene, move())
