"""Eight wall paintings for Rio's party walls, drawn here from scratch (own work): countries/br/tex/a3_murals.png, 4 x 2 tiles of 512 x 1024.  Run with a python that has PIL and numpy."""
import math, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W, H, S = 512, 1024, 2; OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tex", "a3_murals.png")
C = dict(navy=(18, 38, 78), blue=(24, 104, 190), sky=(92, 190, 224), teal=(12, 142, 140), green=(22, 128, 62), lime=(150, 196, 40), dark=(14, 60, 40), yel=(250, 200, 30), org=(242, 120, 26), red=(214, 40, 38), pink=(238, 96, 140), rose=(250, 176, 180), pur=(98, 48, 140), cream=(246, 232, 204), white=(250, 248, 240), black=(20, 20, 24), brown=(120, 66, 34), tan=(206, 140, 88))


class P:
    def __init__(s, bg, seed): s.im = Image.new("RGB", (W * S, H * S), C[bg]); s.d = ImageDraw.Draw(s.im); s.g = np.random.default_rng(seed)
    def poly(s, p, c): s.d.polygon([(x * S, y * S) for x, y in p], fill=C.get(c, c))
    def oval(s, x, y, a, b, c, rot=0): t = np.linspace(0, 6.283, 60); u, v = a * np.cos(t), b * np.sin(t); r = math.radians(rot); s.poly(list(zip(x + u * math.cos(r) - v * math.sin(r), y + u * math.sin(r) + v * math.cos(r))), c)
    def line(s, p, c, w): s.d.line([(x * S, y * S) for x, y in p], fill=C.get(c, c), width=int(w * S), joint="curve"); [s.oval(x, y, w / 2, w / 2, c) for x, y in (p[0], p[-1])]
    def curve(s, p, c, w): s.line(spl(p), c, w)
    def blob(s, p, c): s.poly(spl(p, True), c)
    def leaf(s, x, y, a, l, w, c, vein="dark"):          # pointed leaf with a mid rib
        r = math.radians(a); t = np.linspace(0, 1, 24); q = w * np.sin(math.pi * t**.8); X = np.r_[t * l, t[::-1] * l]; Y = np.r_[q, -q[::-1]]; s.poly(list(zip(x + X * math.cos(r) - Y * math.sin(r), y + X * math.sin(r) + Y * math.cos(r))), c); s.line([(x, y), (x + l * .92 * math.cos(r), y + l * .92 * math.sin(r))], vein, 3)
        for k in np.linspace(.2, .8, 6):
            for sd in (-1, 1): e = k + .12; s.line([(x + k * l * math.cos(r), y + k * l * math.sin(r)), (x + e * l * math.cos(r) - sd * .75 * w * math.sin(math.pi * e**.8) * math.sin(r), y + e * l * math.sin(r) + sd * .75 * w * math.sin(math.pi * e**.8) * math.cos(r))], vein, 1.6)
    def monstera(s, x, y, a, l, c, vein="lime"):
        r = math.radians(a); t = np.linspace(0, 1, 90); half = l * .52 * np.sin(math.pi * np.clip(t, 0, 1)**.62); cut = 1 - .55 * (np.abs(np.modf(t * 6.0)[0] - .5) < .13) * (t > .15) * (t < .92); f = lambda sd: [(x + u * l * math.cos(r) - sd * h * math.sin(r), y + u * l * math.sin(r) + sd * h * math.cos(r)) for u, h in zip(t, half * cut)]; s.poly(f(1) + f(-1)[::-1], c); s.line([(x, y), (x + .95 * l * math.cos(r), y + .95 * l * math.sin(r))], vein, 4)
        for k in np.linspace(.12, .8, 6): [s.line([(x + k * l * math.cos(r), y + k * l * math.sin(r)), (x + (k + .1) * l * math.cos(r) - sd * .36 * l * math.sin(r) * math.sin(math.pi * k**.62), y + (k + .1) * l * math.sin(r) + sd * .36 * l * math.cos(r) * math.sin(math.pi * k**.62))], vein, 2.4) for sd in (-1, 1)]
    def flower(s, x, y, r, c, c2="yel", n=5):
        for i in range(n): a = i / n * 360 + 20; s.oval(x + .55 * r * math.cos(math.radians(a)), y + .55 * r * math.sin(math.radians(a)), r * .60, r * .40, c, a); s.line([(x, y), (x + .95 * r * math.cos(math.radians(a)), y + .95 * r * math.sin(math.radians(a)))], tuple(int(v * .78) for v in C[c]), 2.5)
        s.oval(x, y, r * .17, r * .17, c2)
    def rays(s, x, y, c1, c2, n=18, R=1400): [s.poly([(x, y), (x + R * math.cos(i / n * 6.283), y + R * math.sin(i / n * 6.283)), (x + R * math.cos((i + 1) / n * 6.283), y + R * math.sin((i + 1) / n * 6.283))], c1 if i % 2 else c2) for i in range(n)]


def spl(p, closed=False, n=14):
    p = np.array(p, float); q = np.r_[[p[-1]], p, [p[0], p[1]]] if closed else np.r_[[2 * p[0] - p[1]], p, [2 * p[-1] - p[-2]]]; out = []
    for i in range(len(q) - 3): a, b, c, d = q[i:i + 4]; t = np.linspace(0, 1, n, endpoint=False)[:, None]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    r = np.concatenate(out); return [tuple(v) for v in (r if closed else np.r_[r, [p[-1]]])]


def toucan():
    m = P("teal", 1); m.rays(256, 330, (14, 150, 148), (22, 170, 160)); m.oval(256, 330, 190, 190, "yel"); m.oval(256, 330, 160, 160, "org")
    for x, y, a, l in ((30, 1010, -70, 330), (470, 1020, -105, 350), (250, 1040, -88, 260), (-20, 760, -20, 240), (530, 740, -165, 250), (20, 120, 40, 210), (500, 90, 140, 220)): m.monstera(x, y, a, l, "green" if a % 3 else "dark")
    m.curve([(-10, 690), (150, 668), (330, 690), (530, 650)], "brown", 26); m.blob([(210, 700), (150, 560), (150, 430), (205, 330), (290, 310), (340, 380), (335, 500), (290, 620), (262, 700)], "black"); m.poly([(212, 640), (180, 860), (225, 880), (262, 660)], "black"); m.poly([(205, 700), (212, 745), (258, 745), (262, 700)], "red")
    m.blob([(252, 330), (330, 330), (345, 420), (300, 480), (246, 440)], "white"); m.blob([(300, 306), (380, 268), (470, 300), (498, 380), (486, 430), (440, 372), (330, 380)], "org"); m.blob([(320, 312), (390, 288), (450, 312), (420, 326), (330, 340)], "yel"); m.blob([(462, 330), (496, 372), (488, 428), (462, 386)], "black"); m.line([(318, 352), (470, 366)], "red", 5)
    m.oval(292, 348, 25, 25, "sky"); m.oval(292, 348, 13, 13, "black"); m.oval(288, 343, 4, 4, "white"); [m.curve([(170 + i * 16, 440 + i * 34), (190 + i * 14, 520 + i * 28), (215 + i * 8, 600 + i * 20)], (54, 60, 84), 5) for i in range(4)]; [m.line([(230 + i * 22, 692), (226 + i * 22, 716)], "sky", 10) for i in range(3)]; m.flower(90, 610, 62, "pink"); m.flower(440, 850, 70, "red"); m.flower(120, 900, 54, "rose"); return m


def macaws():
    m = P("cream", 2)
    for i in range(16): m.poly([(-300 + i * 90, 1024), (-255 + i * 90, 1024), (345 + i * 90, 0), (300 + i * 90, 0)], ["pink", "yel", "teal", "org"][i % 4])
    m.oval(256, 500, 238, 400, "navy")
    def bird(x, y, k, c1, c2, c3, f):
        q = lambda p: [(x + f * a * k, y + b * k) for a, b in p]
        for i in range(9): a = math.radians(200 + i * 9); m.poly(q([(0, 0), (260 * math.cos(a) + 10, 260 * math.sin(a)), (270 * math.cos(a + .11), 262 * math.sin(a + .11))]), [c1, c2, c3][i // 3])
        for i in range(9): a = math.radians(-70 + i * 8); m.poly(q([(20, 0), (230 * math.cos(a) + 10, 230 * math.sin(a)), (240 * math.cos(a + .10), 232 * math.sin(a + .10))]), [c3, c2, c1][i // 3])
        for i in range(5): m.poly(q([(-20 + i * 6, 60), (-100 + i * 24, 330 - abs(i - 2) * 26), (-80 + i * 24, 336 - abs(i - 2) * 26), (0 + i * 6, 60)]), [c1, c2, c3, c2, c1][i])
        m.blob(q([(-30, 90), (-44, 10), (-10, -70), (40, -110), (84, -84), (80, -20), (50, 60), (10, 110)]), c1); m.blob(q([(10, 60), (20, -30), (60, -60), (66, 0), (40, 60)]), c3); m.blob(q([(50, -104), (92, -92), (88, -52), (54, -56)]), "white"); m.blob(q([(84, -98), (128, -84), (120, -36), (104, -62), (84, -64)]), "black"); m.oval(x + f * 70 * k, y - 82 * k, 9 * k, 9 * k, "black")
    bird(230, 330, .95, "blue", "sky", "yel", 1); bird(290, 720, .82, "red", "yel", "blue", -1); [m.leaf(256 + 230 * math.cos(a), 500 + 392 * math.sin(a), math.degrees(a) + 60, 130, 24, "green" if i % 2 else "lime") for i, a in enumerate(np.linspace(0, 6.283, 22)[:-1])]; return m


def hummingbird():
    m = P("pur", 3); [m.oval(m.g.uniform(0, 512), m.g.uniform(0, 1024), 3 + 5 * m.g.random(), 3 + 5 * m.g.random(), "yel") for _ in range(120)]; m.oval(256, 300, 200, 200, "pink"); m.oval(256, 300, 170, 170, "rose")
    m.curve([(120, 1024), (150, 860), (210, 760), (250, 640)], "green", 14); m.curve([(400, 1024), (380, 900), (330, 800), (270, 720)], "green", 12); [m.leaf(x, y, a, l, w, c) for x, y, a, l, w, c in ((140, 880, 160, 170, 40, "lime"), (180, 800, -10, 200, 46, "green"), (380, 900, -30, 180, 44, "lime"), (350, 830, 200, 150, 36, "teal"), (130, 960, 20, 200, 48, "teal"), (400, 980, 190, 190, 44, "green"))]; m.flower(250, 640, 118, "red"); m.flower(400, 760, 84, "org"); m.flower(110, 790, 80, "white", "org"); m.flower(300, 930, 90, "pink")
    for i in range(10): a = math.radians(-160 + i * 11); m.poly([(300, 330), (300 + 230 * math.cos(a), 330 + 230 * math.sin(a)), (300 + 236 * math.cos(a + .15), 330 + 236 * math.sin(a + .15))], ["teal", "sky", "blue"][i % 3])
    m.blob([(236, 420), (270, 340), (330, 290), (392, 270), (412, 300), (380, 340), (330, 400), (270, 450)], "green"); m.blob([(330, 330), (380, 292), (404, 310), (372, 346), (336, 372)], "red"); m.poly([(262, 430), (150, 520), (196, 526), (222, 500), (236, 530), (286, 440)], "navy"); m.blob([(270, 420), (300, 370), (340, 360), (320, 400), (284, 436)], "white"); m.curve([(404, 286), (450, 330), (420, 440), (300, 590)], "black", 6); m.oval(388, 288, 8, 8, "black"); m.oval(386, 286, 3, 3, "white"); return m


def portrait():
    m = P("org", 4); m.rays(256, 420, "org", "yel", 24); g = m.g; sk = [(142, 78, 44), (168, 96, 52), (196, 120, 70), (120, 62, 40), (222, 150, 96), (98, 50, 38)]
    m.blob([(90, 1030), (110, 860), (200, 800), (320, 800), (410, 870), (430, 1030)], "teal"); m.poly([(208, 680), (310, 680), (322, 840), (256, 890), (196, 840)], sk[3])
    pts = [(256, 220), (170, 262), (130, 370), (140, 500), (180, 620), (256, 716), (334, 620), (374, 500), (384, 370), (344, 262)]; c = [(256, 330), (208, 420), (306, 420), (256, 520), (256, 600)]
    F = [(0, 1, 10), (0, 9, 10), (1, 2, 11), (1, 10, 11), (9, 10, 12), (9, 8, 12), (10, 11, 13), (10, 12, 13), (2, 3, 11), (8, 7, 12), (3, 11, 13), (7, 12, 13), (3, 4, 14), (3, 13, 14), (7, 6, 14), (7, 13, 14), (4, 5, 14), (6, 5, 14)]; Q = pts + c; [m.poly([Q[i] for i in f], sk[[4, 2, 1, 4, 2, 0, 4, 1, 0, 3, 2, 0, 1, 2, 3, 0, 1, 3][n]]) for n, f in enumerate(F)]
    for sd in (-1, 1): x = 256 + sd * 62; m.blob([(x - 40, 432), (x, 408), (x + 40, 432), (x, 450)], "white"); m.oval(x, 430, 18, 18, "green"); m.oval(x, 430, 9, 9, "black"); m.curve([(x - 44, 430), (x, 402), (x + 44, 430)], "black", 6); m.curve([(x - 46, 384), (x, 366), (x + 46, 380)], "black", 9)
    m.poly([(256, 430), (232, 536), (256, 548)], sk[3]); m.poly([(256, 430), (280, 536), (256, 548)], sk[4]); m.blob([(206, 610), (238, 592), (256, 600), (276, 592), (308, 610), (256, 646)], "red"); m.line([(210, 611), (304, 611)], (120, 16, 24), 4); [m.poly(p, c_) for p, c_ in (([(150, 520), (196, 500), (190, 548)], "yel"), ([(362, 520), (316, 500), (322, 548)], "sky"), ([(150, 560), (196, 554), (176, 590)], "pink"), ([(362, 560), (316, 554), (336, 590)], "lime"))]
    for i in range(26): a = math.radians(-200 + i * 8.8); m.monstera(256 + 120 * math.cos(a), 330 + 130 * math.sin(a), math.degrees(a) + g.uniform(-12, 12), g.uniform(110, 170), ["green", "dark", "teal"][i % 3])
    for x, y, r, c_ in ((150, 250, 58, "red"), (232, 188, 66, "pink"), (330, 204, 60, "white"), (392, 290, 54, "pur"), (110, 350, 46, "yel"), (412, 380, 42, "red")): m.flower(x, y, r, c_, "yel" if c_ != "yel" else "red")
    [m.oval(256 + sd * 134, 560 + i * 26, 10 - i, 10 - i, "yel") for sd in (-1, 1) for i in range(4)]; return m


def jaguar():
    m = P("dark", 5); g = m.g
    for i in range(30): m.leaf(g.uniform(-60, 570), g.uniform(-40, 1060), g.uniform(0, 360), g.uniform(170, 330), g.uniform(26, 54), ["green", "teal", "lime", (30, 96, 60)][i % 4])
    y = "yel"; m.oval(256, 520, 200, 190, (226, 150, 40)); [m.oval(256 + sd * 140, 366, 58, 58, (226, 150, 40)) for sd in (-1, 1)]; [m.oval(256 + sd * 140, 366, 34, 34, "black") for sd in (-1, 1)]; m.blob([(170, 600), (210, 540), (302, 540), (342, 600), (320, 690), (256, 720), (192, 690)], "cream")
    for sd in (-1, 1): x = 256 + sd * 84; m.blob([(x - 46, 478 + sd * 0), (x, 446), (x + 46, 478), (x, 508)], "black"); m.oval(x, 478, 28, 25, "lime"); m.oval(x, 478, 8, 20, "black"); m.oval(x - 8, 470, 5, 5, "white"); m.curve([(x - sd * 40, 500), (x - sd * 50, 560), (x - sd * 44, 600)], "black", 10)
    m.blob([(216, 566), (256, 556), (296, 566), (256, 612)], "pink"); m.curve([(256, 612), (256, 650), (206, 668)], "black", 7); m.curve([(256, 650), (306, 668)], "black", 7)
    for i in range(46):
        a, r = g.uniform(math.pi * .95, math.pi * 2.05), g.uniform(60, 185); x, yy = 256 + r * math.cos(a), 500 + r * .92 * math.sin(a)
        if min(math.hypot(x - 172, yy - 478), math.hypot(x - 340, yy - 478)) > 58: m.oval(x, yy, 15, 12, "black", g.uniform(0, 180)); m.oval(x, yy, 7, 5, (190, 104, 20))
    [m.line([(256 + sd * 50, 626 + 14 * i), (256 + sd * 190, 600 + 34 * i)], "white", 3) for sd in (-1, 1) for i in range(3)]; [m.leaf(x, 1040, a, 330, 52, c) for x, a, c in ((30, -70, "lime"), (150, -95, "green"), (280, -84, "teal"), (400, -100, "lime"), (500, -112, "green"))]; m.flower(90, 180, 70, "red"); m.flower(420, 130, 80, "pink"); m.flower(420, 880, 74, "org"); return m


def letters():
    m = P("sky", 6); m.rays(256, 1100, "sky", (120, 206, 234), 30, 1500); f = lambda k: ImageFont.truetype("C:/Windows/Fonts/impact.ttf", k * S)
    def word(t, y, k, c, sh): x = (512 - m.d.textlength(t, font=f(k)) / S) / 2; [m.d.text(((x + i) * S, (y + i) * S), t, font=f(k), fill=C[sh]) for i in range(16, 0, -1)]; m.d.text((x * S, y * S), t, font=f(k), fill=C[c], stroke_width=4 * S, stroke_fill=C["white"])
    m.oval(256, 190, 130, 130, "yel"); [m.poly([(256 + 145 * math.cos(a - .07), 190 + 145 * math.sin(a - .07)), (256 + 195 * math.cos(a), 190 + 195 * math.sin(a)), (256 + 145 * math.cos(a + .07), 190 + 145 * math.sin(a + .07))], "org") for a in np.linspace(0, 6.283, 17)[:-1]]
    [m.oval(256 + sd * 44, 170, 12, 18, "black") for sd in (-1, 1)]; m.curve([(190, 214), (256, 262), (322, 214)], "red", 12); word("RIO", 350, 230, "red", "navy"); word("AMOR", 610, 170, "yel", "pur"); word("ALEGRIA", 800, 120, "pink", "teal"); [m.flower(x, y, r, c) for x, y, r, c in ((50, 330, 44, "pink"), (470, 340, 50, "org"), (40, 980, 60, "red"), (470, 975, 64, "white"))]; return m


def whale():
    m = P("navy", 7); [m.oval(m.g.uniform(0, 512), m.g.uniform(0, 520), *(2 * [1.5 + 3 * m.g.random()]), "white") for _ in range(170)]; m.oval(370, 170, 92, 92, "cream"); m.oval(342, 150, 82, 82, "navy")
    m.blob([(80, 760), (90, 560), (160, 380), (270, 300), (360, 330), (380, 460), (330, 620), (230, 760), (150, 830)], "blue"); m.blob([(270, 330), (352, 350), (366, 460), (318, 600), (236, 720), (220, 640), (270, 500)], "white"); [m.curve([(300 - i * 9, 360 + i * 6), (308 - i * 14, 480 + i * 8), (260 - i * 6, 640 + i * 6)], (150, 180, 206), 4) for i in range(6)]; m.blob([(190, 500), (60, 470), (10, 380), (90, 400), (200, 440)], "blue"); m.blob([(330, 560), (430, 600), (490, 540), (420, 540), (350, 500)], (18, 84, 160)); m.oval(290, 392, 9, 9, "black"); m.oval(288, 389, 3, 3, "white")
    [m.curve([(262, 290), (262 + d * .5, 200), (262 + d, 160 + abs(d) * .7)], "sky", 9) for d in (-70, -30, 20, 62)]
    for k, c in enumerate(("sky", "teal", "blue", "teal", "navy")): y = 760 + k * 52; p = [(-20, 1040)] + [(x, y + 24 * math.sin(x / 40 + k * 1.3)) for x in range(-20, 540, 8)] + [(540, 1040)]; m.poly(p, c); m.line(p[1:-1], "white", 5)
    return m


def postcard():
    m = P("pink", 8)
    for k, c in enumerate(((250, 196, 90), (248, 160, 70), (240, 120, 80), (220, 84, 110), (160, 60, 130))): m.d.rectangle([0, (k * 86) * S, 512 * S, (k * 86 + 90) * S], fill=c)
    m.oval(150, 330, 92, 92, "yel"); m.blob([(210, 620), (240, 480), (300, 330), (360, 270), (420, 330), (450, 470), (480, 620)], "dark"); m.blob([(330, 620), (350, 480), (372, 300), (400, 300), (440, 440), (470, 620)], (30, 92, 62)); m.blob([(60, 640), (100, 540), (180, 500), (250, 560), (290, 640)], "green"); m.line([(150, 505), (366, 276)], "black", 3); m.poly([(238, 408), (276, 408), (276, 436), (238, 436)], "red"); m.poly([(242, 413), (272, 413), (272, 424), (242, 424)], "white"); m.d.rectangle([0, 620 * S, 512 * S, 760 * S], fill=C["teal"]); [m.line([(x, 640 + i * 24), (x + 60, 640 + i * 24)], "sky", 6) for i in range(5) for x in range(20 + 37 * (i % 3), 500, 130)]
    m.d.rectangle([0, 760 * S, 512 * S, H * S], fill=C["cream"])
    for i in range(7): p = [(x, 772 + i * 40 + 16 * math.sin(x / 34)) for x in range(-10, 530, 6)]; m.poly(p + [(x, y + 20) for x, y in p[::-1]], "black")
    for x, l in ((70, 330), (120, 260)): m.curve([(x, 1010), (x + 14, 1010 - l * .5), (x + 40, 1010 - l)], "brown", 16); [m.leaf(x + 40, 1010 - l, a, 130, 17, "green") for a in range(-200, 40, 34)]
    return m


T = [f().im.resize((W, H), Image.LANCZOS) for f in (toucan, macaws, hummingbird, portrait, jaguar, letters, whale, postcard)]; at = Image.new("RGB", (W * 4, H * 2)); [at.paste(t, ((i % 4) * W, (i // 4) * H)) for i, t in enumerate(T)]
a = np.asarray(at, float); g = np.random.default_rng(0); n = np.asarray(Image.fromarray((g.random((256, 256)) * 255).astype(np.uint8)).resize(at.size, Image.BICUBIC), float)[..., None] / 255; a = a * (.90 + .14 * n) + g.normal(0, 3.0, a.shape); Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(OUT); print("saved", OUT)
