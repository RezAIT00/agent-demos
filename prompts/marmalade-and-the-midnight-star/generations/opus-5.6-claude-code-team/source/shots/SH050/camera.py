"""08. SH050, The Great Tree. 24 mm. We stand behind Marmalade's ears, the crowd gathers and Hoot raises the baton (f1041); then the crane goes up the tree, past the
baubles, and is at rest in front of the star when it flickers on f1137."""
from lib import dp


def move():
    pos = [(1009, (0.62, -18.4, 1.30)), (1038, (0.60, -18.1, 1.34)), (1050, (0.72, -17.9, 1.75)), (1066, (1.0, -17.1, 4.9)), (1086, (1.3, -15.6, 9.6)), (1106, (1.2, -13.8, 14.0)), (1122, (0.85, -12.6, 16.9)), (1137, (0.6, -12.0, 18.2)), (1152, (0.5, -11.8, 18.5))]
    aim = [(1009, (0.30, -8.0, 0.95)), (1038, (0.28, -8.0, 1.15)), (1054, (0.2, -6.5, 4.4)), (1068, (0.1, -3.5, 9.8)), (1088, (0.0, -1.8, 15.6)), (1108, (0.0, -0.6, 21.0)), (1126, (0.0, 0.0, 23.9)), (1152, (0.0, 0.0, 24.6))]
    return dp.Move(1009, 1152, pos, aim, lens=[(1009, 24), (1090, 24), (1136, 34), (1152, 35)], fstop=[(1009, 5.6), (1060, 8), (1152, 5.6)], focus=[(1009, 6.0), (1040, 6.6), (1066, 11), (1090, 13), (1130, 14.2), (1152, 13.6)], smooth=7, how="mono", breathe=0.02, seed=5)


def apply(shot, scene, objs):
    from core import render                                        # here, so that move() works without Blender
    dp.apply(shot, scene, move())
    render.key_shutter(scene, [(1054, 0.5), (1064, 0.25), (1122, 0.25), (1132, 0.5)])          # the rise past the tree: at 0.5 every bulb is a stroke
