"""The test every lid has to pass (00, 22 Dec): head tilted 20 degrees, seen from 40 degrees to both sides, eyes really turned, lids open, half and shut. One row per animal, one GPU job.
    python assets/04/tools/lids.py out.png mid[+] ID,ID,... [size] [dir=folder of build/] [cpu]
Columns: open from the front | open, lids 0.5, 0.8 and 1 with the gaze towards the nose of the near eye | shut from the other side, gaze outwards | shut from the front, smiling."""
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
out, q, ids = sys.argv[1:4]
size = next((int(x) for x in sys.argv[4:] if x.isdigit()), 360)
T = "tilt=20/down=-6/smile=0.6"
views = ["0:1.5:0:", f"-40:1.5:0:{T}/gaze=31", f"-40:1.5:0:{T}/gaze=31/blink=0.5", f"-40:1.5:0:{T}/gaze=31/blink=0.8", f"-30:1.5:0:{T}/gaze=34/blink=1", f"40:1.5:0:{T}/gaze=34/blink=1", "0:1.5:0:smile=0.6/blink=1"]
ids = ids.split(",")
strip = (ROOT / out).with_suffix(".strip.png")
r = subprocess.run([sys.executable, "tools/bl.py", *([] if "cpu" in sys.argv else ["--gpu"]), "--label", f"lids-{ids[0]}", "assets/04/tools/portrait.py", "--", str(strip), q, ",".join(f"{i}:{v}" for i in ids for v in views), str(size), "24",
                    *[x for x in sys.argv[4:] if x.startswith("dir=") or x == "cpu"]], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
print("\n".join(x[:200] for x in (r.stdout + r.stderr).splitlines() if "NOT SHOWN" in x or "ok:" in x or "Error" in x and "HIP" not in x))
im = Image.open(strip).convert("RGB")
n = len(views)
sheet = Image.new("RGB", (n * size, len(ids) * size))
for k in range(n * len(ids)):
    sheet.paste(im.crop((k * size, 0, k * size + size, size)), (k % n * size, k // n * size))
im.close()
strip.unlink()
sheet.save(ROOT / out)
print("->", ROOT / out, sheet.size)
