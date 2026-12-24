"""Do the lids of a glad face stay up? One row per animal, every row a short job of its own (on the processor), detached, so that nobody has to wait in a shell.
    python assets/04/tools/smile.py shoot out.png mid[+] ID,ID,... [size]        puts the jobs into the queue and returns
    python assets/04/tools/smile.py sheet out.png mid[+] ID,ID,... [size]        makes the sheet of the rows that are there and names the missing ones
Columns: the LANDED file smiling (before) | at rest | smile 1 | head tilted 20 and turned 40: lids open, 0.5, shut | shut from the front with a smile."""
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
what, out, q, ids = sys.argv[1:5]
size = int(sys.argv[5]) if len(sys.argv) > 5 else 300
T = "tilt=20/down=-6/smile=0.6/gaze=31"
VIEWS = ["0:1.5:0:", "0:1.5:0:smile=1", f"-40:1.5:0:{T}", f"-40:1.5:0:{T}/blink=0.5", f"-40:1.5:0:{T}/blink=1", "0:1.5:0:smile=1/blink=1"]
ids, new = ids.split(","), q.endswith("+")
jobs = [(i, q, VIEWS, size, k) for k, i in enumerate(ids)] + [(i, q.rstrip("+"), ["0:1.5:0:smile=1"], 0, k) for k, i in enumerate(ids)] * new
place = lambda aid, x: (ROOT / out).with_suffix(f".{aid}{'-new' if x else '-old'}.png")
if what == "shoot":
    for aid, quality, views, x, _ in jobs:
        if not x and place(aid, x).exists() and "again" not in sys.argv:              # the landed file has not changed since the last sheet; "again" takes it anew
            continue
        place(aid, x).unlink(missing_ok=True)
        subprocess.run([sys.executable, "tools/bl.py", "--bg", "--label", "face04", "assets/04/tools/portrait.py", "--", str(place(aid, x)), quality, ",".join(f"{aid}:{v}" for v in views), str(size), "20", "neutral", "cpu"],
                       cwd=ROOT, capture_output=True)
    print(len(jobs), "jobs queued")
else:
    sheet = Image.new("RGB", ((len(VIEWS) + 1) * size, len(ids) * size))
    for aid, _, _, x, k in jobs:
        if place(aid, x).exists():
            sheet.paste(Image.open(place(aid, x)).convert("RGB"), (x, k * size))
        else:
            print("missing:", place(aid, x).name)
    sheet.save(ROOT / out)
    print("->", ROOT / out, sheet.size)
