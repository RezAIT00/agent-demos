"""sheet.py out.jpg cols W file..."""
import sys, os
from PIL import Image, ImageDraw
out, cols, W = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); fs = sys.argv[4:]; H = W * 9 // 16
im = Image.new("RGB", (cols * W, (len(fs) + cols - 1) // cols * H))
for i, f in enumerate(fs):
    a = Image.open(f).convert("RGB").resize((W, H)); ImageDraw.Draw(a).text((6, 4), os.path.basename(f)[:-4], fill=(255, 220, 80)); im.paste(a, (i % cols * W, i // cols * H))
im.save(out, quality=90)
