"""Contact sheet of a performance drawn on the CPU (no GPU queue).  python assets/09/tools/look.py SH020 --frames 481-624:8 --view cam,front,side
views: cam (the shot camera), front, side, back, 34, face, top, fix (a fixed camera: --eye x,y,z --at x,y,z --lens 50). --module file.py tries any module."""
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")   # 01: numpy reserves 770 MB otherwise
import argparse, math, subprocess, sys, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
ROOT = Path(__file__).resolve().parents[3]
ap = argparse.ArgumentParser()
ap.add_argument("shot"); ap.add_argument("--frames"); ap.add_argument("--view", default="cam"); ap.add_argument("--module"); ap.add_argument("--assets"); ap.add_argument("--cols", type=int)
ap.add_argument("--w", type=int, default=480); ap.add_argument("--h", type=int); ap.add_argument("--out"); ap.add_argument("--reuse", action="store_true"); ap.add_argument("--eye"); ap.add_argument("--at"); ap.add_argument("--lens", type=float, default=50)
ap.add_argument("--dist", type=float, default=2.6); ap.add_argument("--first", type=int); ap.add_argument("--last", type=int); ap.add_argument("--also", default=""); ap.add_argument("--follow", default="hips"); ap.add_argument("--sil", action="store_true"); ap.add_argument("--stage", action="store_true")
a = ap.parse_args()
mod = a.module or f"shots/{a.shot}/hero.py"
tmp = ROOT / "build" / "09"; tmp.mkdir(parents=True, exist_ok=True)
npz = tmp / f"{a.shot}_{Path(mod).stem}.npz"
if not a.reuse:
    cmd = [sys.executable, "tools/bl.py", "assets/09/tools/_bl_dump.py", "--label", f"09-look-{a.shot}", "--", mod, str(npz), "--shot", a.shot, "--frames", a.frames]
    if "cam" in a.view: cmd.append("--camera")
    if a.assets: cmd += ["--assets", a.assets]
    if a.first: cmd += ["--first", str(a.first)]
    if a.last: cmd += ["--last", str(a.last)]
    if a.also: cmd += ["--also", a.also]
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
    out = [l for l in r.stdout.splitlines() if "[film]" in l or "[motion]" in l or "Error" in l or "error" in l or l.startswith("  ")]
    print("\n".join(out[-40:]))
    if r.returncode: print(r.stderr[-2000:]); sys.exit(r.returncode)
D = np.load(npz, allow_pickle=True)
fr, M = D["frames"], int(D["count"])
font = ImageFont.load_default(16)
P = [(D[f"v{i}"], D[f"t{i}"], D[f"c{i}"], D[f"s{i}"], str(D[f"n{i}"])) for i in range(M)]
def lookat(eye, at):
    f = np.array(at, float) - eye; f /= np.linalg.norm(f); r = np.cross(f, (0, 0, 1.0)); r /= max(np.linalg.norm(r), 1e-6); u = np.cross(r, f)
    return np.stack([r, u, -f]), np.array(eye, float)
def draw(k, view, W, H):
    root, head = D["roots"][k], D["heads"][k]
    ang = {"front": 0, "34": 40, "side": 90, "back": 180, "34r": -40, "sider": -90, "34back": 140}
    lens = a.lens
    if view == "cam":
        c = D["cam"][k]; m = c[:16].reshape(4, 4); R, eye, lens = m[:3, :3].T, m[:3, 3], c[16]
    elif view == "fix": R, eye = lookat(np.array([float(x) for x in a.eye.split(",")]), [float(x) for x in a.at.split(",")])
    elif view == "face": eye = head + np.array((0.25, -1.5, -0.12)); R, eye = lookat(eye, head + np.array((0, 0, -0.18))); lens = 62
    elif view == "top": R, eye = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1.0]]), root + np.array((0, 0, 3.0))
    else:
        t = math.radians(ang[view]); c = np.array((root[0], root[1], 0.62 if a.follow == "ground" else root[2] + 0.38)); R, eye = lookat(c + a.dist * np.array((math.sin(t), -math.cos(t), 0.12)), c)
    im = Image.new("RGB", (W, H), (58, 66, 88) if not a.sil else (235, 235, 235)); dr = ImageDraw.Draw(im)
    fpx = lens / 36.0 * W
    proj = lambda X: (lambda q: (np.stack([W / 2 + fpx * q[:, 0] / np.maximum(-q[:, 2], 1e-3), H / 2 - fpx * q[:, 1] / np.maximum(-q[:, 2], 1e-3)], 1), -q[:, 2]))((X - eye) @ R.T)
    # ground grid, 0.5 m
    if not a.sil:
        gx, gy = round(root[0] * 2) / 2, round(root[1] * 2) / 2
        for g in range(-6, 7):
            for p, q in (((gx + g * .5, gy - 3, 0), (gx + g * .5, gy + 3, 0)), ((gx - 3, gy + g * .5, 0), (gx + 3, gy + g * .5, 0))):
                X = np.linspace(p, q, 24); xy, z = proj(X)
                for i in range(23):
                    if z[i] > .1 and z[i + 1] > .1: dr.line([tuple(xy[i]), tuple(xy[i + 1])], fill=(84, 94, 120))
    polys, depth, cols = [], [], []
    Ld = np.array((-0.45, -0.65, 0.75)); Ld /= np.linalg.norm(Ld)
    camL = R.T @ np.array((-.4, .5, .8)); camL /= np.linalg.norm(camL)
    for V, T, C, vis, nm in P:
        if not vis[k]: continue
        X = V[k]; xy, z = proj(X)
        t = T; zz = z[t]
        ok = (zz.min(1) > 0.03)
        A, B, Cc = X[t[:, 0]], X[t[:, 1]], X[t[:, 2]]
        n = np.cross(B - A, Cc - A); ln = np.linalg.norm(n, axis=1); ok &= ln > 1e-12
        n = n / np.maximum(ln, 1e-12)[:, None]
        s2 = xy[t]; ok &= (s2[:, :, 0].max(1) > 0) & (s2[:, :, 0].min(1) < W) & (s2[:, :, 1].max(1) > 0) & (s2[:, :, 1].min(1) < H)
        t2 = s2[ok]; face = np.sum(n[ok] * (eye - A[ok]), 1) < 0
        nn = np.where(face[:, None], -n[ok], n[ok])
        sh = 0.42 + 0.35 * np.clip(nn @ camL, 0, 1) + 0.35 * np.clip(nn @ Ld, 0, 1)
        col = np.clip(np.power(np.clip(C[ok], 0, 1), 1 / 2.2) * sh[:, None], 0, 1) * 255
        polys.append(t2); depth.append(zz[ok].mean(1)); cols.append(col)
    if polys:
        polys, depth, cols = np.concatenate(polys), np.concatenate(depth), np.concatenate(cols).astype(int)
        for i in np.argsort(-depth):
            q = polys[i]; dr.polygon([(q[0, 0], q[0, 1]), (q[1, 0], q[1, 1]), (q[2, 0], q[2, 1])], fill=(20, 20, 20) if a.sil else tuple(cols[i]))
    dr.rectangle((0, 0, 52, 18), fill=(0, 0, 0)); dr.text((4, 0), str(fr[k]), fill=(255, 255, 255), font=font)
    return im
views = a.view.split(",")
H = a.h or (int(a.w * 804 / 1920) if views == ["cam"] else a.w)
tiles = [draw(k, v, a.w, H if v != "cam" or views == ["cam"] else H) for k in range(len(fr)) for v in views]
cols = a.cols or (len(views) if len(views) > 1 else max(1, int(1920 // a.w)))
rows = math.ceil(len(tiles) / cols)
sheet = Image.new("RGB", (cols * a.w, rows * H))
for i, t in enumerate(tiles): sheet.paste(t, ((i % cols) * a.w, (i // cols) * H))
out = Path(a.out) if a.out else ROOT / "review" / "09" / f"{a.shot}_{Path(mod).stem}_{'_'.join(views)}.png"
out.parent.mkdir(parents=True, exist_ok=True); sheet.save(out); print("->", out)
