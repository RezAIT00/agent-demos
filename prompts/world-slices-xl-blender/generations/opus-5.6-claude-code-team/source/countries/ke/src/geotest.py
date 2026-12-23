"""plan of the Kenyan ground masks without Blender: python geotest.py out.png"""
import sys, types; sys.path[:0] = [r"{{FOLDER}}\countries\ke\src", r"{{FOLDER}}\lib"]
from unittest.mock import MagicMock
for q in ('bpy', 'mathutils', 'mathutils.bvhtree', 'bmesh', 'bpy_extras'): sys.modules[q] = MagicMock()
import numpy as np
import geo as G
r = np.arange(60, 1200, 2.0); x, y = np.meshgrid(np.arange(-470, 470, 2.), r[::-1]); m = (np.abs(np.arctan2(x, y)) < np.radians(22.5)) & (np.hypot(x, y) < 1200); z, a = G.height(x, y, True); f = lambda k: a[k][..., None]
c = np.array([.40, .29, .12])*np.ones(x.shape + (3,)); c = c*(1-.8*f("green")) + .8*f("green")*np.array([.12, .16, .04]); c = c*(1-f("worn")*.8) + f("worn")*.8*np.array([.35, .15, .08]); c = c*(1-f("burn")) + f("burn")*np.array([.06, .05, .045]); c = c*(1-f("tea")) + f("tea")*np.array([.08, .13, .02]); c = c*(1-f("wet")*.7) + .7*f("wet")*np.array([.1, .12, .15]); c = c*(1-f("mount")*.6) + .6*f("mount")*.2; c[~m] = 0
from PIL import Image; Image.fromarray((np.clip(c, 0, 1)**(1/2.2)*255).astype(np.uint8)).save(sys.argv[1]); print("burn", (a["burn"][m] > .5).mean(), "green", (a["green"][m] > .42).mean(), "worn", (a["worn"][m] > .45).mean())
