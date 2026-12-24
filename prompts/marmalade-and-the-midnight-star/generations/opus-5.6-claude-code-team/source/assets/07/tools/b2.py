"""07. Gate B2: pictures of several props in one Blender run.  python tools/bl.py --gpu --bg --label b2-07a assets/07/tools/b2.py -- PRP_violin,PRP_bow 34,side,back
Then, without Blender:  python assets/07/tools/b2.py sheet out.jpg PRP_violin,PRP_bow 34,side,back"""
import runpy
import sys
from pathlib import Path

OUT = Path("build/07/b2")
if sys.argv[1] != "sheet":
    for aid in sys.argv[1].split(","):
        for v in [sys.argv[2]]:
            sys.argv = [sys.argv[0], aid, "hero", v, "480", "40", str((OUT / aid).resolve()), "{}", "-", "1", "0"]
            try:
                runpy.run_path("tools/_bl_asset_still.py", run_name="b2")
            except SystemExit as e:
                print("[b2]", aid, "stopped:", e)
        sys.argv = [sys.argv[0], "", v]
else:
    from PIL import Image, ImageDraw
    out, aids, views = sys.argv[2], sys.argv[3].split(","), sys.argv[4].split(",")
    two = 2 if len(aids) > 4 else 1
    rows, w = -(-len(aids) // two), 1920 // (two * len(views))
    im = Image.new("RGB", (w * two * len(views), rows * w), "#333")
    d = ImageDraw.Draw(im)
    for i, a in enumerate(aids):
        fs = sorted((OUT / a).glob("*.png"))
        for j, f in enumerate(fs[:len(views)]):
            im.paste(Image.open(f).convert("RGB").resize((w, w), 3), (((i % two) * len(views) + j) * w, (i // two) * w))
        d.text(((i % two) * len(views) * w + 6, (i // two) * w + 4), a, fill="white")
    im.save(out, quality=88)
    print(out, im.size)
