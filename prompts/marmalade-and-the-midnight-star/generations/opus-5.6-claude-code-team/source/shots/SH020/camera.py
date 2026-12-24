"""08. SH020, Meet Marmalade. 75 mm, almost still: a tiny push in, 5 cm of recoil at the sneeze, then it settles. From the front, where SH010 ended three-quarter."""
from core import allow
from lib import dp, hero_path as hp

P0, FACE = (-0.52, -19.00, 0.99), (0.02, -14.50, 1.00)


def move():
    x, y, z = P0
    return dp.Move(481, 624, [(481, P0), (500, (x, y + 0.02, z)), (552, (x + 0.03, y + 0.24, z)), (559, (x + 0.03, y + 0.25, z)), (564, (x + 0.02, y - 0.10, z + 0.01)), (572, (x + 0.03, y + 0.02, z)), (590, (x + 0.035, y + 0.16, z)), (624, (x + 0.05, y + 0.33, z - 0.01))],
                   [(481, FACE), (520, (0.0, -14.5, 0.93)), (540, (0.0, -14.5, 0.93)), (559, (0.0, -14.5, 0.95)), (563, (0.0, -14.7, 0.74)), (569, (0.0, -14.7, 0.70)), (577, (0.03, -14.5, 0.89)), (590, (0.04, -14.5, 0.92)), (624, (0.05, -14.5, 0.925))],
                   lens=75, fstop=2.8, focus=hp.track("eyes", 481, 624, 1.5), smooth=[(481, 8), (548, 5), (560, 1.8), (575, 4), (624, 8)], how="mono", breathe=0.004, seed=2)


def apply(shot, scene, objs):
    dp.apply(shot, scene, move())
