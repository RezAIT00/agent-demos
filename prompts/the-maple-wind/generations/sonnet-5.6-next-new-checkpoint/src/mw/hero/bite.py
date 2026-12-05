"""The hawk feather held crosswise in the teeth.  One routine for every shot that
shows it, so that the grip stays the same from the catch to the far branch."""
import math

import numpy as np

from ..cel import Cel
from ..comp import rim
from ..core import catmull, hexc, over
from ..leaves import hawk_feather

# where along the feather (0 root .. 1 tip) the teeth close on the bare quill
GRIP = 0.11


def centre_of(mouth, U, angle, length):
    """Middle of the feather when it is held at `mouth`."""
    grip = np.asarray(mouth, np.float64) + (0.0, U * 0.025)
    return grip + np.array((math.cos(angle), math.sin(angle))) * length * (0.5 - GRIP)


def feather_cel(centre, length, angle, turn=0.0, bend=0.13, lw=None, tone=None, rim_col="#fff2c0"):
    lw = lw or max(1.1, min(3.6, length / 150.0))
    fc = Cel(centre[0] - length * 0.75, centre[1] - length * 0.75, length * 1.5, length * 1.5, ss=2)
    hawk_feather(fc, centre[0], centre[1], length, angle, turn=turn, bend=bend, lw=lw, tone=tone)
    fr = fc.rgba()
    if rim_col:
        rim(fr, (0.7, -0.7), hexc(rim_col), width=max(1.5, length / 75.0), strength=0.8, soft=0.7)
    return fr, fc.x0, fc.y0


def mouth_dark(rgb, mouth, U, line="#38221f"):
    """The little open mouth behind the quill."""
    m = np.asarray(mouth, np.float64)
    c = Cel(m[0] - U * 0.3, m[1] - U * 0.2, U * 0.6, U * 0.4, ss=3)
    pts = catmull(np.array([m + (-U * 0.105, -U * 0.02), m + (-U * 0.04, -U * 0.035), m + (0, -U * 0.045),
                            m + (U * 0.045, -U * 0.036), m + (U * 0.11, -U * 0.03), m + (U * 0.07, U * 0.055),
                            m + (0, U * 0.085), m + (-U * 0.065, U * 0.05)]), True, 8)
    c.fill(pts, hexc("#7c2e34"))
    c.fill(catmull(np.array([m + (-U * 0.05, U * 0.055), m + (0, U * 0.035), m + (U * 0.052, U * 0.056),
                             m + (0, U * 0.082)]), True, 8), hexc("#e0787c"))
    c.ink(pts, max(1.0, U * 0.014), hexc(line), closed=True)
    over(rgb, c.rgba(), c.x0, c.y0)


def teeth(rgb, mouth, U, line="#38221f"):
    """Two small front teeth closed over the quill, and the lip above them."""
    m = np.asarray(mouth, np.float64)
    ink = hexc(line)
    c = Cel(m[0] - U * 0.3, m[1] - U * 0.25, U * 0.6, U * 0.5, ss=3)
    for s in (-1, 1):
        tx = m[0] + s * U * 0.032
        ty = m[1] - U * 0.04
        t = np.array([(tx - U * 0.029, ty), (tx + U * 0.029, ty), (tx + U * 0.024, ty + U * 0.072),
                      (tx + U * 0.012, ty + U * 0.088), (tx - U * 0.012, ty + U * 0.088),
                      (tx - U * 0.024, ty + U * 0.072)])
        c.fill(t, hexc("#fffaf0"))
        c.ink(t, max(0.9, U * 0.0105), ink, closed=True)
    lip = catmull(np.array([m + (-U * 0.13, -U * 0.06), m + (-U * 0.058, -U * 0.016), m + (0, -U * 0.052),
                            m + (U * 0.058, -U * 0.022), m + (U * 0.13, -U * 0.08)]), False, 10)
    c.stroke_var(lip, np.interp(np.linspace(0, 1, len(lip)), [0, 0.25, 0.75, 1], [0.6, 1, 1, 0.5]) * max(1.4, U * 0.02),
                 ink)
    over(rgb, c.rgba(), c.x0, c.y0)


def from_behind(rgb, centre, U, V, persp=11.0, length=None, lw=1.2, shade=None):
    """Seen from behind, only the two ends of the feather show past the cheeks.
    Call before drawing the animal."""
    mo = np.array((0.0, -0.05, 2.05)) @ V.T
    s = persp / (persp - mo[2])
    mouth = np.array((centre[0] + mo[0] * U * s, centre[1] - mo[1] * U * s))
    across = np.array((1.0, 0.0, 0.0)) @ V.T
    ang = math.atan2(-across[1], across[0])
    if math.cos(ang) < 0:
        ang += math.pi
    length = length or U * 2.9
    mid = mouth + np.array((math.cos(ang), math.sin(ang))) * length * 0.06
    fr, x0, y0 = feather_cel(mid, length, ang, bend=0.10, lw=lw)
    if shade is not None:
        fr = shade(fr)
    over(rgb, fr, x0, y0)
    return rgb


def held(rgb, mouth, U, angle=-0.21, length=None, turn=0.0, bend=0.13, tone=None, rim_col="#fff2c0", detail=None,
         line="#38221f", shade=None):
    """Draw the held feather over a finished squirrel.  `mouth` is the rig's
    mouth anchor.  Teeth and mouth are only drawn when the head is large enough
    for them to read.  shade(rgba) may recolour the feather for the light."""
    length = length or U * 2.2
    detail = U >= 110 if detail is None else detail
    if detail:
        mouth_dark(rgb, mouth, U, line)
    fr, x0, y0 = feather_cel(centre_of(mouth, U, angle, length), length, angle, turn, bend, tone=tone, rim_col=rim_col)
    if shade is not None:
        fr = shade(fr)
    over(rgb, fr, x0, y0)
    if detail:
        teeth(rgb, mouth, U, line)
    return rgb
