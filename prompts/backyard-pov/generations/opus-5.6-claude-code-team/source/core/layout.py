"""THE FLOOR PLAN. Metres, Z up. Origin = centre of the back-door threshold, at finished interior floor level, on the OUTSIDE face of the back wall.
+Y = out into the backyard. -Y = into the house. +X = right when you stand inside and look out. No bpy here. Only MANAGER edits this file."""
FPS, FRAMES = 30, 1800                       # frame = 1 + round(t * 30), frames 1..1800
def frame(t): return 1 + int(round(t * FPS))
RES = (1920, 1080)
# --- house, inside (one open-plan room) ---
ROOM = dict(x0=-3.6, x1=4.4, y0=-5.66, y1=-0.16, ceil=2.55)      # inner faces of the walls. back wall is 0.16 thick, y -0.16..0
DOOR = dict(x=0.0, w=0.91, h=2.03, hinge_x=+0.455, handle_x=-0.385, handle_z=0.96, open_deg=98)  # inswing, hinge on +X side, swings into the house toward +X
WIN_LIVING = dict(x=-2.3, w=1.70, z0=0.62, z1=2.05)              # big window in the back wall, left of the door
WIN_KITCHEN = dict(x=3.05, w=1.20, z0=1.08, z1=2.05)             # over the sink, back wall, right of the door
HALL = dict(x0=-0.7, x1=0.3, h=2.05, wall="y0")                  # cased opening in the far wall (y=-5.66) to a dim hallway 2.5 m deep
CHAIR = dict(x=-1.75, y=-4.15, face_deg=8, seat_z=0.43, arm_z=0.62)   # armchair he gets up from; face_deg = heading, + is toward -X (left)
SOFA = dict(x=-3.05, y=-2.6)                                     # along the left wall
COFFEE_TABLE = dict(x=-2.06, y=-2.68, z=0.42, w=0.50, d=1.00, rot_deg=-3)   # as built by LIVING, clear of the walking lane
KITCHEN = dict(back_run_x=(1.75, 4.4), right_run_y=(-3.7, -0.16), counter_z=0.91, depth=0.62, fridge=(4.02, -4.15), island=None)
DINING = dict(x=2.0, y=-3.3)                                     # small table, 2-3 chairs. keep the walking lane clear
WALK_LANE_IN = [(-1.7, -3.65), (-0.75, -2.6), (-0.1, -1.2), (0.0, -0.75)]   # 0.8 m wide, nothing in it
MAT_IN = dict(x=0.0, y=-0.62, w=0.75, d=0.45)
# --- outside ---
PATIO = dict(x0=-4.0, x1=4.0, y0=0.0, y1=3.6, z=-0.15)           # concrete/pavers, one step down from the door
LAWN = dict(x0=-8.0, x1=8.0, y0=3.6, y1=17.0, z=-0.19)           # gentle bumps +-0.05. z must be read from core/ground.py
HOUSE_EXT = dict(x0=-5.6, x1=7.4, eave_z=2.72, eave_over=0.50, ridge_z=5.0)
FENCE = dict(left_x=-8.0, right_x=8.0, rear_y=17.0, h=1.83)
HERO_TREE = dict(x=-4.2, y=10.5, h=8.5, low_branch=(-1.75, 8.35, 1.48))   # mature broadleaf. low_branch = twig tip he touches
TREE2 = dict(x=2.6, y=14.7, h=5.0)
SHED = dict(x=6.3, y=14.9, w=2.4, d=1.9, h=2.3)
BED_LEFT = dict(x0=-8.0, x1=-6.7, y0=5.0, y1=16.6)
BED_REAR = dict(x0=-6.5, x1=4.6, y0=16.0, y1=17.0)
BED_PATIO = dict(x0=-4.0, x1=-1.35, y0=0.0, y1=0.5)              # against the house under the living-room window
PATIO_SET = dict(x=2.5, y=2.1)                                   # outdoor table + chairs
GRILL = dict(x=3.55, y=0.6)
WALK_OUT = [(0.0, 0.0), (-0.1, 1.5), (-0.35, 3.5), (-0.95, 5.6), (-1.35, 7.45)]
SUN = dict(azimuth_deg_left_of_Y=32, elevation_deg=35)           # late-afternoon sun, in FRONT of him when he walks out: backlit leaves, sun patches on the indoor floor
EYE = dict(stand=1.68, sit=1.17, hfov_deg=78)
