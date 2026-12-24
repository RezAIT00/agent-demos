"""Letters cut by hand: strokes with flared ends, a little crooked. Axes: x right, y up, z out of the board; the word is centred on (0, 0). Height 1 in the table, h metres in the end."""
import math

import numpy as np

from kit05 import A, rot


def _arc(cx, cy, rx, ry, a0, a1, n=12):
    t = np.radians(np.linspace(a0, a1, n))
    return [(cx + rx * math.cos(q), cy + ry * math.sin(q)) for q in t]


_STEM = [(0, 0), (0, 1)]
_BOWL = [(0, 1)] + _arc(0.27, 0.74, 0.30, 0.26, 90, -90, 9) + [(0, 0.48)]
ABC = {
    "A": (0.76, [[(0, 0), (0.38, 1)], [(0.38, 1), (0.76, 0)], [(0.15, 0.33), (0.61, 0.33)]]),
    "B": (0.60, [_STEM, _BOWL, [(0, 0.52)] + _arc(0.28, 0.26, 0.33, 0.26, 90, -90, 9) + [(0, 0)]]),
    "C": (0.72, [_arc(0.40, 0.5, 0.40, 0.50, 48, 312, 16)]),
    "D": (0.70, [_STEM, [(0, 1)] + _arc(0.25, 0.5, 0.45, 0.5, 90, -90, 12) + [(0, 0)]]),
    "E": (0.54, [_STEM, [(0, 0.97), (0.54, 0.97)], [(0, 0.52), (0.44, 0.52)], [(0, 0.03), (0.56, 0.03)]]),
    "F": (0.52, [_STEM, [(0, 0.97), (0.54, 0.97)], [(0, 0.52), (0.42, 0.52)]]),
    "G": (0.76, [_arc(0.40, 0.5, 0.40, 0.50, 48, 330, 16), [(0.74, 0.20), (0.74, 0.46), (0.46, 0.46)]]),
    "H": (0.66, [_STEM, [(0.66, 0), (0.66, 1)], [(0, 0.52), (0.66, 0.52)]]),
    "I": (0.0, [_STEM]),
    "K": (0.62, [_STEM, [(0.60, 1), (0.02, 0.42)], [(0.20, 0.60), (0.64, 0)]]),
    "L": (0.50, [_STEM, [(0, 0.03), (0.52, 0.03)]]),
    "M": (0.90, [[(0, 0), (0.07, 1)], [(0.07, 1), (0.45, 0.28)], [(0.45, 0.28), (0.83, 1)], [(0.83, 1), (0.90, 0)]]),
    "N": (0.66, [_STEM, [(0, 1), (0.66, 0)], [(0.66, 0), (0.66, 1)]]),
    "O": (0.80, [_arc(0.40, 0.5, 0.40, 0.50, 90, 450, 22)]),
    "P": (0.57, [_STEM, _BOWL]),
    "R": (0.60, [_STEM, _BOWL, [(0.24, 0.48), (0.62, 0)]]),
    "S": (0.56, [[(0.54, 0.82), (0.45, 0.94), (0.28, 1.0), (0.11, 0.94), (0.03, 0.78), (0.09, 0.62), (0.28, 0.52), (0.47, 0.41), (0.54, 0.24), (0.46, 0.07), (0.27, 0.0), (0.09, 0.05), (0.0, 0.19)]]),
    "T": (0.64, [[(0.32, 0), (0.32, 1)], [(0, 0.97), (0.64, 0.97)]]),
    "U": (0.64, [[(0, 1), (0, 0.32)] + _arc(0.32, 0.32, 0.32, 0.32, 190, 350, 9) + [(0.64, 0.32), (0.64, 1)]]),
    "W": (1.02, [[(0, 1), (0.25, 0)], [(0.25, 0), (0.51, 0.74)], [(0.51, 0.74), (0.77, 0)], [(0.77, 0), (1.02, 1)]]),
    "Z": (0.60, [[(0, 0.97), (0.60, 0.97)], [(0.58, 0.95), (0.02, 0.05)], [(0, 0.03), (0.62, 0.03)]]),
    "'": (0.10, [[(0.08, 1.0), (0.02, 0.72)]]),
    "X": (0.66, [[(0, 0), (0.66, 1)], [(0, 1), (0.66, 0)]]),
    "Y": (0.68, [[(0, 1), (0.34, 0.45)], [(0.68, 1), (0.34, 0.45)], [(0.34, 0.45), (0.34, 0)]]),
}


def _side(p):
    t = np.gradient(p, axis=0)
    t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9)
    return np.c_[t[:, 1], -t[:, 0], np.zeros(len(p))]


def word(b, text, h, mat, deep=0.03, fat=0.19, gap=0.34, width=None, bow=0.0, seed=4, **k):
    """width: squeeze or stretch to this many metres. bow: metres by which the middle stands higher than the ends."""
    r = np.random.default_rng(seed + len(text))
    ws = [ABC[c][0] if c != " " else 0.35 for c in text]
    total = sum(ws) + gap * (len(text) - 1)
    sx = h if width is None else (width - fat * h) / total
    x = -total / 2
    for c, w in zip(text, ws):
        if c != " ":
            m = (x + w / 2) * sx
            u = 2 * m / (total * sx)
            with b.at((m, bow * (1 - u * u) + r.uniform(-0.025, 0.025) * h, 0), rot(z=r.uniform(-2.5, 2.5) - math.degrees(4 * bow * u / (total * sx)))):
                for s in ABC[c][1]:
                    P = A(s)
                    if len(P) == 2:
                        P = np.stack([P[0] + (P[1] - P[0]) * t for t in (0, 0.3, 0.7, 1)])
                    P = np.c_[(P[:, 0] - w / 2) * sx, (P[:, 1] - 0.5) * h]
                    t = np.linspace(-1, 1, len(P))
                    f = fat * h * (0.86 + 0.30 * np.abs(t) ** 4)                                     # flared at both ends, as a chisel leaves them
                    b.bar(np.c_[P, np.full(len(P), deep / 2 + r.uniform(0, 0.0015))], _side(P), (0, 0, 1), f, deep, mat, min(0.25 * deep, 0.02 * h), **k)
        x += w + gap
