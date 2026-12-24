"""08. Keep your hands off everything but the camera."""
from core import allow, anim


def apply(shot, scene, objs):
    cam, aim = anim.camera(shot, scene, lens=40)                     # CAM_<shot> looks at AIM_<shot>: key two places
    anim.keys(cam, "location", [(1, (3.6, -20.6, 1.1)), (48, (2.4, -20.0, 0.9))])
    anim.keys(aim, "location", [(1, (0.4, -14.5, 0.7)), (48, (0.6, -16.0, 0.6))])
    anim.keys(cam.data, "lens", [(1, 40), (48, 45)])
    cam.data.dof.use_dof, cam.data.dof.aperture_fstop = True, 2.8
    cam.data.dof.focus_object = objs["CHR_marmalade"]                # or key cam.data.dof, "focus_distance"
    allow.add("camera_near", 20, 22, "only an example: snow wipes the lens")      # tells the validator that something is on purpose
