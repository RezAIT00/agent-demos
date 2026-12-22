"""All timing and hand-authored numbers. Reads CAMERA's core/events.json + core/camera.json rig and DOOR's events. Seconds, metres, degrees."""
import os, sys, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path[:0] = [os.path.join(ROOT, "core"), os.path.join(ROOT, "work", "LIVING")]
import plan
from scipy.interpolate import PchipInterpolator
def curve(k):
    k = np.array(k, float); f = PchipInterpolator(k[:, 0], k[:, 1]); return lambda t: f(np.clip(t, k[0, 0], k[-1, 0]))
def load(cam):
    src = os.environ.get("BA_EVENTS", os.path.join(ROOT, "core", "events.json")); ev = json.load(open(src)); b = ev["beats_s"]
    d = json.load(open(os.path.join(ROOT, "core", "door.json"))); dv = {k: v["t"] for k, v in d["events"].items()}
    A = np.arctan2; ank = .0735                                  # CAMERA gives the middle of the sole, I work with the ankle
    def plant(q, t0, t1, **k): y = np.radians(q["yaw"]); return dict(t=t0, t_off=t1, x=q["x"] + np.sin(y) * ank, y=q["y"] - np.cos(y) * ank, yaw=y, **k)
    lean, so, st = b["lean_starts"], b["seat_leave"], b["standing"]; ff = ev["footfalls"]; fs = ev["feet_start"]
    # the leaf sweeps over the right foot's place at 25 deg (11.72 s), so the right foot must go back first, then the left. CAMERA has them the other way round
    i7 = next((i for i, s in enumerate(ff) if s["kind"] == "turn" and s["foot"] == "L" and dv["seal_gives"] - .2 < s["contact_s"] < dv["hand_off_lever"]), None)
    if i7 is not None and ff[i7 + 1]["foot"] == "R":
        l, r_ = ff[i7], ff[i7 + 1]; pl_, pr_ = [next(q for q in reversed(ff[:i7]) if q["foot"] == f) for f in "LR"]; g = dv["seal_gives"]
        pr_["toe_off_s"], r_["contact_s"] = g + .02, g + .38; pl_["toe_off_s"], l["contact_s"] = g + .44, g + .80; ff[i7], ff[i7 + 1] = r_, l
    c8, s8 = np.cos(np.radians(8)), np.sin(np.radians(8))      # calves may touch the seat's front edge, not sink into it: feet a little further out than CAMERA's
    for f, k in dict(L=.046, R=.082).items(): fs[f] = dict(fs[f], x=fs[f]["x"] - k * s8, y=fs[f]["y"] + k * c8)
    P0 = {}
    for f, (dL, dF, dy, td) in dict(L=(-.010, .106, 4, lean - .62), R=(.030, .138, -6, lean - .28)).items():   # seated: feet lie further out, right one more; he draws them back one after the other
        q = fs[f]; back = plant(q, td + .36, next(s["contact_s"] for s in ff if s["foot"] == f) - .42, land="flat", a0=-7, roll=.14, lift=.016)
        c, s = np.cos(np.radians(8)), np.sin(np.radians(8)); out = dict(back, t=-10., t_off=td, x=back["x"] + dL * c - dF * s, y=back["y"] + dL * s + dF * c, yaw=back["yaw"] + np.radians(dy), a1=14, lead=.20, land="flat", a0=0)
        P0[f] = [out, back]
    mid = np.array([(fs["L"][k] + fs["R"][k]) / 2 for k in "xy"]); hipw = np.array(plan.chair(0., -.030)); rise = -np.arctan2(mid[0] - hipw[0], mid[1] - hipw[1]) - np.radians(8)
    steps = []
    for i, s in enumerate(ff):
        nxt = next((q["contact_s"] for q in ff[i + 1:] if q["foot"] == s["foot"]), None); k = s["kind"]; land = "heel" if k == "walk" else "flat"
        p = plant(s, s["contact_s"], s["toe_off_s"] if nxt else 1e3, land=land, kind=k)
        if k != "walk": p.update(a0=3 if k == "stand" else -5, roll=.12, a1=30 if k == "turn" else 40)
        prev = next((q for q in reversed(ff[:i]) if q["foot"] == s["foot"]), None)
        if prev and prev["z"] - s["z"] > .08: p.update(land="toe", a0=-27, roll=.19)      # first foot down the step lands on the forefoot
        if prev and s["z"] - prev["z"] > .08: p.update(a0=6, lift=.074)                   # stepping up: foot arrives nearly flat, well clear of the edge
        if 3.6 < s["y"] and k == "walk": p.update(a0=12, lift=.050)                       # grass: higher, flatter steps
        steps.append((s["foot"], p))
    last = {}
    for f, p in steps: P0[f].append(p)
    for f in "LR":                                             # toe-off must leave room for the swing
        for a, c in zip(P0[f], P0[f][1:]): a["t_off"] = min(a["t_off"], c["t"] - .30)
    r = np.array(cam["rig"], float); on = dv["hand_on_lever"]; pr = dv["lever_press"]; leafd = np.array(d["data"])[:, 0]; offl = min(dv["hand_off_lever"], float(np.argmax(leafd > 30.)) / 30); lt, lr = b["leaf_touch"], b["leaf_release"]
    return dict(version=ev["version"], beats=b, door=dv, plants=P0, rig=r, steps=[dict(t=s["contact_s"], foot=s["foot"], kind=s["kind"]) for s in ff], lean=lean, seat_off=so, stood=st, hip_LF=(0., -.030), hip_z=.472, neck_to_hip=.596, hip_back=.030, rise_dir=rise, walk_lean=3.2,
                extra_curl=curve([(0, 0), (lt - 1, 0), (lt, 3), (lr, 3), (lr + 1, 0), (60, 0)]), leaf=ev["leaf"], events=ev, on=on, press=pr, off=offl, lt=lt, lr=lr)
