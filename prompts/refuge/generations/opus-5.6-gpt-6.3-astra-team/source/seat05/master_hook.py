"""runs last in seat 1's assembler: puts seat 5's haze and view settings on the finished scene"""
import sys, importlib
sys.path.insert(0, r"{{FOLDER}}/seat05")
def apply(scene):
    import light; importlib.reload(light); light.grade(scene)
