"""old | new of frame 1: 216 px thumbs, then 100 % crops. python v2sheet.py old.png new.png out.jpg"""
import sys; from PIL import Image, ImageDraw
o, n = [Image.open(p).convert("RGB") for p in sys.argv[1:3]]
C = [("hero", (70, 635, 535, 1135)), ("ship", (625, 1000, 840, 1230)), ("eye", (665, 510, 920, 780)), ("street", (80, 320, 295, 550)), ("small", (300, 535, 400, 645)), ("top left", (240, 260, 320, 350))]
P = 12; W = 2*470+3*P; rows = []
def row(a, b, z=1):
    if z > 1: a, b = [q.resize((q.width*z, q.height*z), Image.LANCZOS) for q in (a, b)]
    r = Image.new("RGB", (a.width*2+3*P, a.height+2*P), (70, 70, 70)); r.paste(a, (P, P)); r.paste(b, (a.width+2*P, P)); return r
th = [q.resize((216, 270), Image.LANCZOS) for q in (o, n)]
left = [row(*th), row(o.crop(C[0][1]), n.crop(C[0][1]))]; right = [row(o.crop(b), n.crop(b)) for _, b in C[1:]]
def col(rs): w = max(r.width for r in rs); h = sum(r.height for r in rs); c = Image.new("RGB", (w, h), (70, 70, 70)); y = 0; [(c.paste(r, (0, sum(q.height for q in rs[:i])))) for i, r in enumerate(rs)]; return c
a, b = col(left), col(right); s = Image.new("RGB", (a.width+b.width, max(a.height, b.height)), (70, 70, 70)); s.paste(a, (0, 0)); s.paste(b, (a.width, 0)); s.save(sys.argv[3], quality=94); print(s.size)
