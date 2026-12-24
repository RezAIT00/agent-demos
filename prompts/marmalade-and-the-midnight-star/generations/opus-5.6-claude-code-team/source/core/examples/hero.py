"""09. Marmalade and what he holds."""
import math

from core import anim, basic_motion, cues, world


def apply(shot, scene, objs):
    m = objs["CHR_marmalade"]
    basic_motion.walk(m, 1, 48, basic_motion.line((0, -14), (0, -16)))       # the film uses lib/motion.py
    anim.bake(m, 'pose.bones["forearm.R"].rotation_euler', 0, 1, [math.radians(84)] * 48)      # +X bends an elbow; instead of the walk's arm swing
    anim.hold(objs["PRP_handlantern"], m, "hand.R", 1, upright=True)         # hangs from the hand, you may key its rotation to swing it
    anim.look(m, 1, objs["CHR_pip"], head=0.6)                               # follows Pip, wherever ensemble.py puts Pip
    anim.look(m, 30, objs["CHR_pip"], head=0.6)                              # hold the look ...
    anim.look(m, 36, world.STAR, head=0.4)                                   # ... then glide to the star in six frames
    anim.face(m, 1, smile=0.2)
    anim.face(m, 24, smile=1, brow_up=0.7)
    anim.blink(m, 33)
    for f in (12, 24, 36, 48):
        cues.add(f, "footstep_snow", pos=(0, -15, 0), strength=0.4)
