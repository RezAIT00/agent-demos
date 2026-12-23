import sys
from PIL import Image
o, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
im = [Image.open(p).convert("RGB") for p in sys.argv[4:]]
h = int(w * im[0].height / im[0].width); rows = (len(im) + cols - 1) // cols
W = Image.new("RGB", (cols * w, rows * h))
for i, m in enumerate(im): W.paste(m.resize((w, h), Image.LANCZOS), (i % cols * w, i // cols * h))
W.save(o, quality=90)
