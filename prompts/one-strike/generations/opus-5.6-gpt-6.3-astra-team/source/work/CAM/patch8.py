p='work/CAM/shots.py'; s=open(p).read()
a=s.index("def eye(who"); b=s.index("TSUBA4 =")
s=s[:a]+'''_R0 = np.eye(4); _y = nrm(V(0, -.02, .19)); _R0[:3, 0] = (1, 0, 0); _R0[:3, 1] = _y; _R0[:3, 2] = np.cross(V(1, 0, 0), _y); _R0[:3, 3] = (0, -.03, 1.56)
def headM(who, pose): return np.array(json.load(open(os.path.join(R, f"core/pose_{who}_{pose}.json")))["head"]) @ np.linalg.inv(_R0)
# mask landmarks in the rest pose, side +1 = the character's left. Camera side (-Y) is A's right, B's left
LM = dict(eye=(.034, -.142, 1.636), nose=(0, -.185, 1.60), chin=(0, -.175, 1.50), mouth=(.034, -.168, 1.553), centre=(0, -.17, 1.592), tusk=(.030, -.182, 1.578), brow=(0, -.17, 1.668))
def lm(who, pose, k, near=True):
    x, y, z = LM[k]; s = (-1 if who == "A" else 1) * (1 if near else -1); return (headM(who, pose) @ V(x * s, y, z, 1))[:3]
def hdir(who, pose, yaw, pitch):
    """unit vector from the face to a camera standing yaw deg round towards the camera side (-Y) and pitch deg above the face's own axis"""
    y, q = np.radians(np.asarray(yaw, float)), np.radians(np.asarray(pitch, float)); s = -1 if who == "A" else 1
    d = np.stack([s * np.sin(y) * np.cos(q), -np.cos(y) * np.cos(q), np.sin(q)], -1); return d @ headM(who, pose)[:3, :3].T
def geo(a, b, c): return np.exp(np.log(a) + (np.log(b) - np.log(a)) * c)      # zoom-like even push
def dist(H, lens): return H * lens / 20.25
CROSS = V(*json.load(open(os.path.join(R, "core/clash.json")))["contact"]); HA, HB = lm("A", "CLASH", "centre"), lm("B", "CLASH", "centre")
A_FACE, B_FACE = lm("A", "STANCE", "centre"), lm("B", "STANCE", "centre")
'''+s[b:]
a=s.index("def s01():"); b=s.index("# ===== S04 DRAW")
s=s[:a]+'''def s01():
    N = 108; n = np.arange(N + 2); rack0, rack1 = 68, 98; D0 = .0835
    dt = keys(N, {0: .0015, 68: .0015, 84: .004, 108: .004}, 2); v = 8.5
    t = np.concatenate([[0], np.cumsum(dt)[:-1]]); t -= t[1]
    vc = v * dt * (1 - smooth(np.clip((n - 60) / 40, 0, 1))); zc = -np.cumsum(vc); zc = zc - zc[-1] + .22        # falls with the drop, then brakes just above the water
    zd = zc[1] - v * (t - t[1]); f0 = .045; near = D0 - .004
    fd = np.exp(keys(N, {0: np.log(near), rack0: np.log(near), 80: np.log(.38), 90: np.log(2.7), rack1: np.log(8.42), 109: np.log(8.42)}, 2.2))
    m = 1 / (1 - f0 / np.maximum(fd, near)); k = (146. / (f0 * 1000) - 1) / (1 / (1 - f0 / near) - 1); lens = f0 * 1000 * (1 + (m - 1) * k); lens = gaussian_filter1d(lens, 1.5, mode='nearest')
    ap = np.exp(keys(N, {0: np.log(.0015), rack0: np.log(.0015), 88: np.log(.010), rack1: np.log(.030), 109: np.log(.030)}, 3))
    loc = np.stack([keys(N, {0: .10, 66: .04, 108: 0.}, 6), keys(N, {0: -8.55, 70: -8.55, 109: -8.40}, 5), zc], 1)
    pit = np.tan(np.radians(keys(N, {0: 4.6, 60: 3.9, 100: 2.4, 108: 2.3}, 8)))
    look = np.stack([0 * n, 0 * n, loc[:, 2] + 8.5 * pit], 1)
    r = np.array([aim(loc[i], look[i], (0, 0), lens[i]) for i in range(N + 2)]); fw, rt, up = r[:, 2], r[:, 0], r[:, 1]
    W = 36 / 146. * D0; drop = loc + fw * D0 + rt * W * -.045 + up * W * .012; rel = zd - zc; drop[:, 2] += rel - rel[1]
    shot("S01", "RAIN", N, "STANCE", loc, look, (0, 0), lens, lens / 1000 / ap, fd, dt,
         dict(camera_brakes=60, drop_leaves=67, rack=rack0, rack_done=rack1), dict(A_face=A_FACE, B_face=B_FACE, drop=drop[1]),
         "Drop diameter 8 mm, 70 % of frame height, a little left of centre, centre = tracks.drop (falls 8.5 m/s, camera with it). Lens breathing 146->50 is real macro behaviour during the rack. Ends 22 cm above the water, horizon at 37 %.", shake=.0009, seed=11, tracks=dict(drop=drop))
# ===== S02 BLACK =====
def s02():
    N = 72; c = lin(N, 0., 1., .3, .3); e, m_ = lm("A", "STANCE", "eye"), lm("A", "STANCE", "mouth"); L = 180.
    H = geo(.205, .098, c); aimp = e + (m_ - e) * (.30 * c)[:, None]
    loc = aimp + hdir("A", "STANCE", 40 - 9 * c, -7 + 5 * c) * dist(H, L)[:, None]
    shot("S02", "MASK", N, "STANCE", loc, aimp, np.stack([-.07 + .015 * c, .095 - .03 * c], 1), L, 6.3 + 1.2 * c, e, .0025,
         dict(breath=14, eye_glint=50), dict(face=A_FACE, eye=e, mouth=m_), "Mask only: eyes on the upper third, chin just in at f1; ends on one eye, cheek wrinkles, nose, mouth corner. Focus on the near eye.", seed=22, handloc=.0008, shake=.0022)
# ===== S03 RED =====
def s03():
    N = 66; c = lin(N, 0., 1., .3, .3); q = lin(N, 0., 1., .1, .4); L = 150.; e, tk, ce = lm("B", "STANCE", "eye"), lm("B", "STANCE", "tusk"), lm("B", "STANCE", "centre")
    g = smooth(np.clip((np.arange(N + 2) - 4) / 52, 0, 1)); tip = tk + V(0, 0, -.004); aimp = ce + (tip - ce) * g[:, None]
    H = geo(.27, .105, c); loc = aimp + hdir("B", "STANCE", 27 + 14 * q, -13 + 5 * c) * dist(H, L)[:, None]
    f = smooth(np.clip((np.arange(N + 2) - 20) / 20, 0, 1)); fp = e + (tip - e) * f[:, None]
    shot("S03", "HAIR", N, "STANCE", loc, aimp, np.stack([.03 + .09 * g, .01 + .0 * g], 1), L, 6.3 + 1.7 * c, fp, .0025,
         dict(lightning=9, lightning2=30, rack_tusk=24, tusk_drop=40), dict(face=B_FACE, eye=e, tusk=tk), "Below his chin looking up, mask 70 % of the height; the slider arcs in and lands on the near tusk (right third) with its hanging drop.", seed=33, handloc=.0008, shake=.0022)
'''+s[b:]
a=s.index("def s05():"); b=s.index("# ===== S06 SPLIT")
s=s[:a]+'''def s05():
    N = 54; hit = 7; n = np.arange(N + 2)
    loc = np.stack([lin(N, FOOT[0] + .36, FOOT[0] + .41, 0, .5), lin(N, FOOT[1] - .44, FOOT[1] - .48, 0, .5), keys(N, {1: .042, 7: .038, 14: .044, 54: .062}, 3)], 1)
    P = np.stack([0 * n + FOOT[0] + .02, 0 * n + FOOT[1], 0 * n + .06], 1)
    kick = np.where(n >= hit, np.exp(-(n - hit) / 5.) * np.sin((n - hit) * 1.15), 0)
    shot("S05", "SPLASH", N, "CLASH", loc, P, np.stack([-.10 + 0 * n, -.155 + .010 * kick], 1), 22, 4.0, FOOT + V(.06, -.04, .06), np.where(n < 6, .006, .0010),
         dict(foot_hit=hit), dict(foot=FOOT, lens=loc[1]), "22 mm, 4 cm above the water, half a metre from the foot: leg and crown tower, rim drops come at the lens.", seed=55, handloc=.0008, shake=.0025)
'''+s[b:]
a=s.index("def s08():"); b=s.index("# ===== S09 ORBIT")
s=s[:a]+'''def s08():
    N = 72; hit = 10; n = np.arange(N + 2); L = 135.; c = lin(N, 0., 1., 0, .2); sep = abs(HB[0] - HA[0]); mid = (HA + HB) / 2
    W = geo(sep / .50, sep / .60, c); az = np.radians(-94 + 5 * c); d = W * L / 36
    aimp = V(mid[0], mid[1], (mid[2] * .62 + CROSS[2] * .38)); loc = aimp + np.stack([d * np.cos(az), d * np.sin(az), -.10 + .04 * c], 1)
    kick = np.where(n >= hit, np.exp(-(n - hit) / 6.) * np.sin((n - hit) * 1.3), 0); near = V(0, min(HA[1], HB[1]) - .03, HA[2])
    shot("S08", "SPARKS", N, "CLASH", loc, aimp, np.stack([.004 * kick, .007 * kick], 1), L, 4.0, V(0, -.05, 1.35), 
         keys(N, {0: .005, 7: .004, 12: .0011, 44: .0009, 62: .0004, 73: .00012}, 1.2),
         dict(contact=hit, bloom_peak=13), dict(cross=CROSS, A_mask=HA, B_mask=HB), "135 mm compresses the two masks against the crossed blades; push while they shove in. Impact shudder at contact, then time drains away into S09.", seed=88, handloc=.002)
'''+s[b:]
a=s.index("def s10():"); b=s.index("for f in (s01")
s=s[:a]+'''def s10():
    N = 96; splash = 58; L0 = V(-2.45, -3.50, .070); L = 28.; T = V(-.55, 0, 0)
    fh = nrm((T - L0) * V(1, 1, 0)); rh = V(fh[1], -fh[0], 0); land = L0 * V(1, 1, 0) + fh * .50 + rh * .13 + V(0, 0, .035)
    c = lin(N, 0., 1., 0, .35); loc = L0 + fh * (-.07 + .07 * c)[:, None] + V(0, 0, 1) * (.012 * (1 - c))[:, None]
    n = np.arange(N + 2); kick = np.where(n >= splash, np.exp(-(n - splash) / 4.) * np.sin((n - splash) * 1.2), 0)
    fd = 1 / keys(N, {0: 1 / 3.7, splash - 2: 1 / 3.7, splash + 8: 1 / .475, 97: 1 / .475}, 1.4)
    P = np.stack([0 * n + T[0], 0 * n, .070 + np.hypot(T[0] - L0[0], L0[1]) * np.tan(np.radians(11.0 - .8 * c))], 1)
    shot("S10", "LEGS", N, "AFTER", loc, P, np.stack([0 * n, .004 * kick], 1), L, 2.8, fd, 1 / 24,
         dict(time_resumes=1, mask_falls=splash - 5, mask_splash=splash, rack=splash - 2), dict(mask_land=land, A=V(1.7, 0, 0), B=V(-1.7, 0, 0)),
         "Real time. Half mask falls from above frame, lands 0.5 m from the lens, lower right third, ~45 % of frame height.", seed=110, shake=.0012, handloc=.0015)
'''+s[b:]
open(p,'w').write(s)
p='work/CAM/build.py'; s=open(p).read(); s=s.replace("theirs=('S06',)","theirs=('S06', 'S07')"); open(p,'w').write(s)
# --- previz: real court positions, mirror water
p='work/CAM/previz.py'; s=open(p).read()
a=s.index("def env(c):"); b=s.index("def fighter(")
s=s[:a]+'''def env(c):
    w = mat("water", (.10, .13, .17)); w.diffuse_color = (.07, .10, .14, .55); st = mat("stone", (.20, .22, .25)); wood = mat("wood", (.22, .14, .10)); glow = mat("glow", (1, .62, .25)); tr = mat("tree", (.07, .10, .10))
    global WATER; WATER = coll("WATER"); box("floor", (-40, -40, -.002), (40, 40, 0), w, WATER)
    for x in (2.2, 5.6, 8.6):
        for q in (-x, x): box("post", (q - .28, 17, .78), (q + .28, 17.6, 6.2), wood, c)
    box("plat", (-10, 15.4, 0), (10, 23, .78), st, c); box("beam", (-9.5, 16.9, 4.6), (9.5, 17.5, 5.4), wood, c); box("eave", (-11, 14.2, 6), (11, 15, 6.4), tr, c); box("roof", (-9.5, 15.5, 6.4), (9.5, 20, 11), wood, c); box("eave2", (-12, 15, 11), (12, 24, 13), tr, c); box("back", (-9, 23, 0), (9, 23.2, 6), tr, c)
    ball("biglan", (0, 17, 3.15), 1, glow, c, (.62, .62, .85))
    for x in (3.2, 4.6, 6.5, 7.7):
        for q in (-x, x): ball("lan", (q, 16.6, 3.4), 1, glow, c, (.2, .2, .3))
    for y in (2.6, 6.4, 10.2, -4.4, -8.6, -12.8):
        for x in (-5.7, 5.7): box("lb", (x - .16, y - .16, 0), (x + .16, y + .16, 1.35), st, c); box("lg", (x - .15, y - .15, 1.35), (x + .15, y + .15, 1.68), glow, c); box("lr", (x - .36, y - .36, 1.68), (x + .36, y + .36, 1.85), st, c)
    box("hall", (-13.4, -22, 0), (-.6, -18.6, 5), wood, c); box("shoji", (-12, -18.6, .8), (-2, -18.55, 2.6), glow, c)
    for y in (-22, 22): box("wall", (-22, y - .2, 0), (22, y + .2, 2.1), st, c)
    for x in (-22, 22): box("wall", (x - .2, -22, 0), (x + .2, 22, 2.1), st, c)
    import random; r = random.Random(3)
    for i in range(70):
        an = r.uniform(0, 6.283); d = r.uniform(28, 38); x, y = d * math.cos(an), d * math.sin(an); h = r.uniform(12, 24)
        mesh("tree", [(x - 2.4, y, 0), (x + 2.4, y, 0), (x, y - 2.4, 0), (x, y + 2.4, 0), (x, y, h)], [(0, 1, 4), (2, 3, 4)], tr, c)
def mirror(cols):
    for q in cols:
        e = bpy.data.objects.new("MIR", None); e.instance_type = 'COLLECTION'; e.instance_collection = q; e.scale = (1, 1, -1); WATER.objects.link(e)
'''+s[b:]
def r(a,b):
    global s; assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
r("    linear(); cam.apply(sid)\n","    if sid in ('S01', 'S05', 'S09', 'S10'): mirror([c] + [bpy.data.collections[x] for x in ('FZ_A', 'FZ_B') if x in bpy.data.collections])\n    linear(); cam.apply(sid)\n")
r('(who, pose = w' if False else '            co = frozen(w, pose, c)\n','            co = frozen(w, "DRAW" if sid == "S04" and w == "A" else pose, c)\n')
r('src = P("publish", f"SAM_{who}_{pose}.blend")','real = "STANCE" if pose == "DRAW" else pose; hide = "kusazuri_|sode|haidate|tail|splints.R|elbow.R|upperplates.R|cloth.R|lacing.R|mail.R|links.R|stitch.R|seam.R|robe|trousers|suneate" if pose == "DRAW" else "POSE_body|narrow"; src = P("publish", f"SAM_{who}_{real}.blend")')
r("co = fighter(who, pose, c, None); break","co = fighter(who, real, c, None); break")
r("names = {o.name for o in list(co.all_objects) + list(c.objects) if not o.hide_render}","import re; full_ = sum(o.name.startswith(('LEGS', 'CLOTH')) for o in co.all_objects) > 6; names = {o.name for o in list(co.all_objects) + list(c.objects) if not o.hide_render and not (re.search(hide, o.name) and (full_ or pose == 'DRAW'))}")
open(p,'w').write(s)
p='work/CAM/animatic.sh'; s=open(p).read(); s=s.replace("A_AFTER B_AFTER; do","A_AFTER B_AFTER A_DRAW; do"); open(p,'w').write(s)
