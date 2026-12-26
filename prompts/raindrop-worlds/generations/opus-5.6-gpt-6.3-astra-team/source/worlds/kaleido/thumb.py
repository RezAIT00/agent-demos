"""thumb.py <dir> [out]: the frames of a test at 216 px wide in a strip, the way a phone shows them"""
import sys, glob, os
from PIL import Image
F = sorted(glob.glob(sys.argv[1]+"/f_*.png")); n = min(9, len(F)); W = Image.new("RGB", (n*220, ((len(F)+n-1)//n)*274))
for i, f in enumerate(F): W.paste(Image.open(f).convert("RGB").resize((216, 270), Image.LANCZOS), (i % n*220, i//n*274))
W.save(sys.argv[2] if len(sys.argv) > 2 else sys.argv[1].rstrip("/")+"_thumb.png")
