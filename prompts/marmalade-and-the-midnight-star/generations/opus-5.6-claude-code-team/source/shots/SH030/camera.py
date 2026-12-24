"""08. SH030, Lamplighter. 25 mm, low, going backwards up the street in front of him, three-quarter from the front on the side of the road: his face to us, Hazel beside him, and behind him the lamps he has already lit.
The dolly follows a smoothed version of his path, so it does not hop or stop with him. It comes closer after the last lamp."""
import numpy as np

from lib import dp, hero_path as hp

F0, F1 = 625, 816
# from his smoothed place: (compass, 0 = south, 90 = east, 180 = straight ahead of him; metres away; height of the lens)
REL = [(625, (128, 4.2, 0.66)), (652, (120, 4.2, 0.68)), (674, (102, 4.3, 0.68)), (700, (126, 4.2, 0.66)), (737, (126, 4.3, 0.68)), (760, (118, 4.0, 0.70)), (785, (134, 4.1, 0.62)), (816, (146, 3.3, 0.80))]


def move():
    t = hp.track("pos", F0, F1, sigma=16)
    az, r, z = dp.curve(REL, F0, F1, 14, "spline").T
    a = np.radians(az)
    pos = np.stack([t[:, 0] + r * np.sin(a), t[:, 1] - r * np.cos(a), z], 1)
    side = np.stack([np.cos(a), np.sin(a), 0 * a], 1)                                     # to the right of the picture
    k = dp.curve([(625, (0.50, 1.25)), (737, (0.50, 1.26)), (760, (0.25, 1.08)), (785, (0.45, 1.34)), (816, (0.30, 1.08))], F0, F1, 12)
    aim = t * (1, 1, 0) + side * k[:, :1] + np.array((0, 0, 1.0)) * k[:, 1:]
    return dp.Move(F0, F1, pos, aim, lens=25, fstop=4.0, focus=np.array(hp.track("head", F0, F1, sigma=4)), breathe=0.012, seed=3)


def apply(shot, scene, objs):
    from core import render                                        # here, so that move() works without Blender
    dp.apply(shot, scene, move())
    render.key_shutter(scene, [(625, 0.25), (816, 0.25)])          # the lens goes beside him and he taps the lamps in 4 frames: at 0.5 face and shop signs are wiped out (08n1, f652)
