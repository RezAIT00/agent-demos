"""before / after at 100 %: python ba.py olddir newdir out.jpg frame:x:y ... (each spot 540 x 540, old on top, new below)"""
import sys
from PIL import Image
a, b, out, S = sys.argv[1], sys.argv[2], sys.argv[3], [tuple(map(int, s.split(":"))) for s in sys.argv[4:]]; W = Image.new("RGB", (548*len(S)-8, 1088), (255, 255, 255))
for k, (f, x, y) in enumerate(S): [W.paste(Image.open("%s/f_%04d.png" % (d, f)).convert("RGB").crop((x, y, x+540, y+540)), (548*k, 548*r)) for r, d in enumerate((a, b))]
W.save(out, quality=94); print(W.size)
