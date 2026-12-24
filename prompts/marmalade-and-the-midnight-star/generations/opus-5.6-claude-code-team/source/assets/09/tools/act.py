"""09's rehearsal room: Marmalade alone, from cameras that follow him. One Blender job, a contact sheet and numbers.

  python assets/09/tools/act.py SH020 --frames 481-624:8 --views front,side
  python assets/09/tools/act.py SH030 --frames 641,689 --views cam --sil              black figure on white: does the pose read?
  python assets/09/tools/act.py --module assets/09/test/walk.py --first 1 --last 96 --frames 1-48:4 --views side --measure 1-96
views: cam (the shot's camera), front, 34, side, back, 34back, 34r, sider, 34backr, top, face, face34, facecam (close-up from where the shot's camera stands).  Angles count from --yaw (the way he faces, degrees; default: heading on the first frame).
--turn: the camera turns with him.  --measure a-b: foot slide, ground, jerks in millimetres."""
import os
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")   # 01: numpy reserves 770 MB otherwise
import argparse
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True


def frames(t):
    out = []
    for p in (t or "").split(","):
        if "-" in p:
            r, _, s = p.partition(":")
            a, b = r.split("-")
            out += list(range(int(a), int(b) + 1, int(s or 1)))
        elif p:
            out.append(int(p))
    return out


ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("shot", nargs="?", default="TST001")
ap.add_argument("--module", action="append")
ap.add_argument("--also", default="", help="more modules, comma separated")
ap.add_argument("--frames")
ap.add_argument("--views", default="34")
ap.add_argument("--assets", default="CHR_marmalade,PRP_handlantern,PRP_pole")
ap.add_argument("--who", default="CHR_marmalade")
ap.add_argument("--first", type=int)
ap.add_argument("--last", type=int)
ap.add_argument("--yaw", type=float)
ap.add_argument("--turn", action="store_true")
ap.add_argument("--size", type=float, default=1.9, help="metres of picture height")
ap.add_argument("--up", type=float, default=0.12)
ap.add_argument("--w", type=int, default=300)
ap.add_argument("--h", type=int)
ap.add_argument("--cols", type=int)
ap.add_argument("--sil", action="store_true")
ap.add_argument("--bare", action="store_true")
ap.add_argument("--ground", action="store_true", help="the camera does not follow him up and down")
ap.add_argument("--marks", default="", help="tree, garland, ball/x/y/z/r  (comma separated)")
ap.add_argument("--at")
ap.add_argument("--measure")
ap.add_argument("--quality", default="proxy")
ap.add_argument("--name")
a = ap.parse_args()
F = frames(a.frames)
views = a.views.split(",")
mods = (a.module or [f"shots/{a.shot}/hero.py"]) + [m for m in a.also.split(",") if m]
if a.yaw is None:
    a.yaw = 0.0
    if a.shot != "TST001" and not a.module:
        from lib import hero_path as hp
        s = hp.at(F[0] if F else 1, a.shot)
        a.yaw = math.degrees(s.yaw) if s else 0.0
tmp = Path(tempfile.mkdtemp(prefix="act09_"))
tag = a.name or (a.shot if not a.module else Path(a.module[0]).stem)
J = dict(shot=a.shot, first=a.first, last=a.last, assets=a.assets.split(","), who=a.who, modules=mods, frames=F, views=views, yaw=a.yaw, turn=a.turn, size=a.size, up=a.up, w=a.w, h=a.h or a.w, sil=a.sil, bare=a.bare,
         ground=a.ground, marks=[[m.split("/")[0], *map(float, m.split("/")[1:])] for m in a.marks.split(",") if m], at=[float(x) for x in a.at.split(",")] if a.at else None, camera="cam" in views or "facecam" in views, quality=a.quality,
         measure=[int(x) for x in a.measure.split("-")] if a.measure else None, npz=str(tmp / "m.npz"), dir=str(tmp))
(tmp / "job.json").write_text(json.dumps(J), "utf-8")
cmd = [sys.executable, "tools/bl.py", *(["--gpu"] if F else []), "assets/09/tools/_bl_act.py", "--label", f"09-act-{tag}", "--", str(tmp / "job.json")]
r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
print("\n".join([l for l in r.stdout.splitlines() if "[film]" in l or "[motion]" in l or "[hero]" in l or "Error" in l or l.startswith("  File")][-30:]))
if r.returncode:
    print((r.stdout + r.stderr)[-3000:])
    sys.exit(r.returncode)
if a.measure:
    sys.path.insert(0, str(Path(__file__).parent)); from measure import report; report(tmp / "m.npz")
if F:
    font = ImageFont.load_default(max(12, a.w // 18))
    tiles = [(v, f, Image.open(tmp / f"{v}_{f:04d}.jpg")) for f in F for v in views] if len(views) > 1 else [(views[0], f, Image.open(tmp / f"{views[0]}_{f:04d}.jpg")) for f in F]
    cols = a.cols or (len(views) * max(1, (1900 // a.w) // len(views)) if len(views) > 1 else max(1, 1900 // a.w))
    cols = min(cols, len(tiles))
    hh = max(t[2].height for t in tiles)
    sheet = Image.new("RGB", (cols * a.w, math.ceil(len(tiles) / cols) * hh))
    for i, (v, f, t) in enumerate(tiles):
        d = ImageDraw.Draw(t)
        d.rectangle((0, 0, font.getlength(str(f)) + 8, a.w // 14), fill=(0, 0, 0))
        d.text((4, 1), str(f), fill=(255, 255, 255), font=font)
        sheet.paste(t, ((i % cols) * a.w, (i // cols) * hh))
    out = ROOT / "review" / "09" / "wip" / f"{tag}{'_sil' if a.sil else ''}.jpg"
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out, quality=88)
    print("->", out)
import shutil
if a.measure:
    shutil.copy(tmp / "m.npz", ROOT / "build" / f"09_{tag}.npz")
shutil.rmtree(tmp, ignore_errors=True)
