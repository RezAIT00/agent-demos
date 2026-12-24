"""08. SH160, Merry Christmas. 34 mm, a slow drift; the star of the film stands over the words, the tree is a cone of round coloured lights, the houses are known at a glance. Focus stays on the plane of the title, 2.5 m in front of the lens
(07 fits the title to lens and focus). f/1.1: at f/0.6 a bulb was 90 pixels wide and the village a brown cloud (00)."""
from lib import dp


def move():
    return dp.Move(3217, 3360, [(3217, (-0.5, -63.0, 7.0)), (3360, (0.6, -60.6, 7.3))], [(3217, (-0.2, 0.0, 14.0)), (3360, (0.2, 0.0, 14.4))], lens=34, fstop=1.1, focus=2.5, smooth=16, ends=("fly", "fly"))


def apply(shot, scene, objs):
    dp.apply(shot, scene, move())
