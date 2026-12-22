"""Invented paper things and labels for the kitchen -> assets/other/KITCHEN/*.jpg|png. No real brands, people, addresses."""
import random, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
O = "assets/other/KITCHEN/"; os.makedirs(O, exist_ok=True); R = random.Random(11); F = "C:/Windows/Fonts/"
def font(n, s):
    for k in (n, "arial.ttf"):
        try: return ImageFont.truetype(F + k, s)
        except OSError: pass
HAND, HAND2, SER, SAN, SANB = "Inkfree.ttf", "segoepr.ttf", "georgia.ttf", "arial.ttf", "arialbd.ttf"
def paper(w, h, c=(246, 244, 238), var=5, seed=0):
    g = np.random.default_rng(seed); n = g.normal(0, 1, (h // 8 + 2, w // 8 + 2)); n = np.array(Image.fromarray(n.astype("f")).resize((w, h), Image.BICUBIC)); f = g.normal(0, 1, (h, w)) * .35
    return Image.fromarray(np.clip(np.array(c)[None, None] + (n + f)[..., None] * var, 0, 255).astype("uint8"))
def crayon(im, pts, col, w=9, passes=2, seed=1):
    """wobbly waxy stroke: many dabs with gaps"""
    r = random.Random(seed); L = Image.new("L", im.size, 0); d = ImageDraw.Draw(L)
    for p in range(passes):
        q = [(x + r.gauss(0, w * .18), y + r.gauss(0, w * .18)) for x, y in pts]
        for (x0, y0), (x1, y1) in zip(q, q[1:]):
            n = max(2, int(math.hypot(x1 - x0, y1 - y0) / 2.2))
            for i in range(n):
                t = i / n; a = w * r.uniform(.3, .55); x, y = x0 + (x1 - x0) * t + r.gauss(0, .8), y0 + (y1 - y0) * t + r.gauss(0, .8); d.ellipse((x - a, y - a, x + a, y + a), fill=r.randint(150, 235))
    n = np.random.default_rng(seed).random((im.size[1], im.size[0])); a = np.array(L.filter(ImageFilter.GaussianBlur(.7))) / 255. * (n > .22) * (.72 + .28 * n)
    a = np.array(Image.fromarray((a * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(.6))) / 255.
    b = np.array(im).astype(float); im.paste(Image.fromarray((b * (1 - a[..., None] * .9) + np.array(col) * a[..., None] * .9).astype("uint8")))
def scribble(im, x0, y0, x1, y1, col, w=9, step=11, seed=1, ang=.25):
    r = random.Random(seed); p = []; y = y0; s = 0
    while y < y1: p.append(((x0 if s % 2 else x1) + r.gauss(0, 7), y + r.gauss(0, 4) + (ang * 30 if s % 2 else 0))); y += step * r.uniform(.6, 1.4); s += 1
    crayon(im, p, col, w, 1, seed)
def circ(cx, cy, rx, ry=None, n=22, j=.05, seed=0, turns=1.08):
    r = random.Random(seed); return [(cx + rx * (1 + r.gauss(0, j)) * math.cos(a), cy + (ry or rx) * (1 + r.gauss(0, j)) * math.sin(a)) for a in [2 * math.pi * turns * i / n for i in range(n + 1)]]
def drawing():
    im = paper(900, 660, (248, 246, 240), 3, 1); g, b, rd, br, k, y, pk = (52, 140, 60), (48, 110, 200), (205, 50, 45), (120, 72, 38), (40, 38, 42), (246, 196, 30), (225, 105, 160)
    scribble(im, 0, 560, 900, 655, g, 12, 9, 2); scribble(im, 10, 6, 890, 70, b, 11, 12, 3)
    crayon(im, circ(775, 135, 52, seed=4), y, 13, 3, 4); scribble(im, 735, 95, 815, 178, y, 12, 9, 5)
    for i in range(9): a = i / 9 * 6.28 + .2; crayon(im, [(775 + 70 * math.cos(a), 135 + 70 * math.sin(a)), (775 + 112 * math.cos(a), 135 + 108 * math.sin(a))], y, 9, 2, 10 + i)
    crayon(im, [(90, 565), (96, 330), (330, 322), (338, 570), (88, 566)], rd, 9, 2, 6); crayon(im, [(70, 338), (215, 205), (358, 326)], br, 12, 3, 7); scribble(im, 110, 345, 320, 548, (232, 120, 100), 7, 16, 8)
    crayon(im, [(190, 566), (192, 462), (243, 460), (246, 567)], br, 9, 2, 9); crayon(im, [(118, 380), (120, 428), (168, 430), (166, 378), (118, 382)], b, 7, 2, 12); crayon(im, [(262, 380), (264, 428), (312, 430), (310, 378), (262, 382)], b, 7, 2, 13)
    for x, h, c, s in ((440, 170, b, 20), (530, 150, pk, 30), (612, 95, rd, 40)):
        t = 575 - h; crayon(im, circ(x, t, h * .19, seed=s), k, 6, 2, s); crayon(im, [(x, t + h * .2), (x + 3, 575 - h * .33)], c, 14, 3, s + 1); crayon(im, [(x - h * .28, t + h * .48), (x, t + h * .34), (x + h * .3, t + h * .42)], c, 7, 2, s + 2)
        crayon(im, [(x - h * .15, 578), (x + 2, 575 - h * .35), (x + h * .17, 576)], k, 7, 2, s + 3); crayon(im, [(x - 8, t + 5), (x, t + 11), (x + 9, t + 4)], rd, 3, 1, s + 4)
        for q in (-7, 7): crayon(im, [(x + q, t - 7), (x + q + 1, t - 4)], k, 4, 2, s + 5)
    crayon(im, [(726, 570), (722, 420)], br, 17, 3, 60); scribble(im, 662, 290, 788, 432, g, 14, 12, 61); crayon(im, circ(725, 360, 70, 76, seed=62), g, 10, 2, 62)
    d = ImageDraw.Draw(im); im.save(O + "drawing.jpg", quality=92)
def menu():
    im = paper(620, 1200, (250, 236, 196), 3, 2); d = ImageDraw.Draw(im); red = (176, 28, 24); d.rectangle((0, 0, 620, 250), fill=red); d.rectangle((14, 14, 606, 236), outline=(245, 205, 90), width=4)
    d.text((310, 80), "MOON  PAGODA", font=font("georgiab.ttf", 58), fill=(250, 214, 110), anchor="mm"); d.text((310, 142), "noodle  &  rice  kitchen", font=font("georgiai.ttf", 32), fill=(255, 240, 210), anchor="mm"); d.text((310, 200), "TAKE-OUT  MENU", font=font(SANB, 30), fill=(255, 255, 255), anchor="mm"); y = 280
    for h, it in (("Starters", ["Spring rolls (4)", "Crispy wontons", "Hot & sour soup", "Salt pepper squid"]), ("Noodles", ["House chow mein", "Beef ho fun", "Singapore noodle", "Dan dan noodle", "Veg lo mein"]), ("Rice", ["Egg fried rice", "Prawn fried rice", "Steamed rice"]), ("Mains", ["Orange chicken", "Beef & broccoli", "Mapo tofu", "Sweet sour pork", "Cashew chicken", "Garlic green beans"])):
        d.text((40, y), h, font=font("georgiab.ttf", 34), fill=red); y += 46
        for k, t in enumerate(it): d.text((52, y), f"{R.randint(1, 60)}. {t}", font=font(SAN, 24), fill=(50, 30, 25)); d.text((575, y), f"{R.randint(3, 13)}.{R.choice(['25', '50', '75', '95'])}", font=font(SAN, 24), fill=(50, 30, 25), anchor="ra"); y += 33
        y += 14
    d.ellipse((408, 1010, 590, 1130), fill=(245, 205, 90)); d.text((499, 1070), "FREE\nDELIVERY", font=font(SANB, 26), fill=red, anchor="mm", align="center"); im = im.rotate(0); a = np.array(im).astype(float)
    for fy in (400, 800): a[fy - 3:fy + 3] = a[fy - 3:fy + 3] * .93 + 14
    crayon(im2 := Image.fromarray(a.astype("uint8")), circ(180, 530, 150, 20, seed=8), (40, 60, 150), 4, 1, 9); im2.save(O + "menu.jpg", quality=92)
def note(name, lines, c, sz=(420, 420), f=HAND, fs=48, ink=(35, 45, 110), ruled=False, seed=3):
    im = paper(*sz, c, 3, seed); d = ImageDraw.Draw(im)
    if ruled:
        for y in range(70, sz[1], 44): d.line((0, y, sz[0], y), fill=(150, 180, 215), width=2)
        d.line((52, 0, 52, sz[1]), fill=(225, 130, 130), width=2)
    y = 34
    for i, l in enumerate(lines):
        t = Image.new("L", (sz[0], fs * 2), 0); ImageDraw.Draw(t).text((R.randint(28, 44) + (30 if ruled else 0), 8), l.lstrip("-"), font=font(f, fs), fill=225, stroke_width=1); t = t.rotate(R.uniform(-1.8, 1.8), Image.BICUBIC)
        if l.startswith("-"): ImageDraw.Draw(t).line((40, fs * .8, 40 + len(l) * fs * .45, fs * .72), fill=230, width=5)
        im.paste(Image.new("RGB", t.size, ink), (0, y), t); y += int(fs * 1.12)
    im.save(O + name + ".jpg", quality=92)
def calendar():
    im = paper(800, 600, (250, 250, 248), 2, 5); d = ImageDraw.Draw(im); d.rectangle((0, 0, 800, 84), fill=(70, 110, 120)); d.text((400, 42), "LUNCH  MENU  -  SEPTEMBER", font=font(SANB, 42), fill=(255, 255, 255), anchor="mm")
    D = ["Mon", "Tue", "Wed", "Thu", "Fri"]; M = ["Pizza", "Tacos", "Pasta", "Soup", "Burger", "Chicken", "Wraps", "Rice bowl", "Fish", "Sandwich"]
    for i in range(5):
        d.text((80 + i * 160, 108), D[i], font=font(SANB, 24), fill=(60, 60, 60), anchor="mm")
        for j in range(5): x, y = i * 160, 130 + j * 94; d.rectangle((x + 2, y, x + 158, y + 92), outline=(150, 150, 150), width=2); n = j * 7 + i + 1; d.text((x + 12, y + 8), str(n) if n < 31 else "", font=font(SANB, 20), fill=(90, 90, 90)); d.text((x + 80, y + 54), R.choice(M) if n < 31 else "", font=font(SAN, 23), fill=(50, 50, 50), anchor="mm")
    crayon(im, circ(400, 372, 74, 44, seed=3), (190, 40, 40), 4, 2, 3); im.save(O + "lunch_sep.jpg", quality=92)
def letter(name, seed, tilt=0, head=(40, 70, 120)):
    r = random.Random(seed); im = paper(700, 960, (250, 250, 248), 2, seed); d = ImageDraw.Draw(im); d.rectangle((60, 60, 250, 100), fill=head); d.text((60, 118), r.choice(["Account statement", "Your annual review", "Policy renewal notice"]), font=font(SANB, 26), fill=(40, 40, 40)); y = 200
    for p in range(5):
        for l in range(r.randint(2, 6)): x = 60; w = r.randint(420, 580); d.text((x, y), "".join(r.choice("aeionrstlmcduh   ") for _ in range(int(w / 10))), font=font(SAN, 19), fill=(75, 75, 78)); y += 27
        y += 22
    for i in range(4): d.line((60, y + i * 34, 640, y + i * 34), fill=(170, 170, 170), width=2); d.text((640, y + 6 + i * 34), f"{r.randint(12, 480)}.{r.randint(10, 99)}", font=font(SAN, 19), fill=(70, 70, 70), anchor="ra")
    im.save(O + name + ".jpg", quality=90)
def envelope():
    im = paper(900, 420, (244, 242, 236), 3, 9); d = ImageDraw.Draw(im); d.rounded_rectangle((80, 200, 440, 330), 14, fill=(224, 226, 226), outline=(200, 200, 198), width=2)
    for i, w in enumerate((210, 250, 180)): d.rectangle((110, 226 + i * 30, 110 + w, 238 + i * 30), fill=(120, 120, 124))
    d.rectangle((760, 40, 850, 140), outline=(140, 60, 60), width=4); d.text((805, 90), "PRE\nPAID", font=font(SANB, 22), fill=(140, 60, 60), anchor="mm", align="center"); d.rectangle((50, 40, 210, 72), fill=(60, 100, 90)); im.save(O + "envelope.jpg", quality=90)
def label(name, w, h, bg, title, sub, fg, acc, tf="ariblk.ttf", ts=72, seed=1, blob=True):
    r = random.Random(seed); im = paper(w, h, bg, 2, seed); d = ImageDraw.Draw(im)
    if blob:
        for i in range(5): x, y, q = r.randint(0, w), r.randint(int(h * .45), h), r.randint(h // 9, h // 3); d.ellipse((x - q, y - q, x + q, y + q), fill=tuple(int(a * .75 + b * .25 + r.randint(-10, 10)) for a, b in zip(acc, bg)))
    d.rectangle((0, int(h * .16), w, int(h * .44)), fill=acc); d.text((w * .32, h * .3), title, font=font(tf, ts), fill=fg, anchor="mm"); d.text((w * .32, h * .54), sub, font=font(SANB, ts // 3), fill=acc if sum(bg) > 400 else fg, anchor="mm", align="center")
    for i in range(9): d.rectangle((w * .7, h * (.5 + .04 * i), w * r.uniform(.8, .95), h * (.515 + .04 * i)), fill=tuple(int(c * .6) for c in bg) if sum(bg) > 300 else (200, 200, 200))
    for i in range(24): x = int(w * .72 + i * w * .008); d.rectangle((x, h * .89, x + r.choice((1, 3)), h * .97), fill=(20, 20, 20))
    im.save(O + name + ".jpg", quality=92)
def landscape(name, seed, sky, hill, w=600, h=420):
    g = np.random.default_rng(seed); a = np.zeros((h, w, 3)); yy = np.linspace(0, 1, h)[:, None]; a[:] = (np.array(sky)[None] * (1 - yy * .35) + np.array((250, 225, 190))[None] * yy * .35)[:, None]
    for k in range(5):
        x = np.linspace(0, 6.28, w); y = h * (.42 + .11 * k) + sum(np.sin(x * f * (1 + .3 * k) + g.random() * 6) * h * .05 / f for f in (1, 2, 3, 5, 9)); c = np.array(hill) * (1.35 - .17 * k) + g.normal(0, 6, 3); a[np.arange(h)[:, None] > y[None]] = c
    a += g.normal(0, 5, a.shape); im = Image.fromarray(np.clip(a, 0, 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.2)); b = Image.new("RGB", (w + 44, h + 44), (247, 246, 242)); b.paste(im, (22, 22)); b.save(O + name + ".jpg", quality=92)
def screen(): # laptop keyboard deck: keys
    im = Image.new("RGB", (1200, 460), (150, 152, 155)); d = ImageDraw.Draw(im); y = 20
    for r_, (n, h) in enumerate(((14, 40), (14, 76), (14, 76), (13, 76), (12, 76), (8, 76))):
        x = 20; tot = 1160; ws = [1.] * n
        if r_ == 2: ws[0] = 1.5
        if r_ == 3: ws[0], ws[-1] = 1.8, 1.9
        if r_ == 4: ws[0], ws[-1] = 2.3, 2.4
        if r_ == 5: ws = [1.1, 1, 1, 1.3, 5.6, 1.3, 1, 1.6]
        for w in ws: q = tot * w / sum(ws); d.rounded_rectangle((x + 3, y + 3, x + q - 3, y + h - 3), 7, fill=(28, 28, 30)); d.text((x + 14, y + 10), R.choice("QWERTYUIOPASDFGHJKLZXCVBNM1234567890") if w < 1.2 else "", font=font(SAN, 18), fill=(190, 190, 190)); x += q
        y += h
    im.save(O + "keys.jpg", quality=90)
drawing(); menu(); calendar(); envelope(); screen(); letter("letter1", 21); letter("letter2", 22, head=(150, 60, 50))
note("note_yellow", ["call school re", "Thurs 3:15 !!", "", "bins = Weds"], (250, 226, 104), seed=4)
note("note_list", ["-milk", "eggs", "-bread", "onions  x3", "dish soap", "cat food", "light bulb (hall)", "tomatos"], (250, 249, 243), (420, 620), HAND2, 40, (40, 40, 46), True, 6)
note("note_pink", ["love you", "have a good", "day  xx"], (244, 160, 176), (400, 400), HAND, 56, (60, 30, 60), seed=7)
label("soap", 900, 520, (250, 250, 250), "Lemlo", "washing-up liquid\nlemon & mint", (255, 255, 255), (58, 150, 72), "arialbi.ttf", 120, 2)
label("cereal1", 640, 900, (240, 176, 50), "OATIE\nHOOPS", "whole grain\ncrunchy rings", (255, 255, 255), (178, 48, 38), "ariblk.ttf", 92, 3)
label("cereal2", 640, 900, (232, 236, 238), "Bran &\nBerry", "lightly toasted\nflakes", (250, 250, 250), (70, 60, 130), "georgiab.ttf", 92, 5)
label("oil", 700, 500, (236, 226, 180), "Valdora", "olive oil\n500 ml", (250, 244, 214), (74, 90, 40), "georgiab.ttf", 96, 8, False)
label("tin", 900, 420, (196, 40, 34), "TOMATOES", "peeled plum", (255, 255, 255), (150, 24, 22), "ariblk.ttf", 78, 9)
label("tea", 640, 420, (190, 60, 40), "Harbour", "80 breakfast tea bags", (255, 240, 210), (120, 26, 26), "georgiab.ttf", 82, 12, False)
label("jam", 600, 300, (250, 246, 236), "Plum Jam", "home made", (250, 250, 250), (110, 40, 70), "segoepr.ttf", 60, 14, False)
for i, (t, c) in enumerate((("Paprika", (178, 60, 30)), ("Cumin", (150, 104, 52)), ("Oregano", (92, 110, 58)), ("Chilli", (170, 36, 24)), ("Turmeric", (214, 150, 30)), ("Basil", (70, 96, 50)), ("Cinnamon", (130, 72, 40)))): label(f"spice{i}", 480, 240, (246, 243, 234), t, "", (255, 255, 255), c, "georgiab.ttf", 50, 20 + i, False)
landscape("post1", 3, (120, 170, 215), (70, 105, 60)); landscape("post2", 8, (240, 170, 120), (90, 70, 90))
W = Image.new("RGB", (1500, 900), (120, 120, 120)); x = y = hh = 0
for f in sorted(os.listdir(O)):
    if f[-3:] != "jpg" or f.startswith(("gso", "sheet")): continue
    im = Image.open(O + f); im.thumbnail((210, 210))
    if x + im.width > 1500: x = 0; y += hh + 6; hh = 0
    W.paste(im, (x, y)); x += im.width + 6; hh = max(hh, im.height)
W.save("work/KITCHEN/ref/art.jpg")
