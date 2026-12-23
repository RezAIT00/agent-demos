"""grade.py without a Blender process: Blender's own Python with its OpenImageIO and OpenColorIO. import g; g.grade"""
import sys, os, types
RT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")); B = r"D:\Blender\blender-5.2.0-windows-x64"
try: import bpy
except ImportError:
    for d in (B, os.path.join(B, "blender.shared")):
        if os.path.isdir(d): os.add_dll_directory(d)
    m = types.ModuleType("bpy"); m.utils = types.SimpleNamespace(resource_path=lambda k: os.path.join(B, "5.2")); sys.modules["bpy"] = m
sys.path[:0] = [os.path.join(RT, "world"), os.path.join(RT, "lib"), os.path.join(RT, "shared")]
import grade
