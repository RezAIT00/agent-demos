"""A restrained 35 mm finish: halation, a soft highlight shoulder, luminance
weighted grain and a gentle vignette."""
import cv2
import numpy as np

from .config import W, H, seed_of

_xs, _ys = np.meshgrid((np.arange(W, dtype=np.float32) - W / 2) / (W / 2),
                       (np.arange(H, dtype=np.float32) - H / 2) / (H / 2))
_r = np.sqrt(_xs * _xs * 0.82 + _ys * _ys * 0.50)
VIGNETTE = (1.0 - 0.17 * np.clip(_r - 0.35, 0, None) ** 1.8).astype(np.float32)[..., None]


def shoulder(x, knee=0.82):
    over = np.maximum(x - knee, 0.0)
    return np.where(x > knee, knee + (1.0 - knee) * (1.0 - np.exp(-over / (1.0 - knee))), x)


GRAIN = 0.011


def finish(rgb, frame, grain=GRAIN, halation=0.24, vignette=1.0):
    img = np.clip(rgb, 0, 1.6).astype(np.float32)
    small = cv2.resize(img, (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    lum = small @ np.array([0.3, 0.59, 0.11], np.float32)
    bright = np.clip((lum - 0.70) / 0.30, 0, 1.5)
    halo_near = cv2.GaussianBlur(bright, (0, 0), 3.0)
    halo_far = cv2.GaussianBlur(bright, (0, 0), 11.0)
    halo = cv2.resize(halo_near * 0.6 + halo_far * 0.7, (W, H), interpolation=cv2.INTER_LINEAR)[..., None]
    tintc = np.array([1.0, 0.58, 0.36], np.float32)
    img = img + halo * tintc * halation * (1.0 - np.clip(img, 0, 1))
    img = shoulder(img)
    # film toe: blacks never quite crush
    img = img * 0.975 + 0.014
    img *= 1.0 - (1.0 - VIGNETTE) * vignette
    if grain > 0:
        # a soft two-pixel grain, held on twos like the drawings under it
        g = np.random.default_rng(seed_of("grain", frame // 2))
        n = g.standard_normal((H // 2 + 2, W // 2 + 2)).astype(np.float32)
        n = cv2.resize(n, (W + 4, H + 4), interpolation=cv2.INTER_CUBIC)[2:H + 2, 2:W + 2]
        l = img @ np.array([0.3, 0.59, 0.11], np.float32)
        weight = 0.35 + 2.6 * np.clip(l, 0, 1) * (1.0 - np.clip(l, 0, 1))
        img += (n * weight * grain)[..., None]
    return np.clip(img, 0, 1)
