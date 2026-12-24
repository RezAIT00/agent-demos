"""10. Lids of everybody except Marmalade, plain numpy (rule of 00, 22 Dec).
Joy: the LOWER lid comes up, the upper one stays open, the brows go up; or both eyes are quite shut. A lid that hangs over a smile is smug. Sorrow: inner ends of the brows up, eyes large. Half lids are for sleepy and cross faces.
What was wrong: the lids did not go up with the gaze; `squint` in happy faces; and `smile`, `grin`, `cheek_puff` add up: together they squeezed the eye from below and pulled its inner corner down, which looks sly.
And the line of the upper lid fell towards the nose (00, 21:48): in joy it is a round arch now, the inner end as high as the outer one. What lifts it is a little NEGATIVE brow_down: that shape turns the lid and the brow at their inner ends, 30 degrees there and 3 outside.
rule(aid, tracks, up) gets the face as the mood says and returns the shapes that change. Used by Folk._write_face in lib/ensemble.py, which lets brow_down go below zero."""
from functools import lru_cache

import numpy as np

# 04's upper lids in degrees above the middle of the eye: (inner corner, middle, outer corner). assets/04: critter.py LIDS, CRD.py SOFT, WHO and CANDY. Every shape pulls the lid to ITS angle, whatever the animal's own open eye is. The iris ends at 52
MAIN = dict(wide=(55, 63, 51), smile=(34, 43, 31), grin=(29, 41, 30), cheek_puff=(32, 42, 32), brow_up=(46, 54, 43), brow_sad=(44, 40, 12), brow_down=(10, 28, 34), nose_scrunch=(22, 32, 28), squint=(18, 24, 18))
CROWD = dict(MAIN, wide=(53, 58, 46), smile=(37, 43, 29), grin=(33, 41, 28), brow_up=(46, 52, 39), brow_sad=(43, 39, 12))
OPEN = {"CHR_hazel": (44, 52, 36), "CHR_penguin_A": (40, 45, 34), "CHR_penguin_B": (43, 46, 28), "CHR_penguin_C": (53, 60, 47), "CHR_bramble": (44, 55, 42), "CHR_fergus": (34, 41, 32), "CHR_hoot": (30, 45, 43), "CHR_pip": (46, 54, 41), "CHR_juniper": (46, 54, 40),
        "CRD_01": (43, 45, 29), "CRD_04": (41, 45, 32), "CRD_05": (42, 44, 28), "CRD_06": (43, 48, 36), "CRD_08": (47, 52, 42), "CRD_10": (42, 46, 34), "CRD_12": (43, 44, 28), "CRD_14": (45, 50, 34), "CRD_15": (43, 47, 34), "CRD_16": (45, 50, 37),
        "CRD_17": (41, 44, 30), "CRD_18": (43, 44, 29), "CRD_23": (45, 52, 40), "CRD_24": (44, 46, 30)}                                     # everybody else (41, 46, 34)
YAW = {"CHR_hazel": 12, "CHR_penguin_A": 10, "CHR_penguin_B": 10, "CHR_penguin_C": 10, "CHR_bramble": 6, "CHR_fergus": 14, "CHR_hoot": 8, "CHR_juniper": 26}      # how far the lids are turned outwards, everybody else 9
ONE = ("grin", "cheek_puff", "nose_scrunch")                                         # shapes without sides
NAMES = [f"{k}.{s}" for k in ("blink", "wide", "squint", "brow_up", "brow_down", "brow_sad", "smile") for s in "LR"] + list(ONE)
LEVEL, LIFT, TOP = 0.03, 0.50, 54                                                           # in joy the inner end of the lid line stands so much higher than the outer end (in eye radii), with at most so much negative brow_down

ramp = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)


def ends(e, yaw):
    """Height of the lid line above the inner and the outer edge of the iris, seen from the front, for one row (inner, middle, outer) of 04's angles."""
    az = np.radians(np.linspace(-90, 90, 61))
    t = np.clip(np.degrees(az) / 70, -1.25, 1.25)
    el = np.radians(e[1] + 0.5 * (e[2] - e[0]) * t + (0.5 * (e[0] + e[2]) - e[1]) * t * t)
    y = np.radians(yaw)
    x = np.sin(az) * np.cos(y) + np.cos(az) * np.cos(el) * np.sin(y)
    return np.interp((-0.62, 0.62), 1.12 * x, 1.12 * np.cos(az) * np.sin(el))


@lru_cache(None)
def slopes(rows, yaw):
    """{shape: how much the inner end stands above the outer one}. The shapes add up, so these numbers do too."""
    return {k: float(np.subtract(*ends(e, yaw))) for k, e in rows}


def rule(aid, t, up, built=None):
    """t: {name: array} for NAMES. up: degrees the eyes look up in the head. built: angles written on the rig by 04, {"open": .., "smile": ..}, middle or (inner, middle, outer).
    -> ({name: new array}, how far the lid stands above the middle of the iris per side, where the rule is at work per side)"""
    row = lambda v, d: (tuple(v) + (d[2],))[:3] if np.ndim(v) else tuple(q + v - d[1] for q in d)
    T = dict(MAIN if aid.startswith("CHR_") else CROWD)
    aid = aid[:6] if aid.startswith("CRD_") else aid                                  # copies are called CRD_16s7k
    o = OPEN.get(aid, (41, 46, 34))
    if built:
        o = row(built.get("open", o), o)
        T.update({k: row(built[k], T[k]) for k in T if k in built})
    S = slopes(tuple(sorted({**T, "open": tuple(o)}.items())), YAW.get(aid, 9))
    t = dict(t)
    up = np.clip(up, 0, 32)
    calm = 1 - ramp(np.maximum(np.maximum(t["brow_down.L"], t["brow_down.R"]), t["nose_scrunch"]), 0.10, 0.45)
    smile = np.maximum(t["smile.L"], t["smile.R"])
    glad = ramp(np.maximum(smile, t["grin"]), 0.12, 0.42) * calm
    seen = glad * (1 - np.maximum(t["blink.L"], t["blink.R"]))                       # quite shut eyes may smile as broadly as they like
    out = {}
    for s in "LR":                                                                    # the inner ends of the brows a little up: warm, and the lids lose their slant
        t[f"brow_sad.{s}"] = out[f"brow_sad.{s}"] = np.maximum(t[f"brow_sad.{s}"], 0.30 * seen)
    # not more than 23 degrees of lower lid from all three together, and the inner corner of the upper lid stays above 40 (the lift below gives about 10 of it back)
    below = 17 * smile + 22 * t["grin"] + 7 * t["cheek_puff"]
    brow = np.maximum(t["brow_up.L"], t["brow_up.R"])
    pull = (o[0] - T["smile"][0]) * smile + sum((o[0] - T[k][0]) * t[k] for k in ("grin", "cheek_puff")) + max(o[0] - T["brow_up"][0], 0) * brow
    room = T["wide"][0] + max(T["brow_up"][0] - o[0], 0) * brow - (40 + 0.4 * up) + 0.35 * (o[0] - T["brow_down"][0])
    k = np.minimum(np.minimum(1, 23 / np.maximum(below, 1e-6)), np.clip(room / np.maximum(pull, 1e-6), 0.40, 1))
    k = 1 + (k - 1) * seen
    for n in ("smile.L", "smile.R", "grin", "cheek_puff") + (("brow_up.L", "brow_up.R") if T["brow_up"][0] < o[0] else ()):
        t[n] = out[n] = t[n] * k
    high, where = {}, {}
    for s in "LR":
        g = lambda q: t[q if q in ONE else f"{q}.{s}"]
        whole = np.maximum(glad, ramp(g("brow_sad"), 0.35, 0.65) * calm)              # joy or sorrow: both want the whole eye
        sq = g("squint") * (1 - whole)
        gain = max(T["wide"][1] - o[1], 1.0)

        def open_up():
            lid = o[1] + sum((T[q][1] - o[1]) * g(q) for q in T if q not in ("wide", "squint"))
            want = whole * np.maximum(g("wide"), (53 + 0.8 * up - lid) / gain) + (1 - whole) * (g("wide") + 0.7 * up / gain)      # the lid just touches the iris. Else it only goes along with the gaze
            most = np.maximum(g("wide"), (56 + up - lid) / gain)                      # and never so far that everybody stares
            w = np.clip(np.minimum(want, most), 0, 1)
            w = w + seen * (np.clip(np.minimum(w, (TOP + 0.8 * up - lid) / gain), 0, 1) - w)      # joy has a ceiling: no white above the iris, or delighted turns into startled
            return lid, w, sq + seen * np.clip((lid + gain * w - TOP - 0.8 * up) / (o[1] - T["squint"][1]), 0, 0.4)      # brow_up and the lift can carry the lid past it all by themselves: a little squint takes it back
        sad = (whole - glad).clip(0, 1) * (1 - g("blink"))
        was, bs = g("brow_down") * (1 - np.maximum(seen, sad)), g("brow_sad")
        t[f"brow_down.{s}"] = was
        aim = 53 - 6 * sad                                                            # sorrow is softer: its lid may lie on the iris a little
        for _ in range(4):                                                            # lifting the inner end also lifts the middle, so the lid needs less `wide`, which changes the slope a little
            lid, w, sq_ = open_up()
            low = (aim + 0.8 * up - lid - gain * w) / (o[1] - T["brow_down"][1]) - (t[f"brow_down.{s}"] - was)      # `wide` alone does not reach the edge of the iris: the lift does the rest
            low = np.where(w > 0.99, low, 0)
            slope = S["open"] + sum((S[q] - S["open"]) * (w if q == "wide" else sq_ if q == "squint" else g(q)) for q in T if q != "brow_down")
            lift = np.clip(np.maximum((LEVEL - slope) / (S["open"] - S["brow_down"]), low), 0, LIFT) * seen + np.clip(low, 0, LIFT) * sad
            t[f"brow_down.{s}"] = out[f"brow_down.{s}"] = was - lift
            t[f"brow_sad.{s}"] = out[f"brow_sad.{s}"] = bs * (1 - 0.5 * lift * sad)      # the lift raises the inner end of the brow as well; brow_sad alone pulls the lid over eyes that look up
        lid, w, sq = open_up()
        out[f"wide.{s}"], out[f"squint.{s}"] = w, sq
        high[s], where[s] = lid + gain * w - (o[1] - T["squint"][1]) * sq - up, whole * (1 - g("blink"))
    return out, high, where
