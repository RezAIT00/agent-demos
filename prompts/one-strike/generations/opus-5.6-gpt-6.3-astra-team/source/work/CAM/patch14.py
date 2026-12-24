p='work/CAM/shots.py'; s=open(p).read()
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
a=s.index("def s07():"); b=s.index("# ===== S08 CLASH")
s=s[:a]+'''def s07():
    """KATANA's own camera, converted; timing stays 3 ms per frame"""
    K = json.load(open(os.path.join(R, "work/KATANA/cam_S07.json")))["keys"]; N = 84; g = lambda k: np.array([K[min(i, len(K) - 1)][k] for i in range(N + 2)], float)
    shot("S07", "KATANA", N, None, g("loc"), g("target"), (0, 0), g("lens"), g("fstop"), g("focus"), .003, dict(mask_in_steel=20, mask_close=80, rack_into_mirror=24), dict(ji=V(0, 0, 1.42)),
         "KATANA's camera (converted from work/KATANA/cam_S07.json).", roll=g("roll"), seed=77, handloc=0, shake=0)
'''+s[b:]
open(p,'w').write(s)
p='work/CAM/build.py'; s=open(p).read(); s=s.replace("theirs=('S06', 'S07')","theirs=('S06',)"); open(p,'w').write(s)
p='work/CAM/previz.py'; s=open(p).read()
r('HALF=[("MASK", "MASK_B_HALF1", "")])','HALF=[("MASK", "MASK_B_HALF1", "")], BLADE=[("KATANA", "KATANA_A", "")], MASKB=[("MASK", "MASK_B", "")])')
r('else (.55, .07, .05) if nm == "HALF"','else (.55, .07, .05) if nm in ("HALF", "MASKB")')
a=s.index('    if sid == "S07":\n'); b=s.index('    if sid == "S08" or sid == "S09":')
s=s[:a]+'''    if sid == "S07":
        T = math.radians(9.3); M = Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))).to_4x4(); Rm = Matrix.Rotation(-math.radians(4), 4, 'Y') @ Matrix.Rotation(-T, 4, 'X') @ M; C = Vector((0, 0, 1.42))
        ji = Vector((-.0024, -.0005 + 3.94 - math.sqrt(3.94 ** 2 - .16), .40)); B = Matrix.Translation(C - (Rm @ ji)) @ Rm; e = part("BLADE", c); l, ro, _ = B.decompose(); e.location = l; e.rotation_quaternion = ro
        for o in e.children:
            for m in o.data.materials: m.diffuse_color = (*m.diffuse_color[:3], .45)
        # what the steel mirrors = the mask standing behind it on the straight view axis, left-right swapped
        f = part("MASKB", c); D = json.load(open(P("core/cams/S07.json")))["f"]
        for i in range(N + 2):
            q = Quaternion(D[i]["quat"]); v = q @ Vector((0, 0, -1)); u = min(1, max(0, (i + 30) / 114)); u = u * u * (3 - 2 * u); d = .13 + 1.7 * (.5 / 1.7) ** u; Q = (-v).to_track_quat('-Y', 'Z'); S_ = Matrix.Diagonal((-1, 1, 1, 1))
            f.scale = (-1, 1, 1); key(f, "rotation_quaternion", {i: Q}); key(f, "location", {i: Vector(D[i]["loc"]) + v * d - Q @ Vector((0, -.115, 1.60))})
'''+s[b:]
open(p,'w').write(s)
for p in ('work/CAM/animatic.sh','work/CAM/picks.sh'):
    s=open(p).read(); s=s.replace(" HALF; do"," HALF BLADE MASKB; do"); open(p,'w').write(s)
