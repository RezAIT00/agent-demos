"""Import Blender's own OpenVDB python module from the project venv (python 3.13)."""
import os, sys, importlib.util
B=os.environ["BLENDER_DIR"]  # the folder that holds blender.exe (5.2.1)
for d in (B, B+r"\blender.shared"):
    os.add_dll_directory(d)
p=B+r"\5.2\python\lib\site-packages\openvdb.cp313-win_amd64.pyd"
spec=importlib.util.spec_from_file_location("openvdb",p)
openvdb=importlib.util.module_from_spec(spec); sys.modules["openvdb"]=openvdb; spec.loader.exec_module(openvdb)
