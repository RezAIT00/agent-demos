"""07. Controls of lights and effects, and their sounds."""
from core import anim, cues, world


def apply(shot, scene, objs):
    anim.ctrl("PRP_handlantern", "flame", [(1, 1), (20, 0.6), (30, 1)])
    anim.ctrl("PRP_lamp_07", "on", [(10, 0), (13, 1)])
    anim.ctrl("PRP_star", "glow", [(1, 5), (24, 0)], "LINEAR")
    anim.ctrl("PRP_greattree", "dark", [(24, 0), (48, 1)], "LINEAR")         # goes out from the star downwards; "wave" brings it back
    cues.add(24, "star_dies", pos=world.STAR, strength=1.0)
