"""2-D layout of the 4,096 token embeddings (the model's own int8 matrix) with t-SNE,
written here from the gradient formula, then fitted to the plain.

The same (x, z) positions place each token's stone monolith on the ground and its
probability spire on the roof, so every word stands above its own monolith.

World frame (metres): y up; the avenue runs along x; its last tower (the focus token) is
at (AVENUE_END, 0). Steps after t-SNE: rotate/reflect (a rigid motion of the projection)
so that " ever" and " after" lie near the end of the avenue, stretch to the footprint,
then relax so monoliths do not overlap each other or the avenue's piers.
"""
import json
import math
from pathlib import Path

import numpy as np
import torch

import bpe

HERE = Path(__file__).resolve().parent
X_MIN, X_MAX, Z_HALF = -1780.0, 1900.0, 780.0
AVENUE_END = 1500.0
SEED = 7


def avenue_z(x: np.ndarray) -> np.ndarray:
    """Gently curving avenue; the same formula is used by the page."""
    return 150.0 * np.sin(np.pi * (x - AVENUE_END) / 2600.0)


def tsne(x: torch.Tensor, perplexity=35.0, iters=1600) -> torch.Tensor:
    n = x.shape[0]
    x = torch.nn.functional.normalize(x - x.mean(0), dim=1)
    d2 = torch.cdist(x, x).pow(2)
    d2.fill_diagonal_(float("inf"))
    lo = torch.zeros(n, device=x.device) + 1e-4
    hi = torch.zeros(n, device=x.device) + 1e4
    target = math.log(perplexity)
    for _ in range(60):                                     # per-point bandwidth search
        beta = (lo * hi).sqrt()
        p = torch.softmax(-d2 * beta[:, None], dim=1)
        ent = -(p * torch.log(p.clamp_min(1e-30))).sum(1)
        too_flat = ent > target
        lo = torch.where(too_flat, beta, lo)
        hi = torch.where(too_flat, hi, beta)
    p = torch.softmax(-d2 * (lo * hi).sqrt()[:, None], dim=1)
    p = ((p + p.T) / (2 * n)).clamp_min(1e-12)
    p.fill_diagonal_(0)
    del d2
    _, _, v = torch.pca_lowrank(x, q=2)
    y = x @ v[:, :2]
    y = y / y.std(0) * 1e-2
    vel = torch.zeros_like(y)
    gains = torch.ones_like(y)
    eta = max(200.0, n / 12.0)
    for it in range(iters):
        exag = 12.0 if it < 300 else 1.0
        num = 1.0 / (1.0 + torch.cdist(y, y).pow(2))
        num.fill_diagonal_(0)
        q = (num / num.sum()).clamp_min(1e-12)
        w = (exag * p - q) * num
        grad = 4.0 * (w.sum(1, keepdim=True) * y - w @ y)
        mom = 0.5 if it < 300 else 0.8
        gains = torch.where((grad > 0) != (vel > 0), gains + 0.2, gains * 0.8).clamp_min(0.01)
        vel = mom * vel - eta * gains * grad
        y = y + vel
        y = y - y.mean(0)
        if it % 400 == 0:
            kl = float((p * torch.log(p.clamp_min(1e-12) / q)).sum())
            print(f"  t-SNE iter {it}: KL {kl:.3f}", flush=True)
    return y


def main() -> None:
    torch.manual_seed(SEED)
    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cuda":
        torch.cuda.set_per_process_memory_fraction(0.09)
    sd = torch.load(HERE / "quantized.pt", map_location=device, weights_only=True)
    emb = sd["tok.weight"].double() if device == "cpu" else sd["tok.weight"]
    y = tsne(emb.float()).cpu().numpy().astype(np.float64)

    tok = bpe.load()
    ever, after = tok.encode(" ever")[0], tok.encode(" after")[0]
    y -= y.mean(0)
    # principal axis along x
    _, _, vt = np.linalg.svd(y, full_matrices=False)
    y = y @ vt.T

    def fit(pts: np.ndarray) -> np.ndarray:
        # rank-based easing keeps cluster structure while filling the footprint evenly
        out = np.empty_like(pts)
        for axis, (a, b) in enumerate([(X_MIN + 25, X_MAX - 25), (-Z_HALF + 25, Z_HALF - 25)]):
            v = pts[:, axis]
            lin = (v - v.min()) / (v.max() - v.min())
            rank = np.argsort(np.argsort(v, kind="stable"), kind="stable") / (len(v) - 1)
            out[:, axis] = a + (b - a) * (0.55 * lin + 0.45 * rank)
        return out

    # choose the rotation/reflection that puts " ever" and " after" near the avenue's end
    best = None
    for deg in range(0, 360, 5):
        th = math.radians(deg)
        rot = np.array([[math.cos(th), -math.sin(th)], [math.sin(th), math.cos(th)]])
        for flip in (1.0, -1.0):
            cand = fit((y * np.array([1.0, flip])) @ rot.T)
            e, a = cand[ever], cand[after]
            # want: "ever" about 380 m beside and a little short of the last tower,
            # "after" close to the focus tower so the camera can climb its spire
            score = (np.hypot(e[0] - (AVENUE_END - 250), e[1] - 380)
                     + 1.3 * np.hypot(a[0] - (AVENUE_END + 40), a[1] - (-330)))
            if best is None or score < best[0]:
                best = (score, deg, flip, cand)
    score, deg, flip, pos = best
    print(f"orientation: rotate {deg} deg, flip {flip}; ' ever' at {pos[ever].round()}, ' after' at {pos[after].round()}")

    # relax overlaps; keep clear of the pier corridor under the avenue
    anchor = pos.copy()
    min_d = 27.0
    rng = np.random.default_rng(SEED)
    pos = pos + rng.normal(0, 0.5, pos.shape)
    for it in range(220):
        cell = min_d
        keys = np.floor(pos / cell).astype(np.int64)
        grid: dict = {}
        for i, (kx, kz) in enumerate(keys):
            grid.setdefault((kx, kz), []).append(i)
        push = np.zeros_like(pos)
        for (kx, kz), members in grid.items():
            neigh = []
            for dx in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    neigh.extend(grid.get((kx + dx, kz + dz), ()))
            m = np.array(members)
            nb = np.array(neigh)
            d = pos[m][:, None, :] - pos[nb][None, :, :]
            dist = np.sqrt((d * d).sum(-1))
            over = np.where((dist < min_d) & (dist > 1e-6), (min_d - dist) / np.maximum(dist, 1e-6), 0.0)
            push[m] += (d * over[..., None]).sum(1)
        pos += 0.28 * push
        pos += 0.004 * (anchor - pos)
        # pier corridor
        cz = avenue_z(pos[:, 0])
        off = pos[:, 1] - cz
        inside = (np.abs(off) < 34.0) & (pos[:, 0] < AVENUE_END + 60)
        pos[inside, 1] = cz[inside] + np.where(off[inside] >= 0, 34.0, -34.0)
        pos[:, 0] = np.clip(pos[:, 0], X_MIN, X_MAX)
        pos[:, 1] = np.clip(pos[:, 1], -Z_HALF, Z_HALF)

    dmin = []
    for i in range(0, 4096, 8):
        d = np.hypot(*(pos - pos[i]).T)
        d[i] = 1e9
        dmin.append(d.min())
    print(f"nearest-neighbour spacing: median {np.median(dmin):.1f} m, min {np.min(dmin):.1f} m")
    (HERE / "layout.json").write_text(json.dumps({
        "method": "t-SNE (own implementation) of the int8 token embedding matrix, cosine geometry, perplexity 35",
        "rotation_deg": deg, "flip": flip,
        "xz": [[round(float(x), 1), round(float(z), 1)] for x, z in pos]}, separators=(",", ":")))

    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig, ax = plt.subplots(figsize=(24, 11), dpi=110)
    ax.scatter(pos[:, 0], pos[:, 1], s=1, color="#999")
    for i in range(4096):
        if i % 4 == 0 or i in (ever, after):
            ax.text(pos[i, 0], pos[i, 1], tok.decode([i]).replace("\n", "\\n"), fontsize=5,
                    color="#c00" if i in (ever, after) else "#222")
    xs = np.linspace(X_MIN, AVENUE_END, 300)
    ax.plot(xs, avenue_z(xs), color="#c9862b")
    ax.set_aspect("equal")
    fig.tight_layout()
    fig.savefig(HERE / "layout.png")


if __name__ == "__main__":
    main()
