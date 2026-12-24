"""10. Everybody else."""
from core import anim, basic_motion, world


def apply(shot, scene, objs):
    pip = objs["CHR_pip"]
    x, y = 1.0, -16.4
    anim.place(pip, (x, y, world.ground_z(x, y)), yaw=-150)                  # yaw 0 = facing -Y
    basic_motion.idle(pip, shot.first, shot.last, seed=2)
    anim.look(pip, 1, objs["CHR_marmalade"], head=0.5)
