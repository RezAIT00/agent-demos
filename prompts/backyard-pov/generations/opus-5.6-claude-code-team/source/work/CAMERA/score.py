"""The score: who does what when. Seconds. Positions are the neck pivot (the eye is ~10 cm further forward). Yaw + = left of +Y."""
import math, numpy as np
from scipy.interpolate import CubicSpline
VERSION, SEED, HFOV, EYE_CAP = "v9", 11, 78.0, 9.5
SEAT0, STAND0 = (-1.735, -4.315), (-1.70, -3.70)      # neck pivot seated / standing in front of the chair
# time, distance forward from the seated neck, neck height. Forward and DOWN first, seat leaves at ~3.85, then up, overshoot, settle
STS = [(2.50, 0, 1.050), (2.92, -.016, 1.046), (3.25, .070, 1.040), (3.55, .280, 1.003), (3.85, .515, .963), (4.06, .608, 1.020), (4.32, .645, 1.205), (4.62, .638, 1.425), (4.90, .622, 1.533), (5.10, .613, 1.560), (5.42, .616, 1.550), (5.60, .616, 1.550)]
W, C, T_ = "walk", "stand", "turn"
STEPS = [ # contact time, foot, body x, y at mid stance, body yaw (None = along the path), kind
 (5.62, "R", -1.47, -3.32, -22, W), (6.26, "L", -1.20, -2.82, None, W), (6.86, "R", -0.95, -2.31, None, W), (7.45, "L", -0.75, -1.78, None, W), (8.04, "R", -0.58, -1.25, None, W), (8.68, "L", -0.47, -0.86, -6, W), (9.27, "R", -0.43, -0.71, -2, C),
 (11.55, "R", -0.42, -0.95, 0, T_), (12.00, "L", -0.485, -1.10, 0, C),                                                         # half step back, out of the door's way
 (13.30, "L", -0.32, -0.76, -24, W), (13.94, "R", -0.11, -0.37, -16, W), (14.66, "L", -0.03, 0.27, -3, W),                      # careful, then one step down
 (15.27, "R", -0.03, 0.83, 2, W), (15.87, "L", -0.06, 1.39, None, W), (16.47, "R", -0.11, 1.97, None, W), (17.09, "L", -0.19, 2.54, None, W), (17.73, "R", -0.28, 3.10, None, W),
 (18.42, "L", -0.39, 3.73, None, W), (19.00, "R", -0.51, 4.19, None, W), (19.52, "L", -0.61, 4.60, 12, C), (20.03, "R", -0.64, 4.66, 11, C),                          # stops a moment, both shoes in the grass
 (21.60, "L", -0.80, 5.18, 15, W), (22.22, "R", -0.97, 5.78, None, W), (22.83, "L", -1.13, 6.38, None, W), (23.43, "R", -1.26, 6.96, 15, W), (24.02, "L", -1.34, 7.32, 20, W), (24.55, "R", -1.35, 7.38, 21, C),
 (32.20, "L", -1.42, 7.62, 22, T_), (32.76, "R", -1.49, 7.785, 24, C),
 (36.48, "R", -1.45, 7.74, 2, T_), (37.08, "L", -1.42, 7.73, -30, C), (38.22, "R", -1.40, 7.68, -66, T_), (38.80, "L", -1.38, 7.64, -84, C), (40.06, "R", -1.37, 7.60, -124, T_), (40.62, "L", -1.36, 7.57, -146, T_), (41.20, "R", -1.35, 7.54, -160, C),
 (42.62, "L", -1.23, 7.01, None, W), (43.25, "R", -1.09, 6.41, None, W), (43.86, "L", -0.94, 5.80, None, W), (44.46, "R", -0.79, 5.17, None, W), (45.06, "L", -0.64, 4.54, None, W), (45.67, "R", -0.50, 3.92, None, W), (46.29, "L", -0.38, 3.30, None, W),
 (46.89, "R", -0.27, 2.68, None, W), (47.48, "L", -0.17, 2.05, None, W), (48.09, "R", -0.09, 1.45, None, W), (48.73, "L", -0.04, 0.89, None, W), (49.40, "R", -0.02, 0.35, None, W), (50.12, "L", -0.01, -0.30, None, W),
 (50.82, "R", -0.03, -0.87, None, W), (51.47, "L", -0.09, -1.38, None, W), (52.13, "R", -0.18, -1.88, None, W), (52.84, "L", -0.29, -2.34, None, W), (53.56, "R", -0.39, -2.70, -166, W), (54.18, "L", -0.44, -2.88, -150, T_),
 (54.80, "R", -0.44, -2.90, -106, T_), (55.42, "L", -0.44, -2.92, -96, C), (56.86, "R", -0.45, -2.94, -66, T_), (57.42, "L", -0.45, -2.95, -38, T_), (57.98, "R", -0.46, -2.95, -16, C)]
SOLE_AT = {11.55: (-.33, -1.11), 54.18: (-.262, -2.785)}               # soles BODYANIM placed: (x, y) by contact time
HOLD = [(11.10, -.43, -.71), (11.23, -.43, -.735), (11.37, -.44, -.765), (11.57, -.46, -.862), (11.77, -.482, -.965), (12.00, -.49, -1.052), (12.35, -.485, -1.10)]   # goes back WITH the door, arm still on the lever
LEAN = [(0, 0, 0), (9.9, 0, 0), (10.62, .050, -.020), (11.12, .046, -.018), (11.37, .025, -.014), (11.60, .022, -.010), (11.9, .010, -.004), (12.2, 0, 0), (12.5, 0, 0), (19.7, 0, 0), (20.4, -.025, 0), (21.1, -.02, 0), (21.6, 0, 0), (32.9, 0, 0), (33.7, .085, -.022), (35.2, .085, -.022), (36.1, 0, 0), (61, 0, 0)]
WEIGHT = [(24.5, 1), (28.6, -1)]
LOOKUP = [(0, 0), (23.6, 0), (24.6, 1), (30.6, 1), (31.9, 0), (60, 0)]
TILT = [(0, .9), (1.6, .3), (5, 0), (9.5, 0), (10.4, 1.4), (11.5, .2), (14, 0), (19.0, 0), (20, -1.1), (21.6, 0), (24.6, 1.6), (27.2, 2.6), (28.9, -.4), (31.2, 0), (33.4, 2.2), (34.8, 3.0), (36, .4), (41, 0), (51.2, .2), (52.6, 1.0), (55, 0), (57.4, -.3), (59.2, -1.2), (61, -1.5)]
BREATH = [(0, .22), (4, .25), (6, .30), (23, .30), (27, .23), (40, .23), (50, .29), (55, .24), (60, .21)]
SIGHS = [2.30, 15.4, 25.2, 57.9]
# things that move
FALL = [(29.95, -2.10, 9.60, 4.55), (30.35, -1.86, 9.45, 4.05), (30.8, -2.06, 9.25, 3.42), (31.25, -1.76, 9.08, 2.80), (31.7, -1.98, 8.92, 2.12), (32.15, -1.70, 8.78, 1.50), (32.6, -1.88, 8.68, .82), (33.05, -1.72, 8.60, .16), (33.25, -1.74, 8.58, -.16)]
_f = np.array(FALL); _fs = CubicSpline(_f[:, 0], _f[:, 1:])
def fall(x): return _fs(min(max(x, FALL[0][0]), FALL[-1][0]))
def fall_gaze(x): return .25 * fall(max(29.95, x - .1 - .05)) + .75 * fall(max(29.95, x - .1))        # eyes trail a falling thing by ~0.1 s
BIRD = dict(note="a small bird drops off a branch and hops to another on the right, sits a moment, then goes. LIFE may refine; the gaze follows only the first hop", keys=[[28.98, -1.75, 10.4, 5.45], [29.2, -1.55, 10.6, 5.40], [29.5, -1.25, 10.85, 5.15], [29.8, -1.05, 11.0, 5.25]])
FINCH = [[15.39, 2.10, 10.52, .62], [17.11, -3.5, 8.54, 4.59]]          # LIFE's path is read from core/life_events.json when it is there
try:
    import json, os
    for x_ in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "core", "life_events.json")))["events"]:
        if x_["type"].startswith("bird") and x_.get("what") == "finch_a" and abs(x_["t"] - 15.39) < .4 and len(x_.get("path", [])) > 4: FINCH = x_["path"]
        if x_["type"].startswith("bird") and x_.get("what") == "finch_a" and abs(x_["t"] - 28.98) < .4 and len(x_.get("path", [])) > 4: BIRD["keys"] = x_["path"]
except Exception as e_: print("life_events:", e_)
_b = np.array(BIRD["keys"], float); _bs = CubicSpline(_b[:, 0], _b[:, 1:])
def bird(x): return _bs(min(max(x - .12, _b[0, 0]), _b[-1, 0]))
_n = np.array(FINCH, float)
def finch(x): x = max(_n[0, 0], min(_n[-1, 0], x - .10)); return np.array([np.interp(x, _n[:, 0], _n[:, i]) for i in (1, 2, 3)])
G = lambda t, name, to, why="", **k: dict(t=t, name=name, to=to, why=why, **k)
GAZE = [
 G(0.0, "his knees, the mug", (-1.88, -3.42, .50), "last of the coffee"),
 G(1.50, "the window and the bright garden", (-1.72, -.10, 1.22), "it is nice out there; window and back door both in view"),
 G(2.72, "his feet, getting up", (-1.74, -2.86, .16), "leaning forward to get up"),
 G(4.18, "back door", (-.10, -.12, 1.30), "where he is going"),
 G(5.36, "kitchen in the sun", (1.75, -.60, .98), "sun on the counter", slow=1.15),
 G(6.62, "garden through the glass of the door", (-.02, -.12, 1.26), "walks toward the light"),
 G(8.22, "a glance at the lever", (-.34, -.175, 1.20), "knows where it is, does not need to watch his hand", focus_pt=(-.33, -.20, .97), eye=(-.33, -.216, .99)),
 G(9.14, "patio and lawn through the glass", (.45, 4.60, -.05), "looks out while his hand finds the lever"),
 G(10.46, "the bird bath out there", (1.90, 10.45, .55), "something moves at the bird bath; pulls the door without looking"),
 G(11.46, "the strip of light", (-.25, 1.60, .75), "door comes past him, light pours in"),
 G(12.40, "the garden, too bright", (3.10, 9.5, 1.50), "squints, waits for his eyes", focus=8),
 G(13.30, "threshold and the step down", (0.0, 1.50, -.15), "careful feet"),
 G(14.50, "the whole yard", (-1.90, 13.0, 2.30), "steps out, takes it in"),
 G(15.72, "a finch flies up into the tree", finch, "it lifts off the bird bath, he follows it up"),
 G(17.02, "the tree against the sun", (-3.55, 10.2, 3.90), "sun behind the leaves", slow=1.2),
 G(17.90, "edge of the grass", (-.62, 5.75, -.17), "patio ends"),
 G(19.10, "his shoes in the grass", (0.0, .52, 0.0), "stops a moment, both shoes in view", rel=True, slow=.9),
 G(21.36, "trunk and the low branch in front", (-3.10, 9.80, 1.80), "looks up again", slow=1.1),
 G(22.92, "up the trunk", (-4.05, 10.4, 3.35), "", slow=1.4),
 G(24.05, "into the crown", (-3.75, 10.2, 4.90), "head goes back", slow=1.5),
 G(25.85, "leaves moving in the gust", (28.5, 49.0), "wind goes through it", slow=1.3, focus=4.6),
 G(27.02, "sun between the leaves", (34.0, 38.0), "squints, looks away", focus=5.2, slow=1.2),
 G(28.18, "branch overhead", (19.0, 48.0), "away from the glare", slow=1.2, focus=4.2),
 G(29.05, "a bird hops along", bird, "it moves, he follows"),
 G(30.12, "a leaf coming down", fall_gaze, "follows it down"),
 G(32.05, "leaf on the low branch, right in front of him", (-1.75, 8.35, 1.48), "notices the branch, steps up to it"),
 G(33.42, "leans in to the leaf", (-1.738, 8.335, 1.462), "a closer look, hands stay down"),
 G(34.62, "sun through the leaf", (-1.764, 8.364, 1.494), "veins"),
 G(35.92, "noise next door", (3.60, 14.9, 1.60), "something bangs behind the fence, right; small tree and shed", slow=1.1),
 G(37.62, "neighbour's house over the fence", (14.6, 7.60, 3.30), "that is where it came from", slow=1.15),
 G(39.50, "patio table and grill", (3.00, 1.60, .70), "", slow=1.15),
 G(41.02, "his own house", (.55, 0.0, 1.55), "home", slow=1.1),
 G(43.10, "living-room window", (-1.70, 0.0, 1.40), "his chair in there", slow=1.1),
 G(44.75, "the open door", (.0, -.50, 1.20), "going in"),
 G(46.55, "step and the pots beside the door", (-.45, .10, .00), "careful feet"),
 G(48.28, "the dark room, his chair and the table with the mug", (-1.45, -4.10, .62), "cannot see much yet, then it comes up", slow=1.1),
 G(51.10, "through to the hall, past the dining table", (.55, -4.80, .95), "eyes adapt", slow=1.15),
 G(52.95, "kitchen in the evening sun", (2.95, -2.45, .92), "home; dining table, sink corner and window all in view", slow=1.3),
 G(56.62, "the open door", (-.10, -.05, 1.12), "leaves rustle outside", slow=1.15),
 G(57.98, "the garden glowing in it, sun on the floor", (-.15, -.05, 1.16), "last look, barely moves", slow=1.6, focus=9)]
MICRO0 = [(.72, 2.2, 3.4), (9.96, 2.4, 1.1)]     # small authored looks: time, right deg, up deg
BLINKS = [(1.46,), (9.12,), (11.86, .11, .05, .25), (14.78, .12, .05, .24), (21.32,), (27.42, .11, .07, .28), (35.88,), (43.06,), (51.04, .13, .05, .25), (56.58,)]
LAST_BLINK = (59.10, .72)
SQUINT = [(0, 0), (11.6, 0), (12.0, .28), (12.9, .18), (13.6, .05), (14.5, .05), (14.95, .24), (16.2, .14), (17.3, .03), (22, 0), (26.3, .04), (27.2, .27), (28.0, .12), (28.6, 0), (42, 0), (60, 0)]
EV = [(0, 0), (6, 0), (9, -.2), (11.2, -.4), (11.8, -1.8), (12.5, -2.7), (14.4, -3), (16, -3.1), (18.5, -3), (24, -3), (26.9, -3.5), (28.4, -3.1), (32, -2.9), (36, -3), (44, -3), (48, -2.8), (49.4, -1.6), (50.4, -.3), (52, 0), (56.6, 0), (57.4, -1.0), (60, -1.2)]
LEVER = [(10.80, 0), (10.88, 9), (11.08, 41), (11.62, 41), (11.97, 34), (12.11, 0)]
DOOR_KEYS = [(11.18, 0), (11.30, 2), (11.56, 10), (11.80, 24), (12.06, 45), (12.24, 62), (12.50, 80), (12.75, 92), (12.98, 97.2), (13.3, 97.2)]
LEAF = dict(rest=[-1.75, 8.35, 1.48], held=[-1.75, 8.35, 1.48], no_touch=True, note="v9: he never touches it (no hands in the film). He leans in and looks. The beats reach_for_leaf / leaf_touch / leaf_release only mark the lean in and out, no sound of a touch")
BEATS = dict(lean_starts=2.98, seat_leave=3.85, standing=5.10, first_step=5.62, at_door=9.45, hand_leaves_side=10.05, hand_on_lever=10.62, lever_press=10.80, lever_down=11.08, door_give=11.20, door_past_him=12.10, hand_off_lever=11.80, door_stop=12.98,
             step_down=14.66, grass_start=18.42, look_down_start=19.10, look_down_end=21.36, stops_in_grass=20.03, walks_on=21.15, stops_under_tree=24.20, canopy_start=24.05, sun_in_eyes=27.15, bird_moves=28.98, falling_leaf_start=29.95, canopy_end=32.05,
             reach_for_leaf=32.60, leaf_touch=33.30, leaf_release=35.55, noise_next_door=35.75, turn_start=35.92, turn_end=41.75, walk_back_start=42.20, grass_end=46.29, step_up=50.12, stands_inside=54.55, last_turn_start=56.62, last_blink=59.10, black=59.83)
