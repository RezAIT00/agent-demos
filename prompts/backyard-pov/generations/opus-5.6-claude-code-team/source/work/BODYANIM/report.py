"""Checks (numbers only, no pictures) + export. Called by solve.py."""
import os, sys, json, math, numpy as np
from scipy.spatial.transform import Rotation as Ro
def main(s):
    T, N, D, mv, nrm = s.T, s.N, s.D, s.mv, s.nrm; F, POS, rep, B = s.F, s.POS, s.rep, s.B; bad = []
    fn = lambda i: int(i) + 1
    def line(name, a, lim, sense="max", unit="", note=""):
        a = np.asarray(a, float); i = int(np.nanargmax(a) if sense == "max" else np.nanargmin(a)); v = a[i]; ok = v <= lim if sense == "max" else v >= lim
        print(f"{'ok  ' if ok else 'BAD '} {name:<46} {sense} {v:9.4f}{unit} at f{fn(i)}  (limit {lim}{unit}) {note}" + ("" if ok else f"  frames over: {int((a > lim).sum() if sense == 'max' else (a < lim).sum())}")); 
        if not ok: bad.append(name)
    print(f"--- solve on camera {B['version']} | rig: {s.RSRC} | leaf: {'no touch'} | pinch -")
    line("eye error (body head vs camera)", np.full(N, s.eyeerr), .0005, unit="m")
    # legs
    for f in "LR":
        n = "." + f; line(f"leg stretch {f}", rep["leg" + n], .9985); line(f"knee flex {f}", rep["knee" + n], 118, unit="deg")
        A = rep["ankle" + n]; toeb = np.sin(rep["pit" + n]); tr = s.foot[f][2]
        fr_ = F["foot" + n] @ s.tr(np.broadcast_to(s.SEM["foot" + n], F["foot" + n].shape)); pts = {"heel": (0, -s.HEEL, -s.ANK), "ball": (0, s.BALL, -s.ANK)}
        con = rep["con" + n]; gz = np.full(N, 9.); slide = np.zeros(N); W = {}
        for k, p in pts.items():
            w = A + mv(fr_, np.array(p, float)); W[k] = w; g = np.array([s.surf(x, y)[0] for x, y in w[:, :2]]); h = w[:, 2] - g; gz = np.minimum(gz, h); rep["h_" + k + n] = h
            v = np.linalg.norm(np.diff(w[:, :3], axis=0, prepend=w[:1]), axis=1); touch = (h < .004) & np.r_[False, h[:-1] < .004] & (con > 0) & np.r_[False, con[:-1] > 0]
            slide = np.maximum(slide, np.where(touch, np.linalg.norm(np.diff(w[:, :2], axis=0, prepend=w[:1, :2]), axis=1), 0))
        line(f"planted sole slides per frame {f}", slide * 1000, 2.6, unit="mm", note="(sole edge rolling over is <2.6)"); line(f"sole under the ground {f}", gz * 1000, -4, "min", "mm")
        sw = (con < 1) & (T > 5.5); clr = np.where(sw, np.minimum(rep["h_heel" + n], rep["h_ball" + n] ), 1); line(f"swing foot clearance {f}", clr * 1000, -3, "min", "mm")
        line(f"ankle speed {f}", np.linalg.norm(np.gradient(A, axis=0), axis=1) * 30, 4.6, unit="m/s"); hip = POS["thigh" + n]
        fy = np.arctan2(-fr_[:, 0, 1], fr_[:, 1, 1]); tw = np.degrees(np.abs((fy - s.pelv_yaw + np.pi) % (2 * np.pi) - np.pi)); line(f"foot turned from hips {f}", tw, 48, unit="deg")
    d, _ = s.segdist(*s.shoe(s.foot["L"][0], s.foot["L"][1]), *s.shoe(s.foot["R"][0], s.foot["R"][1])); line("shoe to shoe (2 x 48 mm half width)", d, .092, "min", "m")
    print("     landings pulled in (cm):", " ".join("%s%.1fs:%.1f" % (f, w["t"], 100 * w["pulled"]) for f in "LR" for w in s.plants[f] if w.get("pulled", 0) > .001) or "none", "| moved apart (cm):", " ".join("%s%.1fs:%.1f" % (f, w["t"], 100 * w["apart"]) for f in "LR" for w in s.plants[f] if w.get("apart", 0) > .001) or "none", "| heel stays up (deg):", " ".join("%s%.1fs:%.0f" % (f, w["t"], w["ex_max"]) for f in "LR" for w in s.plants[f] if w.get("ex_max", 0) > 1) or "none")
    stand = (T > 5.3) & (rep["con.L"] > 0) & (rep["con.R"] > 0) & (s.spd < .06); print("     knees while standing: %.0f..%.0f deg" % (min(rep["knee.L"][stand].min(), rep["knee.R"][stand].min()), max(np.median(rep["knee.L"][stand]), np.median(rep["knee.R"][stand]))))
    # trunk
    seated = T < B["seat_off"] - .15; hz = s.HC[:, 2]; print("     hip centre z while seated: %.3f..%.3f (want %.3f) | drift xy %.1f mm" % (hz[seated].min(), hz[seated].max(), s.seat[2], 1000 * np.ptp(s.HC[seated][:, :2], axis=0).max()))
    line("trunk lean", np.degrees(s.th), 62, unit="deg"); line("trunk side lean", np.degrees(np.abs(s.sl)), 7, unit="deg"); w = T > B["stood"] + .3
    print("     lean standing/walking %.1f..%.1f deg, hip z over ground: walk %.3f..%.3f" % (np.degrees(s.th[w]).min(), np.degrees(s.th[w]).max(), *(lambda q: (q.min(), q.max()))((hz - s.RIG[:, 9])[w])))
    nk = np.degrees(np.abs(s.hyaw - s.chest_yaw)); line("head turned from shoulders", nk, 72, unit="deg"); line("neck nod (head vs chest)", np.degrees(np.arcsin(np.clip(np.einsum("ni,ni->n", F["head"] @ s.SEM["head"].T @ np.array([0, 1., 0]), s.G["spine_03"][:, :, 2]), -1, 1)).__abs__()), 62, unit="deg")
    # arms
    s.dbg = {}
    for f in "LR":
        n = "." + f; line(f"arm stretch {f}", rep["arm" + n], .995); line(f"wrist sideways {f}", np.abs(rep["wristdev" + n]), 32, unit="deg"); line(f"forearm roll {f}", np.abs(rep["twist" + n]), 105, unit="deg")
        line(f"wrist speed against the body {f}", np.linalg.norm(np.gradient(POS["hand" + n] - POS["spine_03"], axis=0), axis=1) * 30, 2.0, unit="m/s"); line(f"wrist total bend {f}", rep["bent" + n], 88, unit="deg"); a = np.linalg.norm(np.gradient(np.gradient(POS["hand" + n], axis=0), axis=0), axis=1) * 900; line(f"wrist acceleration {f}", a, 16, unit="m/s2")
        ql = np.abs(np.diff(rep["q" + n], axis=0, prepend=rep["q" + n][:1])); line(f"finger joint speed {f}", ql.max(1) * 30, 620, unit="deg/s")
        # a joint that jumps one way and straight back within 7 frames is a visible twitch
        qa = rep["q" + n]; tw_ = np.zeros(N)
        for k_ in (1, 2, 3): u_ = qa[k_:-k_] - qa[:-2 * k_]; v_ = qa[k_:-k_] - qa[2 * k_:]; tw_[k_:-k_] = np.maximum(tw_[k_:-k_], np.where(u_ * v_ > 0, np.minimum(np.abs(u_), np.abs(v_)), 0).max(1))
        line(f"finger twitch (there and back) {f}", tw_, 5, unit="deg"); s.dbg["twitch" + f] = tw_; hot = np.where(tw_ > 4)[0]; print("       twitch frames over 4 deg:", {int(h) + 1: round(float(tw_[h]), 1) for h in hot}); d2 = np.abs(np.diff(qa, 2, axis=0, prepend=qa[:1], append=qa[-1:])).max(1); s.dbg["kick" + f] = d2; line(f"finger joint kick {f}", d2, 11, unit="deg/fr2")
        # clearances
        fi = np.arange(N); sd = f
        def minclear(sdf, m, fs=s.FING):
            out = np.full(N, 9.); who = {}
            for g in fs: dd = sdf(s.toworld(sd, POS["hand" + n][m], F["hand" + n][m], s.skin(rep["q" + n][m], g)), m).min(1); who[g] = dd; out[m] = np.minimum(out[m], dd)
            return out, who
        palm = lambda m: s.toworld(sd, POS["hand" + n][m], F["hand" + n][m], np.repeat(s.PALM[None], len(m), 0))
        m = np.where(T < 6.5)[0]; sink = (.003 + .011 * s.press[f])[:, None]; c, who = minclear(lambda P, i: s.arm_sdf(P, sink[i]), m); s.dbg.update({f"ch{f}_{g}": np.r_[v, np.full(N - len(v), 9.)] * 1000 for g, v in who.items()}); line(f"finger skin vs pressed chair arm {f}", c * 1000, -1.5, "min", "mm")
        c = np.full(N, 9.); c[m] = s.arm_sdf(palm(m), sink[m]).min(1); rp_ = s.replant < .02; line(f"palm in LIVING's pressed armrest {f}", -c * 1000, 5.5, unit="mm", note="(soft skin on soft foam)"); line(f"  palm touches while seated {f}", np.where((T < B["seat_off"] - .12) & rp_, c, -1) * 1000, 0.0, unit="mm"); print("       thumb on the arm:", s.thumb_chair, s.thumb_cost, "palm height shift per press step (mm)", s.palm_dz[f].tolist()); print("       fingers on the arm at rest (mm):", {g: round(1000 * float(v[30]), 1) for g, v in who.items()})
        fa = np.full(N, 9.); fa[m] = np.min([s.arm_sdf((POS["forearm" + n][m] * (1 - u) + POS["hand" + n][m] * u)[:, None])[:, 0] - (.045 - .017 * u) for u in np.linspace(0, .9, 7)], 0); line(f"forearm vs chair arm {f}", fa * 1000, -14, "min", "mm", "(padding gives)")
        th = lambda P, i: capd(P, POS["thigh" + n][i], POS["shin" + n][i], .088, .062); c, _ = minclear(th, np.arange(N)); line(f"finger skin vs own thigh {f}", c * 1000, 3, "min", "mm")
        line(f"palm vs own thigh {f}", th(palm(np.arange(N)), np.arange(N)).min(1) * 1000, 3, "min", "mm")
    m = np.where((T > B["on"] - .6) & (T < B["off"] + .6))[0]; P_all, who = None, None
    n = ".R"
    for nm, sdf, lim in (("lever bar", s.bar_sdf, -1.2), ("door leaf plane", s.leafplane_sdf, 2)):
        out = np.full(N, 9.); txt = []
        for g in s.FING:
            dd = sdf(s.toworld("R", POS["hand.R"][m], F["hand.R"][m], s.skin(rep["q.R"][m], g)), m).min(1); out[m] = np.minimum(out[m], dd); h = (T[m] > B["on"] + .25) & (T[m] < B["off"] - .15); txt.append("%s %.1f..%.1f" % (g, 1000 * dd[h].min(), 1000 * dd[h].max())); s.dbg[nm.split()[1] + "_" + g] = np.r_[np.full(m[0], 9.), dd, np.full(N - m[-1] - 1, 9.)] * 1000
        line(f"right fingers vs {nm}", out * 1000, lim, "min", "mm"); print("       while holding (mm):", ", ".join(txt))
    c = np.full(N, 9.); c[m] = s.bar_sdf(s.toworld("R", POS["hand.R"][m], F["hand.R"][m], np.repeat(s.PALM[None], len(m), 0)), m).min(1); line("palm vs lever bar", c * 1000, -3.5, "min", "mm", "(skin gives 3)")
    hd = np.linalg.norm(POS["hand.R"] - s.lever_pose[0], axis=1); h = (T > B["on"] + .02) & (T < B["off"]); line("hand misses its place on the lever by", np.where(h, hd, 0) * 1000, 1.0, unit="mm")
    # door leaf against the rest of the body
    caps = dict(chest=("spine_02", "neck", .16, .14), belly=("pelvis", "spine_02", .15, .16), thighL=("thigh.L", "shin.L", .085, .06), thighR=("thigh.R", "shin.R", .085, .06), shinL=("shin.L", "foot.L", .06, .045), shinR=("shin.R", "foot.R", .06, .045), footL=("foot.L", "toe.L", .05, .05), footR=("foot.R", "toe.R", .05, .05), upR=("upper_arm.R", "forearm.R", .05, .042), foR=("forearm.R", "hand.R", .042, .03), upL=("upper_arm.L", "forearm.L", .05, .042), foL=("forearm.L", "hand.L", .042, .03), haL=("hand.L", "middle_01.L", .02, .02), head=("neck", "head", .07, .11))
    m = np.where((T > 9) & (T < 56))[0]; R = s.rz(s.leaf_ang); hinge = np.array([*s.PIN, 0]); res = {}
    for k, (a, b, ra, rb) in caps.items():
        d = np.full(len(m), 9.)
        for u in np.linspace(0, 1.35 if k.startswith("foot") else 1, 9):
            p = POS[a][m] * (1 - u) + POS[b][m] * u; q = np.einsum("nji,nj->ni", R[m], p - hinge); x, y = q[:, 0], q[:, 1]        # leaf spans x -0.9115..-0.0035, y .0065..0.0505 in its own frame
            dx = np.maximum(np.maximum(-.9115 - x, x + .0035), 0); dy = np.maximum(np.maximum(.0065 - y, y - .0505), 0); d = np.minimum(d, np.hypot(dx, dy) - (ra + (rb - ra) * min(u, 1)))
        res[k] = (d.min(), m[d.argmin()] + 1)
    w = min(res.items(), key=lambda q: q[1][0]); print("     body vs door leaf, closest: " + ", ".join("%s %.0fmm f%d" % (k, 1000 * v[0], v[1]) for k, v in sorted(res.items(), key=lambda q: q[1][0])[:5])); 
    if w[1][0] < .015: bad.append("body vs door leaf")
    jam = {}
    for k, (a, b, ra, rb) in caps.items():
        d = np.full(N, 9.)
        for u in np.linspace(0, 1, 7):
            p = POS[a] * (1 - u) + POS[b] * u; inw = (p[:, 1] > -.17) & (p[:, 1] < .04); d = np.where(inw, np.minimum(d, .4575 - np.abs(p[:, 0]) - (ra + (rb - ra) * u)), d)
        jam[k] = (d.min(), int(d.argmin()) + 1)
    print("     body vs door frame, closest: " + ", ".join("%s %.0fmm f%d" % (k, 1000 * v[0], v[1]) for k, v in sorted(jam.items(), key=lambda q: q[1][0])[:4]))
    if min(v[0] for v in jam.values()) < .02: bad.append("body vs door frame")
    # what the eye sees
    vis = {}
    import itertools
    fx = 1 / math.tan(math.radians(39)); C = s.C; Q9 = s.Q
    def see(p): q = np.einsum("nji,nj->ni", Q9, p - s.E); z = -q[:, 2]; return (z > .03) & (np.abs(q[:, 0] / z * fx) < 1) & (np.abs(q[:, 1] / z * fx) < 9 / 16)
    def runs(m): i = np.where(np.diff(np.r_[0, m.astype(int), 0]))[0].reshape(-1, 2); return [f"{a+1}-{b}" for a, b in i if b - a > 2]
    kn = {f: POS["shin." + f] + np.array([0, .03, .05]) for f in "LR"}
    for k, p in dict(knee_L=kn["L"], knee_R=kn["R"], hand_L=POS["middle_01.L"], hand_R=POS["middle_01.R"], fingertips_L=POS["middle_03.L"], fingertips_R=POS["middle_03.R"], elbow_R=POS["forearm.R"], shoe_L=POS["toe.L"], shoe_R=POS["toe.R"]).items(): vis[k] = runs(see(p)); print("     in view %-13s" % k, " ".join(vis[k]) or "-")
    print("RESULT:", "all checks pass" if not bad else "FAILED: " + ", ".join(bad)); s.bad = bad
    if "--dry" in sys.argv: return
    export(s, vis)
def capd(P, a, b, ra, rb):
    ab = (b - a)[:, None]; u = np.clip(((P - a[:, None]) * ab).sum(-1) / (ab ** 2).sum(-1), 0, 1); return np.linalg.norm(P - a[:, None] - ab * u[..., None], axis=-1) - (ra + (rb - ra) * u)
def export(s, vis):
    T, N, B, F, POS, rep = s.T, s.N, s.B, s.F, s.POS, s.rep; root = s.ROOT; f_ = lambda t: int(round(1 + t * 30)); r3 = lambda p, k=4: [round(float(x), k) for x in p]
    def blood(p):                                             # skin pales at once under load and flushes back over about half a second
        o = np.array(p, float)
        for i in range(1, N): o[i] = max(o[i], o[i - 1] + (p[i] - o[i - 1]) * (1 - math.exp(-1 / (30 * .32))))
        return np.clip(o, 0, 1).astype(np.float32)
    mj = s.mj; on, pr, of, lt, lr = B["on"], B["press"], B["off"], B["lt"], B["lr"]
    skin = dict(press_L=blood(s.press["L"]), press_R=blood(s.press["R"]), grip_R=blood((.25 * mj(T, on, on + .15) + .75 * mj(T, pr, pr + .25) - .25 * mj(T, pr + .5, pr + .8)) * (1 - mj(T, of - .10, of))), pinch_R=np.zeros(N, np.float32))
    names = [b for b in s.BONES if b in F]; np.savez_compressed(os.path.join(s.HERE, "anim.npz"), names=np.array(names), S=np.stack([s.SEM[b] for b in names]), F=np.stack([F[b] for b in names]).astype(np.float32), P=np.stack([POS[b] for b in names]).astype(np.float32), **{"skin_" + k: v for k, v in skin.items()})
    steps, foley = [], []
    def fo(t, typ, p, surface="", k=.5, **kw): foley.append(dict(f=f_(t), t=round(t, 3), type=typ, p=r3(p, 3), surface=surface, strength=round(float(k), 2), **kw))
    for f in "LR":
        for i, w in enumerate(s.plants[f]):
            d = np.array([-math.sin(w["yaw"]), math.cos(w["yaw"])]); c = np.array([w["x"], w["y"]]) + d * .075; t0, t3 = max(w["t"], 0), min(w["t_off"], T[-1]); dur = t3 - t0; lead = min(.26, .42 * dur) if dur < 1.5 else .30
            steps.append(dict(foot=f, x=round(c[0], 4), y=round(c[1], 4), yaw_deg=round(math.degrees(w["yaw"]), 1), sole_z=round(float(w["z"]), 4), f_on=f_(t0), f_flat=f_(min(t0 + w.get("roll", .10), t3)), f_heel_off=f_(t3 - w.get("lead", lead)), f_off=f_(t3), surface=w["surface"], lands=w["land"], kind=w.get("kind", "seated"), first=i == 0, last=w["t_off"] > 900))
            if w["t"] > 0: fo(w["t"], "foot_contact", (*c, w["z"]), w["surface"], dict(walk=.6, turn=.3, stand=.4).get(w.get("kind"), .2), foot=f, lands=w["land"]); 
            if 0 < w["t_off"] < 60:
                fo(w["t_off"], "toe_off", (*(np.array([w["x"], w["y"]]) + d * .2), w["z"]), w["surface"], .3, foot=f)
                if w.get("kind") in ("turn", "stand", "seated", None): fo(w["t_off"], "scuff", (*c, w["z"]), w["surface"], .25, foot=f, note="sole drags lightly as it leaves")
    steps.sort(key=lambda q: q["f_on"]); so, on, pr, off, lt, lr, lean = B["seat_off"], B["on"], B["press"], B["off"], B["lt"], B["lr"], B["lean"]; at = lambda b, t: POS[b][min(N - 1, int(t * 30))]
    offs = dict(R=so + .28, L=so + .34)
    fo(lean + .3, "palms_press", at("hand.R", lean + .3), "chair arm fabric", .5, note="both palms, fabric + frame creak, peak at %.2f s" % (so + .05)); fo(lean, "cloth", at("spine_02", lean), "shirt", .4, note="leans forward, shirt and jeans rustle until %.1f s" % (B["stood"])); fo(so, "seat_release", s.seat, "cushion", .7, note="cushion breathes out over 0.4 s")
    for k in "RL": fo(offs[k], "hand_off_chair", at("middle_02." + k, offs[k] - .05), "chair arm fabric", .3, hand=k)
    fo(B["beats"].get("hand_leaves_side", on - .6), "sleeve", at("forearm.R", on - .5), "sleeve", .3, hand="R", note="arm comes up"); fo(on, "hand_on_lever", at("middle_01.R", on), "metal", .5, hand="R"); fo(pr, "lever_turn", at("middle_01.R", pr), "metal", .6, hand="R"); fo(B["door"].get("seal_gives", pr + .4), "door_pull", at("middle_01.R", pr + .4), "door seal", .6, hand="R"); fo(off, "hand_off_lever", at("middle_01.R", off), "metal", .4, hand="R")
    foley.sort(key=lambda q: q["f"])
    sw = lambda a: [round(float(x), 3) for x in a]
    ch = dict(note="press 0..1 per frame (1 = 14 mm dent under the heel of the palm), palm = centre of the pressed area, wrist F/L in LIVING's chair frame. seat_load 0..1.", press_R=[0.] * 200, press_L=[0.] * 200, press_note="no dent any more: his hands rest beside the hips now, out of sight, so the visible front of the armrests must not move", seat_load=sw(s.seat_load[:220]), frames="1-200 / 1-220", palm_R=r3(at("hand.R", 1) + s.mv(F["hand.R"][30], np.array([0, .035, .02]))), palm_L=r3(at("hand.L", 1) + s.mv(F["hand.L"][30], np.array([0, .035, .02]))), fingertips_R=[r3(at(g + "_03.R", 1), 3) for g in s.FING], fingertips_L=[r3(at(g + "_03.L", 1), 3) for g in s.FING], palm_radius=[.045, .040], hands_off=dict(R=f_(offs["R"]), L=f_(offs["L"])), seat_off=f_(so))
    ev = dict(version="ba-" + B["version"], fps=30, owner="BODYANIM", note="frame = 1 + round(t*30). steps: x,y = centre of the sole, yaw + = left of +Y, soles rest at sole_z. Every plant is fixed from f_flat to f_heel_off, rolls over the heel before and over the toes after.", steps=steps, foley=foley, chair=ch,
              lever=dict(on=f_(on), press=f_(pr), off=f_(off)), leaf=None, no_hands=True, visible={k: v for k, v in vis.items()})
    def w(name, o, **k):
        p = os.path.join(root, "core", name); json.dump(o, open(p + ".tmp", "w"), **k); os.replace(p + ".tmp", p)
    w("body_events.json", ev, indent=0)
    q0 = Ro.from_matrix(s.leafrest["Q"]).as_quat()[[3, 0, 1, 2]]; row = [*r3(s.leafrest["c"], 5), *r3(q0, 5), 0.]
    w("leaf.json", dict(owner="BODYANIM", version="ba-" + B["version"], no_touch=True, note="He never touches the leaf (user's rule: no hands). held is 0 in every frame, data only repeats the rest pose: the hero leaf moves in the wind like its neighbours.", first_frame=960, touch=0, last_held=0, data=[row] * 141))
    print("wrote anim.npz, core/body_events.json (%d plants, %d foley), core/leaf.json" % (len(steps), len(foley)))
    dbg = s.dbg; k9 = {}
    for f in "LR":
        n = "." + f
        for k in ("wristdev", "wristflex", "bent", "twist", "arm", "drag.", "elbow"): 
            kk = k + f if k.endswith(".") else k + n
            if kk in rep: k9[k.strip(".") + f] = rep[kk]
        k9["hand" + f], k9["elb" + f], k9["sho" + f], k9["q" + f] = POS["hand" + n], POS["forearm" + n], POS["upper_arm" + n], rep["q" + n]; k9["hy" + f], k9["hz" + f] = F["hand" + n][:, :, 1], F["hand" + n][:, :, 2]
    np.savez(os.path.join(s.HERE, "dbg.npz"), leaf=s.door[:, 0], **{k.replace(".", ""): v for k, v in dbg.items()}, **k9)
