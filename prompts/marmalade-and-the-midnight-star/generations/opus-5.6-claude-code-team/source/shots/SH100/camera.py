"""08. SH100, Ignition. 35 to 21 mm. At the star for six frames of birth, then the shock wave throws us back and up. The comet winds down the tree while we see all of it, the ring
of light reaches the ground on f1889 and runs under us, forest and lake wake up. From f1940 the lens looks up while it still drifts back, until from about f1995 golden valley and burning sky share the picture, half and half."""
from lib import dp


def move():
    pos = [(1825, (-2.7, -5.0, 24.5)), (1832, (-2.75, -5.2, 24.55)), (1840, (-3.4, -10.5, 25.6)), (1852, (-5.6, -30.0, 29.2)), (1868, (-8.6, -62.0, 35.0)), (1888, (-10.0, -106.0, 43.0)), (1912, (-9.0, -158.0, 53.0)), (1940, (-6.0, -209.0, 60.5)),
           (1962, (-3.8, -240.0, 63.0)), (1985, (-2.6, -262.0, 64.0)), (2016, (-2.2, -274.0, 64.0))]
    aim = [(1825, (0.25, 0.0, 25.1)), (1834, (0.2, 0.0, 25.0)), (1850, (0.0, 0.0, 22.5)), (1868, (0.0, 0.0, 17.5)), (1890, (0.0, 0.0, 16.5)), (1915, (0.0, -8.0, 16.0)), (1940, (0.0, -18.0, 19.5)), (1962, (0.0, -26.0, 36.0)), (1985, (0.0, -30.0, 54.5)), (2002, (0.0, -30.0, 61.0)), (2016, (0.0, -30.0, 62.0))]
    return dp.Move(1825, 2016, pos, aim, lens=[(1825, 35), (1836, 35), (1885, 25), (1940, 21), (2016, 21)], fstop=8, focus=[(1825, 5.6), (1834, 6), (1850, 30), (1880, 110), (1940, 200), (2016, 250)], smooth=[(1825, 2.5), (1845, 5), (1890, 8), (2016, 10)], how="mono")


def apply(shot, scene, objs):
    dp.apply(shot, scene, move())
