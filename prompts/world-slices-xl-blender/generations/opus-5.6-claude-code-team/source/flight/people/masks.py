"""Per avatar: a 512 mask PNG for the body texture. R = top cloth, G = bottom cloth, B = skin. python flight/people/masks.py
Also writes masks.json with the mean linear luminance of each cloth, used to re-dye it while keeping folds."""
import os, sys, glob, json, numpy as np, concurrent.futures as cf
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
H = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(H, "..", "downloads", "rocketbox")
ONE = {"Male_Adult_15", "Male_Adult_19", "Male_Adult_21", "Female_Adult_06", "Female_Adult_10", "Female_Child_02"}  # one garment head to toe
NOSKIN = {"Male_Adult_05": "tb", "Male_Adult_14": "b", "Female_Adult_04": "tb", "Male_Adult_15": "tb", "Male_Adult_19": "tb", "Male_Adult_21": "tb",
          "Female_Adult_06": "tb", "Female_Adult_10": "tb", "Business_Female_03": "", "Female_Adult_05": "t", "Business_Male_02": "tb", "Business_Male_03": "tb",
          "Female_Adult_11": "t", "Gardener_Male_01": "tb", "Male_Adult_17": "tb", "Male_Adult_10": "t", "Medical_Male_02": "tb", "Medical_Female_03": "tb"}

def lab(rgb):
    c = np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)
    X = c @ np.array([[.4124, .2126, .0193], [.3576, .7152, .1192], [.1805, .0722, .9505]]) / [.9505, 1, 1.089]
    f = np.cbrt(np.maximum(X, 1e-6))
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1), c

def do(a):
    z = np.load(os.path.join(H, "npz", a + ".npz")); names = [n.split("Bip01 ")[-1] for n in z["names"]]
    bi = [i for i, m in enumerate(z["mats"]) if "body" in m][0]
    sel = z["mat"] == bi; tri, uv = z["tri"][sel], z["uv"][sel]
    dom = z["w"].argmax(1)
    def reg(n):
        if "Finger" in n or n.endswith("Hand"): return 3
        if "Foot" in n or "Toe" in n: return 4
        if any(k in n for k in ("Thigh", "Calf", "Pelvis")): return 2
        return 1
    R = np.array([reg(n) for n in names])[dom][tri]                      # (t,3)
    N = 512
    # islands in UV space: rasterise coverage, label
    cov = Image.new("L", (N, N)); d = ImageDraw.Draw(cov)
    P = np.stack([uv[..., 0] % 1.0001 * N, (1 - uv[..., 1] % 1.0001) * N], -1)
    for t in P: d.polygon([tuple(p) for p in t], fill=255)
    votes = np.zeros((5, N, N), np.float32)
    for k in range(1, 5):
        im = Image.new("L", (N, N)); d = ImageDraw.Draw(im)
        for t, r in zip(P, R):
            if (r == k).sum() >= 2: d.polygon([tuple(p) for p in t], fill=255)
        votes[k] = np.asarray(im) > 0
    lbl, n = nd.label(np.asarray(cov) > 0)
    reg_map = np.zeros((N, N), np.uint8)
    for i in range(1, n + 1):
        m = lbl == i
        if m.sum() < 12: continue
        reg_map[m] = int(np.argmax([votes[k][m].sum() for k in range(5)]))
    im = Image.open(glob.glob(os.path.join(D, a, "*body_color*.png"))[0]).convert("RGB").resize((N, N), Image.LANCZOS)
    L, lin = lab(np.asarray(im, float) / 255)
    hand = reg_map == 3
    if hand.sum() < 50: hand = votes[3] > 0
    med = np.median(L[hand & (L[..., 0] > 15)], 0)
    dist = np.hypot(L[..., 1] - med[1], L[..., 2] - med[2]) + .25 * np.abs(L[..., 0] - med[0])
    skin = dist < 14
    ns = NOSKIN.get(a, "")
    if "t" in ns: skin &= ~(reg_map == 1)
    if "b" in ns: skin &= ~(reg_map == 2)
    skin = nd.binary_opening(skin, iterations=2) | hand
    if a in ("Sports_Female_01", "Sports_Male_01"): skin |= (dist < 26)
    top = (reg_map == 1) & ~skin; bot = (reg_map == 2) & ~skin
    if a in ONE: top |= bot; bot[:] = False
    # grow into the gutters so mip and filter bleed is dyed too
    idx = nd.distance_transform_edt(reg_map == 0, return_distances=False, return_indices=True)
    out = np.stack([top, bot, skin], -1).astype(np.float32)[idx[0], idx[1]]
    out = nd.gaussian_filter(out, (0.8, 0.8, 0))
    Image.fromarray((out * 255).astype(np.uint8)).save(os.path.join(D, a, "mask.png"))
    Y = lin @ [.2126, .7152, .0722]
    st = {k: dict(lum=float(np.mean(Y[m])) if m.sum() > 200 else None, rgb=[float(v) for v in np.median(np.asarray(im)[m], 0)] if m.sum() > 200 else None, frac=float(m.mean())) for k, m in (("top", top), ("bot", bot), ("skin", skin))}
    return a, st

if __name__ == "__main__":
    AV = sorted(f[:-4] for f in os.listdir(os.path.join(H, "npz")) if not f.startswith("clip_"))
    with cf.ProcessPoolExecutor(8) as ex: res = dict(ex.map(do, AV))
    json.dump(res, open(os.path.join(H, "masks.json"), "w"), indent=0)
    c, w = 11, 170
    S = Image.new("RGB", (c * w, -(-len(AV) // c) * w)); d = ImageDraw.Draw(S)
    for i, a in enumerate(AV):
        S.paste(Image.open(os.path.join(D, a, "mask.png")).resize((w, w)), (i % c * w, i // c * w)); d.text((i % c * w + 2, i // c * w + 2), a, fill=(255, 255, 0), stroke_width=2, stroke_fill=(0, 0, 0))
    S.save(os.path.join(H, "..", "work", "masks.jpg"), quality=85)
