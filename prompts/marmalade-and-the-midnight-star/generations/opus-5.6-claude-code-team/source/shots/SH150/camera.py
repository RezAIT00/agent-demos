"""08. SH150, the valley half (f2977-3072). The move is in lib/globe150.py, in globe radii, one curve for both halves."""
from lib import dp, globe150


def move():
    return globe150.move("SH150")


def apply(shot, scene, objs):
    from lib import dp_shutter
    dp.apply(shot, scene, move(), clip=(0.1, 3000.0))
    dp_shutter.key(scene, move())                                  # the pan wiped out faces and houses at half a frame (08n1)
