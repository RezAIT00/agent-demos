"""Tomb wall textures from CC0 Met facsimiles + hieroglyph bands (Unicode Egyptian hieroglyphs drawn with an installed font)."""
import os, sys, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
H = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [H + "/../../shared/gen"]
from strata import inoise
D = H + "/downloads/tomb_met/"; rng = np.random.default_rng(5); PX = 230
F = lambda s: ImageFont.truetype(r"C:\Windows\Fonts\seguihis.ttf", s)
GL = [chr(c) for c in (*range(0x13080, 0x1308F), *range(0x13091, 0x130A6), *range(0x13139, 0x13160), *range(0x13171, 0x1318F), *range(0x13191, 0x131AF), *range(0x131CB, 0x131EF), *range(0x13201, 0x13222), *range(0x13254, 0x13270), *range(0x1328D, 0x132A9), *range(0x132F0, 0x1331F), *range(0x1339B, 0x133C0), *range(0x13000, 0x13030))]
INK = [(38, 30, 26), (34, 62, 104), (128, 44, 26), (30, 88, 84), (38, 30, 26), (150, 98, 26)]
def crop(n, a, b, c, d):
    im = Image.open(D + n + ".jpg").convert("RGB"); w, h = im.size; return im.crop((int(a * w), int(c * h), int(b * w), int(d * h)))
def paste(im, src, x, y, w, h): im.paste(src.resize((int(w * PX), int(h * PX)), Image.LANCZOS), (int(x * PX), int(y * PX)))
def glyphs(im, x, y, w, h, size, vertical=False, ground=None, lines=True):
    d = ImageDraw.Draw(im); X, Y, W, HH, s = (int(v * PX) for v in (x, y, w, h, size)); f = F(int(s * .86))
    if ground: d.rectangle((X, Y, X + W, Y + HH), fill=ground)
    nx, ny = max(1, round(W / s)), max(1, round(HH / s)); cw, ch = W / nx, HH / ny
    for i in range(nx):
        if vertical and lines: d.line((X + i * cw, Y, X + i * cw, Y + HH), fill=(70, 48, 34), width=max(2, PX // 90))
        for j in range(ny):
            for k in range(1 if rng.random() < .55 else 2):
                g = GL[rng.integers(len(GL))]; ff = f if k == 0 and rng.random() < .62 else F(int(s * .52)); bx = d.textbbox((0, 0), g, font=ff); gw, gh = bx[2] - bx[0], bx[3] - bx[1]
                if gw > cw * 1.05: ff = F(max(8, int(ff.size * cw / gw * .95))); bx = d.textbbox((0, 0), g, font=ff); gw, gh = bx[2] - bx[0], bx[3] - bx[1]
                px, py = X + i * cw + (cw - gw) / 2 - bx[0] + (k * 2 - 1) * (.14 * cw if k else 0), Y + j * ch + (ch - gh) / 2 - bx[1]; c = INK[rng.integers(len(INK))]
                d.text((px + 1, py + 2), g, font=ff, fill=tuple(int(v * .5) for v in c)); d.text((px, py), g, font=ff, fill=c)
    d.rectangle((X, Y, X + W, Y + HH), outline=(70, 48, 34), width=max(2, PX // 80))
def bands(im, y, W, seq):
    d = ImageDraw.Draw(im); Y = y * PX
    for h, c in seq:
        hh = h * PX
        if c == "blocks":
            x, k = 0, 0
            while x < W * PX: w = rng.uniform(.16, .2) * PX; d.rectangle((x, Y, x + w, Y + hh), fill=[(48, 88, 122), (172, 60, 34), (206, 156, 62), (74, 118, 92), (226, 208, 170)][k % 5], outline=(48, 34, 28), width=3); x += w; k += 1
        else: d.rectangle((0, Y, W * PX, Y + hh), fill=c)
        Y += hh
def age(im, name, seed, q=92):
    a = np.asarray(im).astype(np.float32) / 255; h, w = a.shape[:2]; n = inoise(h, w, 420, 380, 6, seed); m = inoise(h, w, 46, 40, 6, seed + 1); s = inoise(h, w, 9, 9, 4, seed + 2)
    pl = np.array([.80, .69, .52]) * (1 + .10 * m + .06 * s)[..., None]; loss = np.clip((n + .55 * m - 1.02) * 5, 0, 1)[..., None]; a = a * np.array([.96, .90, .78]); a = a * (1 + .10 * n + .07 * m)[..., None]; a = a * (1 - loss) + pl * loss
    ed = np.clip(1 - np.abs(n + .55 * m - 1.02) * 16, 0, 1)[..., None]; a = a * (1 - .35 * ed); soot = np.linspace(1, 0, h)[:, None] ** 3 * (.30 + .12 * n); a = a * (1 - soot[..., None])
    cr = np.zeros((h, w), np.uint8)
    for _ in range(int(w / 260)):
        p = rng.random(2) * [w, h]; t = rng.random() * 6.28; L = [p.copy()]
        for _ in range(rng.integers(10, 60)): t += rng.normal(0, .4); p = p + np.array([np.cos(t), np.sin(t)]) * 14; L.append(p.copy())
        cv2.polylines(cr, [np.int32(L)], False, 255, int(rng.integers(1, 4)), cv2.LINE_AA)
    a = a * (1 - .55 * (cr / 255.))[..., None]; cv2.imwrite(f"{H}/assets/{name}.jpg", (np.clip(a, 0, 1)[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, q]); print(name, w, h)
TOP = [(.16, (48, 34, 28)), (.10, "blocks"), (.05, (226, 208, 170))]; BOT = [(.10, "blocks"), (.10, (206, 156, 62)), (.05, (48, 34, 28)), (.12, (150, 50, 30)), (.05, (48, 34, 28)), (1.2, (96, 62, 44))]
def wall(W, HT, panels, name, seed):
    im = Image.new("RGB", (int(W * PX), int(HT * PX)), (222, 200, 158)); bands(im, 0, W, TOP); glyphs(im, 0, .32, W, .62, .58, ground=(224, 198, 146)); bands(im, .95, W, [(.08, "blocks")])
    x = 0.; top, bot = 1.06, HT - 1.62
    for p in panels:
        if p[0] == "txt": glyphs(im, x, top, p[1], bot - top, .40, True, (226, 202, 154)); x += p[1]
        else:
            src = crop(*p[0]); h = bot - top; w = p[1]; ar = src.width / src.height
            hh = min(h, w / ar); paste(im, src, x, top + (h - hh), w, hh)
            if h - hh > .12: glyphs(im, x, top, w, h - hh, min(.44, (h - hh) / max(1, round((h - hh) / .44))), True, (226, 202, 154))
            x += w
    glyphs(im, 0, bot, W, .40, .37, ground=(232, 206, 150)); bands(im, bot + .41, W, BOT); age(im, name, seed)
if __name__ == "__main__":
    wall(19., 9., [("txt", 1.2), (("sennedjem", .075, .90, .055, .86), 4.9), (("osiris", .02, .985, .03, .955), 6.2), (("nakht", .02, .975, .0, .835), 5.5), ("txt", 1.2)], "tomb_back", 1)
    PX = 170; wall(13., 9., [("txt", .8), (("nebamun", .012, .99, .01, .985), 6.4), (("mourning", .03, .965, .05, .92), 5.0), ("txt", .8)], "tomb_left", 2); wall(13., 9., [("txt", .8), (("craftsmen", .02, .985, .07, .93), 5.7), (("nakht", .02, .975, .0, .835), 5.7), ("txt", .8)], "tomb_right", 3)
    PX = 230; c = Image.new("RGB", (1024, 1024), (26, 46, 84)); d = ImageDraw.Draw(c)
    for i in range(8):
        for j in range(8):
            x, y = 64 + i * 128, 64 + j * 128
            for k in range(5): a = k * 1.2566 - 1.57; d.polygon([(x + 46 * np.cos(a), y + 46 * np.sin(a)), (x + 9 * np.cos(a + .75), y + 9 * np.sin(a + .75)), (x + 9 * np.cos(a - .75), y + 9 * np.sin(a - .75))], fill=(222, 172, 74))
            d.ellipse((x - 9, y - 9, x + 9, y + 9), fill=(180, 60, 34))
    age(c, "tomb_ceiling", 4)
