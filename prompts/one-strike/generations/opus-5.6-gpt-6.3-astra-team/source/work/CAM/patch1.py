import re
p='work/CAM/shots.py'; s=open(p).read()
a=s.index("# ===== where things"); b=s.index("# ===== S01 THE DROP")
s=s[:a]+'''# ===== where things are: POSE's anchors, reread on every build =====
AN = json.load(open(os.path.join(R, "core/anchors.json"))); an = lambda who, pose, k: np.array(AN[f"{who}_{pose}"][k])
def eye(who, pose, near=-1): return an(who, pose, "eyes") + V(0, .033 * near, 0)
A_FACE = an("A", "STANCE", "eyes") + V(.01, 0, -.035); B_FACE = an("B", "STANCE", "eyes") + V(-.01, 0, -.035)
CROSS = V(0, 0, 1.55); HA, HB = an("A", "CLASH", "eyes"), an("B", "CLASH", "eyes")
TSUBA4 = an("A", "STANCE", "saya_mouth"); DRAW4 = nrm(an("A", "STANCE", "saya_mouth") - an("A", "STANCE", "saya_end"))
FOOT = an("A", "CLASH", "footR") * V(1, 1, 0) + V(0, 0, .02)
DROP6 = V(0, 0, 1.45)                                            # S06 split point
B7, D7 = V(-.95, -.05, 1.38), nrm(V(.91, .41, .05))              # S07 blade: tsuba, direction to tip

'''+s[b:]
s=s.replace("N = 72; eye = A_FACE + V(.055, -.033, .025)","N = 72; eyeP = eye('A', 'STANCE')").replace("N = 66; eye = B_FACE + V(-.055, -.033, .025)","N = 66; eyeP = eye('B', 'STANCE')")
s=s.replace("loc, eye, np.stack","loc, eyeP, np.stack").replace("keys(N, {1: 4.0, 72: 3.4}), eye,","keys(N, {1: 4.0, 72: 3.4}), eyeP,").replace("eye=eye","eye=eyeP").replace("fp = eye + (tusk - eye)","fp = eyeP + (tusk - eyeP)")
s=s.replace("T = TSUBA4; ax = nrm(V(.93, -.20, .12))","T = TSUBA4; ax = DRAW4")
s=s.replace("loc, CROSS, np.stack([.0 * n + .004 * kick, keys(N, {1: .03, 72: .015}) + .007 * kick], 1)","loc, V(0, 0, 1.38), np.stack([.0 * n + .004 * kick, keys(N, {1: .0, 72: -.01}) + .007 * kick], 1)")
s=s.replace("{1: 1.18, 72: 1.32}","{1: 1.02, 72: 1.12}")
s=s.replace("keys(N, {0: .004, 8: .0022, 12: .0007, 40: .0005, 66: .00022, 73: .00006}, 1.2)","keys(N, {0: .005, 7: .004, 12: .0011, 44: .0009, 62: .0004, 73: .00012}, 1.2)")
a=s.index("def s09"); b=s.index("# ===== S10 CUT")
s=s[:a]+'''def s09():
    N = 156
    az = keys(N, {1: -166, 24: -156, 60: -118, 100: -72, 135: -31, 156: -15}, 9)
    r = keys(N, {1: 2.75, 25: 2.80, 78: 3.45, 110: 3.30, 140: 2.60, 156: 2.35}, 9)
    z = keys(N, {1: .92, 40: .72, 78: .70, 115: 1.12, 156: 1.62}, 10)
    loc = np.stack([r * np.cos(np.radians(az)), r * np.sin(np.radians(az)), z], 1)
    P = np.stack([keys(N, {1: .05, 78: 0, 156: -.10}, 8), 0 * z, keys(N, {1: 1.30, 45: 1.14, 78: 1.05, 115: 1.10, 156: 1.24}, 8)], 1)
    fp = np.stack([keys(N, {1: HB[0], 30: HB[0], 62: 0, 100: 0, 128: HA[0], 156: HA[0]}, 5), keys(N, {1: HB[1], 30: HB[1], 62: -.05, 100: -.05, 128: HA[1], 156: HA[1]}, 5), 0 * z + 1.3], 1)
    shot("S09", "BACKDROP", N, "CLASH", loc, P, np.stack([keys(N, {1: -.02, 60: 0, 156: .02}, 8), 0 * z], 1), keys(N, {1: 42, 78: 33, 156: 40}, 10), keys(N, {1: 2.0, 75: 2.8, 156: 2.0}, 8), fp,
         keys(N, {0: .00012, 144: .00012, 157: .006}, 1.0),
         dict(profile=83, time_ramps=146), dict(cross=CROSS, A_eyes=HA, B_eyes=HB), "Over A's shoulder on B's demon mask, low round the front, up over B's shoulder on A's mask. 150 deg, always into the back light. t continues S08 (T = S08 t(72)-t(contact) + S09 t).", seed=99, shake=.0022, handloc=.004,
         roll=keys(N, {1: 1.6, 78: 0, 156: -2.0}, 10))
'''+s[b:]
open(p,'w').write(s)
