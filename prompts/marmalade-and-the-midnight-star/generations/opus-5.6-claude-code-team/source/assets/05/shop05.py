"""Shopfronts of Main Street, called by house05.House.build() for buildings of kind "shop". The wall of the ground floor stands L.RECESS behind the facade; what fills
the recess decides the look: a deep bay window beside the door, two bays with the door in the middle (wide shops), or an arcade on posts (the clockmaker, where the
chestnut seller of SH010 stands)."""
import math

import numpy as np

import layout05 as L
from kit05 import A, rot
from parts05 import EMBLEM
import goods05

SNOW = ("snow", None)
ARCADE = ("clocks",)
NAMES = dict(teahouse="TEA", boots="BOOTS", postoffice="POST", books="BOOKS", toys="TOYS", sweets="SWEETS", music="MUSIC", lanterns="LANTERNS", inn="INN", fish="FISH", clocks="CLOCKS")      # these have a name board, the others an awning
BOARD = dict(red="#A0183C", green="#0C5644", blue="#1B3C8C", ochre="#7A2A5C", teal="#0A5A66", berry="#8E1658", cream="#1B3C8C", violet="#45248C", mint="#0C6058", coral="#8A1C44", white="#1B3C8C", powder="#1B3C8C")                      # dark, for gilded letters
MICE = dict(teahouse="#E8263E", cheese="#FFB62E", books="#149562", sweets="#2F78E4", candles="#14A2AC", pies="#E8263E", wreaths="#D62A72", hats="#FFB62E")                                # a door for mice in the corner post
SIGN2 = "#FFF3DE"
SIGN_COLOUR = dict(teahouse="#14A2AC", boots="#E8263E", postoffice="#E8263E", cheese="#FFC93C", books="#D62A72", wool="#FF6FA0", clocks="#FFC03A", toys="#2F78E4", sweets="#FF4F8A", sleighs="#E8263E",
                   candles="#FFF3DE", fish="#4FB0F8", hats="#8654EA", music="#5B34C8", pies="#FFB62E", lanterns="#FFC03A", skates="#2F78E4", wreaths="#149562", inn="#FFC03A")


def front(h):
    """h: the House. Local axes: street towards -Y."""
    b, r, s = h.b, h.rng, h.s
    z1, hx, yw = h.levels[0][1], h.levels[0][2], h.levels[0][3]                 # top of the ground floor, half width, wall of the recess
    yf = yw - L.RECESS                                                           # the line |x| = 4.9 of the street
    lit = L.lit_at(s["x"], s["y"], r.uniform(-0.004, 0.004))
    warm = "#FFB45A"
    b.block((0, yf + 0.55, -0.02), (2 * hx - 0.02, 1.30, 0.10), h.stone, 0.03)          # threshold slab, 3 cm above the pavement
    # corner posts and the great lintel that carries the upper floors
    for x in (-hx + 0.13, hx - 0.13):
        b.block((x, yf + 0.14, z1 / 2 - 0.1), (0.26, 0.26, z1), h.paint, 0.03)
        b.block((x, yf + L.RECESS / 2 + 0.1, z1 / 2 - 0.1), (0.16, L.RECESS, z1), h.wall, 0.01)       # side walls of the recess
        if h.q:                                                                  # painted on them: a border, and hearts and stars in the colour of the trim
            with b.frame((x, yf + 0.008, 0), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
                lo, hi = 0.62, z1 - 0.82
                b.border([(-0.070, lo), (0.070, lo), (0.070, hi), (-0.070, hi)], 0.013, 0.006, h.trim, bevel=0.002)
                for i, y in enumerate(np.linspace(lo + 0.13, hi - 0.13, 5)):
                    with b.at((0, y, 0)):
                        goods05.ornament(b, ("tulip", "heart", "star")[i % 3], 0.045, h.trim, 0.005)
    b.block((0, yf + 0.14, z1 - 0.17), (2 * hx, 0.30, 0.34), h.timber, 0.03)
    b.block((0, yf + 0.04, z1 - 0.52), (2 * hx - 0.5, 0.14, 0.34), h.paint if s["shop"] not in NAMES else ("paint", BOARD[s["paint"]]), 0.02)      # name board
    w = 2 * hx - 0.52
    bays, door, deep, have = [], 0.0, L.RECESS - 0.06, len(b.placed)
    if s["shop"] in ARCADE:
        door = -w / 2 + 0.75
        for x in (-w * 0.02, w * 0.31):
            h.window("F", x, 1.45, 1.15, 1.45, 0.25, bars=(1, 2))                    # (their draws stay; the clockmaker has a real shop window now)
        for p in b.placed[have:]:
            p[-1]["gone"] = True
        bays, deep = [(w * 0.145, w * 0.59)], 0.47                                # (the chestnut seller stands right in front of it)
        b.block((-w * 0.17, yf + 0.14, z1 / 2 - 0.1), (0.22, 0.22, z1), h.paint, 0.03)
    elif w > 6.1:
        bw = (w - 1.75) / 2
        bays = [(-w / 2 + bw / 2, bw), (w / 2 - bw / 2, bw)]
    else:
        side = 1 if h.seed % 2 else -1
        bw = w - 1.55
        bays, door = [(side * (w / 2 - bw / 2), bw)], -side * (w / 2 - 0.72)
    h.door("F", door, 1.02, 2.10, 0.0)
    for x, bw in bays:
        top = 1.62 if z1 > 2.95 else 1.55
        with h.on("F", x, 0.03):
            b.inst(("bay", round(bw, 1), top, deep, s["paper"]), (0, 0, 0), None, (bw / round(bw, 1), 1, 1), tint=h.paint[1], tint2=h.trim[1], glow="#FFD09A", lit_at=lit)
            b.inst(("festoon", round(bw, 1), top, deep, h.seed % 6), (0, 0, 0), None, (bw / round(bw, 1), 1, 1), glow=L.GLOWS["white" if h.seed % 2 else "gold"], lit_at=lit)
            goods05.display(b, h.q, s["shop"], bw, deep, seed=h.seed + int(x * 10), lit=lit)
        cloth = s["design"] != "cross" or r.random() < 0.6
        if cloth and s["shop"] not in NAMES:
            with b.frame((x, yf - 0.03, z1 - 0.28), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
                b.inst(("awning", round(bw + 0.3, 1)), tint=h.paint[1], tint2=SIGN2)
    if s["shop"] in NAMES:
        with b.frame((0 if len(bays) != 1 or s["shop"] in ARCADE else bays[0][0], yf - 0.030, z1 - 0.50), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
            b.inst(("word", NAMES[s["shop"]], 0.215))
    if s["shop"] in MICE:
        side_ = 1 if door > 0 else -1
        with b.frame((side_ * (hx - 0.13), yf + 0.008, 0.032), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
            b.inst(("mousedoor", h.seed % 2), tint=MICE[s["shop"]], tint2=SIGN2, glow="#FFB45A", lit_at=lit)
        h.mice = b.world([(side_ * (hx - 0.13), yf, 0.0)])[0]
    # hanging sign on an iron arm, on the corner away from the door
    sx = (1 if door <= 0 else -1) * (hx - 0.35)
    zs = z1 + 0.62
    yu = h.levels[1][3] if len(h.levels) > 1 else yf
    with b.frame((sx, yu, zs), (1, 0, 0), (0, 0, 1), (0, -1, 0)):
        b.inst(("bracket",))
        b.inst(("sign", s["emblem"]), (0, -0.02, 0.60), glow=(0.42, 0.33, 0.20), lit_at=lit)
    h.sign_at = b.world([(sx, yu - 0.60, zs - 0.6)])[0]


assert set(L.EMBLEMS) <= set(EMBLEM), set(L.EMBLEMS) - set(EMBLEM)
