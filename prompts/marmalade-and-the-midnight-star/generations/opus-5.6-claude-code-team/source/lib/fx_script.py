"""07. A hand-drawn script made of single strokes, no font involved: the title of SH160, the brass plate of the snow globe, the banner. Pure Python.

    strokes(text) -> ([array (n, 2), ...], width)      in units of the height of a small letter; baseline at 0; first the long strokes of the words, then dots and crosses
"""
import numpy as np

# points of each letter in the order the pen runs, then its width; "high" letters end at the top and join the next letter there
L = {
    "e": ([(0, .1), (.35, .42), (.62, .84), (.45, 1.06), (.19, .80), (.18, .35), (.42, .02), (.78, .15)], .80),
    "r": ([(0, .1), (.18, .70), (.27, 1.14), (.36, .96), (.60, 1.0), (.62, .72), (.58, .22), (.70, .0), (.92, .15)], .94),
    "y": ([(0, .1), (.18, .72), (.26, 1.02), (.24, .40), (.44, .04), (.72, .40), (.86, 1.02), (.84, .2), (.72, -.80), (.42, -1.20), (.24, -.90), (.55, -.35), (1.12, .22)], 1.14),
    "h": ([(0, .1), (.32, 1.0), (.50, 1.92), (.36, 2.22), (.22, 1.75), (.17, .7), (.16, .0), (.28, .62), (.54, 1.02), (.74, .82), (.73, .25), (.86, .0), (1.08, .15)], 1.10),
    "i": ([(0, .1), (.18, .70), (.27, 1.02), (.24, .35), (.36, .0), (.58, .15)], .60),
    "s": ([(0, .1), (.28, .78), (.38, 1.14), (.48, .78), (.62, .32), (.44, .0), (.18, .10), (.50, -.03), (.86, .15)], .88),
    "t": ([(0, .1), (.22, .90), (.33, 1.72), (.27, .90), (.27, .25), (.42, .0), (.66, .15)], .68),
    "m": ([(0, .1), (.14, .78), (.21, 1.02), (.23, .5), (.22, .0), (.32, .62), (.50, 1.02), (.62, .72), (.60, .0), (.71, .62), (.90, 1.02), (1.03, .72), (1.02, .2), (1.15, .0), (1.38, .15)], 1.40),
    "a": ([(0, .1), (.30, .50), (.74, .92), (.45, 1.04), (.17, .55), (.30, .04), (.60, .28), (.79, .98), (.76, .3), (.90, .0), (1.12, .15)], 1.14),
    "k": ([(0, .1), (.32, 1.0), (.50, 1.92), (.36, 2.22), (.22, 1.75), (.17, .7), (.16, .0), (.28, .55), (.58, 1.02), (.68, .80), (.34, .52), (.58, .14), (.78, .0), (1.0, .15)], 1.02),
    "w": ([(0, .1), (.18, .72), (.24, 1.02), (.26, .30), (.42, .02), (.62, .40), (.66, .98), (.69, .30), (.86, .02), (1.06, .5), (1.08, 1.04), (1.20, .86), (1.38, .92)], 1.32),
    "c": ([(0, .1), (.14, .55), (.36, 1.0), (.64, .84), (.40, 1.03), (.19, .62), (.22, .2), (.44, .0), (.78, .15)], .80),
    "M": ([(-.25, .42), (-.12, .02), (.14, .30), (.38, 1.45), (.56, 2.28), (.66, 1.55), (.70, .5), (.72, .06), (.92, .85), (1.24, 1.85), (1.44, 2.28), (1.47, 1.55), (1.46, .5), (1.62, .0), (1.92, .15)], 1.94),
    "C": ([(1.05, 1.52), (1.18, 1.95), (.92, 2.30), (.42, 1.98), (.08, 1.10), (.20, .30), (.66, -.03), (1.12, .22), (1.34, .55)], 1.22),
    "W": ([(-.18, 1.80), (.02, 2.20), (.16, 1.70), (.28, .5), (.42, .02), (.66, .85), (.90, 1.92), (.96, 1.55), (1.06, .5), (1.20, .02), (1.44, .9), (1.66, 1.9), (1.86, 2.25), (2.0, 2.05)], 1.98),
}
HIGH, LIFT = "w", "CW"                                          # join at the top; pen is lifted after these
EXTRA = {"i": [[(.36, 1.46), (.40, 1.53), (.36, 1.58)]], "t": [[(.02, 1.18), (.32, 1.25), (.62, 1.33)]]}


def smooth(P, n=10):
    """Catmull-Rom through the points, n steps per piece."""
    P = np.asarray(P, float)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    t = (np.arange(n) / n)[:, None]
    out = [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(Q, Q[1:], Q[2:], Q[3:])]
    return np.vstack(out + [P[-1:]])


def strokes(text, n=10, slant=0.18, space=0.95, wide=1.0):
    """wide: letters drawn wider, so that e, a and s stay open when dust lies on the line."""
    x, runs, extra, cur, high = 0.0, [], [], [], False
    for ch in text:
        if ch == " ":
            if cur:
                runs.append(cur)
            cur, x, high = [], x + space, False
            continue
        p, w = L[ch]
        q = [(a + x, b) for a, b in p]
        cur += q[1:] if cur else q                               # the last point of one letter and the first of the next are the same join
        extra += [[(a + x, b) for a, b in e] for e in EXTRA.get(ch, [])]
        x += w
        high = ch in HIGH
        if ch in LIFT:
            runs.append(cur)
            cur = []
    if cur:
        runs.append(cur)
    out = []
    for r in runs + extra:
        s = smooth([(a * wide, b) for a, b in r], n)
        s[:, 0] += slant * s[:, 1]
        out.append(s)
    return out, x * wide


if __name__ == "__main__":
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (1500, 520), "#101828")
    d = ImageDraw.Draw(im)
    for j, t in enumerate(("Merry Christmas", "Whiskerwick")):
        for s in strokes(t)[0]:
            d.line([(60 + a * 90, 210 + j * 240 - b * 70) for a, b in s], fill="#FFD98A", width=9, joint="curve")
    im.save("build/07/script.png")
