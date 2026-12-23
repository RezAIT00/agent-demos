"""sheet.py out.png cols a.png b.png ...  -> contact sheet for looking at several test renders at once"""
import sys; from PIL import Image
o, c = sys.argv[1], int(sys.argv[2]); I = [Image.open(p).convert("RGB") for p in sys.argv[3:]]; w, h = I[0].size
S = Image.new("RGB", (w*c, h*((len(I)+c-1)//c)))
for i, m in enumerate(I): S.paste(m.resize((w, h)), (w*(i % c), h*(i//c)))
S.save(o)
