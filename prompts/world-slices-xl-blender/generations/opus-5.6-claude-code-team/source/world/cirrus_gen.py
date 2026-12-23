"""Real cirrus lifted from Poly Haven's rocky_ridge_puresky (CC0): sky colour and sun glow removed, only the ice cloud is kept.
-> cache/cirrus.png, 4096x1024 16 bit, upper half of an equirect. Lit in the world shader by our own moving sun."""
import os, cv2, numpy as np
H = os.path.dirname(os.path.abspath(__file__))
a = cv2.imread(os.path.join(H, "downloads/ph/rocky_ridge_puresky_8k.hdr"), cv2.IMREAD_UNCHANGED)[:2048].astype(np.float32)
b, g, r = [a[..., i] for i in range(3)]
el = (0.5 - (np.arange(4096)[:2048] + .5) / 4096) * np.pi
q = np.clip(r / np.maximum(b, 1e-4), 0, 2)                       # whiteness: clear sky is low, ice cloud high
def blur(x, s):                                                  # wrap-around blur, done small
    k = 16; y = cv2.resize(x, (8192 // k, 2048 // k), interpolation=cv2.INTER_AREA)
    n = y.shape[1]; y = cv2.GaussianBlur(np.hstack([y, y, y]), (0, 0), s / k, borderType=cv2.BORDER_REPLICATE)[:, n:2 * n]
    return cv2.resize(y, (8192, 2048), interpolation=cv2.INTER_CUBIC)
# lower envelope = the clear sky behind the cloud
k = 32; s = cv2.resize(q, (256, 64), interpolation=cv2.INTER_AREA); s = np.hstack([s, s, s])
lo = cv2.erode(s, np.ones((7, 13))); lo = cv2.GaussianBlur(lo, (0, 0), 5); lo = cv2.resize(lo, (8192 * 3, 2048), interpolation=cv2.INTER_CUBIC)[:, 8192:16384]
c = np.clip(q - lo, 0, None)
amp = blur(c, 700) + .02
c = c / amp * .32
c *= np.clip((np.degrees(el)[:, None] - 1.5) / 9, 0, 1) ** .8
sx = np.argmax(blur(a[..., 1], 60)[1500:2040].max(0)); dx = np.abs((np.arange(8192) - sx + 4096) % 8192 - 4096) * 360 / 8192
c *= 1 - .85 * np.exp(-((dx[None] / 13) ** 2 + (np.degrees(el)[:, None] / 9) ** 2))       # the photo's own sun glow
c = cv2.resize(cv2.GaussianBlur(np.clip((c - .06) * 1.05, 0, 1), (0, 0), 4.5), (4096, 1024), interpolation=cv2.INTER_AREA)
cv2.imwrite(os.path.join(H, "cache/cirrus.png"), (np.vstack([c, c * 0]) * 65535).astype(np.uint16))
cv2.imwrite(os.path.join(H, "tests/cirrus_small.png"), np.vstack([cv2.resize(c * 255, (1600, 400), interpolation=cv2.INTER_AREA), cv2.resize(np.clip(a[..., 1], 0, 1) ** .45 * 255, (1600, 400), interpolation=cv2.INTER_AREA)]).astype(np.uint8))
print("cirrus mean", c.mean(), "max", c.max())
