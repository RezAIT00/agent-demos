"""Arms, hands and fingers. Called by solve.py with itself as `s`. Contacts are solved against distance functions, so nothing passes through anything by construction."""
import json, os, math, numpy as np
CALM_ = [float(x) for x in os.environ.get("BA_CALM", "2.6,3.2").split(",")]; REL_ = [float(x) for x in os.environ.get("BA_REL", ".08,.65").split(",")]
OFFK_ = float(os.environ.get("BA_OFFK", .7))
BK_ = [float(x) for x in os.environ.get("BA_BK", "28,58,.55,14,.35").split(",")]      # look-down angle where it starts / is full (deg), lead time s, how far back (deg), how much swing stays
SP_ = [float(x) for x in os.environ.get("BA_SP", "7,-3,-4").split(",")]
LO_ = [float(x) for x in os.environ.get("BA_LO", "6,44,18").split(",")]; PRE_ = [float(x) for x in os.environ.get("BA_PRE", ".010,-.034,.076").split(",")]; LT0_ = float(os.environ.get("BA_LT0", .28)); LB_ = float(os.environ.get("BA_LB", .028))
from scipy.optimize import least_squares
from scipy.ndimage import gaussian_filter1d as gf, maximum_filter1d, map_coordinates
from scipy.interpolate import PchipInterpolator
from rig import FING, CHAIN
MIR = np.diag([-1., 1, 1])
# finger poses, degrees, turned from the rest pose of the rig. fingers: (sideways + = toward the little finger, knuckle, middle, tip); thumb: base x y z, metacarpal x y z, knuckle, tip
P_ = dict(
    relax=dict(thumb=(6, -7, 4.5, 14.5, -2.7, 9, 17, 21), index=(2, 20, 34, 15), middle=(0, 27, 40, 18), ring=(-3, 32, 42, 18), pinky=(-4, 33, 38, 17)),
    drape=dict(thumb=(-4, 0, 4, -4, 0, 0, 0, 0), index=(-5, -20, -2, -4), middle=(-1, -20, -2, -4), ring=(3, -20, -2, -4), pinky=(7, -20, -2, -4)),
    restR=dict(thumb=(-2, 0, 0, -2, 0, 0, 6, 10), index=(5, -24, 0, 0), middle=(1, -22, 0, 0), ring=(-5, -22, 0, 0), pinky=(-7, -22, 0, 0)),      # lazy: hangs over the front of the arm, fingers side by side
    restL=dict(thumb=(-2, 0, -4, -4, 0, 0, 2, 4), index=(3, -20, 0, 0), middle=(0, -20, 0, 0), ring=(-4, -20, 0, 0), pinky=(-4, -20, 0, 0)),       # lazy: lies flat, further back
    open=dict(thumb=(2, 0, 6, -2, 0, 0, 4, 6), index=(-4, -4, 14, 6), middle=(-1, 1, 19, 9), ring=(3, 2, 19, 9), pinky=(8, 2, 19, 9)),
    lopen=dict(thumb=(4, 0, 6, -2, 0, 0, 4, 8), **{f_: (a_, LO_[0] + e_, LO_[1] + e_, LO_[2]) for f_, a_, e_ in (("index", -4, -2), ("middle", -1, 0), ("ring", 2, 0), ("pinky", 6, -2))}),
    letgo=dict(thumb=(4, 0, 6, -2, 0, 0, 4, 8), index=(-4, -4, 53, 24), middle=(-1, -3, 55, 24), ring=(2, -2, 55, 24), pinky=(6, 0, 53, 22)),
    grip=dict(thumb=(20, 3, -14, 14, 0, 0, 20, 20), index=(0, 36, 64, 29), middle=(0, 41, 66, 30), ring=(1, 46, 64, 30), pinky=(3, 49, 60, 29)),
    leafpre=dict(thumb=(26, 1, 2, 2, -14, 10, -4, 4), index=(3, 24, 32, 6), middle=(1, 32, 42, 22), ring=(3, 40, 49, 26), pinky=(4, 45, 48, 25)),
    pinch=dict(thumb=(37, 2, -7, 10, -21, 16, -3, 6), index=(6, 49, 44, 7), middle=(1, 40, 47, 25), ring=(3, 46, 53, 27), pinky=(4, 49, 51, 26)))
def vec(p): return np.array([x for f in FING for x in p[f]], float)          # 8 + 4*4 = 24 numbers, thumb first
IDX = dict(thumb=slice(0, 8), index=slice(8, 12), middle=slice(12, 16), ring=slice(16, 20), pinky=slice(20, 24))

def run(s):
    np_ = np; T, N, D, rx, ry, rz, mv, nrm, mj, mix = s.T, s.N, s.D, s.rx, s.ry, s.rz, s.mv, s.nrm, s.mj, s.Slerp2
    B, F, POS, rep = s.B, s.F, s.POS, s.rep; Gc = s.G["spine_03"]; dat = s.door; plan = s.plan; ev = {}; s.ev = ev
    # neutral wrist in the forearm frame (x = elbow hinge, y down the arm, z = forward when hanging): thumb forward, palm to the thigh
    NEUT = np.stack([[0, 0, 1.], [0, 1., 0], [-1., 0, 0]], 1); NEUT_L = np.stack([[0, 0, -1.], [0, 1., 0], [1., 0, 0]], 1)
    # --- the hand of the rig in canonical right-hand space (x = thumb side, y = fingers, z = out of the palm)
    HR = s.SEM["hand.R"]; h0 = s.R0("hand.R"); O, B0, LNG = {}, {}, {}
    for f in FING:
        for b in CHAIN[f]: O[b] = HR.T @ (s.R0(b + ".R") - h0); B0[b] = HR.T @ s.SEM[b + ".R"]; LNG[b] = np.linalg.norm(s.BONES[b + ".R"]["tail"] - s.BONES[b + ".R"]["head"])
    mesh = np.load(os.path.join(s.HERE, "body_mesh.npz")); bn = [str(b) for b in mesh["bones"]]; HB = [b for f in FING for b in CHAIN[f]]; wi = mesh["W"][:, [bn.index(b + ".R") for b in HB]]; wh = mesh["W"][:, bn.index("hand.R")]
    keep = (wi.sum(1) + wh) > .6; VH = (mesh["V"][keep] - h0) @ HR; WF = np.concatenate([wi[keep], (1 - wi[keep].sum(1))[:, None]], 1).astype(float); s.VH, s.WF = VH, WF
    def loc(q, f):
        """local rotations of the bones of a finger"""
        v = q[..., IDX[f]]
        if f == "thumb": return [s.Ro.from_rotvec(np.radians(v[..., k:k + 3]).reshape(-1, 3)).as_matrix().reshape(v.shape[:-1] + (3, 3)) for k in (0, 3)] + [rx(D(v[..., 6])), rx(D(v[..., 7]))]
        r = [rz(D(v[..., 0])) @ rx(D(v[..., 1])), rx(D(v[..., 2])), rx(D(v[..., 3]))]
        return ([rx(D(np.clip(v[..., 1] - 20, 0, 60) * .12))] + r) if f == "pinky" else r                      # the little finger's side of the palm cups as it closes
    def fk(q, f):
        """canonical hand space: [(joint, frame)] per bone + (tip, frame)"""
        out = []; Rp, Rp0, pp, op = np.eye(3), np.eye(3), np.zeros(3), np.zeros(3)
        for b, l in zip(CHAIN[f], loc(q, f)):
            p = pp + (Rp @ (Rp0.T @ (O[b] - op))); R = Rp @ (Rp0.T @ B0[b]) @ l; p = np.broadcast_to(p, R.shape[:-2] + (3,)); out.append((p, R)); Rp, Rp0, pp, op = R, B0[b], p, O[b]
        out.append((p + R[..., :, 1] * LNG[b], R)); return out
    s.fk = fk; s.IDX = IDX; s.CHAIN = CHAIN
    # skin points per finger, thinned out evenly
    def thin(ix, k):
        P = VH[ix]; sel = [0]; d = np.linalg.norm(P - P[0], axis=1)
        while len(sel) < min(k, len(ix)): j = int(d.argmax()); sel.append(j); d = np.minimum(d, np.linalg.norm(P - P[j], axis=1))
        return ix[np.array(sel)]
    SK = {}
    for f in FING:
        cols = [HB.index(b) for b in CHAIN[f]]; free = cols[2:] if f == "thumb" else cols[-3:]; ix = np.where(WF[:, free].sum(1) > .55)[0]; SK[f] = (thin(ix, 110), cols)
    pal = np.where((WF[:, -1] > .35) & (VH[:, 2] > .004) & (VH[:, 1] > -.004))[0]; PALM = thin(pal, 160); s.SK = SK
    def skin(q, f, last=0):
        """posed skin points of a finger in canonical space. last>0: only points moved by joint number `last` and beyond"""
        ix, cols = SK[f]; J = fk(q, f)
        if last: c3 = cols[-3:]; ix = ix[WF[ix][:, c3[last:]].sum(1) > .5]
        v = VH[ix]; out = v * (WF[ix][:, -1:] + (WF[ix].sum(1, keepdims=True) - WF[ix][:, cols].sum(1, keepdims=True) - WF[ix][:, -1:]))
        for c, b, (p, R) in zip(cols, CHAIN[f], J): out = out + WF[ix][:, c][:, None] * (p[..., None, :] + np.einsum("...ij,kj->...ki", R, (v - O[b]) @ B0[b]))
        return out
    s.skin = skin; s.PALM = VH[PALM]
    # finger pads: the skin point furthest out on the palm side of the last bone, 45-70 % along it
    PADL = {}
    for f in ("thumb", "index"):
        b = CHAIN[f][-1]; v = (VH[WF[:, HB.index(b)] > .5] - O[b]) @ B0[b]; m = (np.abs(v[:, 0]) < .004) & (v[:, 1] > LNG[b] * .38) & (v[:, 1] < LNG[b] * .8); v = v[m if m.any() else slice(None)]; PADL[f] = np.array([0, np.median(v[:, 1]), v[:, 2].max()])
    s.PADL = PADL
    def pad_any(q, f): J = fk(q, f); p, R = J[-2]; return (p + R[..., :, 1] * LNG[CHAIN[f][-1]] * .5)[0]
    def pad(q, f): p, R = fk(q, f)[-2]; return p + np.einsum("...ij,j->...i", R, PADL[f]), R
    def toworld(side, W, R, p):
        """canonical -> world. p (n,k,3)"""
        if side == "L": p = p * np.array([-1., 1, 1])
        return W[:, None] + np.einsum("nij,nkj->nki", R, p)
    s.toworld = toworld

    # ================= places the hands go =================
    # chair arm ---------------------------------------------------
    ca, sa = math.cos(D(8)), math.sin(D(8)); CX, CY = plan.CH["x"], plan.CH["y"]; AR = plan.ARM
    def chairL(P): d0, d1 = P[..., 0] - CX, P[..., 1] - CY; return d0 * ca + d1 * sa, -d0 * sa + d1 * ca
    lean, so, st = B["lean"], B["seat_off"], B["stood"]; b = B["beats"]
    off = dict(R=so + float(os.environ.get("BA_OR", .24)), L=so + float(os.environ.get("BA_OL", .30)))                                        # palms peel off late, right one first
    press = np.maximum.reduce([.20 * (1 - mj(T, so + .3, so + .5)), mj(T, lean + .25, so - .10) * (1 - mj(T, so + .12, so + .50))])
    s.press = {k: np.where(T < off[k] + .12, press * (1 if k == "R" else .92), 0) for k in "LR"}
    SD = np.load(os.path.join(s.HERE, "sdf.npz")); BE = json.load(open(os.path.join(s.ROOT, "core", "body_events.json"))).get("chair", {})
    def grid(key, Q, other):
        lo, h, G = SD[key + "_lo"], float(SD[key + "_h"]), SD[key]; u = (Q - lo) / h; ins = ((u >= 0) & (u <= np.array(G.shape) - 1)).all(-1); out = np.array(other, float)
        if ins.any(): out[ins] = map_coordinates(G, u[ins].T, order=1, mode="nearest")
        return out
    def arm_sdf(P, sink=0.):
        """distance to LIVING's real armrest (sampled by sdf.py at rest = press .2 and at full press), sink = .003 + .011 * press. Away from the front part: LIVING's formula"""
        l0, f = chairL(P); l = np.abs(l0) - (AR["inner"] + AR["outer"]) / 2; hw = (AR["outer"] - AR["inner"]) / 2; top = AR["z_back"] + (AR["z_front"] - AR["z_back"]) * np.clip((f + .42) / .745, 0, 1) - AR["crown"] * np.clip(l / hw, -1, 1) ** 2 - sink
        r = AR["edge_r"]; qx = np.abs(l) - hw + r; qy = np.maximum(f - AR["front"], AR["back"] - f) + r; qz = P[..., 2] - top + r; q = np.stack([qx, qy, qz], -1)
        d = np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r; Q = np.stack([l0, f, P[..., 2]], -1); w = np.clip(((np.asarray(sink) - .003) / .011 - .2) / .8, -.25, 1.); k = "R" if np.median(l0) > 0 else "L"
        return grid("arm_" + k, Q, d) * (1 - w) + grid("armP_" + k, Q, d) * w
    s.arm_sdf = arm_sdf
    HT = .0215; WT = .039                                                      # palm half thickness at the knuckles and at the wrist crease
    rs_ = mj(T, lean - .42, lean + .12); s.replant = np.sin(np.pi * rs_) ** 2       # sits with idle hands, lifts them and plants them for the push as he starts to lean
    def chair_state(side):
        """palm on the front of the arm. returns wrist, frame, before the roll-off"""
        sg = 1 if side == "R" else -1; pr = s.press[side]; sink = .003 + .011 * pr; wob = .0012 * s.noise(21 if side == "R" else 22, .07)
        def place(l0, f0, yw, lvs, tilt=0., rl_=7.):
            pk = f0 + .085 * np.cos(D(yw)); topw = plan.arm_top(l0, f0); topk = plan.arm_top(l0, min(pk, AR["front"] - .045)); zw = topw + WT + wob * .3; zk = topk + HT
            roll = -D(rl_) * sg; y = np.stack([-np.full(N, math.sin(D(8 + yw))), np.full(N, math.cos(D(8 + yw))), (zk - zw) / .085 + math.tan(D(tilt))], -1); y = nrm(y)
            z = np.array([0, 0, -1.]); R = s.frame_y(y, np.cross(y, np.broadcast_to(z, y.shape))) @ ry(np.full(N, roll))
            cx, cy = plan.chair(l0, f0); W = np.stack([cx + 0 * T, cy + wob, zw], -1)
            # height: lower the hand until the deepest skin point of the palm sits `sink` into the foam
            dzs = np.linspace(-.04, .04, 81); P = toworld(side, W[:1], R[:1], s.PALM[None]); need = []
            for p_ in lvs: pen = np.array([-np.sort(arm_sdf(P + np.array([0, 0, d]), .003 + .011 * p_).ravel())[:6].mean() for d in dzs]); need.append(np.interp(-.0022, -pen, dzs))
            W[:, 2] += np.interp(pr, lvs, need) if len(lvs) > 1 else need[0]; return W, R, need
        W, R, need = place(*((.352, -.050, 3) if side == "R" else (-.346, -.075, -5)), np.linspace(0, 1, 6)); s.palm_dz = getattr(s, "palm_dz", {}); s.palm_dz[side] = np.round(np.array(need) * 1000, 1)       # the push: not mirror images
        rp_ = [float(x) for x in os.environ.get("BA_R" + side, ".356,-.075,1,0,4" if side == "R" else "-.350,-.100,-6,0,6").split(",")]; W0, R0_, _ = place(*rp_[:3], [.2], *rp_[3:])
        W = W0 * (1 - rs_)[:, None] + W * rs_[:, None] + np.array([0, 0, .008]) * s.replant[:, None]; R = mix(R0_, R, rs_)
        # peel: the heel of the palm lifts first and the hand rolls up over the fingertips
        tl = off[side]; u = mj(T, so - (.10 if side == "R" else .24), tl + .04); piv = np.array([0, .155, .020]); R2 = R @ rx(D(46) * u); W2 = W + mv(R, piv) - mv(R2, piv); s.peel[side] = u; return W2, R2, W, R
    s.peel = {}; CH = {k: chair_state(k) for k in "LR"}
    # lever ----------------------------------------------------------
    G4 = dat[:, 5:9]; leaf, lev = D(dat[:, 0]), D(dat[:, 1]); grip = dat[:, 2:5]
    ton, tpr, tof = B["on"], B["press"], B["off"]
    LB = dict(hl=.056, hy=.0065, hz=.010, off=.056)
    def lever_frame(i=slice(None)): return rz(leaf[i]) @ ry(lev[i])
    def bar_sdf(P, i):
        """P (n,k,3) world, i = frame indices (n). oval bar + neck + rose + door leaf"""
        R = lever_frame(i); c = grip[i] - R[:, :, 0] * .010; q = np.einsum("nji,nkj->nki", R, P - c[:, None])                # bar middle is 10 mm nearer the spindle than the palm centre
        r = .0062; a = np.abs(q) - np.array([LB["hl"], LB["hy"], LB["hz"]]) + r; bar = np.linalg.norm(np.maximum(a, 0), axis=-1) + np.minimum(a.max(-1), 0) - r
        return grid("lever", np.einsum("nji,nkj->nki", R, P - grip[i][:, None]), bar)            # DOOR's real lever where we are close to it
    def leafplane_sdf(P, i):
        """the door slab itself, a box in its own frame"""
        R = rz(leaf[i]); q = np.einsum("nji,nkj->nki", R, P - np.array([s.PIN[0], s.PIN[1], 0.])); ex_ = np.stack([np.maximum(-.9115 - q[..., 0], q[..., 0] + .0035), np.maximum(.0065 - q[..., 1], q[..., 1] - .0505)], -1); return np.linalg.norm(np.maximum(ex_, 0), axis=-1) + np.minimum(ex_.max(-1), 0)
    s.bar_sdf, s.leafplane_sdf = bar_sdf, leafplane_sdf
    yl = .52 * leaf * (1 - .25 * mj(T, tof - .35, tof)); rl = .82 * lev
    pit = -D(16) + D(10) * mj(T, tpr, tpr + .3) - D(6) * mj(T, tof - .5, tof)        # hand slopes down onto the bar, levels out as he pushes, hooks as he pulls
    hook = mj(T, tpr + .42, tpr + .85); Rl = rz(yl) @ ry(rl) @ rx(pit) @ np.array([[-1., 0, 0], [0, 1, 0], [0, 0, -1]]) @ rz(-D(12) + 0 * T)
    barup = lever_frame()[:, :, 2]; y_ = Rl[:, :, 1]; z_ = Rl[:, :, 2]
    # bar rests across the base of the fingers: its surface touches the palm side of the hand at y .090
    ex = np.abs((z_ * barup).sum(-1)) * LB["hz"] + np.sqrt(np.clip(1 - (z_ * barup).sum(-1) ** 2, 0, 1)) * LB["hy"]
    hold = np.stack([np.full(N, -.006), .097 + .026 * hook, 0 * T], 1); Wl = grip - mv(Rl, hold) - z_ * (.0205 + ex)[:, None]
    ml = np.where((T > ton - .35) & (T < tof + .35))[0]; allskin = np.concatenate([skin(vec(P_["open"])[None], f)[0] for f in FING[1:]] + [s.PALM]); allskin = allskin[(allskin[:, 1] > .055) & (allskin[:, 1] < .150)]; lo, hi = np.full(len(ml), -.012), np.full(len(ml), .030)
    for _ in range(11):                                        # lift the hand off the bar until the open hand only just presses into it (0.8 mm of soft skin)
        mid = .5 * (lo + hi); d_ = bar_sdf(toworld("R", Wl[ml] - z_[ml] * mid[:, None], Rl[ml], np.repeat(allskin[None], len(ml), 0)), ml).min(1); up_ = d_ < -.0008; lo, hi = np.where(up_, mid, lo), np.where(up_, hi, mid)
    dz_ = np.zeros(N); dz_[ml] = hi; dz_[: ml[0]] = hi[0]; dz_[ml[-1] + 1:] = hi[-1]; Wl = Wl - z_ * gf(dz_, 1.2)[:, None]; s.lever_lift = dz_
    # leaf --------------------------------------------------------------
    # ================= natural swing =================
    from collections import namedtuple
    ch_y = .5 * s.chest_yaw + .5 * s.pelv_yaw; A_ = s.amp
    def clav(side, extra_el, W=None):
        """shoulder: base + reach"""
        bn = "clavicle." + side; Rc = Gc.copy(); p0 = s.POS["spine_03"] + mv(Gc, s.off(bn)); d0 = s.R0("upper_arm." + side) - s.R0(bn); sg = 1 if side == "R" else -1
        el = extra_el; G0 = Gc @ ry(-sg * el); S = p0 + mv(G0, d0)
        if W is not None:
            for _ in range(2):
                dist = np.linalg.norm(W - S, axis=1); LT = s.ln("upper_arm." + side, "forearm." + side) + s.ln("forearm." + side, "hand." + side); need = .035 * np.logaddexp(0, (dist - .935 * LT) / .035) - .035 * math.log(1 + math.exp(-1)) * 0
                need = np.clip(need, 0, .100); dcur = mv(G0, d0); ax = np.cross(dcur, W - S); ax = nrm(ax); ang = need / np.linalg.norm(d0)
                G0 = s.Ro.from_rotvec(ax * ang[:, None]).as_matrix() @ G0; S = p0 + mv(G0, d0)
        return p0, G0, S
    # the user's rule: his hands are never in the picture. The further he looks down, the straighter, further back and stiller the arms hang
    pit_ = np.degrees(np.arcsin(np.clip(-s.Q[:, 2, 2], -1, 1))); wd_ = np.clip((-pit_ - BK_[0]) / (BK_[1] - BK_[0]), 0, 1); wd_ = maximum_filter1d(wd_ ** 2 * (3 - 2 * wd_), 2 * int(BK_[2] * 30) + 1); wd_ = gf(wd_, BK_[2] * 30 * .45); s.back = wd_
    GA = {}
    for side in "LR":
        sg = 1 if side == "R" else -1; fl = D(2 if side == "R" else -4) + D(4.5 if side == "R" else 8.5) * A_ + .95 * A_ * s.gait("uarm" + side, .55) + D(.8) * s.noise(31 + (sg > 0), .12) + D(2.5) * A_
        fl = fl * (1 - (1 - BK_[4]) * wd_) - D(BK_[3] + (2.5 if side == 'L' else 0)) * wd_
        el = D(12 if side == "R" else 8) + A_ * D(11 if side == "R" else 13) + .9 * A_ * s.gait("elbow" + side, .4) + D(1.2) * s.noise(33 + (sg > 0), .1); el = el * (1 - .72 * wd_) + D(3) * wd_; ab = D(10 if side == "R" else 9) + D(2.5) * A_ + D(.6) * s.noise(35 + (sg > 0), .08) + .35 * A_ * s.gait("uarm_side" + side, .5) * .5
        lb = rz(ch_y); fwd_, rgt, dn = lb[:, :, 1], lb[:, :, 0] * sg, np.array([0, 0, -1.])
        ua = nrm(dn + fwd_ * np.tan(fl)[:, None] + rgt * np.tan(ab)[:, None]); inw = D(5)                       # forearm hangs a little across the body
        hinge = nrm(np.cross(ua, nrm(fwd_ * np.cos(inw) - rgt * np.sin(inw)))); fa = s.Ro.from_rotvec(hinge * np.maximum(el, D(6))[:, None]).as_matrix(); fa = mv(fa, ua)
        # palm faces the thigh and a little back, more so as the arm comes forward
        zz = nrm(-rgt * 1.0 - fwd_ * ((.38 if side == "R" else .70) + .25 * np.tan(fl))[:, None]); y = nrm(fa + fwd_ * D(-4)); R = s.frame_y(y, np.cross(y, zz)); lag = 3
        # hand trails the forearm a little (soft wrist)
        wv = gf(np.gradient(fl), 2) * s.FPS; R = R @ rx(np.clip(-.045 * wv, -D(9), D(9)))
        GA[side] = (ua, fa, R)
    def gait_wrist(side, S): ua, fa, R = GA[side]; l1, l2 = s.ln("upper_arm." + side, "forearm." + side), s.ln("forearm." + side, "hand." + side); return S + ua * l1 + fa * l2, R, ua * l1 - (ua * l1 + fa * l2) * .5

    # ================= leaf pinch pose: thumb pad meets index pad =================
    qp = vec(P_["pinch"]); LT_ = .0004; fi_ = np.r_[np.arange(0, 8), np.arange(9, 12)]; x0 = qp[fi_].copy()     # thumb (8) + index knuckle, middle, tip
    def res(x):
        q = qp.copy(); q[fi_] = x; a, Ra = pad(q, "index"); t_, Rt = pad(q, "thumb"); return np.r_[(a - t_ - Ra[:, 2] * LT_) * 1500, (Rt[:, 2] + Ra[:, 2]) * .9, (x - x0) * np.array([.03, .05, .05, .04, .04, .04, .04, .04, .04, .04, .05])]
    sol = least_squares(res, x0, bounds=(x0 - np.array([25, 12, 25, 20, 20, 20, 14, 14, 20, 20, 12]), x0 + np.array([20, 12, 25, 20, 20, 20, 30, 40, 20, 20, 16]))); qp[fi_] = sol.x
    ip, iR = pad(qp, "index"); tp, tR = pad(qp, "thumb"); s.pinch_gap = np.linalg.norm(ip - tp); PC = .5 * (ip + tp)
    PN = -iR[:, 2]; s.pinch_info = dict(gap_mm=round(1000 * s.pinch_gap, 2), pads_oppose=round(float(-(iR[:, 2] @ tR[:, 2])), 3), angles=np.round(sol.x, 1).tolist())
    lt, lr = B["lt"], B["lr"]; hl = json.load(open(os.path.join(s.ROOT, "work", "TREES", "hero_leaf.json"))) if os.path.exists(os.path.join(s.ROOT, "work", "TREES", "hero_leaf.json")) else None
    LR = leaf_rest(s, hl, B)                                                   # centre c0, frame Q0 (x across, y to tip, z upper face), grab point g (leaf space)
    s.leafrest = LR; g_w = LR["c"] + LR["Q"] @ LR["g"]
    # hand frame at the pinch: pads square to the blade, otherwise as close as possible to an easy reach
    ey = D(LR.get("reach_yaw", 27)); y0 = np.array([-math.sin(ey) * math.cos(D(24)), math.cos(ey) * math.cos(D(24)), math.sin(D(24))]); z0 = np.array([-math.cos(ey), -math.sin(ey), 0.]) ; z0 = nrm(z0 - y0 * (z0 @ y0)); easy = s.frame_y(y0, np.cross(y0, z0)) @ np.array(ry(D(-24.)))
    s.easy, s.easy_axis = easy, easy @ PN; nleaf = LR["Q"][:, 2]; best = None
    for sgn in (1, -1):
        a = easy @ PN; bb = sgn * nleaf; ax = np.cross(a, bb); sn = np.linalg.norm(ax); an = math.atan2(sn, a @ bb); Rr = s.Ro.from_rotvec(ax / max(sn, 1e-9) * an).as_matrix() @ easy
        if best is None or an < best[0]: best = (an, Rr, sgn)
    s.leaf_twist_deg = math.degrees(best[0]); lim = D(38); an = best[0]
    Rtouch = best[1]
    if LR["src"] == "TREES": Rtouch = s.Ro.from_rotvec(nleaf * D(float(os.environ.get("BA_SPIN", 28)))).as_matrix() @ Rtouch      # he comes from below right, through the notch between the lobes: the shortest way in
    lm_ = os.path.join(s.HERE, "leafmesh.npz")
    if os.path.exists(lm_) and LR["src"] == "TREES":              # last fit on the real, curved leaf: nothing but the two pads may touch it
        from scipy.spatial import cKDTree
        LM = np.load(lm_); Lv, Lt = LM["loc"].astype(float), LM["T"]; tri = Lv[Lt]; nn = nrm(np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])); bw = np.vstack([np.random.RandomState(0).dirichlet((1, 1, 1), 5), np.eye(3) * .96 + .0133]); LP = np.einsum("kj,tjd->tkd", bw, tri).reshape(-1, 3); LN = np.repeat(nn, len(bw), 0); kd = cKDTree(LP)
        ed = np.sort(np.concatenate([Lt[:, [0, 1]], Lt[:, [1, 2]], Lt[:, [2, 0]]]), 1); ue, ce = np.unique(ed, axis=0, return_counts=True); rimd = cKDTree(Lv[np.unique(ue[ce == 1])]).query(LP)[0]
        RL0 = LR["Q"].T @ Rtouch; ci = LR["g"]; gi = kd.query(ci)[1]; ci = LP[gi]; ni = LN[gi]; up_ix = 1 if (RL0 @ (iR[:, 2] * -1.)) @ np.array([0, 0, 1.]) > 0 else -1          # which face the index finger lies on
        def sided(q, RL, f, side_):
            a_, _r = pad(q, "index"); b__, _r2 = pad(q, "thumb"); P = (skin(q[None], f)[0] - .5 * (a_ + b__)) @ RL.T + ci; d, i = kd.query(P); s_ = ((P - LP[i]) * LN[i]).sum(1); ok = (np.abs(s_) > .6 * d) & (rimd[i] > .002) & (d < .011); return np.where(ok, side_ * s_, .02)
        x1 = np.r_[np.zeros(3), qp[fi_], qp[IDX["middle"]][1:3], qp[IDX["ring"]][1:3], qp[IDX["pinky"]][1:3]]; wq = np.r_[[1.1] * 3, np.array([.03, .05, .05, .04, .04, .04, .04, .04, .04, .04, .05]), [.03] * 6]
        def put_(x): q = qp.copy(); q[fi_] = x[3:14]; q[IDX["middle"].start + 1:IDX["middle"].start + 3] = x[14:16]; q[IDX["ring"].start + 1:IDX["ring"].start + 3] = x[16:18]; q[IDX["pinky"].start + 1:IDX["pinky"].start + 3] = x[18:20]; return q, RL0 @ s.Ro.from_rotvec(x[:3]).as_matrix()
        def rr_(x):
            q, RL = put_(x); a_, Ra = pad(q, "index"); t_, Rt = pad(q, "thumb"); out = [(a_ - t_ - Ra[:, 2] * LT_) * 1500, (Rt[:, 2] + Ra[:, 2]) * .9, (RL @ Ra[:, 2] + up_ix * ni) * 1.2, (x - x1) * wq]
            for f, sd_ in (("thumb", -up_ix), ("index", up_ix), ("middle", up_ix), ("ring", up_ix), ("pinky", up_ix)): out.append(np.minimum(0, sided(q, RL, f, sd_) + .0004) * 700)
            return np.concatenate(out)
        lo_, hi_ = x1 - np.r_[[.6] * 3, [30, 14, 30, 24, 24, 24, 20, 20, 30, 30, 20], [35] * 6], x1 + np.r_[[.6] * 3, [30, 14, 30, 24, 24, 24, 34, 44, 30, 30, 24], [30] * 6]
        sl_ = least_squares(rr_, x1, bounds=(lo_, hi_), diff_step=1e-3, x_scale=np.r_[[.02] * 3, [1.] * 17], max_nfev=40); qp, RLn = put_(sl_.x); ip, iR = pad(qp, "index"); tp, tR = pad(qp, "thumb"); PC = .5 * (ip + tp); PN = -iR[:, 2]; Rtouch = LR["Q"] @ RLn; ou_ = -RLn[:2, 1]; LR["out"] = tuple(ou_ / np.linalg.norm(ou_)); s.pinch_gap = np.linalg.norm(ip - tp)
        s.pinch_info = dict(gap_mm=round(float(1000 * s.pinch_gap), 2), pads_oppose=round(float(-(iR[:, 2] @ tR[:, 2])), 2), hand_turn=np.degrees(sl_.x[:3]).round(1).tolist(), worst_mm={f: round(float(1000 * sided(qp, RLn, f, sd_).min()), 1) for f, sd_ in (("thumb", -up_ix), ("index", up_ix), ("middle", up_ix), ("ring", up_ix), ("pinky", up_ix))}, before={f: round(float(1000 * sided(put_(x1)[0], RL0, f, sd_).min()), 1) for f, sd_ in (("thumb", -up_ix), ("index", up_ix), ("middle", up_ix), ("ring", up_ix), ("pinky", up_ix))}, cost=round(float(sl_.cost), 2))
    held = np.array(B["leaf"]["held"]); rest_c = np.array(LR["c"]); move = (held - np.array(B["leaf"]["rest"]))
    k_pull = PchipInterpolator([lt, lt + .25, lt + 1.0, lt + 1.7, lr - .35, lr], [0, .02, .82, 1.0, .97, .90]); kp = np.where(T < lt, 0, np.where(T > lr, .90, k_pull(np.clip(T, lt, lr))))
    k_turn = PchipInterpolator([lt, lt + .35, lt + .95, lt + 1.45, lt + 1.95, lr - .25, lr], [0, 0, 24, 31, 12, 16, 14]); kt = np.where(T < lt, 0, k_turn(np.clip(T, lt, lr)))   # turns it over a little, looks, turns it back
    fwdh = np.array([-math.sin(ey), math.cos(ey), 0.]); trem = np.stack([s.noise(51, .9), s.noise(52, .8), s.noise(53, 1.1)], -1) * .0011
    Rh = s.Ro.from_rotvec(D(kt)[:, None] * nrm(np.array([*fwdh[:2], .35]))).as_matrix() @ s.Ro.from_rotvec(D(.35) * np.stack([s.noise(54, .7), s.noise(55, .9), 0 * T], -1)).as_matrix() @ Rtouch
    c_t = g_w + move * kp[:, None] + trem * np.clip(kp * 3, 0, 1)[:, None]; Wf = c_t - mv(Rh, PC)
    # on the way in the open fingers come from below and the right, straddling the blade edge
    away = nrm(-(LR["Q"] @ np.array([*LR["out"], 0.])) * -1.0)
    s.leaf_away = away
    Wfp = g_w + away * .050 - Rtouch @ PC; Rfp = np.broadcast_to(Rtouch @ np.array(rx(D(-9))), (N, 3, 3)); Wfo = c_t[int(lr * s.FPS)] + away * .055 + np.array([.012, -.030, -.02]) - Rh[int(lr * s.FPS)] @ PC

    # ================= timeline: (state, blend start, blend end, bow of the path) =================
    Rpre = rz(D(4 + 0 * T)) @ rx(-D(30) + 0 * T) @ np.array([[-1., 0, 0], [0, 1, 0], [0, 0, -1]]); Wpre = grip + np.array(PRE_) - mv(Rpre, np.array([-.006, .110, .02]))
    # letting go: the leaf runs on, the pull carries the hand straight back, clear of the face and out past the free edge
    iof = int(round(tof * s.FPS)); tau_ = np.clip(T - T[iof], 0, 1.); v0_ = (Wl[iof] - Wl[iof - 2]) / (2 / s.FPS); W0_ = Wl[iof]; Wt_ = np.array([W0_[0] - .045, W0_[1] - .365, .985])
    Woff = W0_ + v0_ * (.18 * (1 - np.exp(-tau_ / .18)))[:, None] + (Wt_ - W0_ - v0_ * .18) * mj(tau_, 0, .28)[:, None] + np.array([0, 0, .034]) * (mj(tau_, 0, .12) * (1 - mj(tau_, .12, .36)))[:, None]; Woff[:iof] = Wl[:iof]
    pole = {}
    def P3(side, a, b_, c):
        sg = 1 if side == "R" else -1; lb = rz(ch_y); e = lambda v: (np.zeros(N) + v)[:, None]; return lb[:, :, 0] * sg * e(a) + lb[:, :, 1] * e(b_) + e(c) * np.array([0, 0, 1.])
    lpo_ = float(os.environ.get("BA_LP", 0.))
    states = dict(
        chair=lambda side, S: (CH[side][0], CH[side][1], P3(side, .40 - .15 * mj(T, so - .60, so - .1), -.62 - .38 * mj(T, so - .60, so - .1), -.85 + 1.05 * mj(T, so - .60, so + .05))), gait=lambda side, S: gait_wrist(side, S),
        lpre=lambda side, S: (Wpre, Rpre, P3(side, .45, -.35, -1)), lever=lambda side, S: (Wl, Rl, P3(side, .42 + .55 * mj(T, tpr + .4, tof), -.35, -1 + .35 * mj(T, tpr + .4, tof))), loff=lambda side, S: (Woff, Rl, P3(side, .7, -.5, -.8)),
        fpre=lambda side, S: (np.broadcast_to(Wfp, (N, 3)), Rfp, P3(side, lpo_, .05, -1)), leaf=lambda side, S: (Wf, Rh, P3(side, lpo_, .05, -1)), foff=lambda side, S: (np.broadcast_to(Wfo, (N, 3)), np.broadcast_to(Rh[int(lr * s.FPS)] @ np.array(rx(D(-14.))), (N, 3, 3)), P3(side, lpo_, .05, -1)))
    reach = 1e3; _ = min(b.get("reach_for_leaf", lt - .9), lt - 1.12); lhs = b.get("hand_leaves_side", ton - .65); lhs = min(lhs - .05, ton - .82)
    line = dict(R=[("chair", None, None, None), ("gait", off["R"] - .02, off["R"] + .95, (.075, -.03, .03)), ("lpre", lhs, ton - .10, (.05, -.04, .0)), ("lever", ton - LT0_, ton + .02, (0., 0., LB_)), ("loff", tof, tof + .22, None), ("gait", tof + .24, tof + 1.10, (.02, .0, .0)),
                   ],
                L=[("chair", None, None, None), ("gait", off["L"] - .02, off["L"] + 1.0, (.035, -.03, .02))])
    s.line = line
    # finger timeline: (pose, start, end)
    fline = dict(R=[("drape", None, None), ("relax", off["R"] + .02, off["R"] + .55), ("lopen", lhs + .15, ton - .16), ("grip", ton - .04, ton + .17), ("relax", tof - .12, tof + .12)],
                 L=[("drape", None, None), ("relax", off["L"] + .02, off["L"] + .6)])
    lt = lr = 1e3                                             # everything below that waited for the leaf never comes
    order = dict(thumb=.02, index=0., middle=.018, ring=.04, pinky=.055)
    for side in "LR":
        sg = 1 if side == "R" else -1
        ups = D(1.0) * s.breath * .35 + D(7) * s.press[side]                              # shoulders ride up while the arms carry him
        if side == "R": ups = ups + D(9) * mj(T, reach + .1, lt) * (1 - mj(T, lr + .2, lr + 1)) + D(3) * mj(T, lhs, ton) * (1 - mj(T, tof, tof + .6))
        p0, G0, S0 = clav(side, ups); W, R, pl = None, None, None; wgait = np.zeros(N)
        l1, l2 = s.ln("upper_arm." + side, "forearm." + side), s.ln("forearm." + side, "hand." + side); Rrel = None
        for nm, a, b_, bow in line[side]:
            w2, r2, p2 = states[nm](side, S0); w2, r2, p2 = np.array(w2), np.array(r2), nrm(np.array(p2))
            fs_ = s.ik(S0, w2, p2, l1, l2)[2]; rel2 = s.tr(fs_) @ r2; 
            if nm == "foff": hr_ = int(lr * s.FPS); rel2 = mix(np.broadcast_to(s.tr(fs_[hr_:hr_ + 1]) @ Rh[hr_:hr_ + 1], (N, 3, 3)), s.tr(fs_) @ fs_ @ (NEUT if side == "R" else NEUT_L), mj(T, lr, lr + .45)); r2 = fs_ @ rel2       # fingers let go, the wrist falls back in line with the forearm
            if nm == "loff": wg, rg, pg = gait_wrist(side, S0); rel2 = s.tr(s.ik(S0, wg, nrm(pg), l1, l2)[2]) @ rg @ rx(-D(10) + 0 * T)       # soft wrist, hangs in the forearm's line
            con_ = nm in ("chair", "lever", "leaf", "lpre", "fpre")
            if a is None: W, R, pl, Rrel, wcon = w2, r2, p2, rel2, np.ones(N); pcon_ = False; continue
            u = mj(T, a, b_) if nm != "loff" else (T >= T[iof]) * 1.; wgait = wgait * (1 - u) + u * (nm == "gait")
            W = W * (1 - u)[:, None] + w2 * u[:, None]; ur = mj(T, a - .03, b_ - .05 * (b_ - a)) if nm != "loff" else mj(T, a - .02, a + .30); R = mix(R, r2, ur); Rrel = mix(Rrel, rel2, ur); wcon = wcon * (1 - (mj(T, a - .02, a + .35 * (b_ - a)) if nm not in ("loff", "foff") else mj(T, a - .02, a + (.20 if nm == "loff" else .05)))) if not con_ else np.where(T < 0, 0, np.maximum(wcon, mj(T, a + .55 * (b_ - a), b_))) if pcon_ else np.maximum(wcon * (1 - ur), mj(T, a + .55 * (b_ - a), b_)); pl = pl * (1 - u)[:, None] + p2 * u[:, None]
            pcon_ = con_
            if bow: lb = rz(ch_y); W = W + (lb[:, :, 0] * sg * bow[0] + lb[:, :, 1] * bow[1] + np.array([0, 0, bow[2]])) * (np.sin(np.pi * u) ** 2)[:, None]
        pl = nrm(pl); p0, G0, S = clav(side, ups, W); W = W + (S - S0) * wgait[:, None]
        n = "." + side; q0_ = vec(P_["relax"])[None]; pts_ = np.concatenate([skin(q__, f)[0][::8] for q__ in (q0_, vec(P_["drape"])[None]) for f in FING] + [s.PALM[::8]]); rgt_ = np.stack([np.cos(s.pelv_yaw), np.sin(s.pelv_yaw), 0 * T], 1) * sg
        hold_ = np.ones(N) if side == "L" else (1 - mj(T, ton - .25, ton) * (1 - mj(T, tof, tof + .2))) * (1 - mj(T, lt - .25, lt) * (1 - mj(T, lr, lr + .2)))
        for _ in range(4):
            Pw_ = toworld(side, W, R, np.repeat(pts_[None], N, 0)); a_, b2 = POS["thigh" + n], POS["shin" + n]; hipb = a_ + np.array([0, 0, .10])
            cl = np.minimum(capd_(Pw_, a_, b2, .094, .066).min(1), capd_(Pw_, hipb, a_, .100, .096).min(1)); W = W + rgt_ * gf(maximum_filter1d(np.maximum(0, .024 - cl) * mj(T, off[side] - .05, off[side] + .12) * (1 if side == "L" else 1 - np.clip(mj(T, ton - .4, ton) * (1 - mj(T, tof, tof + .3)) + mj(T, lt - .5, lt) * (1 - mj(T, lr, lr + .4)), 0, 1)), 5), 4)[:, None] * 1.05 * hold_[:, None]
        LT = s.ln("upper_arm." + side, "forearm." + side) + s.ln("forearm." + side, "hand." + side); dv = W - S; dn_ = np.linalg.norm(dv, axis=1); lm__ = .985 + .0092 * wgait; kk = .010 - .0075 * wgait; dc = lm__ * LT - kk * np.logaddexp(0, (lm__ * LT - dn_) / kk); rep["drag." + side] = dn_ - dc; W = S + dv * (dc / dn_)[:, None]     # a straight arm drags the hand along
        fq_ = s.ik(S, W, pl, l1, l2)[2]
        if side == "R":              # the wrist leaves the leaf exactly as it was holding it, then falls in line with the forearm: no jump on the frame he lets go
            hr_ = N - 2; own_ = np.broadcast_to(fq_[hr_].T @ R[hr_], (N, 3, 3)); Rrel = mix(own_, Rrel, np.where(T < T[hr_], 1., mj(T, T[hr_], T[hr_] + .34))); wcon = np.where((T >= T[hr_]) & (T < T[hr_] + 1.5), np.minimum(wcon, 1 - mj(T, T[hr_], T[hr_] + .10)), wcon)
        R = mix(fq_ @ Rrel, R, wcon)
        el, f1, f2, rr, bend = s.ik(S, W, pl, l1, l2)
        W = el + f2[:, :, 1] * l2                                                            # exact chain, never stretched
        n = "." + side; F["clavicle" + n] = G0 @ s.SEM["clavicle" + n]; POS["clavicle" + n] = p0; F["upper_arm" + n], F["forearm" + n] = f1, f2; POS["upper_arm" + n], POS["forearm" + n], POS["hand" + n] = S, el, W; F["hand" + n] = R
        # wrist roll shared with the forearm twist bone
        rel0 = s.SEM["forearm" + n].T @ s.SEM["hand" + n]; n0 = MIR if side == "L" else np.eye(3); neutral = NEUT if side == "R" else NEUT_L
        # neutral = thumb forward, so turning about the forearm's x axis is the hand's side-to-side, about its z axis the palm's bend
        rel = s.tr(f2) @ R @ neutral.T; e_ = s.Ro.from_matrix(rel).as_euler("YXZ"); st_ = lambda M_: (lambda q_: 2 * np.arctan2(q_[..., 1], q_[..., 3]))(s.Ro.from_matrix(M_).as_quat()); tw = np.unwrap((st_(rel) + np.pi) % (2 * np.pi) - np.pi)
        F["forearm_twist" + n] = f2 @ ry(.55 * tw) @ (s.SEM["forearm" + n].T @ s.SEM["forearm_twist" + n]); POS["forearm_twist" + n] = el + f2[:, :, 1] * np.linalg.norm(s.R0("forearm_twist" + n) - s.R0("forearm" + n))
        tw0 = float(st_(rel0 @ neutral.T)); F["forearm_twist" + n] = f2 @ ry(.55 * (tw - tw0)) @ (s.SEM["forearm" + n].T @ s.SEM["forearm_twist" + n])
        rep["twist" + n] = np.degrees(tw); bent = np.degrees(np.arccos(np.clip((f2[:, :, 1] * R[:, :, 1]).sum(1), -1, 1))); rep["bent" + n] = bent; rep["wristdev" + n] = np.degrees(e_[:, 1]); rep["wristflex" + n] = np.degrees(e_[:, 2]); rep["arm" + n] = rr; rep["elbow" + n] = bend
        # ---- fingers: free pose ----
        qf = np.repeat(vec(P_["drape"])[None], N, 0)
        for nm, a, b_ in fline[side]:
            if a is None: continue
            tgt = qp if nm == "pinch" else vec(P_[nm])
            for f in FING:
                dl = order[f] * (1.0 if nm in ("grip", "relax", "open", "letgo") else .4) * (0 if nm == "pinch" and f in ("thumb", "index") else 1); u = mj(T, a + dl + (float(os.environ.get("BA_PT", .13)) if nm == "pinch" and f == "thumb" else 0), b_ + dl)[:, None]; qf[:, IDX[f]] = qf[:, IDX[f]] * (1 - u) + tgt[IDX[f]] * u
        lifeamp = 1 - .85 * mj(T, lt - .2, lt) * (1 - mj(T, lr, lr + .3)) if side == "R" else 1
        for j, f in enumerate(FING): nn = s.noise(60 + j + 7 * (side == "R"), .16); qf[:, IDX[f].start + (6 if f == "thumb" else 1)] += 1.6 * nn * lifeamp; qf[:, IDX[f].start + (7 if f == "thumb" else 2)] += 2.2 * nn * lifeamp + 3.0 * A_ * np.sin(2 * np.pi * s.cyc + j * .3) * (f != "thumb")
        # ---- contact: close every joint until the skin touches ----
        def close(q0, frames, sdf, lim, allow=0., steps=16):
            """sequentially flexes knuckle, middle, tip from q0 until the finger touches. lim = max flexion (deg) for the three joints"""
            q = q0[frames].copy(); Wn, Rn = W[frames], R[frames]
            for f in FING[1:]:
                i0 = IDX[f].start
                for jn in range(3):
                    lo = q[:, i0 + 1 + jn].copy(); hi = np.maximum(lo, lim(f, jn) if callable(lim) else lim[jn]); ok = np.ones(len(frames), bool); bestv = lo.copy(); last = None
                    for u in np.linspace(0, 1, steps):
                        qt = q.copy(); qt[:, i0 + 1 + jn] = lo + (hi - lo) * u; P = skin(qt, f, jn); dmin = sdf(toworld(side, Wn, Rn, P), frames).min(1) + allow; now = dmin >= 0
                        if last is None: ok = now | (dmin > -.0015)
                        else:                                                                    # linear landing on the touch point between two samples
                            hit = ok & ~now; fr_ = np.clip(last / np.maximum(last - dmin, 1e-9), 0, 1); bestv = np.where(hit, pv + (qt[:, i0 + 1 + jn] - pv) * fr_, bestv); ok = ok & now
                        bestv = np.where(ok, qt[:, i0 + 1 + jn], bestv); last, pv = dmin, qt[:, i0 + 1 + jn].copy()
                    q[:, i0 + 1 + jn] = bestv
            return q
        def unstick(q, frames, sdf, lim, rounds=9, wide=.9):
            """last touch: where a finger still cuts into something, turn its joints the shortest way out, smoothly in time"""
            for f in FING:
                ix = [6, 7, 3] if f == "thumb" else [IDX[f].start + 1, IDX[f].start + 2, IDX[f].start + 3]
                for _ in range(rounds):
                    ev_ = lambda qq, g=None: np.partition(sdf(toworld(side, W[g], R[g], skin(qq, f)), g), 3, axis=1)[:, :3]
                    d0 = ev_(q[frames], frames); w0 = d0.min(1); hit = np.where(w0 < lim)[0]
                    if not len(hit): break
                    g = frames[hit]; base = q[g]; gr = np.stack([(ev_(base + 2. * np.eye(24)[k], g).min(1) - w0[hit]) / 2. for k in ix], 1); n2 = (gr ** 2).sum(1); st = gr * ((lim + .0004 - w0[hit]) / np.maximum(n2, 2.5e-8))[:, None]; st = np.clip(st, -9, 9)
                    dq = np.zeros((len(frames), 3)); dq[hit] = st; pk = np.abs(dq).max(0); sm = gf(dq, wide, axis=0, mode="nearest"); sm *= np.where(np.abs(sm).max(0) > 1e-9, pk / np.maximum(np.abs(sm).max(0), 1e-9), 0); q[np.ix_(frames, ix)] += sm
            return q
        def calm(q, frames, sdf, lim, sig, w=None, rounds=3):
            """no twitches: smooth every joint in time, push back out of whatever that touched with an equally smooth correction, repeat"""
            w = np.ones(len(frames)) if w is None else w
            for _ in range(int(os.environ.get("BA_RD", 6))): q[frames] = q[frames] * (1 - w[:, None]) + gf(q[frames], sig, axis=0, mode="nearest") * w[:, None]; q = unstick(q, frames, sdf, lim, wide=sig)
            return q
        m = np.where(T < off[side] + OFFK_)[0]; dent = .003 + .011 * s.press[side]
        qd_ = vec(P_["rest" + side])[None] * (1 - rs_)[:, None] + vec(P_["drape"])[None] * rs_[:, None]; lm_ = lambda rest: (lambda f, jn: rest[f][jn] * (1 - rs_[m]) + (48, 50, 28)[jn] * rs_[m]); LIMR = dict(R=dict(index=(22, 27, 13), middle=(25, 30, 15), ring=(29, 34, 17), pinky=(27, 36, 17)), L=dict(index=(30, 20, 9), middle=(30, 22, 10), ring=(30, 25, 11), pinky=(30, 30, 14)))[side]; s.LIMR = LIMR; qd_[:, [IDX[f].start + 1 for f in FING[1:]]] -= 24 * s.peel[side][:, None]     # fingers bend back at the knuckles as the hand rolls up over them
        qc = close(qd_, m, lambda P, i: arm_sdf(P, .9 * dent[i][:, None]), lm_(LIMR), .0006); io_ = int((off[side] - .02) * s.FPS); aft = m > io_; qc[aft] = np.minimum(qc[aft], np.median(qc[io_ - 3:io_ + 1], 0) + 3.); qc = gf(qc, 1.2, axis=0, mode="nearest")          # once the hand lifts there is nothing left to close on
        # thumb rests along the inner edge of the arm
        x0 = np.array([0, 0, -3, 0, 0, 0, 5, 7.]); xk = x0; pl_ = s.peel[side]; k1_ = int((lean + .14) * 30); ks = [30, int((lean - .42) * 30), k1_] + list(range(int((so - .30) * 30), int((off[side] + .22) * 30), 4)); ks.append(ks[-1] + 6); st_ = []
        for k0 in ks:
            x0 = np.array([0, 0, -8, 3, 0, 0, 10, 12.]) if k0 < k1_ else np.array([0, 0, -3, 0, 0, 0, 5, 7.]); Wk, Rk, snk = W[k0:k0 + 1], R[k0:k0 + 1], .9 * dent[k0]; free = 1 - mj(pl_[k0], .1, .6)
            def rt(x):
                q1 = qc[m[-1:]].copy() if k0 > m[-1] else qc[k0:k0 + 1].copy(); q1[:, IDX["thumb"]] = x; d = arm_sdf(toworld(side, Wk, Rk, skin(q1, "thumb")), snk)[0]; return np.r_[np.minimum(0, d + .0006) * 900, np.sort(d)[:5].mean() * 300 * free, (x - x0) * np.array([.02, .05, .025, .03, .05, .05, .02, .02]), (x - xk) * .02 * (k0 > 30)]
            if k0 in (30, k1_):                                                                       # several starts: a thumb that begins inside the padding cannot find its own way out
                tr_ = [least_squares(rt, x0 + np.array([a_, 0, b_, c_, 0, 0, 0, 0]), bounds=(x0 - 50, x0 + 50), max_nfev=25) for a_, b_, c_ in ((0, 0, 0), (-30, 0, -10), (-20, 25, 0), (-20, -25, 0), (25, 0, 0))]; r_ = min(tr_, key=lambda q_: q_.cost); xk = r_.x; s.thumb_cost = getattr(s, "thumb_cost", []) + [[round(q_.cost, 1) for q_ in tr_]]
            else: xk = least_squares(rt, xk, bounds=(x0 - 50, x0 + 50), max_nfev=14).x
            st_.append(xk)
        st_ = np.array(st_); s.thumb_chair = np.round(st_[0], 1); qc[:, IDX["thumb"]] = np.stack([np.interp(m, ks, st_[:, c_]) for c_ in range(8)], 1)
        q = qf.copy(); k = (1 - mj(T, off[side] + .04, off[side] + OFFK_))[m][:, None]; q[m] = qf[m] * (1 - k) + qc * k
        if side == "R":
            m = np.where((T > ton - .30) & (T < tof + .70))[0]; full = close(np.repeat((vec(P_["open"]) + np.eye(24)[8] * SP_[0] + np.eye(24)[16] * SP_[1] + np.eye(24)[20] * SP_[2])[None], N, 0), m, bar_sdf, (62, 96, 58), .0005); hm = (T[m] > ton + .15) & (T[m] < tof - .12); full = np.minimum(full, np.median(full[hm], 0) + 9.); full = gf(full, 1.0, axis=0, mode="nearest")      # a finger that slips past the lever's tip stays curled as it was
            for f in FING[1:]:
                # coming: knuckles set first, then the outer joints wrap. leaving: outer joints open first, then the knuckles lift
                dl = order[f]; sl_ = IDX[f]; w2 = lambda a_, b_, c_, d_: mj(T[m], ton + a_ + dl, ton + b_ + dl) * (1 - mj(T[m], tof + c_ - dl, tof + d_ - dl)); u = np.stack([w2(-.15, .02, .00, .14), w2(-.15, .02, .00, .14), w2(-.08, .19, -.16, .085), w2(-.08, .19, -.16, .085)], 1)
                lg_ = np.minimum(vec(P_["letgo"])[sl_], full[int(np.argmin(np.abs(T[m] - tof + .17))), sl_] + np.array([9, 0, 0, 0]))      # opening never bends a finger further than it was
                q[m, sl_] = np.where((T[m] > .5 * (ton + tof))[:, None], lg_, vec(P_["lopen"])[sl_]) * (1 - u) + full[:, sl_] * u
                edge_ = (mj(T[m], ton - .30, ton - .18) * (1 - mj(T[m], tof + REL_[0], tof + REL_[1])))[:, None]; q[m, sl_] = q[m, sl_] * edge_ + qf[m][:, sl_] * (1 - edge_)
            # thumb comes under and round the room side of the bar
            t0_ = np.array([8, 0, 2, 0, 0, 0, 2, 4.]); x0 = np.array([24, 0, -6, 12, 0, 0, 26, 30.]); sol_t = np.zeros((len(m), 8)); xk = x0.copy(); ks = [j for j in range(len(m)) if ton + .02 <= T[m[j]] <= tof - .02]; ks = ks[::4] + [ks[-1]]
            for j in ks:
                fj = m[j:j + 1]; oth_ = [pad_any(q[fj], f) for f in ("index", "middle")]
                def rl_(x):
                    q1 = q[fj].copy(); q1[:, IDX["thumb"]] = x; d = bar_sdf(toworld(side, W[fj], R[fj], skin(q1, "thumb")), fj)[0]; tp_, tR_ = pad(q1, "thumb"); pdw = toworld(side, W[fj], R[fj], tp_[:, None]); dp = bar_sdf(pdw, fj)[0, 0]
                    others = min(np.linalg.norm(tp_[0] - o_) - .017 for o_ in oth_); return np.r_[np.minimum(0, d + .0006) * 900, np.maximum(0, dp - .001) * 260, min(0, others) * 500, (x - x0) * np.array([.018, .04, .025, .02, .05, .05, .016, .016]), (x - xk) * .015]
                xk = least_squares(rl_, xk, bounds=(x0 - np.array([30, 25, 35, 30, 20, 20, 30, 34]), x0 + np.array([34, 25, 35, 34, 20, 20, 34, 40])), max_nfev=40 if j == ks[0] else 14).x; sol_t[j] = xk
            tgt = np.stack([np.interp(np.arange(len(m)), ks, sol_t[ks, c_]) for c_ in range(8)], 1); tgt = gf(tgt, 1.2, axis=0, mode="nearest"); s.thumb_lever = np.round(tgt[len(m) // 2], 1)
            u = (mj(T[m], ton - .06, ton + .20) * (1 - mj(T[m], tof - .15, tof + .10)))[:, None]; q[m, IDX["thumb"]] = (q[m, IDX["thumb"]] * (1 - u) + t0_ * u) * (1 - u) + tgt * u
            q = unstick(q, m, bar_sdf, -.0008); q = calm(q, m, bar_sdf, -.0008, CALM_[0], mj(T[m], ton - .30, ton - .2) * (1 - mj(T[m], tof + .6, tof + .7)))
        cw_ = float(os.environ.get("BA_CW", 2.1)); mc = np.where((T > so - cw_) & (T < off[side] + OFFK_ + .4))[0]; q = unstick(q, mc, lambda P, i: arm_sdf(P, dent[i][:, None]), -.0010); q = calm(q, mc, lambda P, i: arm_sdf(P, dent[i][:, None]), -.0010, CALM_[1], mj(T[mc], so - cw_, so - cw_ + .3) * (1 - mj(T[mc], off[side] + OFFK_ + .15, off[side] + OFFK_ + .4)))
        rep["q" + n] = q
        for f in FING:
            for b, (p, r) in zip(CHAIN[f], fk(q, f)):
                if side == "L": p, r = p * np.array([-1., 1, 1]), MIR @ r @ MIR
                F[b + n] = R @ r; POS[b + n] = W + mv(R, p)
        rep["W" + n], rep["R" + n] = W, R
    # leaf follows the pinch exactly, from the hand that really came out of the arm solve
    s.leaf = None; s.lever_pose = (Wl, Rl)


def capd_(P, a, b, ra, rb):
    ab = (b - a)[:, None]; u = np.clip(((P - a[:, None]) * ab).sum(-1) / (ab ** 2).sum(-1), 0, 1); return np.linalg.norm(P - a[:, None] - ab * u[..., None], axis=-1) - (ra + (rb - ra) * u)
def leaf_rest(s, hl, B):
    """rest pose of the hero leaf: TREES' numbers when they exist, else a plausible hanging maple leaf seen from below"""
    r = np.array(B["leaf"]["rest"], float)
    if hl:                                                     # +X across, +Y to the tip (hangs down), +Z upper face (turned to the sun, away from him)
        qw = hl["quat_wxyz"]; Q = s.Ro.from_quat([qw[1], qw[2], qw[3], qw[0]]).as_matrix(); c = np.array(hl["centre"], float); ln, wd = hl["blade_length"], hl["blade_width"]
        return dict(c=c, Q=Q, g=np.array([.001, .0209, 0.]), out=(.0, 1.), length=ln, width=wd, src="TREES")
    else:
        c = r; n_ = np.array([-.35, .85, .40]); n_ /= np.linalg.norm(n_); y = np.array([-.16, .37, -.92]); y = y - n_ * (y @ n_); y /= np.linalg.norm(y); Q = np.stack([np.cross(y, n_), y, n_], 1); ln, wd = .09, .11
    # grab point: 2 cm inside the margin on the side nearest his right hand (from the lower right)
    want = np.array([.55, -.45, -.70]); o = Q.T @ want; o[2] = 0; o /= np.linalg.norm(o); lobe = 1 / math.sqrt((o[0] / (wd / 2)) ** 2 + (o[1] / (ln / 2)) ** 2) * .82
    return dict(c=c, Q=Q, g=np.array([o[0] * (lobe - .016), o[1] * (lobe - .016), 0.]), out=(o[0], o[1]), length=ln, width=wd, src="TREES" if hl else "stand-in")
