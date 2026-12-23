"""Numpy skinning and gaits for four-legged animals (and the kangaroo). Models face +Y, Z up, metres. Legs are solved with foot paths, so hooves stay planted on the ground."""
import sys; sys.path.insert(0, r"{{FOLDER}}\countries\ke\src")
from a5 import *
R2 = lambda t: np.array([[math.cos(t), -math.sin(t)], [math.sin(t), math.cos(t)]])

def extract(ob, M=None, sub=0):
    """object with vertex groups -> (mesh datablock, V, W, group names); subdivided with weights kept"""
    for m in list(ob.modifiers): ob.modifiers.remove(m)
    ob.parent = None if ob.parent is None else ob.parent
    if sub: m = ob.modifiers.new("s", "SUBSURF"); m.levels = m.render_levels = sub
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); e = ob.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e, preserve_all_data_layers=True, depsgraph=dg); me.transform(ob.matrix_world)
    if M is not None: me.transform(M)
    n = len(me.vertices); V = np.empty(n*3, np.float32); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3).astype(float); W = np.zeros((n, len(ob.vertex_groups)))
    for i, v in enumerate(me.vertices):
        for g in v.groups:
            if g.group < W.shape[1]: W[i, g.group] = g.weight
    if len(me.uv_layers): me.uv_layers[0].name = 'UVMap'
    W /= np.maximum(W.sum(1, keepdims=True), 1e-6); return me, V, W, [g.name for g in ob.vertex_groups]

def ik2(a, b, c, t):
    """rest joints a,b,c in (y,z), target t for c, hip already at a -> absolute rotations of ab and bc; bend side as at rest"""
    l1, l2 = np.linalg.norm(b-a), np.linalg.norm(c-b); d = t - a; L = np.clip(np.linalg.norm(d), abs(l1-l2)+1e-3, (l1+l2)*.997); side = np.sign(np.cross(c-a, b-a)) or 1.0
    ca = np.clip((l1*l1 + L*L - l2*l2)/(2*l1*L), -1, 1); u = d/max(np.linalg.norm(d), 1e-6); an = math.atan2(u[1], u[0]) + side*math.acos(ca); kb = a + l1*np.array([math.cos(an), math.sin(an)]); e = a + u*L
    r = lambda p, q: math.atan2(q[1], q[0]) - math.atan2(p[1], p[0]); w = lambda x: (x+math.pi) % (2*math.pi) - math.pi
    return w(r(b-a, kb-a)), w(r(c-b, e-kb)), kb, e

class Quad:
    """names: dict of role -> bone name. legs: list of (hip, knee, hock, fetlock, toe) roles with rest joints"""
    def __init__(s, me, V, W, names, J, legs, spine, pre=""):
        """J bone -> rest head (3,), legs {key: [bones upper, lower, cannon, pastern(, toe)]}, spine [pelvis, spine, spine1, spine2], other = dict"""
        s.me, s.V, s.W, s.names, s.J, s.legs, s.spine = me, V, W, names, {k: np.asarray(v, float) for k, v in J.items()}, legs, spine
    def skin(s, X):
        """X bone -> (angle about x, new head position (3,), extra 3x3 or None)"""
        out = np.zeros_like(s.V)
        for i, n in enumerate(s.names):
            w = s.W[:, i]
            if not w.any(): continue
            k = w > 0; a, p, E = X.get(n, X["_root"]); j = s.J.get(n, s.J["_root"]) if n in X else s.J["_root"]; c, q = math.cos(a), math.sin(a); R = np.array([[1, 0, 0], [0, c, -q], [0, q, c]])
            if E is not None: R = R @ E
            out[k] += w[k, None]*((s.V[k] - j) @ R.T + p)
        return out
    def body(s, X, dz, pitch, flex, yaw=0.0, dy=0.0, roll=0.0):
        """spine chain: pelvis turns by pitch-flex, chest by pitch+flex, joints carried along"""
        sp = s.spine; n = len(sp); c = np.mean([s.J[b] for b in sp], 0); A = np.linspace(pitch - flex, pitch + flex, n); E = np.array([[math.cos(yaw), -math.sin(yaw), 0], [math.sin(yaw), math.cos(yaw), 0], [0, 0, 1.]]) if yaw else None
        r = lambda a, v: np.array([v[0], v[1]*math.cos(a) - v[2]*math.sin(a), v[1]*math.sin(a) + v[2]*math.cos(a)]); P_ = [None]*n; mid = n//2; P_[mid] = c + r(pitch, s.J[sp[mid]] - c) + [0, dy, dz]
        for i in range(mid, n-1): P_[i+1] = P_[i] + r(A[i], s.J[sp[i+1]] - s.J[sp[i]])
        for i in range(mid, 0, -1): P_[i-1] = P_[i] - r(A[i-1], s.J[sp[i]] - s.J[sp[i-1]])
        for i, b in enumerate(sp): X[b] = (A[i], P_[i], None)
        X["_root"] = X[sp[mid]]; s.J["_root"] = s.J[sp[mid]]; return X
    def child(s, X, b, par, da=0.0, E=None):
        a, p, _ = X[par]; v = s.J[b] - s.J[par]; X[b] = (a + da, p + np.array([v[0], v[1]*math.cos(a) - v[2]*math.sin(a), v[1]*math.sin(a) + v[2]*math.cos(a)]), E); return X
    def leg(s, X, key, foot, cannon, past, hipbone):
        """foot = (y, z) of the hoof point, cannon/past absolute rotations of the lower segments"""
        B = s.legs[key]; j = [s.J[b][1:] for b in B["b"]] + [np.asarray(B["toe"], float)]; x = [s.J[b][0] for b in B["b"]]; a, p, _ = X[hipbone]; v = s.J[B["b"][0]] - s.J[hipbone]
        h = p[1:] + R2(a) @ v[1:]; f3 = np.asarray(foot, float) - R2(past) @ (j[4]-j[3]); f2 = f3 - R2(cannon) @ (j[3]-j[2]); off = h - j[0]; t1, t2, kb, e = ik2(j[0]+off, j[1]+off, j[2]+off, f2)
        f3 = e + R2(cannon) @ (j[3]-j[2]); P3 = lambda q, i: np.array([x[i], q[0], q[1]])
        X[B["b"][0]] = (t1, P3(h, 0), None); X[B["b"][1]] = (t2, P3(kb, 1), None); X[B["b"][2]] = (cannon, P3(e, 2), None); X[B["b"][3]] = (past, P3(f3, 3), None)
        for q in B.get("x", []): 
            v = s.J[q][1:] - j[3]; X[q] = (past, P3(f3 + R2(past) @ v, 3), None)
        if "scap" in B: a0 = X[hipbone][0]; s.child(X, B["scap"], hipbone, .28*(t1 - a0))
        return X

# gait tables: phase of touch-down for hind-left, hind-right, fore-left, fore-right; duty; stride length (m, scaled by leg length); lift
GAITS = dict(walk=dict(ph=(0, .5, .22, .72), duty=.63, lift=(.10, .11), stride=1.55, bob=.012, bf=2, pitch=.0, flex=0.0, head=.05),
             trot=dict(ph=(0, .5, .5, 0), duty=.42, lift=(.17, .20), stride=2.3, bob=.035, bf=2, pitch=0, flex=.0, head=.02),
             gallop=dict(ph=(0, .11, .42, .56), duty=.27, lift=(.30, .36), stride=3.9, bob=.07, bf=1, pitch=.085, flex=.10, head=.10))
def ease(t): return t*t*(3-2*t)

def quad_pose(Q, gait, t, H, neck, tail, amp=1.0, fold=1.0, headpose=0.0, graze=0.0, tailrest=0.0):
    """one phase t (0..1) of a gait. H leg length. neck/tail: lists of bones from the root outwards"""
    g = GAITS[gait]; X = {}; w = 2*math.pi; k = H/1.15; bob = g["bob"]*k*math.cos(w*g["bf"]*(t - .30))
    pit = g["pitch"]*math.sin(w*(t - .12)); fl = -g["flex"]*math.cos(w*(t - .06)); Q.body(X, bob, pit, fl)
    st = g["stride"]*k*g["duty"]*amp
    for i, key in enumerate(("HL", "HR", "FL", "FR")):
        B = Q.legs[key]; hind = i < 2; p = (t - g["ph"][i]) % 1.0; d = g["duty"]; y0, z0 = B["toe"]; lift = g["lift"][0 if hind else 1]*k; r0 = B.get("reach", .0)*k
        if p < d: q = p/d; y = y0 + r0 + st*(.5 - q); z = z0; sw = (y - y0)/H; can = .55*sw - (.25*max(q-.6, 0)/.4 if hind else .10*max(q-.7, 0)/.3); pas = can*.4 + (.5 if gait == "gallop" else .25)*math.sin(math.pi*q)*(-1)*.0 - .9*max(q-.72, 0)/.28*(.8 if gait != "walk" else .6)
        else:
            q = (p-d)/(1-d); y = y0 + r0 + st*(-.5 + ease(q)*1.0) + (.06*k*math.sin(math.pi*q)*(1 if q > .5 else -1) if gait == "gallop" else 0); z = z0 + lift*math.sin(math.pi*min(q*1.12, 1))**.9; sw = (y - y0)/H
            fo = math.sin(math.pi*q)**1.1*fold; can = .55*sw - fo*((.95 if hind else 1.35) if gait == "gallop" else (.42 if hind else .75)) - (.25 if hind else .1)*(1-q)**3; pas = can - .65*fo - .72*(1-q)**4
        Q.leg(X, key, (y, z), can, pas, Q.spine[0] if hind else Q.spine[-1])
    nk = -pit*.9 - fl*.6 + g["head"]*math.sin(w*g["bf"]*(t-.2)) + headpose
    for i, b in enumerate(neck): Q.child(X, b, neck[i-1] if i else Q.spine[-1], nk/len(neck) - graze*(1.0/len(neck)) + (graze*.75 if i == len(neck)-1 else 0))
    for i, b in enumerate(tail): 
        E = None; sw = math.sin(w*(t*1.0) - i*.7)*(.10 if gait == "walk" else .06); lift = tailrest*(.85 if gait == "gallop" else 1) - (.55 if gait == "gallop" else .05) if i == 0 else -.06*(gait == "gallop"); Q.child(X, b, tail[i-1] if i else Q.spine[0], lift + sw*.6)
    return X

def poses(Q, name, X_list, c, post=None):
    """bakes a list of transforms into a pose collection pose_<name>"""
    pc = coll("pose_" + name, c); pc.use_fake_user = True
    for i, X in enumerate(X_list):
        v = Q.skin(X); v = post(v, i) if post else v; me = Q.me.copy(); me.name = f"{name}_{i:02d}"; me.vertices.foreach_set("co", v.astype(np.float32).ravel()); me.update(); ob = bpy.data.objects.new(f"{name}_{i:02d}", me); pc.objects.link(ob)
    return pc

def biped01(name, sub=1):
    """Rocketbox animal: loads the FBX, flips it to face +Y, returns a Quad with the standard legs"""
    import glob; f = glob.glob(P(f"countries/ke/downloads/rb/{name}/Export/*.fbx"))[0]; objs, _ = load_model(f); arm = next(o for o in objs if o.type == "ARMATURE"); ob = next(o for o in objs if o.type == "MESH"); F = Matrix.Rotation(math.pi, 4, "Z")
    pre = arm.data.bones[0].name.split()[0] + " "; J = {b.name: np.array(F @ arm.matrix_world @ b.head_local) for b in arm.data.bones}; T = {b.name: np.array(F @ arm.matrix_world @ b.tail_local) for b in arm.data.bones}
    me, V, W, names = extract(ob, F, sub); z = V[:, 2].min(); V[:, 2] -= z; J = {k: v - [0, 0, z] for k, v in J.items()}; legs = {}
    for sd in "LR":
        for key, bs, ex in (("H"+sd, ("Thigh", "Calf", "Foot", "Toe0"), "Toe01"), ("F"+sd, ("UpperArm", "Forearm", "Hand", "Finger0"), "Finger01")):
            b = [pre + sd + " " + q for q in bs]; x = pre + sd + " " + ex; has = x in J; legs[key] = dict(b=b, x=[x] if has else [], toe=((J[x][1] if has else J[b[3]][1]) + .03, .0))
            if key[0] == "F": legs[key]["scap"] = pre + sd + " Clavicle"
    Q = Quad(me, V, W, names, J, legs, [pre + q for q in ("Pelvis", "Spine", "Spine1", "Spine2")]); Q.pre = pre; Q.neck = [pre + q for q in ("Neck", "Neck1", "Neck2", "Head")]; Q.tail = [n for n in (pre + q for q in ("Tail", "Tail1", "Tail2", "Tail3", "Tail4")) if n in J]
    Q.H = J[pre + "L Thigh"][2]; Q.extra = [n for n in names if n not in sum([v["b"] + v["x"] for v in legs.values()], []) + Q.spine + Q.neck + Q.tail]; purge(objs); return Q

def full(Q, X):
    """ears, eyes, mouth follow the head"""
    for n in Q.extra:
        if n in X or n not in Q.J: continue
        Q.child(X, n, Q.neck[-1])
    return X

def cycle(Q, gait, n, **kw): return [full(Q, quad_pose(Q, gait, i/n, Q.H, Q.neck, Q.tail, **kw)) for i in range(n)]


def autorig(me, J, bones, legs, spine, neck, tail, H, smooth_it=6):
    """rig for a static scan. bones: name -> (a, b, radius, side) segment ends, side -1/0/+1"""
    V = np.empty(len(me.vertices)*3, np.float32); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3).astype(float); names = list(bones); W = np.zeros((len(V), len(names)))
    for i, n in enumerate(names):
        a, b, r, sd = bones[n]; a, b = np.asarray(a, float), np.asarray(b, float); d = b-a; t = np.clip(((V-a) @ d)/max(d @ d, 1e-9), 0, 1); q = np.linalg.norm(V - a - t[:, None]*d, axis=1)/r; W[:, i] = (q + .06)**-5
        if sd: W[:, i] *= wd.smooth(-.03, .03, sd*V[:, 0]/max(H, .5)*1.0)
    W /= W.sum(1, keepdims=True); E = np.empty(len(me.edges)*2, np.int32); me.edges.foreach_get("vertices", E); E = E.reshape(-1, 2); dg = np.bincount(E.ravel(), minlength=len(V)).astype(float)
    for _ in range(smooth_it):
        S = np.zeros_like(W)
        for k in range(W.shape[1]): S[:, k] = np.bincount(E[:, 0], W[E[:, 1], k], len(V)) + np.bincount(E[:, 1], W[E[:, 0], k], len(V))
        W = .5*W + .5*S/np.maximum(dg, 1)[:, None]
    W /= W.sum(1, keepdims=True); Q = Quad(me, V, W, names, J, legs, spine); Q.neck, Q.tail, Q.H = neck, tail, H; Q.extra = [n for n in names if n not in sum([v["b"] + v.get("x", []) for v in legs.values()], []) + spine + neck + tail]; Q.pre = ""; return Q

def static_model(path, height, M, target, dist=1e-4):
    """scan -> one welded, decimated mesh standing on z=0, facing +Y"""
    import bmesh
    objs, _ = load_model(path); me = world_mesh(objs, "scan", keep=lambda o: not o.name.startswith(("Icosphere", "Cube"))); purge(objs); lo, hi = bounds(me); k = height/(hi[2]-lo[2])
    me.transform(M @ Matrix.Scale(k, 4) @ Matrix.Translation((-(lo[0]+hi[0])/2, -(lo[1]+hi[1])/2, -lo[2]))); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=dist); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new("scan", me); bpy.context.scene.collection.objects.link(ob); n = tris(me)
    if n > target: decimate(ob, target/n)
    me = ob.data; bpy.data.objects.remove(ob); me.polygons.foreach_set("use_smooth", np.ones(len(me.polygons), bool)); return me
