"""Builds hall + both vehicles from code and saves build/assets.blend."""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bpy
import env
import build_vehicles as BVh

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
t = time.time()
BVh.make_sedan()
print("sedan", round(time.time() - t, 1), flush=True)
BVh.make_truck()
print("truck", round(time.time() - t, 1), flush=True)
env.build_env()
print("env", round(time.time() - t, 1), flush=True)
os.makedirs(BUILD, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BUILD, "assets.blend"), compress=False)
n = {}
for o in bpy.context.scene.objects:
    if o.get("veh"):
        k = (o["veh"], o.get("kind"))
        n[k] = n.get(k, 0) + 1
print("part counts:", sorted(n.items(), key=str))
print("BUILD DONE", round(time.time() - t, 1))
