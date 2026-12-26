r"""python director/strip.py out.jpg <dir> <prefix> <lo> <hi> [step=1] [cols=8] [width=200]"""
import sys, os; from PIL import Image, ImageDraw
o, d, p, lo, hi = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); st = int(sys.argv[6]) if len(sys.argv) > 6 else 1; n = int(sys.argv[7]) if len(sys.argv) > 7 else 8; w = int(sys.argv[8]) if len(sys.argv) > 8 else 200; h = w*5//4
F = [f for f in range(lo, hi+1, st) if os.path.exists(f"{d}/{p}_{f:04d}.png")]; im = Image.new("RGB", (n*w, ((len(F)-1)//n+1)*h)); D = ImageDraw.Draw(im)
for i, f in enumerate(F): im.paste(Image.open(f"{d}/{p}_{f:04d}.png").convert("RGB").resize((w, h), 1), ((i%n)*w, (i//n)*h)); D.text(((i%n)*w+4, (i//n)*h+3), str(f), fill=(255, 255, 0))
im.save(o, quality=90); print(len(F), "frames", im.size)
