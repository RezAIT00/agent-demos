"""06: frames of a still job on one page.  python assets/06/strip06.py SH010 62-97 _06b out.jpg [cols] [width]
or of look06 (views ff062 ...):  python assets/06/strip06.py ff 62-97 d1 out.jpg [cols] [width]"""
import os; os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")        # numpy would reserve 800 MB per process that it never uses
import sys
from pathlib import Path

from PIL import Image, ImageDraw

D = Path(__file__).resolve().parents[2] / "renders" / "stills"
shot, span, tag, out = sys.argv[1:5]
cols, w = (int(v) for v in (sys.argv[5:7] + ["6", "320"][len(sys.argv[5:7]):]))
a, b = (int(v) for v in span.split("-"))
P = [(f, p) for f in range(a, b + 1) for p in [next(iter(D.glob(f"06/{tag}_ff{f:03d}.jpg" if shot == "ff" else f"{shot}_f{f:04d}{tag}.*")), None)] if p]
h = round(w * 804 / 1920)
S = Image.new("RGB", (cols * (w + 4), -(-len(P) // cols) * (h + 4)))
for i, (f, p) in enumerate(P):
    im = Image.open(p).convert("RGB").resize((w, h), Image.LANCZOS)
    ImageDraw.Draw(im).text((4, 2), str(f), fill="white")
    S.paste(im, (i % cols * (w + 4), i // cols * (h + 4)))
S.save(D / "06" / out, quality=90)
print(D / "06" / out, len(P))
