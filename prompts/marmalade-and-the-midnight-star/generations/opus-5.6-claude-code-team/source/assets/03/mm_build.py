"""Puts Marmalade's head together. Used by CHR_marmalade.py and by the head-shape comparison."""
import numpy as np

from core import rig_core

import mm_face as face
import mm_fur
import mm_geo as g
import mm_head
import mm_look as look
from mm_geo import A, lin, step

ID = "CHR_marmalade"
HEIGHT = 1.20
DESIGN = "chestnut"
CREAM = mm_head.CREAM


def proportions(design=None):
    """Changes to the "cat" preset of core/rig_core.py. Eyes and ears come from the design of the head; head_w and head_d only serve to put the eye bones where the eyeballs are."""
    d, h, hh = mm_head.design_of(design or DESIGN), HEIGHT, .42 * HEIGHT
    (ex, ey, ez), er, e = d["E"], d["er"], d["ear"]
    k = max(.05, 1 - (ex / (.245 * h)) ** 2 - (ez / (hh / 2)) ** 2) ** .5
    return {"species": "cat", "head_d": (er * .45 - ey) / k / h, "eye_x": ex / h, "eye_r": er / h, "eye_h": (ez + hh / 2) / hh, "ear": e["len"] / h, "ear_x": e["x"] / h, "ear_spread": e["spread"],
            "hand": .140, "foot": .178, "torso_w": .146, "torso_d": .128, "arm": .300, "hat": .24}


def new_layout(design=None):
    return rig_core.layout(HEIGHT, proportions(design))


def head_kit(L, design="chestnut", m=2, prefix=ID, shapes=True, ears=True):
    HC = A(L["head_centre"])
    H = mm_head.Head(design, m, A(L["jaw"][0]) - HC)
    assert np.linalg.norm(A(L["eye.L"][0]) - HC - H.E) < .002, (A(L["eye.L"][0]) - HC, H.E)
    S = H.shapes() if shapes else {}
    R = face.Riders(H, S)
    k = g.Kit(prefix)
    P = lambda n: f"{n}"
    fur = mat(k, look.painted(f"{prefix}_fur", face.FUR, sss=.08))
    brow = mat(k, look.painted(f"{prefix}_brow", "#8E3F14"))
    rim = mat(k, look.plain(f"{prefix}_lidrim", "#4A231B", rough=.35))
    mouth = mat(k, look.plain(f"{prefix}_mouth", "#6A1C26", rough=.45))
    pink = mat(k, look.painted(f"{prefix}_earin", "#EE9A88", sss=.65))
    nose = mat(k, look.plain(f"{prefix}_nose", "#E27D83", rough=.28, coat=.5))
    teeth = mat(k, look.enamel(f"{prefix}_teeth"))
    tongue = mat(k, look.plain(f"{prefix}_tongue", "#EC7C86", rough=.35, coat=.3))
    whisk = mat(k, look.plain(f"{prefix}_whisker", "#FFF6E6", rough=.4))
    glint = mat(k, look.plain(f"{prefix}_catchlight", "#FFFFFF", emit=2.2))
    # ---- skin
    er, mr = np.full(len(H.P), -1), np.full(len(H.P), -1)
    for s in "LR":
        for j, r in enumerate(H.rings[s]):
            er[r] = np.maximum(er[r], j)
    for j, r in enumerate(H.rings["M"]):
        mr[r] = np.maximum(mr[r], j)
    fi = [fur] * len(H.F)
    for i, f in enumerate(H.F):
        f = list(f)
        if er[f].min() >= H.Ke:
            fi[i] = rim
        elif mr[f].min() >= H.Km:
            fi[i] = mouth
    tint, cream = face.head_tint(H, H.P)
    tint = face.edge_tint(H, tint)
    w = np.round(H.jaw_weight(), 3)
    W = [{"head": 1.0} if x < .002 else {"jaw": 1.0} if x > .998 else {"head": float(1 - x), "jaw": float(x)} for x in w]
    k.add("skin", H.P, H.F, lambda c, n: np.array(fi), W, S, tint=tint, masks={"cream": cream})
    # ---- riders
    nose_c = face.nose(k, H, R, nose, m)
    for name, v in zip((mm_fur.LEN, mm_fur.RIM), mm_fur.head_len(H, k.V[-1])):
        k.mask(name, 0, v)
    face.brows(k, H, brow, m, lin("#8E3F14"))
    face.lash(k, H, S, mat(k, look.velvet(f"{prefix}_lash", "#26110C")), m)
    face.tears(k, H, S, mat(k, look.water(f"{prefix}_water")), m)
    face.whiskers(k, H, R, whisk)
    face.mouth_parts(k, H, teeth, tongue, m)
    if ears:
        for s in "LR":
            face.ear(k, L, HC, s, fur, pink, m, nick=s == "R", half0=H.d["ear"]["half"], cup0=H.d["ear"]["cup"])
    k.H, k.R, k.nose_c, k.shapes = H, R, nose_c, S
    k.HC = HC
    return k


def eyes_kit(L, m=2, prefix=ID, design=None):
    k = g.Kit(prefix)
    d = mm_head.design_of(design or DESIGN)
    HC = A(L["head_centre"])
    mats = [mat(k, x) for x in (look.eye_paint(f"{prefix}_eyewhite", "#F6F1E8", .01, .3), look.eye_paint(f"{prefix}_iris", "#2BB060", .012, .4), look.plain(f"{prefix}_pupil", "#070505", rough=.3),
                                look.cornea(f"{prefix}_cornea"), look.catchlight(f"{prefix}_catchlight"))]
    for s in "LR":
        face.eye(k, A(L[f"eye.{s}"][0]) - HC, L["eye_radius"], s, mats, m, d["iris"], d["pupil"])
    k.HC = HC
    return k


def mat(k, m):
    if m not in k.mats:
        k.mats.append(m)
    return k.mats.index(m)


def lift(k, d):
    """Move a kit from head coordinates to the rig's."""
    k.V = [v + d for v in k.V]
    return k
