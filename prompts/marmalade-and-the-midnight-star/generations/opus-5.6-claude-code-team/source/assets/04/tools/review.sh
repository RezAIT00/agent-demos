#!/bin/sh
# the four pictures of review/04 from what is built now: sh assets/04/tools/review.sh [quality] [only: put the sheets together from pictures that are already there]
# cast.jpg (named, Marmalade included, then the crowd), silhouettes.jpg (80 px), faces.jpg (neutral, hat over the eyes, eyes in the dark), props.jpg
q=${1:-mid}; T=assets/04/tools
s() { python tools/still.py --quality $q "$@" 2>&1 | grep "FAIL\|Error"; }
FACES="CHR_pip,CHR_bramble,CHR_hazel,CHR_fergus,CHR_penguin_A,CHR_penguin_B,CHR_penguin_C,CHR_hoot,CHR_juniper,CRD_06,CRD_09,CRD_17"
[ "$2" = only ] || (s --lineup CHR_marmalade,CHR_pip,CHR_hazel,CHR_fergus,CHR_penguin_A,CHR_penguin_B,CHR_penguin_C,CHR_hoot,CHR_bramble,CHR_juniper --tag 04cast &
sh $T/crowd.sh $q > /dev/null &
python tools/bl.py --gpu $T/silhouettes.py -- all $q 2>&1 | grep Error: &
python tools/bl.py --gpu $T/dark.py -- renders/stills/04_dark.png 1.2 0.012 2>&1 | grep Error: &
python tools/bl.py --gpu $T/dark.py -- renders/stills/04_light.png 25 1.0 2>&1 | grep Error: &
python tools/bl.py --gpu $T/check_all.py -- renders/stills/04_faces.png $q $FACES 0:20f 6 2>&1 | grep Error: &
python tools/bl.py --gpu $T/check_all.py -- renders/stills/04_hat.png $q CHR_pip h1:20f,h2:20f 2>&1 | grep Error: &
for i in CHR_bramble CHR_hazel CHR_fergus CHR_hoot CHR_juniper; do s --asset $i --views 34 --samples 32 --pose $T/pose_props.py --pose-frame 1 --tag 04p & done
s --asset CHR_bramble --views 34 --samples 32 --pose $T/pose_ride.py --tag 04r & wait)
python - <<'P'
import sys, pathlib
from PIL import Image
d, out, L = pathlib.Path("renders/stills"), pathlib.Path("review/04"), Image.LANCZOS
used = []
def im(n):
    used.append(d / n)
    with Image.open(d / n) as x:
        return x.convert("RGB")
def sheet(rows, w, name):
    """rows of pictures, every row scaled to width w"""
    hs = []
    for r in rows:
        k = w / sum(x.width / x.height for x in r)
        hs.append((round(k), [x.resize((round(k * x.width / x.height), round(k)), L) for x in r]))
    o = Image.new("RGB", (w, sum(h for h, _ in hs)), "white"); y = 0
    for h, r in hs:
        x0 = 0
        for x in r:
            o.paste(x, (x0, y)); x0 += x.width
        y += h
    o.save(out / name, quality=90)
low = lambda x: x.crop((0, round(x.height * .13), x.width, round(x.height * .92)))
out.mkdir(exist_ok=True)
sheet([[im("lineup_04cast.png")]] + [[low(im(f"lineup_c{i}.png"))] for i in (1, 2, 3)], 2000, "cast.jpg")
im("04_silhouettes.png").save(out / "silhouettes.jpg", quality=92)
hat = im("04_hat.png")
sheet([[im("04_faces.png")], [hat.crop((0, 0, hat.width, hat.width)), hat.crop((0, hat.width, hat.width, 2 * hat.width)), im("04_dark.png")], [im("04_light.png")]], 2100, "faces.jpg")
p = [im(f"{i}_04p.png") for i in ("CHR_bramble", "CHR_hazel", "CHR_fergus", "CHR_hoot")] + [im("CHR_bramble_04r.png"), im("CHR_juniper_04p.png")]
sheet([p[:3], p[3:]], 2100, "props.jpg")
for x in used:
    x.unlink()
print("-> review/04: cast, silhouettes, faces, props")
P
