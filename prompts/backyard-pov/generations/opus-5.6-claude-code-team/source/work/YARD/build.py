"""blender -b -Y --factory-startup --python work/YARD/build.py -- OUT.blend [parts,comma]"""
import sys, os, time, importlib; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from yl import *
av = sys.argv[sys.argv.index("--") + 1:]; parts = av[1].split(",") if len(av) > 1 and av[1] != "pub" else ["fence", "shed", "patio", "lawn", "wash"]
col = start()
for p in parts: t = time.time(); importlib.import_module("yard_lawn" if p == "lawn" else p).build(col); print(f"[{p}] {time.time()-t:.1f}s", flush=True)
save(av[0], col)
if "test" in av[0]:
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "export.py")).read())
    if "pub" in av:
        import subprocess; r_ = subprocess.run([bpy.app.binary_path, "-b", "-Y", "--factory-startup", "--python", os.path.join(ROOT, "core", "check.py"), "--", "YARD", "work/YARD/test.blend"], capture_output=True, text=True, cwd=ROOT).stdout; print(r_)
        if "FAIL" not in r_: save("publish/YARD.blend", bpy.data.collections["YARD"]); print("PUBLISHED")
        else: print("NOT PUBLISHED")
