p='work/CAM/shots.py'; s=open(p).read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("D0 = .0835","D0 = .079")
r("L0 = V(-3.30, -3.15, .080)","L0 = V(-3.12, -3.22, .080)"); r("T = V(.24, 0, 0)","T = V(.07, 0, 0)")
r("W = geo(sep / .50, sep / .635, c)","W = geo(sep / .53, sep / .625, c)")
a=s.index("def s09():"); b=s.index("# ===== S10 CUT")
s=s[:a]+'''def s09():
    N = 156
    az = keys(N, {1: -166, 22: -160, 48: -139, 78: -103, 108: -70, 134: -48, 156: -39}, 9)
    r = keys(N, {1: 1.60, 20: 1.78, 50: 3.0, 78: 3.95, 104: 3.55, 134: 2.15, 156: 1.80}, 9)
    z = keys(N, {1: 1.42, 22: 1.32, 52: .74, 78: .50, 104: .64, 134: 1.24, 156: 1.50}, 10)
    loc = np.stack([r * np.cos(np.radians(az)), r * np.sin(np.radians(az)), z], 1)
    mb, ma = (HB + CROSS) / 2, (HA + CROSS) / 2
    P = np.stack([keys(N, {1: HB[0] * .75, 22: HB[0] * .6, 60: 0, 100: 0, 134: HA[0] * .5, 156: HA[0] * .72}, 8), keys(N, {1: -.08, 60: 0, 156: 0}, 8), keys(N, {1: 1.36, 22: 1.33, 52: 1.08, 78: .90, 104: .96, 134: 1.26, 156: 1.36}, 8)], 1)
    fz = keys(N, {1: HB[2], 60: 1.35, 100: 1.35, 156: HA[2]}, 5)
    fp = np.stack([keys(N, {1: HB[0], 34: HB[0], 62: 0, 100: 0, 126: HA[0], 156: HA[0]}, 5), keys(N, {1: HB[1], 34: HB[1], 62: -.08, 100: -.08, 126: HA[1], 156: HA[1]}, 5), fz], 1)
    shot("S09", "BACKDROP", N, "CLASH", loc, P, np.stack([keys(N, {1: .03, 60: 0, 156: -.03}, 8), 0 * z], 1), keys(N, {1: 46, 78: 32, 156: 44}, 12), keys(N, {1: 2.8, 30: 3.5, 62: 5.6, 105: 5.6, 135: 3.5, 156: 2.8}, 5), fp,
         keys(N, {0: .00012, 144: .00012, 157: .006}, 1.0),
         dict(profile=89, time_ramps=146), dict(cross=CROSS, A_mask=HA, B_mask=HB), "Tight over A's shoulder on B's mask under the crossed blades; opens to full bodies at 0.5 m height in profile; closes over B's shoulder on A's mask in his crescent. t continues S08.", seed=99, shake=.0020, handloc=.003,
         roll=keys(N, {1: 1.6, 78: 0, 156: -2.0}, 10))
'''+s[b:]
open(p,'w').write(s)
p='work/CAM/previz.py'; s=open(p).read()
r("            if sid == \"S05\" and w","""            if sid == "S08":
                e = bpy.data.objects.new("shove", None); s.collection.objects.link(e)
                for o in co.objects: o.parent = e
                for i in range(N + 2): u = min(1, max(0, (i - 10) / 58)); key(e, "location", {i: ((-.12 if w == "A" else .12) * (1 - u * u * (3 - 2 * u)), 0, 0)})
            if sid == \"S05\" and w""")
open(p,'w').write(s)
