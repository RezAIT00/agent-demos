"""sheet7.py <name> a b <folder> [step]: contact sheet, 7 per row, 270 px"""
import sys, os
from PIL import Image, ImageDraw
n, a, b, d = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; st = int(sys.argv[5]) if len(sys.argv) > 5 else 1
fs = [f for f in range(a, b+1, st) if os.path.exists("tests/%s/f_%04d.png" % (d, f))]; r = (len(fs)+6)//7; W = Image.new("RGB", (272*7, 340*r)); D = ImageDraw.Draw(W)
for i, f in enumerate(fs): x, y = 272*(i % 7), 340*(i//7); W.paste(Image.open("tests/%s/f_%04d.png" % (d, f)).convert("RGB").resize((270, 338), Image.LANCZOS), (x, y)); D.text((x+3, y+2), str(f), fill=(255, 255, 0))
W.save("tests/%s.jpg" % d, quality=92); print("sheet tests/%s.jpg %d frames" % (d, len(fs)))
