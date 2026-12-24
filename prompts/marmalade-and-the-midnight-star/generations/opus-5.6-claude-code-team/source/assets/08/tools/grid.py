"""08. Pictures of a mix side by side, with names.  python assets/08/tools/grid.py OUT.jpg COLS picture ..."""
import sys

from PIL import Image, ImageDraw, ImageFont

out, cols, F = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
I = [Image.open(p).convert("RGB") for p in F]
w = 1920 // cols
h = round(I[0].height * w / I[0].width)
S = Image.new("RGB", (w * cols, h * -(-len(I) // cols)))
font = ImageFont.truetype("arial.ttf", 18)
for i, (im, p) in enumerate(zip(I, F)):
    at = (i % cols * w, i // cols * h)
    S.paste(im.resize((w, h), Image.LANCZOS), at)
    ImageDraw.Draw(S).text((at[0] + 8, at[1] + 6), p.replace("\\", "/").split("/")[-1][6:-4], fill="white", font=font, stroke_width=2, stroke_fill="black")
S.save(out, quality=92)
