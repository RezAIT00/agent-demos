"""Own asphalt-shingle textures (CC0, made here). 4.0 x 4.0 m, 28 courses of 143 mm, 2048 px. a = laminated 'architectural', b = old 3-tab. Colour is a neutral multiplier (mean ~0.5), h = height."""
import numpy as np, os
from PIL import Image
from scipy.ndimage import gaussian_filter as G
O = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "other", "HORIZON"); N = 2048; C = 28
for kind, seed in (("a", 1), ("b", 2)):
    r = np.random.default_rng(seed); col = np.zeros((N, N, 3), "f4"); h = np.zeros((N, N), "f4"); e = np.linspace(0, N, C + 1).round().astype(int); px = N / 4.0
    for c in range(C):
        a, b = e[c], e[c + 1]; n = b - a; ramp = np.linspace(1, 0, n)[:, None]     # row 0 of the block = top of the course (image y down), bottom edge is thick
        if kind == "a":
            x = r.integers(0, 200); base = np.zeros(N, "f4"); tint = np.zeros((N, 3), "f4"); on = r.random() < .5; X = -x
            while X < N:
                w = int(r.uniform(.09, .26) * px); i = slice(max(0, X), min(N, X + w)); t = r.normal(0, .085); warm = r.normal(0, .02); base[i] = on; tint[i] = [t + warm, t, t - warm]; on = not on; X += w
            hh = (1 - ramp) * .35 + base * .45 * (np.linspace(0, 1, n)[:, None] > .12); shade = 1 - .22 * (1 - base) * 1.0; col[a:b] = (.5 + tint) * shade[:, None]
        else:
            off = (c % 2) * .1525 + r.normal(0, .004); xs = (np.arange(N) / px + off) % .305; slot = (xs < .010); tab = ((np.arange(N) / px + off) // .305).astype(int); t = r.normal(0, .05, 40)[tab % 40]; hh = (1 - ramp) * .5 * (1 - slot); col[a:b] = (.5 + t)[None, :, None] * (1 - .6 * slot)[None, :, None]
            curl = r.random(40)[tab % 40] > .88; hh = hh + curl * .35 * np.clip((np.linspace(0, 1, n)[:, None] - .6) / .4, 0, 1)
        h[a:b] = hh; k = max(2, n // 14); col[a:a + k] *= np.linspace(.42, .85, k)[:, None, None]     # contact shadow under the course above
    g = r.normal(0, 1, (N, N)); g = G(g, .7, mode="wrap"); g /= g.std(); col *= (1 + .16 * g)[..., None]; big = G(r.normal(0, 1, (N, N)), 60, mode="wrap"); big /= big.std(); col *= (1 + .05 * big)[..., None]
    h += .03 * g; Image.fromarray((np.clip(col, 0, 1) * 255).astype("u1")).save(f"{O}/shingle_{kind}_col.jpg", quality=90); Image.fromarray((np.clip(h / 1.1, 0, 1) * 255).astype("u1")).resize((1024, 1024), Image.LANCZOS).save(f"{O}/shingle_{kind}_h.jpg", quality=92)
print("ok")
