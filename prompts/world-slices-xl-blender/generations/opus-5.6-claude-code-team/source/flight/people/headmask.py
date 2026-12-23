"""Skin mask for the head textures (256 px grey), so tinting the skin leaves hair and eyes alone."""
import os, glob, numpy as np, concurrent.futures as cf
from PIL import Image
from scipy import ndimage as nd
from masks import lab, H, D
def do(a):
    p = [f for f in glob.glob(os.path.join(D, a, "*head_color.png"))][0]
    im = np.asarray(Image.open(p).convert("RGB").resize((256, 256), Image.LANCZOS), float) / 255
    L, _ = lab(im); bp = glob.glob(os.path.join(D, a, "*body_color.png"))[0]
    b, _ = lab(np.asarray(Image.open(bp).convert("RGB").resize((512, 512)), float) / 255); m = np.asarray(Image.open(os.path.join(D, a, "mask.png")))[..., 2] > 200
    med = np.median(b[m & (b[..., 0] > 12)], 0)
    d = np.hypot(L[..., 1] - med[1], L[..., 2] - med[2]) + .35 * np.abs(L[..., 0] - med[0])
    k = nd.gaussian_filter(nd.binary_fill_holes(nd.binary_opening(d < 22, iterations=1)).astype(float), 1.5)
    k *= nd.gaussian_filter((d < 34).astype(float), .8)
    Image.fromarray((np.clip(k, 0, 1) * 255).astype(np.uint8)).save(os.path.join(D, a, "headmask.png")); return a
if __name__ == "__main__":
    AV = sorted(f[:-4] for f in os.listdir(os.path.join(H, "npz")) if not f.startswith("clip_"))
    with cf.ProcessPoolExecutor(8) as ex: print(len(list(ex.map(do, AV))))
