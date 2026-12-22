import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy; ROOT_ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT_, "work/YARD/test.blend"))
from yl import *
save("publish/YARD.blend", bpy.data.collections["YARD"])
