"""DOOR dimensions, one source for build.py, motion.py and anyone who wants to import it. Metres. No bpy."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "core"))
import layout as L
WALL_IN, WALL_OUT = L.ROOM["y1"], 0.0            # -0.16 .. 0
# rough opening = the hole SHELL and EXTERIOR leave
RO_X, RO_TOP, RO_BOT = 0.490, 2.065, -0.035   # SHELL's drywall hole is 0.490 x 2.065, EXTERIOR's is 0.500 x 2.080
# leaf, closed
LW, LT = 0.908, 0.044
LX0, LX1 = -LW / 2, LW / 2
LZ0, LZ1 = 0.030, 2.030
LY0 = WALL_IN; LY1 = LY0 + LT                    # room face, garden face
PIN = (0.4575, WALL_IN - 0.0065)                 # hinge pin axis (x, y)
# jamb / stop
JX, JZ, JT = 0.4575, 2.0335, 0.030              # jamb inner faces, head underside, thickness
STOP_Y, STOP_P = -0.106, 0.012                   # garden part of the jamb is 12 mm prouder from y -0.106 to 0
# casing (room) and brick mould (garden)
CAS_IN, CAS_W, CAS_T = 0.463, 0.064, 0.016       # SHELL builds this one (room casing), top inner edge 2.038
BM_IN, BM_W, BM_T = 0.452, 0.060, 0.032          # mine: brick mould outside, outer edge +-0.512, top 2.088, feet z -0.015. EXTERIOR's siding starts at 0.516 / 2.092
# threshold
TH_Y0, TH_Y1, TH_Z = -0.170, 0.034, 0.022
SWEEP_Z = 0.0225
# lite: visible glass, frame outer
GX, GZ0, GZ1 = 0.280, 0.262, 1.872
FR = 0.030                                       # lite frame width round the glass
# hardware
HX, HZ = L.DOOR["handle_x"], L.DOOR["handle_z"]
DBZ = HZ + 0.140
LEVER_OUT = 0.056                                # centre of the lever bar, off the door face
LEVER_LEN = 0.112
GRIP_AT = 0.066                                  # palm centre along the lever from the spindle
HINGE_Z = (0.285, 1.075, 1.835)                  # hinge centres
HINGE_H = 0.100
OPEN = float(L.DOOR["open_deg"])
