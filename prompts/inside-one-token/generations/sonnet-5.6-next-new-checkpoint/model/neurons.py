"""For every MLP neuron (8 x 1,024), its top-5 activating contexts over the whole corpus,
computed with the same dequantised int8 weights the page runs.

Windows of 256 tokens step by 192 and only positions with at least 64 tokens of history
are counted (except in the very first window). Five *different* contexts are kept per
neuron. Writes neurons.json: [layer*1024 + neuron] -> [[activation, before, token, after] x5].
"""
import json
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F

import bpe
from gpt import CTX, D_FF, N_LAYER, GPT

HERE = Path(__file__).resolve().parent
STRIDE, HISTORY, KEEP, BATCH = 192, 64, 48, 48


@torch.no_grad()
def main() -> None:
    device = "cuda"
    torch.cuda.set_per_process_memory_fraction(0.09)
    tok = bpe.load()
    model = GPT().to(device).eval()
    model.load_state_dict(torch.load(HERE / "quantized.pt", map_location=device, weights_only=True))
    ids = np.load(HERE / "tokens.npz")["all"].astype(np.int64)
    n = len(ids)
    data = torch.from_numpy(ids)

    acts = {}
    for l, blk in enumerate(model.blocks):
        blk.fc1.register_forward_hook(
            lambda m, i, o, l=l: acts.__setitem__(l, F.gelu(o, approximate="tanh")))

    best_v = torch.full((N_LAYER, D_FF, KEEP), -1e9, device=device)
    best_p = torch.zeros((N_LAYER, D_FF, KEEP), dtype=torch.long, device=device)
    starts = list(range(0, n - CTX + 1, STRIDE))
    if starts[-1] != n - CTX:
        starts.append(n - CTX)
    for b0 in range(0, len(starts), BATCH):
        st = starts[b0:b0 + BATCH]
        x = torch.stack([data[s:s + CTX] for s in st]).to(device)
        model(x)
        pos = torch.tensor(st, device=device)[:, None] + torch.arange(CTX, device=device)[None, :]
        valid = torch.arange(CTX, device=device)[None, :].expand(len(st), CTX) >= HISTORY
        if b0 == 0:
            valid = valid.clone()
            valid[0, :] = True
        pv = pos[valid]
        for l in range(N_LAYER):
            a = acts[l][valid]                       # [positions, neurons]
            v, i = torch.topk(a, k=min(KEEP, a.shape[0]), dim=0)
            cand_v = torch.cat([best_v[l], v.T], dim=1)
            cand_p = torch.cat([best_p[l], pv[i].T], dim=1)
            nv, ni = torch.topk(cand_v, k=KEEP, dim=1)
            best_v[l] = nv
            best_p[l] = torch.gather(cand_p, 1, ni)
        if (b0 // BATCH) % 100 == 0:
            print(f"  {b0}/{len(starts)} windows", flush=True)

    best_v = best_v.cpu().numpy()
    best_p = best_p.cpu().numpy()

    def clean(s: str) -> str:
        return " ".join(s.replace("\n", " ¶ ").split(" ")).replace("�", "")

    def snippet(p: int):
        before = clean(tok.decode(ids[max(0, p - 16):p].tolist()))
        token = clean(tok.decode([int(ids[p])]))
        after = clean(tok.decode(ids[p + 1:p + 6].tolist()))
        room = max(12, 40 - len(token))
        keep_b = min(len(before), int(room * 0.72))
        before = before[len(before) - keep_b:]
        after = after[:max(0, room - keep_b)]
        return before, token, after

    out = []
    for l in range(N_LAYER):
        for j in range(D_FF):
            picked, seen_text, seen_pos = [], set(), []
            order = np.argsort(-best_v[l, j], kind="stable")
            for k in order:
                v, p = float(best_v[l, j, k]), int(best_p[l, j, k])
                if any(abs(p - q) < 8 for q in seen_pos):
                    continue
                b, t, a = snippet(p)
                key = (b[-14:] + t).lower()
                if key in seen_text:
                    continue
                seen_text.add(key)
                seen_pos.append(p)
                picked.append([round(v, 3), b, t, a])
                if len(picked) == 5:
                    break
            out.append(picked)
    (HERE / "neurons.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")),
                                       encoding="utf-8")
    short = sum(len(x) < 5 for x in out)
    print(f"{len(out)} neurons over {n:,} tokens; {short} with fewer than 5 distinct contexts; "
          f"peak VRAM {torch.cuda.max_memory_reserved()/1e9:.2f} GB")


if __name__ == "__main__":
    main()
