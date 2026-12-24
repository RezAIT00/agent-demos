"""09. Motion as curves, for people who cannot watch a film: positions of every part per frame, their speed and acceleration, and what looks wrong.

  python assets/09/tools/curves.py SH020                     bake (one Blender job, no pictures), test all frames, draw review/09/wip/curves_SH020.png
  python assets/09/tools/curves.py SH010 --frames 430-480    only these frames are tested and drawn
  python assets/09/tools/curves.py SH020 --keep              test the last bake again
Tests: SPIKE  a part changes its speed far more than on the frames around it (a cause = one of the shot's own accents, --accents 449,561)
       FROZEN a part stands still for more than 8 frames while the rest of him moves
       STICK  the tail is straight in the picture for more than 3 frames"""
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
TAIL = [f"tail_{i:02d}" for i in range(1, 7)]


def inside(sid):
    import importlib.util

    import bpy
    import numpy as np
    from bpy_extras.object_utils import world_to_camera_view

    from core import assets, cues, shots
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    S0 = shots.shot(sid)
    S = shots.Shot(S0.id, S0.first, S0.last, S0.title, S0.act, ["CHR_marmalade:proxy", "PRP_handlantern:proxy", "PRP_pole:proxy", "PRP_snowflake:proxy"], S0.set, [], S0.part)
    S.folder = S0.folder
    sc.render.fps, sc.frame_start, sc.frame_end = 24, S.first, S.last
    sc.render.resolution_x, sc.render.resolution_y = 1920, 804
    objs = assets.load_all(S, sc)
    sc.frame_set(S.first)
    cues.begin(S.id)
    for name in ("camera", "hero"):
        p = ROOT / "shots" / S.folder / f"{name}.py"
        spec = importlib.util.spec_from_file_location(f"{name}_{sid}", p)
        m = importlib.util.module_from_spec(spec)
        sys.path.insert(0, str(p.parent))
        spec.loader.exec_module(m)
        m.apply(S, sc, objs)
    rig = objs["CHR_marmalade"]
    pb = rig.pose.bones
    at = lambda b, t=1.0: pb[b].head.lerp(pb[b].tail, t)
    P = {"hips": ("hips", 0), "chest": ("chest", 1), "head": ("head", 0.6), "paw.L": ("hand.L", 1), "paw.R": ("hand.R", 1), "elbow.L": ("forearm.L", 0), "elbow.R": ("forearm.R", 0), "finger.L": ("finger_b_02.L", 1), "finger.R": ("finger_b_02.R", 1),
         "ear.L": ("ear_02.L", 1), "ear.R": ("ear_02.R", 1), "pompom": ("hat_03", 1), "scarf": ("scarf_a_04", 1), "scarf2": ("scarf_b_04", 1)}
    P.update({f"tail{i}": (b, 0) for i, b in enumerate(TAIL)})
    P["tail6"] = (TAIL[-1], 1)
    P = {k: v for k, v in P.items() if v[0] in pb}
    head = next(o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith("CHR_marmalade_head"))
    keys = [k.name for k in head.data.shape_keys.key_blocks[1:] if not k.name.startswith(("mid_", "fix_"))]
    out = {k: [] for k in P}
    pic = {k: [] for k in P}
    face, turn = [], []
    for f in range(S.first, S.last + 1):
        sc.frame_set(f)
        M = rig.matrix_world
        for k, (b, t) in P.items():
            w = M @ at(b, t)
            out[k].append(tuple(w))
            c = world_to_camera_view(sc, sc.camera, w)
            pic[k].append((c.x, 1 - c.y, c.z))
        face.append([head.data.shape_keys.key_blocks[k].value for k in keys])
        turn.append(tuple((M @ pb["head"].matrix).to_quaternion()))
    np.savez(ROOT / "build" / f"09_curves_{sid}.npz", first=S.first, keys=keys, face=np.array(face), turn=np.array(turn), **{f"w_{k}": np.array(v) for k, v in out.items()}, **{f"p_{k}": np.array(v) for k, v in pic.items()})
    print(f"[film] curves {sid} {S.last - S.first + 1} frames")


def bend(Q):
    """How far a line of points leaves the straight way between its ends, as a share of that way, largest value; and the signed turn of its last part in degrees."""
    import numpy as np
    d = Q[-1] - Q[0]
    L = max(np.hypot(*d), 1e-6)
    s = ((Q - Q[0]) @ np.array((-d[1], d[0]))) / L
    return float(np.abs(s).max() / L), float(s.max() / L), float(s.min() / L)


def test(sid, a, b, accents):
    import numpy as np
    Z = np.load(ROOT / "build" / f"09_curves_{sid}.npz", allow_pickle=True)
    f0 = int(Z["first"])
    F = np.arange(a, b + 1)
    i = F - f0
    asp = 1920 / 804
    say = []
    names = [k[2:] for k in Z.files if k.startswith("w_")]
    speed, jerk = {}, {}
    for k in names:
        X = Z["w_" + k]
        v = np.linalg.norm(np.diff(X, axis=0, prepend=X[:1]), axis=1) * 1000                    # mm a frame
        A = np.zeros(len(X))
        A[1:-1] = np.linalg.norm(X[2:] - 2 * X[1:-1] + X[:-2], axis=1) * 1000
        speed[k], jerk[k] = v[i], A[i]
    near = lambda f, d=3: any(-d <= f - c <= d + 1 for c in accents)
    for k in names:
        A = jerk[k]
        for n, f in enumerate(F):
            lo = np.r_[A[max(0, n - 6):max(0, n - 1)], A[n + 2:n + 7]]
            if len(lo) and A[n] > 14 and A[n] > 4.0 * np.median(lo) + 6 and A[n] >= A[max(0, n - 1):n + 2].max():
                say.append(f"SPIKE  {k:9s} f{f}: {A[n]:.0f} mm/frame² (around it {np.median(lo):.0f}){'' if near(f) else '   <- NO CAUSE'}")
    for k in names:                                                               # one frame off its own way: a glitch, whatever the accents say
        X = Z["w_" + k]
        r = np.zeros(len(X))
        r[2:-2] = np.linalg.norm(X[2:-2] - (-X[:-4] + 4 * X[1:-3] + 4 * X[3:-1] - X[4:]) / 6, axis=1) * 1000
        r = r[i]
        for n, f in enumerate(F):
            if 1 < n < len(F) - 2 and r[n] > 12 and r[n] > 0.30 * np.mean(speed[k][n - 2:n + 3]) and r[n] == r[n - 1:n + 2].max() and speed[k][n] + speed[k][n + 1] > 1.6 * (speed[k][n - 1] + speed[k][n + 2]):
                say.append(f"POP    {k:9s} f{f}: {r[n]:.0f} mm off the way between its neighbours")
    main = [k for k in ("head", "paw.L", "paw.R", "tail6", "ear.L", "ear.R", "pompom", "scarf", "chest") if k in names]
    for k in main:
        still, run = speed[k] < 0.35, 0
        rest = np.median([speed[q] for q in main if q != k], axis=0) > 1.2
        for n in range(len(F) + 1):
            if n < len(F) and still[n]:
                run += 1
            else:
                if run > 8 and rest[n - run:n].mean() > 0.5:
                    say.append(f"FROZEN {k:9s} f{F[n - run]}-{F[n - 1]}: {run} frames, while the rest moves")
                run = 0
    Q = np.stack([Z[f"p_tail{j}"][i][:, :2] * (asp, 1) for j in range(2, 7)], 1)             # the outer four bones: the root is behind the coat or below the picture
    seen = (Q[..., 1] < 1.02) & (Q[..., 1] > -0.02) & (Q[..., 0] > -0.02) & (Q[..., 0] < asp + 0.02)
    B, run = [], 0
    for n in range(len(F) + 1):
        if n < len(F):
            B.append(bend(Q[n]) if seen[n].sum() >= 3 else (np.nan,) * 3)
        if n < len(F) and B[n][0] < 0.12:
            run += 1
        else:
            if run > 3:
                say.append(f"STICK  tail f{F[n - run]}-{F[n - 1]}: {run} frames straight in the picture")
            run = 0
    return F, names, speed, jerk, np.array(B), Z, i, say


def draw(sid, F, speed, B, Z, i, accents, path):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import numpy as np
    fig, ax = plt.subplots(4, 1, figsize=(16, 11), sharex=True, constrained_layout=True)
    for a, ks, t in ((ax[0], ("head", "chest", "hips"), "body"), (ax[1], ("paw.L", "finger.L", "paw.R"), "paws"), (ax[2], ("tail2", "tail4", "tail6"), "tail, root to tip"), (ax[2], (), "")):
        for k in ks:
            a.plot(F, speed[k], label=k, lw=1.6)
        if ks:
            a.set_ylabel(f"{t}\nmm a frame")
            a.legend(loc="upper left", ncols=3, frameon=False)
            a.set_ylim(0, max(6, np.percentile(np.concatenate([speed[k] for k in ks]), 97) * 1.25))
    keys = list(Z["keys"])
    lid = lambda s: np.clip(sum(Z["face"][i][:, keys.index(k)] for k in (f"blink.{s}", "blink") if k in keys), 0, 1) if any(k in keys for k in (f"blink.{s}", "blink")) else F * 0.0
    ax[3].plot(F, lid("L"), label="blink left", lw=1.6)
    ax[3].plot(F, lid("R"), label="blink right", lw=1.2, ls="--")
    ax[3].plot(F, B[:, 0] * 2, label="bend of the tail in the picture x2 (under 0.24 = a stick)", lw=1.6)
    ax[3].axhline(0.24, color="0.6", lw=0.8)
    ax[3].legend(loc="upper left", ncols=3, frameon=False)
    ax[3].set_ylim(0, 1.3)
    for a in ax:
        a.grid(alpha=0.25)
        for c in accents:
            if F[0] <= c <= F[-1]:
                a.axvline(c, color="0.75", lw=0.8, zorder=0)
    ax[0].set_title(f"{sid}: speed of his parts (the grey lines are the accents of the acting)")
    ax[3].set_xlabel("frame")
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=75)


ACCENTS = {"SH010": [412, 432, 441, 449, 456, 470, 474], "SH020": [492, 500, 505, 512, 519, 527, 531, 537, 545, 553, 561, 567, 569, 577, 582, 587, *range(588, 603, 2), 607, 609, 612, 617]}

if __name__ == "__main__":
    try:
        import bpy                                            # noqa: F401
        inside(sys.argv[1])
    except ImportError:
        import argparse
        ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
        ap.add_argument("shot")
        ap.add_argument("--frames")
        ap.add_argument("--accents")
        ap.add_argument("--keep", action="store_true")
        o = ap.parse_args()
        if not o.keep:
            r = subprocess.run([sys.executable, "tools/bl.py", "assets/09/tools/curves.py", "--", o.shot], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
            if r.returncode:
                print("\n".join((r.stdout + r.stderr).splitlines()[-15:]))
                sys.exit(1)
        from core import shots
        S = shots.shot(o.shot)
        a, b = (int(v) for v in o.frames.split("-")) if o.frames else (S.first, S.last)
        acc = [int(v) for v in o.accents.split(",")] if o.accents else ACCENTS.get(o.shot, [])
        F, names, speed, jerk, B, Z, i, say = test(o.shot, a, b, acc)
        p = f"review/09/wip/curves_{o.shot}.png"
        draw(o.shot, F, speed, B, Z, i, acc, ROOT / p)
        print("\n".join(say) or "nothing found")
        print(f"[film] {o.shot} f{a}-{b}: {sum('NO CAUSE' in s for s in say)} spikes without a cause, {sum(s.startswith('FROZEN') for s in say)} frozen parts, {sum(s.startswith('STICK') for s in say)} times a straight tail   -> {p}")
