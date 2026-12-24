"""POSE: the two fighters. Poses, solver (legs + arms from the sword), assembler, per-shot animation.
Shots:   import samurai; c = samurai.load('A','CLASH'); samurai.animate(c, 'S09')      # c = the SAM collection
Rebuild: tools/q.py cpu -- --python core/samurai.py -- build A_CLASH B_CLASH ...  (no names = all six)
Pose space (F,L,U) = metres forward / to the character's left / up, origin on the water under the fighter.
Rotations are (yaw, pitch, roll) degrees: yaw + = turns to own left, pitch + = leans forward, roll + = leans to own left."""
import bpy, os, sys, math, json, copy, time as _time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
rad = math.radians
J = {k: (Vector(a), Vector(b), p) for k, (a, b, p) in json.load(open(P("core", "joints.json"))).items()}
GROUND = -0.016      # height of the body's sole on the stone (stone at -0.03, sandal ~1.2 cm)
PARTS = ["KABUTO", "MASK", "HAIR", "CUIRASS", "SLEEVES", "LEGS", "HANDS", "KATANA", "CLOTH"]

# ------------------------------------------------------------------ poses
SAYA = dict(p=(.12, .235, .125), d=(-.86, .40, -.27), e=(-.25, .1, .95))      # scabbard mouth, relative to the pelvis joint, turns with the pelvis
POSES = {
 "A_STANCE": dict(place=(-1.9, 0, 0), pelvis=(.08, 0, .63), pelvis_r=(30, 18, 0), spine=(-6, 12, 0), chest=(-10, 12, -4), head=(-4, 4, -3),
    footR=(.46, -.11, -4, 0), footL=(-.56, .20, 40, 26), kneeR=(1, -.22, 0), kneeL=(1, .55, 0),
    sheathed=True, saya=dict(p=(.299, .225, .183), d=(-.827, .507, -.244), e=(.157, .625, .765)), hands="draw"),
 "B_STANCE": dict(place=(1.9, 0, 180), pelvis=(0, 0, .78), pelvis_r=(-30, 5, 0), spine=(4, 3, 0), chest=(8, 7, 2), head=(3, 14, 3),
    footL=(.42, .08, 4, 0), footR=(-.40, -.19, -46, 8), kneeL=(1, .1, 0), kneeR=(1, -.6, 0),
    sword=dict(p=(.30, -.23, 1.30), d=(-.30, -.27, .91), e=(.94, -.10, .28)), hands="grip", grip_turn=dict(L=(-12, 0)), elbowR=(-.2, -1, -.4), elbowL=(.3, .5, -1)),
 "A_CLASH": dict(place=(-.682, 0, 0), pelvis=(-.0276, .0038, .728), pelvis_r=(27.6163, 15.8657, -.9462), spine=(-6.712, 13.791, -1.1172), chest=(-.8674, 16.5215, -5.3715), grip_turn=dict(R=(15, -.0015)), elbow_w=0., head=(-22, -6, -5),
    footR=(.50, -.13, 0, 0), footL=(-.60, .17, 34, 40), kneeR=(1, -.20, 0), kneeL=(1, .30, 0), clash=1, hands="grip", elbowR=(-.2, -.7, -1), elbowL=(-.2, .7, -1)),
 "B_CLASH": dict(place=(.692, 0, 180), pelvis=(-.0302, .0046, .728), pelvis_r=(20.738, 16.8179, -.9507), spine=(-4.8218, 14.9208, -1.0279), chest=(-1.0118, 13.633, -3.8502), grip_turn=dict(R=(15, -.0005)), elbow_w=.23, head=(22, -6, -3),
    footR=(.46, -.14, -2, 0), footL=(-.59, .17, 30, 42), kneeR=(1, -.24, 0), kneeL=(1, .25, 0), clash=-1, hands="grip", elbowR=(-.2, -.7, -1), elbowL=(-.2, .7, -1)),
 "A_AFTER": dict(place=(1.7, 0, 0), pelvis=(0, 0, .48), pelvis_r=(18, 24, 0), spine=(-8, 11, 0), chest=(-14, 8, -4), head=(-6, 10, -4),
    footR=(.56, -.13, -2, 0), footL=(-.75, .17, 44, 30), kneeR=(1, -.25, 0), kneeL=(1, .5, 0),
    sword=dict(p=(.867, -.279, .69), d=(.938, -.333, .06), e=(-.187, -.724, -.663)), hands="grip", elbowR=(-.2, -.5, -1), elbowL=(-.2, .3, -1)),
 "B_AFTER": dict(place=(-1.7, 0, 180), pelvis=(.02, 0, .85), pelvis_r=(18, 2, -3), spine=(-3, 6, 2), chest=(-6, 8, 4), head=(6, 24, 5),
    footR=(.27, -.14, -8, 0), footL=(-.25, .16, 36, 10), kneeR=(1, -.15, 0), kneeL=(1, .4, 0),
    sword=dict(p=(.482, -.218, .76), d=(.769, -.372, -.52), e=(-.627, -.287, -.724)), hands="grip", elbowR=(-.4, -.6, -.8), elbowL=(-.4, .6, -.8)),
}
# the crossing of the two blades (world space)
CONTACT = dict(p=(0, 0, 1.42), n=(1, .708, 0), spread=37.5, along=.355)

def clash_sword(side, c=CONTACT):
    """world tsuba, blade dir, edge dir. side 1 = A, -1 = B. Edges meet edge to edge at c['p']."""
    n = Vector(c["n"]).normalized(); h = Vector((n.y, -n.x, 0)).normalized(); up = h.cross(n)
    if up.z < 0: up = -up
    if h.x < 0: h = -h
    a = rad(c["spread"]); d = (up * math.cos(a) + h * math.sin(a) * side).normalized(); e = n * side
    # the blade is curved: put its edge point at z = along exactly on the contact, its local edge line along d
    z = c["along"]; R = 3.94; y = .0155 + R - math.sqrt(R * R - z * z) - (.031 - .010 * z / .6775); sl = z / R + .010 / .6775; k = 1 / math.hypot(1, sl)
    Z = (d + e * sl) * k; Y = (d * sl - e) * k; p = Vector(c["p"]) + e * c.get("bite", .0004) - Y * y - Z * z
    return p, Z, -Y

# ------------------------------------------------------------------ solver
def V(t): return Vector((t[1], -t[0], t[2]))
def R3(ypr):
    y, p, r = [rad(a) for a in ypr]; return Matrix.Rotation(y, 3, 'Z') @ Matrix.Rotation(p, 3, 'X') @ Matrix.Rotation(r, 3, 'Y')
def frame(d, h):
    d = d.normalized(); h = (h - d * h.dot(d)).normalized(); return Matrix((d, h, d.cross(h))).transposed()
def M4(R, head_pose, head_rest): return Matrix.Translation(head_pose) @ R.to_4x4() @ Matrix.Translation(-head_rest)
def sword_matrix(p, d, e):
    z = Vector(d).normalized(); y = -Vector(e); y = (y - z * y.dot(z)).normalized(); x = y.cross(z)
    return Matrix.Translation(p) @ Matrix((x, y, z)).transposed().to_4x4()
def draw_matrix(m, R=3.94, y0=3.9555):
    """sword pulled m metres out of the scabbard: pure rotation about the blade's own circle (KATANA's geometry)"""
    return Matrix.Translation((0, y0, 0)) @ Matrix.Rotation(m / R, 4, 'X') @ Matrix.Translation((0, -y0, 0))
def place_matrix(pose):
    x, y, h = pose["place"]; return Matrix.Translation((x, y, 0)) @ Matrix.Rotation(rad(h + 90), 4, 'Z')
def grip():
    g = dict(R=dict(p=(-.045, .03, -.075), d=(.45, -.62, .64)), L=dict(p=(.045, .03, -.215), d=(-.45, -.62, .64)))   # wrist, forearm direction (elbow -> wrist)
    try:
        for k, v in json.load(open(P("core", "grip.json"))).items():
            if isinstance(v, dict) and ("wrist" in v or "p" in v): g[k] = dict(p=v.get("wrist", v.get("p")), d=v.get("forearm_dir", v.get("d")), **{a: b for a, b in v.items() if a.startswith("hand")})
    except FileNotFoundError: pass
    return g
def ik(a, b, l1, l2, pole):
    v = b - a; L = v.length; m = (l1 + l2) * .995; gap = max(0, L - m); L = min(L, m); L = max(L, abs(l1 - l2) + .01); w = v.normalized()
    p = pole - w * pole.dot(w); p = p.normalized() if p.length > 1e-6 else w.orthogonal()
    c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); k = a + w * l1 * c + p * l1 * math.sqrt(max(0, 1 - c * c))
    return k, a + w * L, p.cross(w), gap
def do_clear(D, w):
    """metres from point w (pose space) to the outside of the cuirass / skirt top (elliptic fit to the published part)"""
    m = 9.
    for b, za, zb, rx, yf, yb in (("spine", 1.0, 1.24, .195, .185, .14), ("chest", 1.22, 1.45, .195, .185, .145), ("pelvis", .72, 1.05, .215, .20, .17)):
        q = D[b].inverted() @ w
        if za - .03 < q.z < zb + .03: m = min(m, (math.sqrt((q.x / rx) ** 2 + (q.y / (yf if q.y < 0 else yb)) ** 2) - 1) * .19)
    return m
def elbow_pole(S, W, l1, l2, fd, want, D, s, ww=.8):
    """turn the elbow round the shoulder-wrist line: straight wrist first, then the wanted side, never into the ribs"""
    w = (W - S).normalized(); a = w.orthogonal().normalized(); b = w.cross(a); wn = None
    if want is not None: q = want - w * want.dot(w); wn = q.normalized()
    ca = D["pelvis"] @ Vector((0, 0, 1.0)); cb = D["chest"] @ Vector((0, 0, 1.36)); ab = cb - ca
    def cost(t):
        p = a * math.cos(t) + b * math.sin(t); E, W2, _, _ = ik(S, W, l1, l2, p); c = math.degrees((W2 - E).angle(fd)) / 30; c = c * c
        if wn is not None: c += ww * (1 - p.dot(wn))
        for x in (E, (E + W2) / 2, E * .2 + W2 * .8): c += (max(0, .058 - do_clear(D, x)) * 40) ** 2
        return c
    n = 48; t = min((2 * math.pi * i / n for i in range(n)), key=cost); lo, hi = t - 2 * math.pi / n, t + 2 * math.pi / n
    for _ in range(22):
        m1 = lo + (hi - lo) * .382; m2 = lo + (hi - lo) * .618
        if cost(m1) < cost(m2): hi = m2
        else: lo = m1
    t = (lo + hi) / 2; return a * math.cos(t) + b * math.sin(t)
def hand_turn(pose, s):
    """small roll of a hand round the hilt (deg) and slide along it (m): pose['grip_turn'] = {'R': (deg, m)}; the hand mesh gets the same matrix in build()"""
    a, z = pose.get("grip_turn", {}).get(s, (0, 0)); return Matrix.Translation((0, 0, z)) @ Matrix.Rotation(rad(a), 4, 'Z')
def solve(pose, report=None):
    """pose dict -> {bone: 4x4 that moves rest-space points to pose space}; includes 'sword' and 'saya' (katana frame -> pose space)."""
    D = {"root": Matrix.Identity(4)}; g = grip()
    def fk(b, R):
        h, t, par = J[b]; D[b] = M4(R, D[par] @ h, h); return R
    Rp = R3(pose["pelvis_r"]); D["pelvis"] = M4(Rp, V(pose["pelvis"]), J["pelvis"][0])
    Rs = fk("spine", Rp @ R3(pose["spine"])); Rc = fk("chest", Rs @ R3(pose["chest"])); Rh = R3(pose["head"])
    Rn = Rc.to_quaternion().slerp(Rh.to_quaternion(), .5).to_matrix(); fk("neck", Rn); fk("head", Rh)
    # sword + scabbard
    s = pose.get("saya", SAYA); pj = V(pose["pelvis"]); Rl = Matrix.Rotation(rad(pose["pelvis_r"][0]), 3, 'Z')
    if "saya" in pose: Rl = Matrix.Identity(3)
    D["saya"] = sword_matrix(pj + Rl @ V(s["p"]), Rl @ V(s["d"]), Rl @ V(s["e"]))
    if pose.get("sheathed"): D["sword"] = D["saya"] @ draw_matrix(pose.get("drawn", 0))
    elif "clash" in pose:
        i = place_matrix(pose).inverted(); p, d, e = clash_sword(pose["clash"], pose.get("contact", CONTACT)); r = i.to_3x3()
        p = p + e * pose.get("sword_in", 0) + Vector(pose.get("sword_off", (0, 0, 0))); q = Matrix.Rotation(pose.get("sword_back", 0), 3, d.cross(e)) ; d, e = q.transposed() @ d, q.transposed() @ e
        D["sword"] = sword_matrix(i @ p, r @ d, r @ e)
    else: w = pose["sword"]; D["sword"] = Matrix.Translation(V(pose.get("sword_shift", (0, 0, 0)))) @ sword_matrix(V(w["p"]), V(w["d"]), V(w["e"]))
    # arms
    for s in "RL":
        if s == "L" and pose["hands"] == "draw": m = D["saya"]; gg = g.get("SAYA_L", dict(p=(.05, .02, .045), d=(-.55, -.35, -.75))); gp = Vector(gg["p"]); gd = Vector(gg["d"])
        else: m = D["sword"]; T = hand_turn(pose, s); gp = T @ Vector(g[s]["p"]); gd = T.to_3x3() @ Vector(g[s]["d"])
        W = m @ gp; fd = (m.to_3x3() @ gd).normalized()
        b = "clav." + s; h, t, _ = J[b]; c0 = D["chest"] @ h; r = (Rc @ (t - h)).normalized(); w = (W - (c0 + Rc @ (t - h)))
        far = min(1, max(0, (w.length - .30) / .22)); q = r.rotation_difference(w.normalized()); ang = min(q.angle, rad(pose.get("clav", 24)) * (.35 + .65 * far))
        Rk = Matrix.Rotation(ang, 3, q.axis) @ Rc if q.angle > 1e-4 else Rc; fk(b, Rk)
        uh, ut, _ = J["upperarm." + s]; fh, ft, _ = J["forearm." + s]; l1 = (ut - uh).length; l2 = (ft - fh).length
        S = D[b] @ uh
        pole = elbow_pole(S, W, l1, l2, fd, V(pose["elbow" + s]) if "elbow" + s in pose else None, D, s, pose.get("elbow_w", .8))
        E, W2, hinge, gap = ik(S, W, l1, l2, pole); h0 = (ut - uh).cross(ft - fh)
        if report is not None: report.append(f"arm {s}: reach {(W-S).length/(l1+l2):.2f} gap {gap*100:.1f}cm wrist-bend {math.degrees((W2-E).angle(fd)):.0f}")
        D["upperarm." + s] = M4(frame(E - S, hinge) @ frame(ut - uh, h0).transposed(), S, uh)
        Rf = frame(W2 - E, hinge) @ frame(ft - fh, h0).transposed(); D["forearm." + s] = M4(Rf, E, fh)
        D["hand." + s] = M4(Rf, W2, J["hand." + s][0])
    # legs
    for s in "RL":
        F, Lf, yaw, heel = pose["foot" + s]; an, ball, _ = J["foot." + s]; th, tt, _ = J["thigh." + s]; sh, st, _ = J["shin." + s]
        up = pose.get("lift" + s, 0); toe = pose.get("toe" + s, 0); rest = math.degrees(math.atan2(ball.x - an.x, an.y - ball.y))
        B = V((F, Lf, ball.z + GROUND + up)); Ry = Matrix.Rotation(rad(yaw - rest), 3, 'Z'); fw = Matrix.Rotation(rad(yaw), 3, 'Z') @ Vector((0, -1, 0)); ax = Vector((0, 0, 1)).cross(fw) * -1
        ax = fw.cross(Vector((0, 0, 1))) * -1; Rf = Matrix.Rotation(rad(heel), 3, ax) @ Ry
        A = B + Rf @ (an - ball); H = D["pelvis"] @ th; l1 = (tt - th).length; l2 = (st - sh).length; kp = V(pose["knee" + s])
        K, A2, hinge, gap = ik(H, A, l1, l2, kp); h0 = (tt - th).cross(st - sh)
        if report is not None: report.append(f"leg {s}: reach {(A-H).length/(l1+l2):.2f} gap {gap*100:.1f}cm")
        D["thigh." + s] = M4(frame(K - H, hinge) @ frame(tt - th, h0).transposed(), H, th)
        D["shin." + s] = M4(frame(A2 - K, hinge) @ frame(st - sh, h0).transposed(), K, sh)
        D["foot." + s] = M4(Rf, A2, an); D["toe." + s] = M4(Matrix.Rotation(rad(toe), 3, ax) @ Ry, D["foot." + s] @ ball, ball)
    return D

def apply(rig, D, frame_no=None):
    for pb in rig.pose.bones:
        if pb.name not in D: continue
        r = pb.bone.matrix_local; dp = D[pb.parent.name] if pb.parent else Matrix.Identity(4)
        l, q, _ = (r.inverted() @ dp.inverted() @ D[pb.name] @ r).decompose(); pb.rotation_mode = 'QUATERNION'
        if frame_no is not None and pb.rotation_quaternion.dot(q) < 0: q.negate()
        pb.location = l; pb.rotation_quaternion = q; pb.scale = (1, 1, 1)
        if frame_no is not None:
            pb.keyframe_insert("location", frame=frame_no); pb.keyframe_insert("rotation_quaternion", frame=frame_no)

# ------------------------------------------------------------------ mannequin parts
def mat(name, col, rough=.6, metal=0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal; m.diffuse_color = (*col, 1); return m
def mesh(name, vs, fs, c, m, bone=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new(name, me); c.objects.link(o); me.materials.append(m)
    if smooth: me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if bone: o["bone"] = bone
    return o
def tube(name, pts, rads, c, m, bone, n=12, flat=1.0, up=Vector((0, 1, 0))):
    vs, fs = [], []; pts = [Vector(p) for p in pts]
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized(); a = t.cross(up); a = a.normalized() if a.length > .01 else t.orthogonal().normalized(); b = t.cross(a)
        for k in range(n): w = 2 * math.pi * k / n; vs.append(p + a * math.cos(w) * rads[i] + b * math.sin(w) * rads[i] * flat)
    for i in range(len(pts) - 1):
        for k in range(n): q = (k + 1) % n; fs.append((i * n + k, i * n + q, i * n + n + q, i * n + n + k))
    fs += [tuple(range(n))[::-1], tuple(range((len(pts) - 1) * n, len(pts) * n))]
    return mesh(name, vs, fs, c, m, bone)
def proxy(part, w, c):
    """grey stand-ins, only for parts nobody has published yet"""
    n = f"POSE_px_{part}_"; g = mat("POSE_grey" + w, (.10, .11, .13) if w == "A" else (.30, .07, .05), .45); st = mat("POSE_steel", (.6, .62, .65), .25, 1); bone_ = mat("POSE_bone" + w, (.55, .42, .15) if w == "A" else (.05, .04, .04), .4)
    if part == "KABUTO":
        vs, fs = [], []; N, K = 32, 10; prof = [(.02, 1.815), (.075, 1.80), (.115, 1.765), (.135, 1.715), (.142, 1.66), (.150, 1.64), (.185, 1.60), (.215, 1.56), (.235, 1.53)]
        for r, z in prof:
            for k in range(N):
                a = 2 * math.pi * k / N; f = max(0, -math.sin(a)); rr = r if z > 1.63 else r * (1 - .25 * f) ; vs.append((rr * math.cos(a), -.03 + rr * math.sin(a) * 1.08, z + (.06 * f if z < 1.63 else 0)))
        for i in range(len(prof) - 1):
            for k in range(N):
                if i >= 5 and 19 <= k <= 28: continue
                q = (k + 1) % N; fs.append((i * N + k, i * N + N + k, i * N + N + q, i * N + q))
        mesh(n + "helm", vs, fs, c, g, "head")
        if w == "A":
            P0 = [(.17 * math.sin(a) * 1.0, -.185, 1.86 - .13 * math.cos(a)) for a in [rad(x) for x in range(-125, 126, 10)]]
            tube(n + "crest", P0, [.004 + .017 * math.cos(rad(x) * .72) for x in range(-125, 126, 10)], c, bone_, "head", 8, .25, Vector((0, 1, 0)))
        else:
            for s in (-1, 1):
                pts = [(s * x, -.10 + y, z) for x, y, z in [(.10, 0, 1.73), (.17, -.01, 1.76), (.235, -.02, 1.82), (.265, -.02, 1.90), (.255, -.01, 1.98), (.22, 0, 2.04)]]
                tube(n + f"horn{s}", pts, [.032, .032, .028, .021, .013, .003], c, bone_, "head")
            if os.path.exists(P("publish", "HAIR.blend")) and "HAIR" not in SKIP: return
            vs = [(x * wd, .11 + .03 * i + .02 * math.cos(x * 9), 1.72 - .09 * i) for i, wd in enumerate([.10, .17, .21, .22, .19, .12]) for x in [-1 + .2 * k for k in range(11)]]
            mesh(n + "mane", vs, [(i * 11 + k, i * 11 + k + 1, i * 11 + k + 12, i * 11 + k + 11) for i in range(5) for k in range(10)], c, mat("POSE_white", (.6, .58, .52)), "chest")
    if part == "MASK":
        vs, fs = [], []; N, K = 13, 8
        for i in range(K):
            z = 1.70 - i * .022; r = .098 - .0008 * i * i
            for k in range(N): a = rad(-80 + 160 * k / (N - 1)); vs.append((r * math.sin(a) * .85, -.045 - r * math.cos(a) - (.02 * math.exp(-((k - 6) / 1.2) ** 2 - ((i - 3.5) / 1.5) ** 2)), z))
        mesh(n + "mask", vs, [(i * N + k, i * N + k + 1, i * N + N + k + 1, i * N + N + k) for i in range(K - 1) for k in range(N - 1)], c, mat("POSE_mask" + w, (.05, .05, .055) if w == "A" else (.42, .05, .03), .35), "head")
    if part == "KATANA":
        pts = []; rows = 24
        vs = []; fs = []
        for i in range(rows + 1):
            t = i / rows; z = t * .71; cv = -.016 * 4 * t * (1 - t) * -1; h = .015 if t < .95 else .015 * (1 - t) / .05 + .0005; y = .0 + cv - (.0 if t < .95 else .0)
            vs += [(0, y - h, z), (.0032, y + h * .2, z), (0, y + h, z), (-.0032, y + h * .2, z)]
        for i in range(rows):
            for k in range(4): q = (k + 1) % 4; fs.append((i * 4 + k, i * 4 + q, i * 4 + 4 + q, i * 4 + 4 + k))
        mesh(n + "blade", vs, fs, c, st, "sword", False)
        tube(n + "tsuba", [(0, 0, -.003), (0, 0, .003)], [.038, .038], c, g, "sword", 24); tube(n + "grip", [(0, 0, -.004), (0, 0, -.26)], [.017, .016], c, mat("POSE_wrap" + w, (.03, .03, .05)), "sword", 12, .75)
        tube(n + "saya", [(0, .016 * 4 * t * (1 - t), .006 + t * .73) for t in [i / 12 for i in range(13)]], [.021] * 12 + [.017], c, g, "saya", 14, .7)
    if part == "HANDS":
        gg = grip(); f = mat("POSE_glove", (.07, .06, .05))
        for s, z in (("R", -.055), ("L", -.20)): tube(n + "fist" + s, [(0, .005, z + .042), (0, .005, z + .036), (0, .005, z - .036), (0, .005, z - .042)], [.026, .040, .040, .026], c, f, "sword", 12); c.objects[-1]["hand"] = s
def body(w, c, rig, have):
    if have is None:
        for o in [x for x in c.objects if x.name.startswith("BODY_")]: bpy.data.objects.remove(o)
        return
    o = next(x for x in c.objects if x.name.startswith("BODY_mesh")); import bmesh
    names = {g.index: g.name for g in o.vertex_groups}; bm = bmesh.new(); bm.from_mesh(o.data); dl = bm.verts.layers.deform.active
    hide = {"hand.L", "hand.R"} | {b for b in have}
    kill = [v for v in bm.verts if sum(x for i, x in v[dl].items() if names[i] in hide) > .5]; bmesh.ops.delete(bm, geom=kill, context='VERTS'); bm.to_mesh(o.data); bm.free()
    m = mat("POSE_under" + w, (.16, .17, .19) if w == "A" else (.24, .15, .13), .8); o.data.materials.clear(); o.data.materials.append(m); o.name = f"POSE_body_{w}"
    for e in [x for x in c.objects if x.name.startswith("BODY_eye")]: bpy.data.objects.remove(e)

# ------------------------------------------------------------------ assembler
def under_robe(c, rig):
    """torso, shoulders and upper arms of the body, 26 mm inside its skin, in the robe's own cloth: closes every gap between robe, armhole and sleeve"""
    src = next((o for o in c.objects if o.name.startswith("BODY_mesh")), None); robe = next((o for o in c.objects if "_robe" in o.name and o.get("part") == "CLOTH"), None)
    if not src or not robe: print("POSE: no under robe", src, robe); return
    import bmesh; keep = {"chest", "spine", "clav.L", "clav.R", "upperarm.L", "upperarm.R"}; gi = {g.index for g in src.vertex_groups if g.name in keep}; me = src.data.copy(); me.name = "POSE_under_robe"; o = src.copy(); o.data = me; o.name = "POSE_under_robe"; c.objects.link(o); o.hide_render = o.hide_viewport = False
    ok = [sum(g.weight for g in v.groups if g.group in gi) > .55 * max(1e-6, sum(g.weight for g in v.groups)) and v.co.z < 1.47 for v in me.vertices]; bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bm.normal_update()
    for v in bm.verts: v.co -= v.normal * .026
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not ok[v.index]], context='VERTS'); bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(None); o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = robe.material_slots[0].material; o["part"] = "CLOTH_UNDER"; me.shade_smooth()
    o.parent = rig; o.parent_type = 'OBJECT'; o.matrix_parent_inverse = Matrix.Identity(4)
    for m in list(o.modifiers): o.modifiers.remove(m)
    m = o.modifiers.new("RIG", 'ARMATURE'); m.object = rig; m.use_deform_preserve_volume = True; bpy.context.view_layer.update()
def trim_under(c):
    """after settle(): cut the under robe away close behind the shoulder guards, they hide it there and it must never show through them"""
    import bmesh; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); u = next((o for o in c.objects if o.name.startswith("POSE_under_robe")), None); sh = [o for o in c.objects if "_sode." in o.name and o.type == 'MESH' and not o.hide_render]
    if not u or not sh: return
    b = _bvh(sh, dg); a, _ = _wm(u, dg); cut = {i for i, q in enumerate(a) if b.find_nearest(Vector(q), .032)[0] is not None}; bm = bmesh.new(); bm.from_mesh(u.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.verts[i] for i in cut], context='VERTS'); bm.to_mesh(u.data); bm.free(); print("POSE: under robe trimmed", len(cut), "of", len(a))
def fix_rig(c, name):
    rig = next(o for o in c.objects if o.type == 'ARMATURE'); rig.name = name; rig.data.name = name; vl = bpy.context.view_layer; vl.objects.active = rig; rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for b in ("sword", "saya"):
        e = rig.data.edit_bones.new(b); e.head = (0, 0, 0); e.tail = (0, 0, .1); e.use_deform = True
    bpy.ops.object.mode_set(mode='OBJECT'); rig.hide_render = True; rig.data.display_type = 'STICK'; return rig
def attach(o, rig):
    b = o.get("bone")
    if b and b in rig.data.bones:
        mw = o.matrix_world.copy(); bn = rig.data.bones[b]; o.parent = rig; o.parent_type = 'BONE'; o.parent_bone = b
        o.matrix_parent_inverse = (bn.matrix_local @ Matrix.Translation((0, bn.length, 0))).inverted(); o.matrix_basis = mw; return
    if any(g.name in rig.data.bones for g in o.vertex_groups):
        o.parent = rig; o.parent_type = 'OBJECT'; o.matrix_parent_inverse = Matrix.Identity(4)
        own = [m for m in o.modifiers if m.type == 'ARMATURE']
        for m in own: m.object = rig
        if not own: m = o.modifiers.new("RIG", 'ARMATURE'); m.object = rig; m.use_deform_preserve_volume = True; o.modifiers.move(len(o.modifiers) - 1, 0)
        return
    print("POSE: no bone and no groups:", o.name)
def share_images():
    """packed textures -> publish/tex/shared/<hash>: the six SAM files share one copy on disk"""
    import hashlib; d = P("publish", "tex", "shared"); os.makedirs(d, exist_ok=True)
    for im in bpy.data.images:
        if im.library or im.source != 'FILE' or not im.packed_file: continue
        b = bytes(im.packed_file.data); ext = {b"\x89PN": ".png", b"\xff\xd8\xff": ".jpg", b"v/1": ".exr"}.get(b[:3], os.path.splitext(im.filepath_raw)[1] or ".png"); f = os.path.join(d, hashlib.sha1(b).hexdigest()[:16] + ext)
        if not os.path.exists(f): t = f + f".{os.getpid()}"; open(t, "wb").write(b); os.replace(t, f)
        im.unpack(method='REMOVE'); im.filepath = f
def part_is_px(o): return o.name.startswith("POSE_px")
def local_groups(t, seen={}):
    for n in (t.nodes if t else ()):
        if n.type == 'GROUP' and n.node_tree and n.node_tree.library:
            g = n.node_tree
            if g not in seen: seen[g] = g.copy(); seen[g].name = g.name; local_groups(seen[g])
            n.node_tree = seen[g]
def take(f, cn, part, c, bone=None):
    """bring one published collection in. Mesh / curve data stays LINKED to publish/<PART>.blend (one copy on disk and in memory), objects and materials are local.
    Shape-keyed data (cloth, mask skin) is appended so that shots can key it."""
    with bpy.data.libraries.load(f, link=True, relative=False) as (_, b): b.collections = [cn]
    lc = b.collections[0]; mm = {}; new = {}
    for o in list(lc.all_objects):
        if o.type == 'ARMATURE' or o.name.startswith("BODY_"): continue
        n = o.copy(); n.name = o.name; new[o] = n; c.objects.link(n); n["part"] = part
        if cn.endswith("_HI") or "_HALF" in cn: n["hi"] = cn; n.hide_render = n.hide_viewport = True      # macro version, the shot switches it on
        if getattr(o.data, "shape_keys", None) or part == "CLOTH": n.data = o.data.copy()      # cloth gets new weights, they live in the mesh
        for sl in n.material_slots:
            m = sl.material
            if m is None: continue
            if m not in mm: mm[m] = m.copy(); mm[m].name = m.name; local_groups(mm[m].node_tree)
            sl.link = 'OBJECT'; sl.material = mm[m]
        if bone: n["bone"] = bone
        if part == "KATANA" and not n.get("bone"): n["bone"] = "saya" if "SAYA" in n.name.upper() else "sword"
    for o, n in new.items():
        if n.parent in new: mi = n.matrix_parent_inverse.copy(); n.parent = new[o.parent]; n.matrix_parent_inverse = mi
        elif n.parent and n.parent.type == 'ARMATURE': n.parent = None
    for n in new.values():
        for m in n.modifiers:
            if m.type == 'HOOK' and m.object in new: m.object = new[m.object]
    for k in lc.keys():
        try: c[f"{part}_{k}"] = lc[k]
        except Exception: pass
    bpy.data.collections.remove(lc)
def cloth_rig(c, key, rig, D):
    """second armature whose REST is the pose the cloth was simulated on: cloth follows the shot's small motion through it"""
    cl = [o for o in c.objects if o.get("part") == "CLOTH"]
    if not cl: return
    import mathutils; PW = place_matrix(POSES[key]); src = bpy.data.objects.get("BODY_mesh") or next(o for o in bpy.data.objects if o.name.startswith("BODY_mesh")); me = src.data; n = len(me.vertices)
    names = [g.name for g in src.vertex_groups]; Wt = np.zeros((n, len(names)), np.float32); co = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", co); co = np.c_[co.reshape(-1, 3), np.ones(n)]
    for v in me.vertices:
        for g in v.groups: Wt[v.index, g.group] = g.weight
    Wt /= np.maximum(Wt.sum(1, keepdims=True), 1e-6); W4 = np.array(PW); pos = np.zeros((n, 3))
    for i, b in enumerate(names):
        if b in D: pos += Wt[:, i:i + 1] * (co @ (W4 @ np.array(D[b])).T)[:, :3]
    idx = np.arange(0, n, 2); kd = mathutils.kdtree.KDTree(len(idx)); [kd.insert(pos[i], int(i)) for i in idx]; kd.balance()
    ad = bpy.data.armatures.new(f"RIGC_{key}"); ro = bpy.data.objects.new(f"RIGC_{key}", ad); c.objects.link(ro); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = ro; bpy.ops.object.mode_set(mode='EDIT')
    for b in names:
        if b in D: e = ad.edit_bones.new(b); e.head = PW @ D[b] @ J[b][0]; e.tail = PW @ D[b] @ J[b][1]
    bpy.ops.object.mode_set(mode='OBJECT'); ro.hide_render = True; ro["cloth_rig"] = 1
    for o in cl:
        m = len(o.data.vertices); q = np.empty(m * 3, np.float32); o.data.vertices.foreach_get("co", q); q = q.reshape(-1, 3); M = np.array(o.matrix_world); q = q @ M[:3, :3].T + M[:3, 3]; key3 = np.round(q / .008).astype(int); loose = any(x in o.name for x in ("tail", "sash", "fray")); _, first, inv = np.unique(key3, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
        near = np.zeros((len(first), len(names)))
        if loose: near[:, names.index("pelvis")] = 1.0          # the torn tail / sash hangs from the belt only
        else:
            for a, i in enumerate(first):
                h = kd.find_n(q[i], 8); near[a] = (1 / (np.array([x[2] for x in h]) + .02)) @ Wt[[x[1] for x in h]]
        near /= near.sum(1, keepdims=True); full = near[inv]
        for i, b in enumerate(names):
            lev = np.round(full[:, i] * 200).astype(int)
            if b not in D or not lev.any(): continue
            g = o.vertex_groups.get(b) or o.vertex_groups.new(name=b)
            for L in np.unique(lev[lev > 0]): g.add(np.nonzero(lev == L)[0].tolist(), L / 200, 'REPLACE')
        md = o.modifiers.new("RIGC", 'ARMATURE'); md.object = ro; o.modifiers.move(len(o.modifiers) - 1, 0)
def apply_cloth(c, key, D, frame_no):
    ro = next((o for o in c.all_objects if o.get("cloth_rig")), None)
    if not ro: return
    P0 = place_matrix(POSES[key]); D0 = solve(POSES[key]) if key not in _D0 else _D0[key]; _D0[key] = D0
    for pb in ro.pose.bones:
        r = pb.bone.matrix_local; l, q, _ = (r.inverted() @ P0 @ D[pb.name] @ D0[pb.name].inverted() @ P0.inverted() @ r).decompose(); pb.rotation_mode = 'QUATERNION'; pb.location = l; pb.rotation_quaternion = q
        pb.keyframe_insert("location", frame=frame_no); pb.keyframe_insert("rotation_quaternion", frame=frame_no)
_D0 = {}
FOLLOW = {0: ("L", .6), 1: ("L", .8), 2: ("L", .4), 5: ("R", .4), 6: ("R", .95)}
def follow_thigh(c, D, D0, frame_no):
    """the laid skirt panels turn with the thigh under them when a shot moves the hips"""
    for o in c.all_objects:
        i = o.name.split("kusazuri_")[-1][:1] if "kusazuri_" in o.name else ""
        if not i.isdigit() or int(i) not in FOLLOW or o.get("hang_axis") is None: continue
        sd, k = FOLLOW[int(i)]; ax = Vector(o["hang_axis"]); pv = Vector(o["pivot"]); rel = lambda X: (X["pelvis"].inverted() @ X["thigh." + sd]).to_3x3(); q = (rel(D) @ rel(D0).inverted()).to_quaternion()
        if q.w < 0: q.negate()
        th = 2 * math.atan2(Vector((q.x, q.y, q.z)).dot(ax), q.w) * k
        if "laid_base" not in o: o["laid_base"] = [x for r_ in o.matrix_basis for x in r_]
        b = list(o["laid_base"]); B = Matrix([b[j:j + 4] for j in range(0, 16, 4)]); o.rotation_mode = 'QUATERNION'; o.matrix_basis = Matrix.Translation(pv) @ Matrix.Rotation(th, 4, ax) @ Matrix.Translation(-pv) @ B
        o.keyframe_insert("location", frame=frame_no); o.keyframe_insert("rotation_quaternion", frame=frame_no)
def soft_time(c, pn, t, frame_no):
    """run the baked cloth and mane motion on the shot's real clock (t = seconds since contact / shot start)"""
    ks = c.get("CLOTH_keys_ms"); hd = {"STANCE": .5, "CLASH": .11, "AFTER": 1.2}[pn]
    for o in c.all_objects:
        sk = getattr(o.data, "shape_keys", None) if o.get("part") == "CLOTH" else None
        if sk and not sk.use_relative and len(sk.key_blocks) > 1:
            fr = [k.frame for k in sk.key_blocks]; ms = list(ks) if ks is not None and len(ks) == len(fr) else [i * 110 / (len(fr) - 1) for i in range(len(fr))]
            sk.eval_time = float(np.interp(t * 1000, ms, fr)); sk.keyframe_insert("eval_time", frame=frame_no)
        m = o.modifiers.get("HAIR_motion")
        if m and HAIRLIB(): HAIRLIB().set_time(o, max(0., min(1., t / hd)), frame=frame_no)
_hl = []
def HAIRLIB():
    if not _hl:
        try: sys.path.insert(0, P("work", "HAIR")); import hairlib; _hl.append(hairlib)
        except Exception as e: print("POSE: hairlib", e); _hl.append(None)
    return _hl[0]
def build(key, out=True):
    w, pn = key.split("_"); s = reset(); name = "SAM_" + key; c = append_collection("publish/BODY.blend", "BODY"); c.name = name; rig = fix_rig(c, "RIG_" + w)
    got = []
    for part in PARTS:
        f = P("publish", part + ".blend"); ok = False
        if part == "CLOTH": f = P("publish", f"CLOTH_{key}.blend")
        if part == "KATANA" and os.path.exists(P("publish", "KATANA_LITE.blend")): f = P("publish", "KATANA_LITE.blend")
        if os.path.exists(f) and part not in SKIP:
            with bpy.data.libraries.load(f) as (lib, _): names = set(lib.collections)
            for cn in [f"{part}_{w}_{pn}", f"{part}_{w}"]:
                if cn not in names: continue
                src = [cn] + ([f"SAYA_{w}"] if part == "KATANA" and f"SAYA_{w}" in names else [])
                if part == "MASK" and key == "B_AFTER": src += [x for x in ("MASK_B_HALF1", "MASK_B_HALF2") if x in names]
                if part == "LEGS" and key == "A_CLASH" and "LEGS_A_HI" in names: src.append("LEGS_A_HI")
                for i, x in enumerate(src): take(f, x, part, c, "saya" if x.startswith("SAYA") else None)
                ok = True; got.append(part); break
        if not ok: proxy(part, w, c)
        elif part == "KATANA" and not any(o.get("bone") == "saya" for o in c.objects):
            n0 = set(c.objects); proxy(part, w, c)
            for o in set(c.objects) - n0:
                if o.get("bone") != "saya": bpy.data.objects.remove(o)
    BODYARGS = (w, c, rig, None if {"CLOTH", "HANDS", "SLEEVES", "LEGS", "MASK"} <= set(got) else ["head"] * ("MASK" in got) + ["foot.L", "foot.R", "toe.L", "toe.R"] * ("LEGS" in got))
    for o in list(c.objects):
        if o.get("part") == "CLOTH": continue
        if o != rig and (o.parent is None or o.parent.type == 'ARMATURE') and not o.name.startswith(("POSE_body", "BODY_")): attach(o, rig)
    pose = POSES[key]; hs = {"R", "SAYA_L"} if pose["hands"] == "draw" else {"R", "L"}
    for o in list(c.objects):
        if o.get("hand") and str(o["hand"]) not in hs and not (part_is_px(o)): bpy.data.objects.remove(o)
        elif o.get("hand") in ("R", "L") and o.get("part") == "HANDS" and o.parent_type == 'BONE': o.matrix_basis = hand_turn(pose, str(o["hand"])) @ o.matrix_basis
    rig.matrix_world = place_matrix(pose); rep = []; D = solve(pose, rep); apply(rig, D); under_robe(c, rig); chin_cord(c, D); hang(c, rig, D, pose); settle(c, rig, pn); trim_under(c); import skirt; skirt.settle(c, back={'CLASH': 14., 'AFTER': 4.}.get(pn, 0.)); cloth_rig(c, key, rig, D); body(*BODYARGS); rig["who"] = w; rig["pose"] = pn
    print(key, "parts:", got, *rep, sep="\n   ")
    bpy.data.orphans_purge(do_recursive=True); share_images()
    if out:
        for l in bpy.data.libraries:
            try: l.filepath = "//" + os.path.basename(l.filepath) if os.path.normcase(os.path.dirname(bpy.path.abspath(l.filepath))) == os.path.normcase(P("publish")) else l.filepath
            except Exception as e: print("POSE lib", e)
        publish(name if not TEST else name.replace("SAM_", "tmp_POSE_"))
        if TEST: return None
    W = place_matrix(pose); json.dump({b.name: [list(r) for r in W @ D[b.name] @ b.matrix_local] for b in rig.data.bones if b.name in D}, open(P("core", f"pose_{key}.json"), "w"))
    a = lambda b, v: [round(x, 4) for x in W @ D[b] @ Vector(v)]
    return dict(face=a("head", (0, -.15, 1.63)), eyes=a("head", (0, -.13, 1.665)), helmet_top=a("head", (0, -.03, 1.82)), chest=a("chest", (0, -.12, 1.35)), pelvis=a("pelvis", J["pelvis"][0]), tsuba=a("sword", (0, 0, 0)), blade_mid=a("sword", (0, 0, .36)), tip=a("sword", (0, 0, .71)),
        edge_dir=[round(x, 4) for x in (W @ D["sword"]).to_3x3() @ Vector((0, -1, 0))], saya_mouth=a("saya", (0, 0, 0)), saya_end=a("saya", (0, .0, .73)), footR=a("foot.R", J["foot.R"][1]), footL=a("foot.L", J["foot.L"][1]), kneeR=a("shin.R", J["shin.R"][0]), kneeL=a("shin.L", J["shin.L"][0]))
SKIP = set()
def save_json(k, r):
    f = P("core", "anchors.json"); lk = f + ".lock"
    for _ in range(200):
        try: h = os.open(lk, os.O_CREAT | os.O_EXCL); break
        except OSError: _time.sleep(.05)
    else: h = None
    try:
        d = json.load(open(f)) if os.path.exists(f) else {}; d[k] = r; json.dump(d, open(f, "w"), indent=1)
    finally:
        if h is not None: os.close(h); os.remove(lk)

# ------------------------------------------------------------------ hanging pieces: gravity + body collision about obj["pivot"]
# capsules in rest space: bone, a, b, radius a, radius b  (body + under-robe + plates that sit under the hanging piece)
def capsules():
    C = [("pelvis", (0, 0, .90), (0, 0, 1.04), .150, .150), ("spine", (0, 0, 1.04), (0, 0, 1.22), .150, .160)]
    for s, x in (("L", 1), ("R", -1)):
        t, tt, _ = J["thigh." + s]; k, kt, _ = J["shin." + s]; u, ut, _ = J["upperarm." + s]; f, ft, _ = J["forearm." + s]
        C += [("thigh." + s, t, tt, .112, .082), ("shin." + s, k, kt, .080, .062), ("upperarm." + s, u + (ut - u) * .05, ut, .085, .062), ("forearm." + s, f, ft, .062, .048)]
    return C
CENTRE = {"clav.L": (.10, 0), "clav.R": (-.10, 0), "upperarm.L": (.2, 0), "upperarm.R": (-.2, 0)}
def hang(c, rig, D, pose, frame_no=None, sway=None, cache={}):
    """rotate every rigid piece that has a pivot so that it hangs, pushed out by the limbs under it"""
    caps = [(b, np.array(D[b] @ Vector(a)), np.array(D[b] @ Vector(e)), ra, rb) for b, a, e, ra, rb in capsules()]
    for o in c.all_objects:
        if o.get("pivot") is None or o.get("part") not in ("CUIRASS", "SLEEVES", "KATANA") and not any(x in o.name.lower() for x in ("tassel", "cord", "agemaki")) or o.parent_type != 'BONE' or o.get("noswing"): continue
        b = o.parent_bone; B = np.array(D[b]); pv = np.array(list(o["pivot"])); k = o.name_full
        if k not in cache:
            base = [list(r) for r in o.matrix_basis]; me = o.data; n = len(me.vertices) if o.type == 'MESH' else 0
            if n: a = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", a); a = a.reshape(-1, 3)
            else: a = np.array([list(v) for v in o.bound_box])
            a = a @ np.array(base)[:3, :3].T + np.array(base)[:3, 3]; step = max(1, len(a) // 160); a = a[::step]; q = a - a.mean(0); _, _, vt = np.linalg.svd(q, full_matrices=False)
            hd = a.mean(0) - pv; hd /= max(1e-6, np.linalg.norm(hd)); nrm = vt[2]; ax = o.get("axis"); ax = np.array(list(ax)) if ax is not None else np.cross(hd, nrm); ax = ax / max(1e-6, np.linalg.norm(ax))
            c0 = np.array(CENTRE.get(b, (0, 0))); out = np.append(pv[:2] - c0, 0); out /= max(1e-6, np.linalg.norm(out))      # + angle = away from the body
            if np.cross(ax, hd) @ out < 0: ax = -ax
            cache[k] = (Matrix(base), a - pv, hd, ax, max(np.linalg.norm(a - pv, axis=1)))
        base, pts, hd, ax, size = cache[k]; free = bool(o.get("free")) or "tassel" in o.name.lower() or "cord" in o.name.lower() or "sageo" in o.name.lower(); R = np.eye(3); Bi = B[:3, :3]; P0 = Bi @ pv + B[:3, 3]; ang = 0.0; skip = {"clav": ("spine",)}.get(b.split(".")[0], ())
        lim = math.radians(o.get("limit", 95)); down = np.array((0, 0, -1.0)); dang = .5; best = 0.0
        pad = 0      # skirt panels lie on top of the thigh aprons
        def state(R):
            w = (pts @ R.T) @ Bi.T + P0; dep = np.zeros(len(w)); 
            for cb, a, e, ra, rb in caps:
                if cb == b and cb not in ("pelvis",) or cb in skip: continue
                ab = e - a; t = np.clip(((w - a) @ ab) / (ab @ ab), 0, 1); cl = a + t[:, None] * ab; r = ra + (rb - ra) * t + (pad if cb.startswith("thigh") else 0); dep = np.maximum(dep, r - np.linalg.norm(w - cl, axis=1))
            return w, dep
        near = np.linalg.norm(pts, axis=1) > size * .3
        def cost(th):
            Rt = np.array(Matrix.Rotation(th, 3, Vector(ax))); w, dep = state(Rt); g = (Bi @ Rt @ hd) @ down; return -g + 60 * float((dep[near] ** 2).mean() ** .5) + .02 * th * th, Rt
        if free: q = Vector(Bi @ hd).rotation_difference(Vector(down)); Rb = Matrix(Bi).transposed() @ q.to_matrix() @ Matrix(Bi); R = np.array(Rb)
        else:
            inn = math.radians(o.get("limit_in", 28)); ts = np.linspace(-inn, lim, 41); cs = [cost(t)[0] for t in ts]; t0 = ts[int(np.argmin(cs))]
            ts = np.linspace(max(-inn, t0 - .04), t0 + .04, 13); cs = [cost(t)[0] for t in ts]; t0 = ts[int(np.argmin(cs))]
            o["hang_axis"] = [float(x) for x in ax]
            t0 += o.get("hang_off", 0.) * 1.0
            if sway: t0 += sway(o, k)
            R = cost(t0)[1]
        M = Matrix.Translation(Vector(pv)) @ Matrix(R).to_4x4() @ Matrix.Translation(-Vector(pv)) @ base; o.rotation_mode = 'QUATERNION'; o.matrix_basis = M
        if frame_no is not None: o.keyframe_insert("location", frame=frame_no); o.keyframe_insert("rotation_quaternion", frame=frame_no)

def _wm(o, dg, n=None):
    e = o.evaluated_get(dg); m = e.data; k = len(m.vertices); a = np.empty(k * 3, np.float32); m.vertices.foreach_get("co", a); a = a.reshape(-1, 3); M = np.array(o.matrix_world); return a @ M[:3, :3].T + M[:3, 3], m
def _bvh(obs, dg):
    from mathutils.bvhtree import BVHTree
    V_, T_, k = [], [], 0
    for o in obs:
        a, m = _wm(o, dg); m.calc_loop_triangles(); t = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get("vertices", t); V_.append(a); T_.append(t.reshape(-1, 3) + k); k += len(a)
    return BVHTree.FromPolygons(np.concatenate(V_).tolist(), np.concatenate(T_).tolist()) if V_ else None
def _deep(bvh, pts, reach=.03):
    d = 9.
    for p in pts:
        h = bvh.find_nearest(p, reach)
        if h[0] is not None: d = min(d, (Vector(p) - h[0]).dot(h[1]))
    return d
def chin_cord(c, D):
    """the loop stays on helmet and jaw, only the two tails below the knot hang: gravity, then outwards until they lie on the throat lames"""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); lam = [o for o in c.objects if o.type == 'MESH' and "_yodare" in o.name and not o.hide_render]
    for o in [o for o in c.objects if "chincord" in o.name and o.type == 'MESH']:
        o["noswing"] = True; pv = np.array(list(o["pivot"])); n = len(o.data.vertices); a = np.empty(n * 3, np.float32); o.data.vertices.foreach_get("co", a); a = a.reshape(-1, 3).astype(float); d = pv[2] - a[:, 2]; k = np.clip(d / .035, 0, 1); k = k * k * (3 - 2 * k); k[a[:, 1] > pv[1] + .06] = 0
        low = d > .05; td = a[low].mean(0) - pv; g = D["head"].to_3x3().inverted() @ Vector((0, 0, -1)); th0 = math.atan2(g.y, -g.z) - math.atan2(td[1], -td[2]); b = _bvh(lam, dg) if lam else None; M = np.array(o.matrix_world)
        def bent(th): t = th * k; y, z = a[:, 1] - pv[1], a[:, 2] - pv[2]; return np.c_[a[:, 0], pv[1] + y * np.cos(t) - z * np.sin(t), pv[2] + y * np.sin(t) + z * np.cos(t)]
        pick = np.nonzero(d > .02)[0][::max(1, int((d > .02).sum() // 400))]
        best = None
        for i in range(10):                                       # at most 18 deg, else the tails stand out stiffly: then take the least deep one
            w = bent(th0 - math.radians(2 * i))[pick] @ M[:3, :3].T + M[:3, 3]; dp = _deep(b, [Vector(x) for x in w], .03) if b else 1.
            if best is None or dp > best[0] + .0004: best = (dp, i)
            if dp > .0005: break
        i = best[1]; q = bent(th0 - math.radians(2 * i))
        me = o.data.copy(); me.name = o.name + "_hung"; me.vertices.foreach_set("co", q.astype(np.float32).ravel()); me.update(); o.data = me; print("POSE: chin cord", o.name, "gravity %.0f deg, pushed out %d deg" % (math.degrees(th0), 2 * i))
def settle(c, rig, pn=None):
    """after hang(): lay skirt panels on the real thigh aprons, slide the neck guard up where it hits the back or shoulders. Stored on the objects, re-used in animation."""
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); by = lambda *k: [o for o in c.objects if o.type == 'MESH' and not o.hide_render and any(x in o.name for x in k)]
    hb = _bvh(by("haidate"), dg); rng = np.random.default_rng(5)
    sb = _bvh([o for o in by("upperplates", "_cloth") if o.get("part") == "SLEEVES"] + by("_robe", "POSE_under_robe"), dg)      # sleeve, robe and shoulder
    for hb, pieces, top in ((hb, by("kusazuri"), 24), (sb, [o for o in by("_sode.") if o.get("hang_axis") is not None], 9)):
        for o in pieces if hb else ():
            pv = Vector(o["pivot"]); base = o.matrix_basis.copy(); ax = Vector(o["hang_axis"]); a, _ = _wm(o, dg); i = rng.choice(len(a), 260); loc = [(o.matrix_world.inverted() @ Vector(a[j])) for j in i]; P0 = o.matrix_world @ base.inverted(); best = None
            sz = max((base @ q - pv).length for q in loc); skirt = "kusazuri" in o.name; low_ = skirt and pn == "CLASH";      # CLASH: skirt.settle drapes best from a low start
            low = [q for q in loc if (base @ q - pv).length > (.5 if low_ else .3) * sz]
            for k in range(top, -1, -1):
                th = math.radians(k * 2); M = P0 @ Matrix.Translation(pv) @ Matrix.Rotation(th, 4, ax) @ Matrix.Translation(-pv) @ base
                cnt = sum(_deep(hb, [M @ q], .025) < .001 for q in low); sc = cnt + k * .02 * len(low) * (.6 if low_ else .1 if skirt else .42)
                if best is None or sc < best[0]: best = (sc, th)
                if best[0] < len(low) * .1 and cnt > len(low) * .012 + best[0] + 3: break
            if skirt: print("POSE: panel", o.name, "lift %d deg, contacts left %d of %d" % (math.degrees(best[1]), best[0], len(low)))
            if not skirt: print("POSE: shoulder guard", o.name, "lift %d deg, contacts %d of %d" % (math.degrees(best[1]), best[0], len(low)))
            o["hang_off"] = best[1]; o.matrix_basis = Matrix.Translation(pv) @ Matrix.Rotation(o["hang_off"], 4, ax) @ Matrix.Translation(-pv) @ base
    lm = sorted(by("_lame"), key=lambda o: o.name); lm = [o for o in lm if o.get("part") == "KABUTO"]; body_ = by("_do", "_straps", "sode", "robe"); body_ = [o for o in body_ if "lacing" not in o.name and "cords" not in o.name]
    if lm and body_:
        cb = _bvh(body_, dg); S_ = {}
        for o in lm: a, _ = _wm(o, dg); S_[o] = [o.matrix_world.inverted() @ Vector(a[j]) for j in rng.choice(len(a), 300)]
        n = len(lm); done = None
        def fit(o, i, h, t):
            pv = Vector(o["pivot"]); f = (i + 1) / n; return Matrix.Translation((0, 0, h * f)) @ Matrix.Translation(pv) @ Matrix.Rotation(math.radians(t) * f, 4, 'X') @ Matrix.Translation(-pv)
        best = (9e9, 0, 0)
        for h in (0, .015, .03, .045, .06):
            for t in (0, 5, 10, 15, 20):
                pen = 0
                for i, o in list(enumerate(lm))[-3:]:
                    M = o.matrix_world @ o.matrix_basis.inverted() @ fit(o, i, h, t) @ o.matrix_basis; pen += max(0, .003 - _deep(cb, [M @ q for q in S_[o]], .05))
                sc = pen * 100 + h * 12 + t * .02
                if sc < best[0]: best = (sc, h, t, pen)
        for i, o in enumerate(lm): o.matrix_basis = fit(o, i, best[1], best[2]) @ o.matrix_basis
        print("POSE: neck guard up %.0f mm, tilt %d deg, left-over %.1f mm" % (best[1] * 1000, best[2], best[3] * 1000))
    bpy.context.view_layer.update()

# ------------------------------------------------------------------ motion per shot (pure function of the frame, baked to one linear key per frame)
def _n(T, seed, *fs): return sum(math.sin(2 * math.pi * f * T + seed * (1.7 + i * 2.3)) / (1 + i * .6) for i, f in enumerate(fs)) / len(fs)
def _s(x): x = max(0., min(1., x)); return x * x * (3 - 2 * x)
def _add(p, k, d): p[k] = tuple(a + b for a, b in zip(p[k], d))
def pose_at(w, shot, f, base=None, cam=None):
    """the pose dict of fighter w ('A'/'B') at film frame f of a shot"""
    if cam is None: import cam
    info = cam.shots()[shot]; ev = info.get("events", {}); N = info["frames"]; T, dt = cam.time(shot, f); u = (f - 1) / max(1, N - 1)
    key = w + "_" + (base or info.get("pose") or ("AFTER" if shot == "S10" else "CLASH" if shot in ("S05", "S08", "S09") else "STANCE")); p = copy.deepcopy(POSES[key]); sd = 1.0 if w == "A" else 2.0
    if shot in ("S01", "S02", "S03", "S04", "S07"):        # held breath: coil down a few mm, chest swells, a slow lean in
        b = math.sin(2 * math.pi * (f / 24) / 4.2 + sd); _add(p, "pelvis", (.010 * u, 0, -.010 * u)); _add(p, "chest", (0, 1.0 * u - .7 * b, 0)); _add(p, "head", (.8 * u * (1 if w == "A" else -1), 1.6 * u + .3 * b, .5 * _n(f / 24, sd, .21, .37)))
        _add(p, "spine", (0, .5 * b, 0))
        if "sword" in p and not p.get("sheathed"): p["sword"]["p"] = tuple(a + d for a, d in zip(p["sword"]["p"], (.010 * u, 0, -.010 * u + .004 * b)))
    if shot == "S04" and w == "A":
        a, b = ev.get("tsuba_click", 10), ev.get("blade_out", 16); x = max(0, f - b) / max(1, N - b); p["drawn"] = .011 * _s((f - a) / 4) + .34 * x ** 1.7; k = _s(x)
        sy = p["saya"]; sy["p"] = tuple(m + d for m, d in zip(sy["p"], (-.030 * k, .010 * k, -.004 * k))); _add(p, "pelvis_r", (6 * k, 0, 0)); _add(p, "chest", (-3 * k, 1 * k, 0))
    if shot == "S05" and w == "A":                         # the step: the front foot stamps down, the hips arrive behind it
        T0 = cam.time(shot, ev.get("foot_hit", 7))[0]; t = T - T0; F, L, y, h = p["footR"]
        if t < 0: p["footR"] = (F + 2.2 * t, L, y, -10 * min(1, -t / .02)); p["liftR"] = -t * 3.4
        back = .15 * math.exp(-t / .07) if t > 0 else .15 - 2.1 * t; back = min(back, .24)
        _add(p, "pelvis", (-back, 0, .16 * back - .012 * math.sin(min(1, max(0, t) / .05) * math.pi))); p["sword_off"] = (-back * .9, 0, .25 * back); p["sword_back"] = .9 * min(1, back / .2)
    if shot in ("S08", "S09"):
        cb = cam.time("S08", cam.event("S08", "contact"))[0]; t = T - cb if shot == "S08" else cam.time("S08", cam.shots()["S08"]["frames"])[0] - cb + T; e = p["clash"]
        if t < 0: p["sword_in"] = -7.0 * -t * .5; p["sword_back"] = 1.15 * (1 - math.exp(t / .045)) * 1.3; b_ = 1 - math.exp(t / .03); _add(p, "pelvis", (-.12 - .06 * b_, 0, .012 * b_)); _add(p, "chest", (0, -8 * min(1, -t / .03), 0))
        else:
            sh = math.exp(-t / .016); p["sword_in"] = 0; o = .0045 * sh * math.sin(2 * math.pi * 62 * t); n = Vector(CONTACT["n"]).normalized(); p["sword_off"] = tuple(n * o + Vector((0, 0, .0008 * _n(t, 3, 7.3, 11.9))) * (1 - sh))
            pr = math.exp(-t / .022); _add(p, "pelvis", (-.12 * pr + .0015 * _n(t, sd, 5, 8.3), 0, -.012 * (1 - pr))); _add(p, "chest", (0, 2.5 * math.sin(min(1, t / .04) * math.pi) * pr + .25 * _n(t, sd, 9.1, 13.7), 0)); _add(p, "head", (0, 5 * math.sin(min(1, t / .05) * math.pi) * math.exp(-t / .04) + .3 * _n(t, sd + 1, 8.2, 12.1), .2 * _n(t, sd, 7.7)))
    if shot == "S10":
        if w == "A":        # the finished cut is held; one breath lifts the chest and leaves again
            g = math.exp(-T / .16); b = _s((T - 1.0) / 1.1) * (1 - _s((T - 2.35) / 1.5)); _add(p, "pelvis", (-.030 * g, 0, .008 * g + .003 * b)); _add(p, "chest", (0, -2 * g - 2.4 * b, 0)); _add(p, "head", (0, .7 * b, 0)); p["sword_shift"] = (-.03 * g, 0, .012 * g + .003 * b)
        else:               # rigid, does not know it yet; then the head tips (f40-55), the hands give way after it and the point sinks
            h = _s((f - 40) / 15); k = _s((f - 44) / 46); sw = _s(T / .8) * math.sin(2 * math.pi * T / 3.4); _add(p, "pelvis", (.0022 * sw + .012 * k, .0016 * math.sin(2 * math.pi * T / 4.7), -.010 * k)); _add(p, "chest", (0, .15 * sw + 2.2 * k, .2 * sw)); _add(p, "head", (0, 2.6 * h + .1 * sw, 1.2 * h))
            q = p["sword"]; d = Vector(q["d"]); q["d"] = tuple((d + Vector((-.06 * k, 0, -.20 * k))).normalized()); p["sword_shift"] = (-.012 * k, 0, -.045 * k)
    return p
def animate(c, shot, base=None, frames=None, swing=True):
    """bake the motion of a loaded SAM collection for a shot: one linear key per frame, 0..N+1"""
    import cam
    rig = rig_of(c); w = rig["who"]; N = cam.shots()[shot]["frames"]; pr = bpy.context.preferences.edit; old = pr.keyframe_new_interpolation_type; pr.keyframe_new_interpolation_type = 'LINEAR'
    for f in (frames or range(0, N + 2)):
        p = pose_at(w, shot, f, base or rig["pose"], cam); D = solve(p); apply(rig, D, f); sway = None
        if shot in ("S08", "S09", "S10"):
            T = cam.time(shot, f)[0]
            sway = (lambda o, k, T=T: .045 * math.sin(2 * math.pi * 1.3 * T + hash_(k)) * math.exp(-T / 1.4)) if shot == "S10" else None
        apply_cloth(c, w + "_" + (base or rig["pose"]), D, f); pn = base or rig["pose"]; t = cam.time(shot, f)[0]
        follow_thigh(c, D, _D0.get(w + "_" + pn) or solve(POSES[w + "_" + pn]), f)
        if shot == "S08": t -= cam.time(shot, cam.event(shot, "contact"))[0]
        elif shot == "S09": t += cam.time("S08", cam.shots()["S08"]["frames"])[0] - cam.time("S08", cam.event("S08", "contact"))[0]
        elif shot == "S05": t -= cam.time(shot, cam.event(shot, "foot_hit"))[0]
        soft_time(c, pn, max(0, t), f)
        if swing and (shot in ("S05", "S10") and (f % 4 == 0 or f in (1, 2, 6, 10) or f >= N) or f == 0): hang(c, rig, D, p, f if shot in ("S05", "S10") else None, sway)
    pr.keyframe_new_interpolation_type = old
    if swing and shot not in ("S05", "S10"): import sleeves_motion; sleeves_motion.apply(c, shot)
    return c
def hash_(s): return sum(ord(ch) * (i + 1) for i, ch in enumerate(s)) % 628 / 100
TEST = os.environ.get("POSE_TEST")      # POSE only: private builds in publish/ under another name, never announced
def load(w, pose, link=False): return append_collection(f"publish/SAM_{w}_{pose}.blend" if not TEST else f"publish/tmp_POSE_{w}_{pose}.blend", f"SAM_{w}_{pose}", link)
def hires_katana(c):
    """macro shots: swap the light sword/scabbard for the full publish/KATANA.blend (same object names)"""
    w = rig_of(c)["who"]; f = P("publish", "KATANA.blend")
    with bpy.data.libraries.load(f, link=True) as (a, b): b.collections = [x for x in (f"KATANA_{w}", f"SAYA_{w}") if x in a.collections]
    by = {o.name.split(".")[0]: o for lc in b.collections for o in lc.all_objects}; mm = {}
    for o in c.all_objects:
        q = by.get(o.name.split(".")[0]) if o.get("part") == "KATANA" else None
        if not q: continue
        ms = [m.material for m in q.material_slots]; o.data = q.data
        for sl, m in zip(o.material_slots, ms):
            if m and m not in mm: mm[m] = m.copy(); local_groups(mm[m].node_tree)
            sl.link = 'OBJECT'; sl.material = mm.get(m)
    for lc in b.collections: bpy.data.collections.remove(lc)
    return c
def rig_of(c): return next(o for o in c.all_objects if o.type == 'ARMATURE' and "who" in o)

if __name__ == "__main__":
    a = args()
    if a and a[0] == "build":
        keys = [k for k in a[1:] if not k.startswith("-")] or list(POSES)
        if "--px" in a: SKIP = set(PARTS)
        for k in keys:
            r = build(k)
            if r: save_json(k, r)
        # core/clash.json is FROZEN since 10:30 (DIRECTOR): many shots depend on it, do not write it here
