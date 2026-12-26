"""Builds the city and saves frozenrain.blend.  blender -b --python build.py"""
import os, sys, runpy
P = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, P)
sys.argv += ([] if "--" in sys.argv else ["--"])+["--out", os.path.join(P, "frozenrain.blend")]
runpy.run_path(os.path.join(P, "build_dev.py"), run_name="__main__")
