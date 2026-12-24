"""08. SH060, The Star Goes Out. From behind the star, for the only time in the film: the star, and beyond it everything it lights. It dies (f1201). We stay a breath with the
black star against a village that does not know yet, then sink down the west side of the tree while the lights go out street, gate, lake, rim (f1236-1264),
and a cat with a lantern comes into the picture from below, looking up past us (f1249). His face in the light of the one flame that is left; behind him nothing.
We look south, so his right side (lantern, Pip, +X) is on the LEFT of the picture. SH070 begins with the same face, four times as large."""
from lib import dp


def move():
    pos = [(1153, (-4.2, 5.7, 26.7)), (1201, (-4.45, 5.2, 26.5)), (1211, (-4.5, 5.0, 26.4)), (1219, (-5.1, 3.4, 24.6)), (1227, (-6.0, -0.6, 19.6)), (1235, (-6.0, -5.0, 14.0)), (1243, (-4.6, -8.2, 8.9)), (1252, (-2.6, -9.9, 4.2)), (1262, (-1.85, -10.05, 1.95)), (1274, (-1.65, -10.1, 1.42)), (1296, (-1.5, -10.3, 1.22))]
    aim = [(1153, (4.1, -12.6, 22.2)), (1201, (4.0, -12.9, 22.0)), (1210, (3.9, -13.4, 21.6)), (1218, (2.8, -20.0, 17.6)), (1226, (1.2, -34.0, 11.0)), (1234, (0.3, -42.0, 7.0)), (1243, (0.1, -31.0, 3.2)), (1251, (0.2, -14.8, 1.0)), (1262, (0.22, -14.5, 0.80)), (1296, (0.20, -14.5, 0.80))]
    return dp.Move(1153, 1296, pos, aim, lens=[(1153, 26), (1232, 26), (1262, 29), (1296, 30)], fstop=[(1153, 4), (1205, 4), (1230, 8), (1250, 4), (1296, 4)],
                   focus=[(1153, 6.9), (1211, 6.7), (1226, 30), (1240, 25), (1254, 6.2), (1264, 4.9), (1296, 4.5)], smooth=5, how="mono", breathe=0.010, seed=6)


def apply(shot, scene, objs):
    from core import render                                        # here, so that move() works without Blender
    dp.apply(shot, scene, move())
    render.key_shutter(scene, [(1234, 0.5), (1240, 0.2), (1262, 0.2), (1270, 0.5)])          # all look up to the dead star while the lens sinks: at 0.5 their faces are wiped out (00)
