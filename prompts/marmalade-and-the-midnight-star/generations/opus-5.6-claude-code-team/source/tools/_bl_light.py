"""Runs in Blender before the shot file is opened (run_blender(light=True)): the objects are hidden from the viewport the moment the file has been read, so that Blender never makes the
viewport's copy of them. render.no_viewport_copies() does the same afterwards, but what was made once does not come back completely: SH120 open takes 2.4 instead of 4.0 GB."""
import os

import bpy

KINDS = {"MESH", "CURVES", "POINTCLOUD", "VOLUME", "CURVE", "FONT", "ARMATURE", "LATTICE"}


@bpy.app.handlers.persistent
def hide(*_):
    for o in bpy.data.objects:
        if o.type in KINDS:
            o.hide_viewport = True


if not os.environ.get("FILM_VIEWPORT_COPIES"):
    bpy.app.handlers.load_post.append(hide)
