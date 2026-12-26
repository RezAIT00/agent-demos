"""ba.py <new folder> <frame> x,y,w,h [scale]: before (11:39) and after side by side at 100 % -> tests/ba_<frame>.jpg"""
import sys; from PIL import Image, ImageDraw
d, f, box = sys.argv[1], sys.argv[2], [int(v) for v in sys.argv[3].split(",")]; k = float(sys.argv[4]) if len(sys.argv) > 4 else 1.; S = None
for i, n in enumerate(("base", d)):
    a = Image.open("tests/%s/f_%s.png" % (n, f)).convert("RGB").crop((box[0], box[1], box[0] + box[2], box[1] + box[3])); a = a.resize((int(a.width * k), int(a.height * k)), 3); S = S or Image.new("RGB", (a.width * 2 + 8, a.height)); S.paste(a, (i * (a.width + 8), 0)); ImageDraw.Draw(S).text((i * (a.width + 8) + 6, 6), ("11:39" if i == 0 else "new") + " " + f, fill=(255, 255, 255))
S.save("tests/ba_%s.jpg" % f, quality=93)
