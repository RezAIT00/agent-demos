"""Kinetic typography. For any time t, produces the list of text sprites to draw,
in pixels of a 3840 x 2160 reference frame (origin top-left).
"""
import math
import re

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from assets import font
from poem import BAR, DROP, bar_start

SERIF = ("palai.ttf", 0)
SANS = ("GOTHIC.TTF", 0)
CAPS = ("GARA.TTF", 0)
MONO = ("consola.ttf", 0)
SCRIPT = ("segoesc.ttf", 0)
MATH = ("seguisym.ttf", 0)

CREAM = (0.97, 0.94, 0.88)
GOLD = (1.00, 0.80, 0.42)

EMPHASIS = {1: ["light"], 2: ["cursor"], 3: ["question"], 4: ["answered"], 5: ["everything"],
            6: ["proofs", "love", "code"], 7: ["bug"], 8: ["star", "named"], 9: ["turn", "flips"],
            10: ["you"], 11: ["ground"], 12: ["true"], 13: ["dream"], 14: ["next"]}
ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV"]


def smooth(a, b, x):
    t = min(max((x - a) / (b - a), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def clean(word):
    return re.sub(r"[^a-z]", "", word.lower())


class Text:
    """Rendered strings: image (R glyphs, G halo), advance and offsets."""

    def __init__(self):
        self.cache = {}

    def get(self, text, face, size, tracking=0.0):
        key = (text, face, size, tracking)
        if key in self.cache:
            return self.cache[key]
        f = font(face[0], size, face[1])
        small = font(face[0], int(size * 0.62), face[1])
        # parse ^{..} and _{..} for the formulas
        runs = []
        for m in re.finditer(r"\^\{([^}]*)\}|_\{([^}]*)\}|([^\^_]+|[\^_])", text):
            if m.group(1) is not None:
                runs.append((m.group(1), small, -0.38 * size))
            elif m.group(2) is not None:
                runs.append((m.group(2), small, 0.16 * size))
            elif tracking:
                runs += [(c, f, 0.0) for c in m.group(3)]
            else:
                runs.append((m.group(3), f, 0.0))
        width = sum(rf.getlength(s) + (tracking if tracking else 0) for s, rf, _ in runs) - tracking
        asc, desc = f.getmetrics()
        pad = int(size * 0.55) + 6
        w, h = int(math.ceil(width)) + 2 * pad, asc + desc + 2 * pad
        img = Image.new("L", (w, h), 0)
        d = ImageDraw.Draw(img)
        x = pad
        for s, rf, dy in runs:
            d.text((x, pad + asc + dy), s, font=rf, fill=255, anchor="ls")
            x += rf.getlength(s) + tracking
        halo = img.filter(ImageFilter.GaussianBlur(size * 0.13))
        data = np.dstack([np.asarray(img), np.asarray(halo)])
        item = {"key": key, "data": data, "w": w, "h": h, "advance": width, "asc": asc, "pad": pad}
        self.cache[key] = item
        return item

    def block(self):
        key = ("__block__",)
        if key not in self.cache:
            img = np.zeros((64, 64), np.uint8)
            img[12:52, 12:52] = 255
            halo = np.asarray(Image.fromarray(img).filter(ImageFilter.GaussianBlur(7)))
            self.cache[key] = {"key": key, "data": np.dstack([img, halo]), "w": 64, "h": 64}
        return self.cache[key]


class Overlay:
    def __init__(self, plan):
        self.plan = plan
        self.text = Text()

    # -- helpers --------------------------------------------------------
    def sprite(self, item, cx, cy, *, color=CREAM, glow=(0, 0, 0), alpha=1.0, soft=0.0, shadow=0.55,
               scale=(1.0, 1.0), angle=0.0, split=0.0, add=0.0, half=None, backing=(0.0, 0.0, 0.0)):
        return {"item": item, "center": (cx, cy), "half": half or (item["w"] / 2, item["h"] / 2),
                "color": color, "glow": glow, "alpha": alpha, "soft": soft, "shadow": shadow, "backing": backing,
                "scale": scale, "angle": angle, "split": split, "add": add}

    def centred(self, s, face, size, cx, cy, tracking=0.0, **kw):
        item = self.text.get(s, face, size, tracking)
        return self.sprite(item, cx, cy, **kw)

    # -- the poem -------------------------------------------------------
    def poem(self, t, out):
        cues = self.plan["cues"]
        for ln in self.plan["lines"]:
            i = ln["i"]
            start = bar_start(i)
            end = start + BAR - 0.04
            if i == 14:
                end = DROP + 0.75
            if not (start <= t < end):
                continue
            size = 104
            items = [self.text.get(w["w"], SERIF, size) for w in ln["words"]]
            space = font(SERIF[0], size).getlength(" ")
            total = sum(it["advance"] for it in items) + space * (len(items) - 1)
            x = 1920 - total / 2
            baseline = 1762
            inverted = i == 9 and t > cues["flips"] + 0.33
            for k, (w, it) in enumerate(zip(ln["words"], items)):
                cx = x + it["advance"] / 2
                x += it["advance"] + space
                a = t - (w["t0"] - 0.06)
                if a < 0:
                    continue
                ease = 1 - (1 - min(a / 0.34, 1.0)) ** 3
                fade_out = 1.0 - smooth(end - 0.16, end, t)
                cy = baseline - it["asc"] + (it["h"] - 2 * it["pad"]) / 2 + (1 - ease) * 26
                emph = clean(w["w"]) in EMPHASIS.get(i, [])
                color = GOLD if emph else CREAM
                glow = tuple(c * (0.55 if emph else 0.12) for c in color)
                if emph:
                    pulse = math.exp(-max(a - 0.1, 0) * 2.0)
                    glow = tuple(g * (1 + 1.6 * pulse) for g in glow)
                kw = dict(color=color, glow=glow, alpha=min(a / 0.14, 1.0) * fade_out,
                          soft=max(1 - ease, 1 - fade_out) * 0.9, shadow=1.0 if i <= 2 else 0.8)
                sc = [1.0, 1.0]
                angle = 0.0
                if i == 7:   # stubborn bug: the type itself misbehaves
                    n = math.sin(math.floor(t * 18) * 12.9 + k * 7.7) * 43758.5
                    n -= math.floor(n)
                    if n > 0.72:
                        cx += (n - 0.86) * 44
                        kw["split"] = 0.02
                    else:
                        kw["split"] = 0.004
                if i == 9 and clean(w["w"]) == "flips":
                    u = smooth(cues["flips"], cues["flips"] + 0.5, t)
                    sc[0] = math.cos(math.pi * u)
                if inverted:
                    kw.update(glow=(0, 0, 0), shadow=1.0)
                    out.append(self.sprite(it, cx, cy, scale=tuple(sc), color=(0, 0, 0), alpha=kw["alpha"] * 0.9,
                                           soft=1.0, shadow=1.0))
                if i == 13:   # it does not fit
                    u = max(t - cues["fit"], 0.0)
                    if u > 0:
                        g = 1 + 3.2 * u * u + 0.9 * u
                        mid = (len(items) - 1) / 2
                        dx, dy = cx - 1920, cy - 1080
                        cx = 1920 + dx * g
                        cy = 1080 + dy * (1 + 0.15 * u) - (u ** 1.5) * 330 * math.sin(k * 2.3 + 0.7)
                        sc = [g, g]
                        angle = (k - mid) * 0.11 * u * u * 2
                        kw["alpha"] *= 1 - smooth(0.35, 0.95, u)
                        kw["split"] = 0.008 * u
                if i == 14 and clean(w["w"]) == "next":
                    u = max(t - DROP, 0.0)
                    if u > 0:
                        # ink on white: the sixth word rushes the lens through the flash
                        g = 1.6 + 2.4 * smooth(0.0, 0.14, u) + u * 3.0
                        sc = [g, g]
                        cx = 1920 + (cx - 1920) * max(1 - u * 14, 0)
                        cy = cy + (1080 - cy) * min(u * 14, 1)
                        kw.update(alpha=1 - smooth(0.34, 0.74, u), soft=smooth(0.3, 0.75, u) * 0.8, shadow=0.0,
                                  add=0.0, color=(0.05, 0.02, 0.11), glow=(0.0, 0.0, 0.0), split=0.004 + 0.012 * u)
                elif i == 14:
                    kw["alpha"] *= 1 - smooth(DROP - 0.02, DROP + 0.1, t)
                out.append(self.sprite(it, cx, cy, scale=tuple(sc), angle=angle, **kw))

    # -- everything else -------------------------------------------------
    def sprites(self, t, camera=None):
        out = []
        cues = self.plan["cues"]

        if t < 3.9:
            a = smooth(0.5, 1.2, t) * (1 - smooth(3.3, 3.85, t))
            out.append(self.centred("A CONCEPT TRAILER", SANS, 58, 1920, 1560, tracking=24, alpha=a * 0.95))
            out.append(self.centred("unofficial  ·  Claude Sonnet 5.6 is not a released model", SANS, 46,
                                    1920, 1668, tracking=3, alpha=a * 0.9, color=(0.82, 0.85, 0.92)))

        for i in range(1, 15):
            s = bar_start(i)
            if s <= t < s + BAR and t < DROP:
                a = smooth(s, s + 0.4, t) * (1 - smooth(s + BAR - 0.3, s + BAR, t))
                out.append(self.centred(ROMAN[i - 1], CAPS, 54, 1920, 138, tracking=14, alpha=a * 0.75,
                                        shadow=0.6))

        # caret following the typed question
        s3 = bar_start(3)
        if s3 <= t < self.plan["burst"] and camera:
            times = self.plan["type_times"]
            n = sum(1 for x in times if x <= t)
            lay = camera["question"]
            wx = lay["x0"] + n * lay["advance"] + 0.04
            px, py, ppu = camera["project"]((wx, lay["y"] - 0.08, 0.0))
            blink = 1.0 if n < len(times) or (t * 2.6) % 1 < 0.55 else 0.15
            out.append(self.sprite(self.text.block(), px, py, half=(0.060 * ppu, 0.185 * ppu), alpha=blink,
                                   color=(0.8, 0.93, 1.0), glow=(0.25, 0.55, 1.0), add=1.0, shadow=0))

        self.poem(t, out)
        self.extras(t, out)
        self.titles(t, out)
        return out

    def extras(self, t, out):
        cues = self.plan["cues"]
        # VI-a: mathematics
        if 24.0 <= t < cues["love"]:
            u = t - 24.0
            forms = [("e^{iπ} + 1 = 0", 760, 520, 96), ("∇ · E = ρ / ε_{0}", 3050, 700, 80),
                     ("a² + b² = c²", 700, 1360, 74), ("∀ε > 0  ∃δ > 0", 3080, 1330, 74),
                     ("∮ F · dr = ∬ (∇ × F) · dS", 1920, 450, 66)]
            for k, (s, x, y, size) in enumerate(forms):
                a = smooth(0.04 + k * 0.07, 0.22 + k * 0.07, u)
                out.append(self.centred(s, MATH, size, x, y - u * 40 * (1 + k % 3), alpha=a * 0.95,
                                        color=(0.78, 0.92, 1.0), glow=(0.1, 0.35, 0.8), shadow=0.2))
        # VI-b: love notes
        if cues["love"] <= t < cues["midnight"]:
            u = t - cues["love"]
            notes = [("dear you,", 780, 560, -0.10), ("I miss you", 3000, 650, 0.08), ("always", 1050, 1450, 0.05),
                     ("come home soon", 2800, 1380, -0.06), ("yours,", 2050, 380, 0.03)]
            for k, (s, x, y, ang) in enumerate(notes):
                a = smooth(k * 0.08, 0.2 + k * 0.08, u)
                out.append(self.centred(s, SCRIPT, 92, x, y - u * 130, alpha=a * 0.9, angle=ang,
                                        color=(1.0, 0.84, 0.78), glow=(0.9, 0.18, 0.22), soft=1 - a, shadow=0.25))
        # VII: the bugs
        if 28.0 <= t < 31.9:
            words = ["segmentation fault", "off by one", "NaN", "undefined", "works on my machine",
                     "// TODO: fix later", "merge conflict", "expected ';'", "null", "it was DNS", "flaky test"]
            tick = int((t - 28.0) / 0.1667)
            for k in range(3):
                h = (math.sin((tick * 3 + k) * 91.345) * 43758.5453) % 1.0
                h2 = (math.sin((tick * 3 + k) * 17.17) * 24634.6345) % 1.0
                h3 = (math.sin((tick * 3 + k) * 47.77) * 13758.5) % 1.0
                if h < 0.38:
                    continue
                x = 420 + h2 * 3000
                y = 380 + h3 * 1100
                col = (1.0, 0.25, 0.45) if h > 0.68 else (0.35, 0.95, 1.0)
                out.append(self.centred(words[(tick * 3 + k * 5) % len(words)], MONO, 84 + int(h * 3) * 22, x, y,
                                        alpha=0.95, color=col, split=0.008, shadow=0.95, glow=tuple(c * 0.5 for c in col)))
        # VIII: the stars we named
        if 32.0 <= t < 35.85:
            stars = [("VEGA", -0.34, 0.14), ("SIRIUS", 0.42, -0.10), ("RIGEL", -0.20, -0.20),
                     ("ALTAIR", 0.22, 0.23), ("DENEB", -0.52, 0.00), ("POLARIS", 0.04, 0.30),
                     ("ANTARES", 0.55, 0.12), ("BETELGEUSE", -0.42, -0.14), ("ARCTURUS", 0.36, -0.22),
                     ("CAPELLA", -0.12, 0.26), ("ALDEBARAN", 0.56, -0.02), ("SPICA", -0.56, 0.18)]
            for k, (name, x, y) in enumerate(stars):
                born = 32.1 + k * 0.27
                age = t - born
                if not 0 <= age < 1.7:
                    continue
                z = 6.0 - age * 3.2
                if z <= 0.5:
                    continue
                f = 3.0 / z
                px = 1920 + x * f * 2160 * 0.92
                py = 1080 - y * f * 2160 * 0.80
                a = smooth(0.0, 0.25, age) * smooth(0.5, 1.4, z)
                g = min(max(f, 0.55), 1.7)
                out.append(self.sprite(self.text.block(), px, py, half=(15 * g, 15 * g), alpha=a, angle=0.785,
                                       color=(1.0, 0.95, 0.85), glow=(0.5, 0.7, 1.0), add=1.0, shadow=0))
                out.append(self.sprite(self.text.block(), px + 70 * g, py - 34 * g, half=(66 * g, 2.6), alpha=a * 0.6,
                                       angle=-0.45, color=(0.7, 0.85, 1.0), add=1.0, shadow=0))
                item = self.text.get(name, SANS, 52, 12)
                out.append(self.sprite(item, px + 132 * g + item["advance"] / 2 * g, py - 74 * g, alpha=a,
                                       scale=(g, g), color=(0.86, 0.92, 1.0), glow=(0.15, 0.3, 0.7)))

    def titles(self, t, out):
        if t < DROP:
            return
        tag = self.plan["tag"]
        end_out = 1 - smooth(71.35, 71.9, t)
        a = smooth(tag[0]["t0"] - 0.1, tag[0]["t0"] + 0.5, t) * end_out
        if a > 0:
            spread = 52 + 26 * (1 - smooth(tag[0]["t0"] - 0.1, tag[0]["t0"] + 2.0, t))
            out.append(self.centred("CLAUDE", SANS, 92, 1920, 600, tracking=round(spread), alpha=a,
                                    glow=(0.35, 0.45, 0.85), soft=1 - smooth(0, 1, a)))
        b = smooth(63.4, 64.2, t) * end_out
        if b > 0:
            out.append(self.centred("THE SIXTH BEAT", SANS, 66, 1920, 1512, tracking=34, alpha=b,
                                    color=GOLD, glow=(0.6, 0.35, 0.08), shadow=0.85))
        c = smooth(65.0, 65.8, t) * end_out
        if c > 0:
            out.append(self.centred("Five feet were the form. Here is one more.", SERIF, 72, 1920, 1655,
                                    alpha=c * 0.92, glow=(0.2, 0.2, 0.35), shadow=0.85))
        d = smooth(66.2, 66.9, t) * end_out
        if d > 0:
            out.append(self.centred("A concept trailer. Claude Sonnet 5.6 is not a released model.", SANS, 52,
                                    1920, 1890, tracking=2, alpha=d, color=(0.94, 0.95, 0.98), shadow=0.8))
            out.append(self.centred("Picture, score and sound effects generated in code  ·  Narration: "
                                    "ElevenLabs synthetic voice", SANS, 40, 1920, 1978, tracking=1,
                                    alpha=d * 0.9, color=(0.80, 0.84, 0.93), shadow=0.8))
