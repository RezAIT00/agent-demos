"""08. SH150B, the windowsill half (f3073-3216): out through the glass, back and down in front of the globe, and up to one enormous eye behind it. lib/globe150.py has the move."""
from core import allow
from lib import dp, globe150


def move():
    return globe150.move("SH150B")


def apply(shot, scene, objs):
    dp.apply(shot, scene, move(), clip=(0.001, 60.0))
    allow.add("camera_near", 3073, 3098, "the camera starts inside the globe and passes through its glass")
