#!/bin/sh
# five stress poses of one character in one sheet: sh assets/04/tools/poses.sh CHR_pip
P=pose_reach.py; [ $1 = CHR_juniper ] && P=pose_quad.py
for i in 1 2 3 4 5; do python tools/still.py --asset $1 --views 34 --samples 16 --size half --pose assets/04/tools/$P --pose-frame $i --tag p$i > /dev/null & done; wait
python - "$1" <<'PY'
import sys, pathlib
from PIL import Image
a = sys.argv[1]; d = pathlib.Path("renders/stills")
ps = [d / f"{a}_p{i}.png" for i in range(1, 6)]
im = [Image.open(p).convert("RGB") for p in ps if p.exists()]
s = 560; o = Image.new("RGB", (s * len(im), s))
[o.paste(x.resize((s, s)), (i * s, 0)) for i, x in enumerate(im)]
o.save(d / f"{a}_poses.jpg", quality=88); [x.close() for x in im]; [p.unlink() for p in ps if p.exists()]
print("->", d / f"{a}_poses.jpg")
PY
