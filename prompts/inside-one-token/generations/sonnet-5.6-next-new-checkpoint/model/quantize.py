"""int8 per-row quantisation with float32 scales, and the check that validation loss
moves by less than 1%.

Writes weights.bin + weights_meta.json (embedded in the page), quantized.pt (the
dequantised state dict used for parity and interpretability) and quant.json.
"""
import json
import math
from pathlib import Path

import numpy as np
import torch

from gpt import CTX, GPT

HERE = Path(__file__).resolve().parent


def quantize_rows(a: np.ndarray):
    scale = np.abs(a).max(axis=1) / 127.0
    scale = np.where(scale == 0, 1.0, scale).astype(np.float32)
    q = np.clip(np.rint(a / scale[:, None]), -127, 127).astype(np.int8)
    return q, scale


@torch.no_grad()
def val_loss(model, val, device):
    model.eval()
    n = (len(val) - 1) // CTX
    total, count = 0.0, 0
    for i in range(0, n, 32):
        xs = np.stack([val[j * CTX: j * CTX + CTX] for j in range(i, min(i + 32, n))]).astype(np.int64)
        ys = np.stack([val[j * CTX + 1: j * CTX + CTX + 1] for j in range(i, min(i + 32, n))]).astype(np.int64)
        x, y = torch.from_numpy(xs).to(device), torch.from_numpy(ys).to(device)
        total += model(x, y).item() * y.numel()
        count += y.numel()
    return total / count, count


def main() -> None:
    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cuda":
        torch.cuda.set_per_process_memory_fraction(0.09)
    ck = torch.load(HERE / "checkpoints" / "best.pt", map_location="cpu", weights_only=False)
    model = GPT().to(device)
    model.load_state_dict(ck["model"])
    val = np.load(HERE / "tokens.npz")["val"]
    full, n_tok = val_loss(model, val, device)

    blob = bytearray()
    tensors = []
    deq = {}
    for name, p in model.state_dict().items():
        a = p.detach().cpu().float().numpy()
        if a.ndim == 2:
            q, s = quantize_rows(a)
            while len(blob) % 4:
                blob.append(0)
            off = len(blob)
            blob.extend(q.tobytes())
            while len(blob) % 4:
                blob.append(0)
            soff = len(blob)
            blob.extend(s.tobytes())
            tensors.append(dict(name=name, rows=a.shape[0], cols=a.shape[1], type="q8", offset=off, scaleOffset=soff))
            deq[name] = torch.from_numpy(q.astype(np.float32) * s[:, None])
        else:
            while len(blob) % 4:
                blob.append(0)
            off = len(blob)
            blob.extend(a.astype(np.float32).tobytes())
            tensors.append(dict(name=name, rows=1, cols=a.shape[0], type="f32", offset=off, scaleOffset=0))
            deq[name] = torch.from_numpy(a.astype(np.float32))
    torch.save(deq, HERE / "quantized.pt")
    model.load_state_dict(deq)
    quant, _ = val_loss(model, val, device)

    n_params = sum(p.numel() for p in model.parameters())
    (HERE / "weights.bin").write_bytes(bytes(blob))
    (HERE / "weights_meta.json").write_text(json.dumps({"n_params": n_params, "tensors": tensors}))
    res = {"checkpoint_step": ck["step"], "n_params": n_params, "val_tokens": n_tok,
           "val_loss_full": full, "val_ppl_full": math.exp(full),
           "val_loss_int8": quant, "val_ppl_int8": math.exp(quant),
           "relative_change_pct": 100 * (quant - full) / full, "weights_bytes": len(blob)}
    (HERE / "quant.json").write_text(json.dumps(res, indent=1))
    print(json.dumps(res, indent=1))
    assert abs(quant - full) / full < 0.01, "quantised loss differs by more than 1%"


if __name__ == "__main__":
    main()
