"""10. A spectator's camera for any shot: look at one person or place from close by, whatever 08's camera does.

    python assets/10/tools/look10.py SH010 --who CRD_12 --frames 280-330:6 --dist 3 --deg 30         walks along with him; deg 0 = from his front, 90 = from his left
    python assets/10/tools/look10.py SH040 --eye 0,-150,2 --at 0,-136,0.3 --frames 817-905:8 --lens 35
    python assets/10/tools/look10.py SH050 --cam --frames 1009-1060:6                                  the real camera, quickly
    python assets/10/tools/look10.py SH010 --zoom CRD_12 --frames 280-290:3 --span 0.8 --low 0        his face from the film camera's own eye point, magnified
    python assets/10/tools/look10.py SH010 --out mix -v "--who CRD_12 --frames 238-290:6 --fixed" -v "--cam --frames 345-354:1"      several views in ONE Blender job and one picture,
                                                                                                                                  one row (or more) for each -v
Writes review/10/look/<name>.jpg (a contact sheet). Workbench, so no lights. --noasm: do not assemble first.
"""
import argparse
import json
import shlex
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]


def frames(s):
    out = []
    for p in s.split(","):
        a, _, st = p.partition(":")
        lo, _, hi = a.partition("-")
        out += list(range(int(lo), int(hi or lo) + 1, int(st or 1)))
    return out


def options(ap):
    ap.add_argument("--who")
    ap.add_argument("--fixed", action="store_true", help="with --who: stand still where he is in the middle of the frames")
    ap.add_argument("--dist", type=float, default=3.0, help="in heights of the character")
    ap.add_argument("--deg", type=float, default=25)
    ap.add_argument("--up", type=float, default=0.75, help="height of the eye in heights of the character")
    ap.add_argument("--eye")
    ap.add_argument("--at")
    ap.add_argument("--cam", action="store_true")
    ap.add_argument("--zoom", help="this person from where the film camera is, but with a long lens: hands and face as the picture shows them")
    ap.add_argument("--span", type=float, default=1.25, help="with --zoom: how many body heights fit into the picture")
    ap.add_argument("--low", type=float, default=0.35, help="with --zoom: 0 aims at the face, 1 at the hips")
    ap.add_argument("--lens", type=float, default=50)
    ap.add_argument("--frames")
    ap.add_argument("--width", type=int, default=0)
    ap.add_argument("--aspect", type=float, default=0)
    return ap


ap = options(argparse.ArgumentParser())
ap.add_argument("shot")
ap.add_argument("-v", "--view", action="append", default=[])
ap.add_argument("--cols", type=int, default=0)
ap.add_argument("--out")
ap.add_argument("--noasm", action="store_true")
ap.add_argument("--modules", default="camera,hero,ensemble", help="own shot file, so that nobody else's run gets in the way; all = the real one")
q = ap.parse_args()
views = [options(argparse.ArgumentParser()).parse_args(shlex.split(v)) for v in q.view] or [q]
if not q.noasm:
    r = subprocess.run([sys.executable, "tools/assemble.py", q.shot] + ([] if q.modules == "all" else ["--modules", q.modules]), cwd=ROOT, capture_output=True, text=True)
    t = r.stdout + r.stderr
    print("\n".join(l for l in t.splitlines() if any(k in l for k in ("[film]", "motion]", "ERROR", "Error", "camera", "line", "!!"))) if r.returncode else "\n".join(l for l in t.splitlines() if "[motion]" in l or "BROKEN" in l or "note:" in l and "source newer" not in l))
name = q.out or f"{q.shot}_{views[0].who or ('cam' if views[0].cam else 'eye')}"
tmp = ROOT / "build" / "10" / name
tmp.mkdir(parents=True, exist_ok=True)
for p in tmp.glob("*"):
    p.unlink()
jobs = []
for i, v in enumerate(views):
    n = frames(v.frames)
    jobs.append(dict(i=i, who=v.who, fixed=v.fixed, dist=v.dist, deg=v.deg, up=v.up, eye=v.eye, at=v.at, cam=v.cam, zoom=v.zoom, span=v.span, low=v.low, lens=v.lens, frames=n, tmp=str(tmp), width=v.width or q.width or (480 if v.cam else 320),
                     aspect=v.aspect or (0.419 if v.cam else 0.8)))
(tmp / "job.json").write_text(json.dumps(jobs))
blend = f"build/shots/{q.shot}.blend" if q.modules == "all" else f"build/shots/{q.shot}_only-{q.modules.replace(',', '-')}.blend"
r = subprocess.run([sys.executable, "tools/bl.py", "--gpu", "--blend", str((ROOT / blend).resolve()), "--label", f"look10-{name}", "assets/10/tools/_bl_look10.py", "--", str(tmp / "job.json")], cwd=ROOT, capture_output=True, text=True)
if r.returncode:
    print((r.stdout + r.stderr)[-3000:])
    raise SystemExit(1)
from PIL import Image, ImageDraw  # noqa: E402
LUT = [round(255 * (i / 255) ** 0.62) for i in range(256)] * 3                    # Workbench is dark; this is for reading poses, not for judging light
rows = []
for j in jobs:
    ims = [(f, Image.open(tmp / f"{j['i']}_{f:04d}.jpg").convert("RGB").point(LUT)) for f in j["frames"]]
    w, h = ims[0][1].size
    cols = q.cols or min(len(ims), max(1, 2240 // w))
    S = Image.new("RGB", (cols * w, -(-len(ims) // cols) * h))
    for i, (f, im) in enumerate(ims):
        ImageDraw.Draw(im).text((5, 3), f"{f}" if len(jobs) == 1 else f"{f}  {j['who'] or j['zoom'] or ('cam' if j['cam'] else 'eye')}", fill=(255, 255, 90))
        S.paste(im, (i % cols * w, i // cols * h))
    rows.append(S)
S = Image.new("RGB", (max(r.size[0] for r in rows), sum(r.size[1] for r in rows)))
y = 0
for r in rows:
    S.paste(r, (0, y))
    y += r.size[1]
out = ROOT / "review" / "10" / "look" / f"{name}.jpg"
out.parent.mkdir(parents=True, exist_ok=True)
S.save(out, quality=86)
for p in tmp.glob("*"):
    p.unlink()
tmp.rmdir()
print("->", out, S.size)
