"""Paintings in the manner of the Serra da Capivara shelters, drawn here from scratch: people that dance and hunt, deer, capybaras, rheas, jaguars, boats, rows of dots. -> tex/a3_rockart.png (red = ochre red, green = white, blue = yellow)"""
import math, os, random
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
W, H = 4096, 1024; r = random.Random(7); L = [Image.new("L", (W, H)) for _ in range(3)]; D = [ImageDraw.Draw(i) for i in L]
def ln(d, p, w): d.line(p, fill=255, width=max(2, int(w)), joint="curve"); [d.ellipse((x - w / 2, y - w / 2, x + w / 2, y + w / 2), fill=255) for x, y in p]
def man(d, x, y, s, f=1):
    a = r.uniform(-.25, .25); hip = (x, y); ne = (x + math.sin(a) * s * .42, y - s * .42); ln(d, [hip, ne], s * .10); d.ellipse((ne[0] - s * .09, ne[1] - s * .24, ne[0] + s * .09, ne[1] - s * .05), fill=255)
    k1, k2 = (x - f * s * r.uniform(.05, .22), y + s * .24), (x + f * s * r.uniform(.12, .26), y + s * .20); ln(d, [hip, k1, (k1[0] - f * s * .14, y + s * .46)], s * .065); ln(d, [hip, k2, (k2[0] + f * s * .02, y + s * .46)], s * .065)
    for g in (-1, 1): e = (ne[0] + g * s * .18, ne[1] + s * r.uniform(-.10, .16)); q = (e[0] + g * s * .12, e[1] - s * r.uniform(-.1, .26)); ln(d, [(ne[0], ne[1] + s * .04), e, q], s * .05)
    if r.random() < .45: ln(d, [(q[0] - s * .12, q[1] + s * .32), q, (q[0] + s * .16, q[1] - s * .42)], s * .028)
def beast(d, x, y, s, k, f=1):
    ln_, hg, lg, nk = dict(deer=(.62, .22, .42, .34), capy=(.66, .34, .16, .05), jag=(.80, .22, .24, .08), rhea=(.34, .30, .46, .50))[k]; pt = []
    for i in range(24): t = i / 23 * 2 * math.pi; pt.append((x + f * s * ln_ / 2 * math.cos(t) * (1 + .08 * math.cos(2 * t)), y + s * hg / 2 * math.sin(t) * (1.1 if math.sin(t) > 0 else .92)))
    d.polygon(pt, fill=255); hx, hy = x + f * s * (ln_ / 2 + nk * .45), y - s * (hg * .3 + nk); ln(d, [(x + f * s * ln_ * .40, y - s * hg * .12), (hx, hy)], s * (.09 if k in ("deer", "rhea") else .20)); ln(d, [(hx, hy), (hx + f * s * .13, hy + s * .03)], s * (.09 if k != "rhea" else .05))
    for q in ((-.40, -.30, .30, .40) if k != "rhea" else (-.04, .08)): j = r.uniform(-.07, .07) * s; ln(d, [(x + f * s * ln_ * q, y + s * hg * .3), (x + f * s * ln_ * q + j, y + s * (hg * .3 + lg * .55)), (x + f * s * ln_ * q + j * .3, y + s * (hg * .3 + lg))], s * .045)
    if k == "deer": [ln(d, [(hx, hy), (hx - f * s * .05 * g, hy - s * .16), (hx + f * s * .07 * g, hy - s * .28)], s * .025) for g in (-1, 1)]
    if k == "jag": ln(d, [(x - f * s * ln_ * .48, y), (x - f * s * (ln_ * .5 + .16), y - s * .10), (x - f * s * (ln_ * .5 + .22), y - s * .28)], s * .045)
def boat(d, x, y, s): ln(d, [(x - s * .6, y - s * .16), (x - s * .4, y), (x + s * .4, y), (x + s * .6, y - s * .16)], s * .09); [man(d, x + q * s, y - s * .20, s * .34) for q in (-.3, 0, .3)]
for row in (.26, .72):
    x = 60
    while x < W - 60:                                    # groups: a hunt, a dance, a herd
        c = r.choices((0, 1, 2), (6, 2, 1.4))[0]; d = D[c]; k = r.choice(["hunt", "dance", "herd", "herd", "boat", "sign", "big"]); y = row * H + r.uniform(-70, 70); wd = 260
        if k == "hunt": beast(d, x + 170, y, r.uniform(230, 330), r.choice(["deer", "jag"]), 1); [man(d, x - 20 + 46 * i - 60, y + r.uniform(-60, 70), r.uniform(110, 150)) for i in range(3)]; wd = 420
        elif k == "dance": n = r.randint(5, 9); [man(d, x + i * 74, y + 26 * math.sin(i * .8), r.uniform(120, 150), r.choice([-1, 1])) for i in range(n)]; wd = n * 74
        elif k == "herd": n = r.randint(3, 6); kk = r.choice(["deer", "capy", "rhea", "capy"]); f = r.choice([-1, 1]); [beast(d, x + 60 + i * 150, y + r.uniform(-90, 90), r.uniform(120, 230), kk, f) for i in range(n)]; wd = n * 150
        elif k == "boat": boat(d, x + 120, y, 210); wd = 300
        elif k == "big": beast(d, x + 200, y, r.uniform(330, 470), r.choice(["deer", "jag", "capy"]), r.choice([-1, 1])); wd = 440
        else:
            for i in range(4): [d.ellipse((x + j * 34, y + i * 40, x + j * 34 + 17, y + i * 40 + 20), fill=255) for j in range(7)]
            for i in range(3): t = np.linspace(0, 6.28, 30); ln(D[1], [(x + 300 + (20 + 26 * i) * math.cos(a), y + 50 + (20 + 26 * i) * math.sin(a)) for a in t], 9)
            wd = 380
        x += wd * .72 + r.uniform(0, 50)
A = np.stack([np.asarray(i.filter(ImageFilter.GaussianBlur(1.2)), float) for i in L], -1); g = np.random.default_rng(3); w = np.asarray(Image.fromarray((g.random((256, 1024)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.5)), float) / 255
A = A * np.clip((w - .26) * 5, .25, 1)[..., None]; p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tex", "a3_rockart.png"); Image.fromarray(np.clip(A, 0, 255).astype(np.uint8)).save(p); print(p)
