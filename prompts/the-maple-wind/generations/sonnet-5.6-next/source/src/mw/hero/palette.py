"""Colour models for the flying squirrel, one per lighting set-up."""
from ..core import hexc, mix


class Pal:
    def __init__(self, **kw):
        base = dict(
            fur="#9a8576", fur_sh="#6c5964", fur_hi="#b9a595", fur_dk="#7a665f",
            belly="#faf5ea", belly_sh="#c9bfd0", belly_hi="#fffdf6",
            memb="#a8928a", memb_sh="#74606c", memb_under="#f1e6da", memb_under_sh="#c3b0bc",
            ear_in="#d49c92", ear_in_sh="#a56c70",
            nose="#e0858a", nose_sh="#b45c68",
            paw="#ecbcaa", paw_sh="#c08a8c",
            eye="#170c11", eye_low="#4c2a2e", eye_rim="#3a2428",
            glint="#ffffff", reflect="#8fa4d8",
            line="#38221f", whisker="#4a3430", whisker_hi="#f6efe4",
            mouth="#7a2c34", tongue="#e07a80", tooth="#fffaf0",
        )
        base.update(kw)
        for k, v in base.items():
            setattr(self, k, tuple(float(x) for x in (hexc(v) if isinstance(v, str) else v)))

    def tinted(self, mul=(1, 1, 1), add=(0, 0, 0), keep=("glint",)):
        kw = {}
        for k, v in self.__dict__.items():
            if k in keep:
                kw[k] = v
                continue
            kw[k] = tuple(min(1.0, max(0.0, v[i] * mul[i] + add[i])) for i in range(3))
        return Pal(**kw)

    def blend(self, other, t):
        kw = {k: tuple(float(x) for x in mix(v, getattr(other, k), t)) for k, v in self.__dict__.items()}
        return Pal(**kw)


DAY = Pal()

SUNRISE = Pal(
    fur="#b0866c", fur_sh="#6f4f66", fur_hi="#e0ac80", fur_dk="#8c6558",
    belly="#fff0da", belly_sh="#c9a6b4", belly_hi="#fffaee",
    memb="#bc9078", memb_sh="#78566a", memb_under="#ffe4c8", memb_under_sh="#cc9c9c",
    ear_in="#e89c84", paw="#f8bc9c", paw_sh="#b87880", nose="#ec8480",
    reflect="#ffc489", eye_low="#5c2e28",
)

DAWN = Pal(
    fur="#7d7387", fur_sh="#524a68", fur_hi="#9b92ab", fur_dk="#62586e",
    belly="#dcdcee", belly_sh="#9c98bc", belly_hi="#eeeefa",
    memb="#887c90", memb_sh="#585070", memb_under="#cdc8de", memb_under_sh="#938cb0",
    ear_in="#ab8098", ear_in_sh="#7c5878", nose="#bc7490", nose_sh="#8a5070",
    paw="#c2a0b4", paw_sh="#907290", eye="#0f0a16", eye_low="#32243e", eye_rim="#2a1e34",
    glint="#f4f6ff", reflect="#e8b4c4", line="#2a1e30", whisker="#2e2238", whisker_hi="#e4e4f6",
)

HOLLOW = Pal(
    fur="#8b7166", fur_sh="#52404a", fur_hi="#a89086", fur_dk="#6c554f",
    belly="#e6dacd", belly_sh="#9e8e9c", belly_hi="#f2ebe0",
    memb="#977c70", memb_sh="#5a4650", memb_under="#dccbbd", memb_under_sh="#a08a92",
    ear_in="#bc8078", ear_in_sh="#8a545c", nose="#cc7478", nose_sh="#9a4c58",
    paw="#d49c8e", paw_sh="#9a6a72", eye_low="#432428", line="#2b1816",
    whisker="#33201c", whisker_hi="#efe4d8", reflect="#a8bcea",
)

SKY_GLIDE = Pal(  # clear brilliant morning
    fur="#a2897a", fur_sh="#6a5878", fur_hi="#cfb29a", fur_dk="#80695f",
    belly="#fffaf0", belly_sh="#bcc0e0", belly_hi="#ffffff",
    memb="#ae9284", memb_sh="#736084", memb_under="#fbeee0", memb_under_sh="#beb2d0",
    paw="#f2baa8", reflect="#8cc4f0",
)

# the same clear morning, but the eyes keep their warm brown depths
SKY_WARM = Pal(**dict(SKY_GLIDE.__dict__, reflect=(1.0, 0.77, 0.55), eye_low=(0.36, 0.18, 0.16)))

BACKLIT = Pal(  # looking up into the sun: dark silhouette, glowing membrane
    fur="#6c4c4c", fur_sh="#47303e", fur_hi="#a4725c", fur_dk="#553c40",
    belly="#d9b8a8", belly_sh="#a07c88", belly_hi="#f0d4ba",
    memb="#8a5a4c", memb_sh="#5c3c44", memb_under="#f0b488", memb_under_sh="#c4806c",
    ear_in="#e48c70", paw="#e09880", paw_sh="#a05c5c", nose="#c86468",
    line="#2a1418", reflect="#ffd08a",
)

EVENING = Pal(  # soft late-morning calm
    fur="#a68473", fur_sh="#715468", fur_hi="#d0a888", fur_dk="#85665c",
    belly="#fff4e4", belly_sh="#cbaebc", belly_hi="#fffcf4",
    memb="#b28e7e", memb_sh="#7a5a6e", memb_under="#fce6d4", memb_under_sh="#c8a2a8",
    reflect="#ffd8a8",
)
