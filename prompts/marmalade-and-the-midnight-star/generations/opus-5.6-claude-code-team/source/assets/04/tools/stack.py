"""Stacks finished sheets under each other: python assets/04/tools/stack.py out.jpg CHR_a CHR_b ..."""
import sys, pathlib
from PIL import Image
d = pathlib.Path("renders/stills")
ims = [Image.open(d / (a if "." in a else f"{a}.png")).convert("RGB") for a in sys.argv[2:]]
w = 1900
ims = [i.resize((w, int(i.height * w / i.width))) for i in ims]
o = Image.new("RGB", (w, sum(i.height for i in ims)))
y = 0
for i in ims:
    o.paste(i, (0, y)); y += i.height
o.save(d / sys.argv[1], quality=88); print("->", d / sys.argv[1], o.size)
