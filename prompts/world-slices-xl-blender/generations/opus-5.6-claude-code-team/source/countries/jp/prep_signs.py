"""Shop signs atlas (own artwork, generic words, no brands). 4 x 8 cells, 512 x 160 each; last two rows hold 16 vertical banners"""
import os, random
from PIL import Image, ImageDraw, ImageFont
H = os.path.dirname(os.path.abspath(__file__)); F = "C:/Windows/Fonts/YuGothB.ttc"; W = Image.new("RGB", (2048, 1280 + 512), (200, 190, 170)); D = ImageDraw.Draw(W); random.seed(4)
T = ["そば処", "ラーメン", "寿司", "お茶", "くすり", "酒店", "喫茶", "和菓子", "旅館", "居酒屋", "たこ焼き", "まちかど", "八百屋", "花屋", "温泉", "天ぷら", "うどん", "写真館", "自転車", "豆腐", "本屋", "魚屋", "理容", "定食", "おでん", "時計店", "米店", "焼鳥", "骨董", "陶器", "手芸", "郵便"]
C = [((58, 34, 20), (232, 214, 176)), ((170, 28, 22), (250, 240, 220)), ((240, 232, 212), (40, 30, 28)), ((24, 42, 84), (240, 238, 228)), ((238, 196, 60), (120, 20, 16)), ((30, 78, 54), (242, 236, 214)), ((248, 246, 240), (178, 30, 28))]
for i, t in enumerate(T):
    x, y = i % 4 * 512, i // 4 * 160; a, b = C[(i * 5 + i // 4) % 7]; D.rectangle([x, y, x + 511, y + 159], a); D.rectangle([x + 8, y + 8, x + 503, y + 151], outline=b, width=3); f = ImageFont.truetype(F, 104); w = D.textlength(t, f); s = 1. if w < 470 else 470 / w; f = ImageFont.truetype(F, int(104 * s)); D.text((x + 256, y + 78), t, b, f, anchor="mm")
for i in range(16):
    x = i * 128; t = T[(i * 7 + 3) % 32]; a, b = C[(i * 3 + 1) % 7]; D.rectangle([x, 1280, x + 127, 1791], a); n = len(t); f = ImageFont.truetype(F, 96 if n < 4 else 84)
    for k, c in enumerate(t): D.text((x + 64, 1280 + 60 + (k + .5) * 392 / n), c, b, f, anchor="mm")
W.save(H + "/assets/signs.png"); print(W.size)
