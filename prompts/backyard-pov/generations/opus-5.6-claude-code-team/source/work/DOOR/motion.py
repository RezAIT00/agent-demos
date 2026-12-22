"""Door mechanics -> core/door.json. Integrates a real leaf (35 kg, 0.91 m) with a hand on the lever, a sticky seal, hinge friction, a rubber stop and wind.
Run:  venv/Scripts/python.exe work/DOOR/motion.py        re-run whenever core/events.json, camera.json or wind.py changes.
Beats come from core/events.json if it has them (names below), else the draft timeline."""
import json, math, os, sys
import numpy as np
from scipy.optimize import least_squares
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import dims as D, layout as L, wind
ROOT = os.path.dirname(os.path.dirname(HERE)); HZ = 3000; N = L.FRAMES; T = N / L.FPS

DRAFT = dict(hand_on_lever=11.05, lever_press=11.25, door_give=11.62, hand_off_lever=12.50, door_stop=13.20)
def beats():
    b = dict(DRAFT); src = "draft timeline"; p = os.path.join(ROOT, "core", "events.json")
    if os.path.exists(p):
        e = json.load(open(p, encoding="utf-8")); e = e.get("beats_s", {}); hit = [k for k in b if k in e]
        for k in hit: b[k] = float(e[k])
        src = f"events.json {hit}"
        b["hand_off_lever"] = HAND_OFF; src += " (hand_off fixed with BODYANIM)"
    return b, src
OFF_DEG = 32.5        # leaf angle at which he lets go of the lever
HAND_OFF = 11.80      # agreed with BODYANIM: later than this the running leaf catches his fingers

def smooth(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)

def simulate(b, tau, brake=0.0, full=True):
    """returns leaf, lever arrays in degrees at HZ (or the time the leaf first meets its stop when full=False)"""
    n = int((T if full else b['door_stop'] + 1.2) * HZ) + 1; dt = 1 / HZ; i0 = 0 if full else int((b['door_give'] - 0.2) * HZ)
    leaf = np.zeros(n); lev = np.zeros(n)
    I = 35 * 0.91 ** 2 / 3; a = w = 0.0; stop = math.radians(D.OPEN - 0.8)
    # lever: pressed by the hand to 41 deg with a little overshoot and creep, follows the hand back up part way, then slips off and springs home
    tp, tg, th, ts = b["lever_press"], b["door_give"], b["hand_off_lever"], b["door_stop"]
    peak = 41.0; back0 = tg + 0.20; hold = 7.0
    l = lw = 0.0; stuck = True; t_hit = None
    pull0 = tg - 0.13
    mid = tg + 0.56 * (th - tg); at_off = None
    for i in range(i0, n):
        t = i * dt
        # ---- lever ----
        if t < tp: l = 0.9 * smooth((t - (b["hand_on_lever"])) / 0.12); lw = 0      # weight of the hand takes up the slack
        elif t < th:
            up = 0.9 + (peak - 0.9) * smooth((t - tp) / (tg - tp - 0.06)) ** 0.9
            rel = smooth((t - back0) / 0.34); l = up * (1 - rel) + hold * rel + 0.5 * math.sin(9 * t) * rel; lw = 0
        else:                                                                    # free: spring + friction, hits its own rest stop and buzzes
            acc = -5200 * math.radians(1) * 57.3 * (0.35 + l / 41) - 38 * lw; lw += acc * dt; l += lw * dt
            if l < 0: l = 0; lw = -0.32 * lw if abs(lw) > 25 else 0
        lev[i] = l
        # ---- leaf ----
        if at_off is None and t >= th: at_off = math.degrees(a)
        hand = 0.0
        if pull0 < t < th: hand = tau * smooth((t - pull0) / 0.16) * (1 - (1 + brake) * smooth((t - mid + 0.12) / 0.26)) * (1 - smooth((t - th + 0.12) / 0.12))   # pulls, then steers it past himself and eases it
        elif t < tg: hand = 0
        # wind: only after it is open; gust pressure on the leaf, eased by the house
        g = wind.at(t, 0.4, 0.2) if t > th else 0.0
        gust = 3.1 * max(0.0, float(wind.at(t, 0.4, 0.2)) - 0.12) * (-0.45 + math.sin(1.9 * t + 0.6) + 0.45 * math.sin(4.7 * t)) if t > ts + 0.4 else 0.0
        if stuck:
            # rubber seal stretches ~1.5 mm at the free edge, holds, then lets go
            a = math.radians(0.10) * min(1, hand / 6.5); w = 0
            if t >= tg and hand > 0: stuck = False; w = 0.05
        else:
            seal = 5.0 * math.exp(-math.degrees(a) / 0.9)                          # suction and drag over the first degree
            fr = (1.15 if t < ts + 0.5 else 0.30) * math.tanh(w * 60) + (2.2 if t < ts + 0.5 else 14.0) * w                                  # paint-stiff hinges and air
            # hinges are a hair out of plumb: a tiny pull that parks the leaf on its stop
            drift = (0.80 if t < ts + 0.5 else 0.45) * smooth((math.degrees(a) - 40) / 30)
            tq = hand - seal - fr + drift + gust
            if a > stop:
                if t_hit is None:
                    t_hit = t
                    if not full: return at_off or math.degrees(a), t_hit
                tq -= 6500 * (a - stop) + 420 * w                                  # rubber pads of the hinge-pin stop
            w += tq / I * dt; a += w * dt
        leaf[i] = math.degrees(a)
    if not full: return at_off or 0.0, b['door_stop'] + 1.2 + (98 - math.degrees(a)) / 40
    return leaf, lev, t_hit

def frame_pose(leaf_deg, lever_deg):
    """grip centre + axes, free edge. local +X along the lever to its tip, +Z up off the lever, +Y from the room into the door"""
    c, s = math.cos(math.radians(leaf_deg)), math.sin(math.radians(leaf_deg)); px, py = D.PIN
    def W(x, y, z): dx, dy = x - px, y - py; return (px + c * dx - s * dy, py + s * dx + c * dy, z)
    lc, ls = math.cos(math.radians(lever_deg)), math.sin(math.radians(lever_deg))
    grip = W(D.HX + D.GRIP_AT * lc, D.LY0 - D.LEVER_OUT, D.HZ - D.GRIP_AT * ls)
    # q = Rz(leaf) * Ry(lever)
    a, b = math.radians(leaf_deg) / 2, math.radians(lever_deg) / 2
    q = (math.cos(a) * math.cos(b), -math.sin(a) * math.sin(b), math.cos(a) * math.sin(b), math.sin(a) * math.cos(b))
    edge = W(D.LX0, (D.LY0 + D.LY1) / 2, D.HZ)
    return grip, q, edge

def main():
    b, src = beats()
    err = lambda x: (lambda r: [(r[0] - OFF_DEG) / 20, (r[1] - b["door_stop"]) * 2])(simulate(b, abs(x[0]), x[1], False))
    tau, brake = least_squares(err, [26.0, 0.3], diff_step=0.02, bounds=([8, -1], [90, 1.5])).x; print("fit", err((tau, brake)))
    leaf, lev, t_hit = simulate(b, tau, brake)
    idx = (np.arange(N) * HZ // L.FPS); lf, lv = leaf[idx], lev[idx]
    data = []
    for a, l in zip(lf, lv):
        g, q, e = frame_pose(a, l); data.append([round(float(v), 5) for v in (a, l, *g, *q, *e)])
    fr = lambda t: round(1 + t * L.FPS, 1); t = np.arange(len(leaf)) / HZ
    first = lambda m: float(t[np.argmax(m)])
    unl = first(lev > 27); back = float(t[np.where(lev > 0.3)[0][-1]]); mv = first(leaf > 0.25)
    v = np.gradient(leaf, 1 / HZ); after = t > t_hit
    E = dict(hand_on_lever=b["hand_on_lever"], lever_press=b["lever_press"], latch_clears=unl, lever_bottom=first(lev > 40.5), seal_gives=mv, leaf_10deg=first(leaf > 10),
             leaf_45deg=first(leaf > 45), hand_off_lever=b["hand_off_lever"], lever_springs_home=back, peak_speed=float(t[np.argmax(v)]), leaf_meets_stop=t_hit,
             bounce_back=float(t[after][np.argmin(leaf[after][: HZ])]), leaf_settled=float(t[np.where((np.abs(v) > 0.6))[0][-1]]))
    E = {k: dict(t=round(x, 3), frame=fr(x)) for k, x in E.items()}
    out = dict(fps=L.FPS, frames=N, version=sys.argv[1] if len(sys.argv) > 1 else "v1-draft", beats_from=src,
        columns=["leaf_deg", "lever_deg", "grip_x", "grip_y", "grip_z", "grip_qw", "grip_qx", "grip_qy", "grip_qz", "edge_x", "edge_y", "edge_z"],
        notes="frame N is data[N-1]. leaf 0 = closed, + = swings into the house. lever 0 = level, + = pressed down. grip = palm centre on the lever bar (oval bar 20 mm high x 13 mm deep); local +X runs along the lever to its tip, +Z up, +Y from the room into the door. edge = middle of the leaf's free edge at lever height.",
        pin=dict(x=D.PIN[0], y=D.PIN[1]), leaf=dict(width=D.LW, thick=D.LT, z0=D.LZ0, z1=D.LZ1), lever=dict(spindle_x=D.HX, z=D.HZ, off_face=D.LEVER_OUT, length=D.LEVER_LEN),
        hand_torque_Nm=round(tau, 2), hand_off_deg=OFF_DEG, peak_leaf_speed_deg_s=round(float(v.max()), 1), events=E, data=data)
    p = os.path.join(ROOT, "core", "door.json"); json.dump(out, open(p + ".tmp", "w")); os.replace(p + ".tmp", p)
    print(src, "| tau %.1f Nm (brake %.2f) = %.1f N at the lever | peak %.0f deg/s, edge %.2f m/s" % (tau, brake, tau / 0.84, v.max(), math.radians(v.max()) * .91))
    for k, x in E.items(): print(f"  {k:20s} t {x['t']:.3f}  frame {x['frame']}")
    # ---- clearances ----
    cam = json.load(open(os.path.join(ROOT, "core", "camera.json")))["data"]; worst = (9, 0)
    px, py = D.PIN
    for f in range(300, 460):
        x, y, z = cam[f - 1][:3]; th = math.radians(lf[f - 1]); ux, uy = -math.cos(th), -math.sin(th); dx, dy = x - px, y - py
        s = min(D.LW + .0035, max(0, dx * ux + dy * uy)); d = math.hypot(dx - s * ux, dy - s * uy)
        if d < worst[0]: worst = (d, f)
        if f % 6 == 0 and 318 <= f <= 432: print(f"  f{f} leaf {lf[f-1]:6.2f} lever {lv[f-1]:5.1f} eye-to-leaf {d:.3f} grip {data[f-1][2:5]}")
    print("closest eye to leaf plane %.3f m at frame %d (leaf %.1f deg)" % (*worst, lf[worst[1] - 1]))
    w = lf[int(16 * 30):]; print("open leaf wanders %.2f..%.2f deg = %.1f mm at the edge" % (w.min(), w.max(), math.radians(w.max() - w.min()) * 910))
main() if __name__ == "__main__" else None
