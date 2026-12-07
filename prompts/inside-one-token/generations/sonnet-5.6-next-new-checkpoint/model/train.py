"""Train the model in resumable chunks.

  python train.py --minutes 8.5      # run until done or the time budget is spent
  python train.py --plot             # write loss.png from train_log.jsonl

Fixed seed; every step's batch and dropout masks are seeded from the step number, so
splitting the run into chunks does not change it. Validation is a held-out set of
contiguous passages (tokens.npz 'val'), evaluated in full.
"""
import argparse
import json
import math
import os
import time
from pathlib import Path

import numpy as np
import torch

from gpt import CTX, GPT, VOCAB

HERE = Path(__file__).resolve().parent
CKPT = HERE / "checkpoints"
CKPT.mkdir(exist_ok=True)
LOG = HERE / "train_log.jsonl"

CFG = dict(seed=1234, batch=64, max_steps=16000, lr=2.0e-3, min_lr=1.0e-4, warmup=600,
           weight_decay=0.1, dropout=0.15, beta1=0.9, beta2=0.95, clip=1.0, eval_every=500)


def lr_at(step: int) -> float:
    if step < CFG["warmup"]:
        return CFG["lr"] * (step + 1) / CFG["warmup"]
    p = (step - CFG["warmup"]) / max(1, CFG["max_steps"] - CFG["warmup"])
    return CFG["min_lr"] + 0.5 * (CFG["lr"] - CFG["min_lr"]) * (1 + math.cos(math.pi * min(1.0, p)))


def batch_at(data: np.ndarray, step: int, device):
    rng = np.random.default_rng([CFG["seed"], step])
    starts = rng.integers(0, len(data) - CTX - 1, size=CFG["batch"])
    x = np.stack([data[s:s + CTX] for s in starts]).astype(np.int64)
    y = np.stack([data[s + 1:s + CTX + 1] for s in starts]).astype(np.int64)
    return torch.from_numpy(x).pin_memory().to(device, non_blocking=True), \
        torch.from_numpy(y).pin_memory().to(device, non_blocking=True)


@torch.no_grad()
def val_loss(model, val: np.ndarray, device) -> float:
    model.eval()
    n = (len(val) - 1) // CTX
    total, count = 0.0, 0
    for i in range(0, n, 32):
        xs = np.stack([val[j * CTX: j * CTX + CTX] for j in range(i, min(i + 32, n))]).astype(np.int64)
        ys = np.stack([val[j * CTX + 1: j * CTX + CTX + 1] for j in range(i, min(i + 32, n))]).astype(np.int64)
        x, y = torch.from_numpy(xs).to(device), torch.from_numpy(ys).to(device)
        with torch.autocast("cuda", dtype=torch.bfloat16):
            loss = model(x, y)
        total += loss.item() * y.numel()
        count += y.numel()
    model.train()
    return total / count


def plot() -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    rows = [json.loads(line) for line in LOG.read_text().splitlines()]
    tr = [(r["step"], r["train_loss"]) for r in rows if "train_loss" in r]
    va = {r["step"]: r["val_loss"] for r in rows if "val_loss" in r}
    va = sorted(va.items())
    fig, ax = plt.subplots(figsize=(11, 6.2), dpi=150)
    ax.plot(*zip(*tr), color="#c9862b", lw=1.0, label="training loss (dropout on, mean of 100 steps)")
    ax.plot(*zip(*va), color="#1f2a37", lw=2.0, marker="o", ms=3.5, label="validation loss (held-out passages)")
    best = min(va, key=lambda kv: kv[1])
    ax.annotate(f"best val {best[1]:.4f} nats\nperplexity {math.exp(best[1]):.2f}\nstep {best[0]:,}",
                xy=best, xytext=(best[0] * 0.62, best[1] + 0.9), arrowprops=dict(arrowstyle="->", color="#555"))
    ax.set_xlabel("optimiser step")
    ax.set_ylabel("cross-entropy (nats per token)")
    ax.set_title("Inside One Token - training and validation loss")
    ax.set_ylim(0, max(5.0, best[1] * 2.2))
    ax.grid(alpha=0.25)
    ax.legend()
    fig.tight_layout()
    fig.savefig(HERE / "loss.png")
    print("wrote loss.png; best", best)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--minutes", type=float, default=8.5)
    ap.add_argument("--plot", action="store_true")
    args = ap.parse_args()
    if args.plot:
        plot()
        return

    t_start = time.time()
    torch.set_num_threads(4)
    device = "cuda"
    free, total = torch.cuda.mem_get_info()
    # stay well inside the card: the owner's LLM server holds most of it
    torch.cuda.set_per_process_memory_fraction(min(0.11, max(0.05, (free - 300e6) / total)))
    print(f"GPU free {free/1e9:.2f} GB of {total/1e9:.1f}")
    torch.set_float32_matmul_precision("high")
    torch.manual_seed(CFG["seed"])
    data = np.load(HERE / "tokens.npz")
    train, val = data["train"], data["val"]

    model = GPT(drop=CFG["dropout"]).to(device)
    decay = [p for p in model.parameters() if p.dim() >= 2]
    nodecay = [p for p in model.parameters() if p.dim() < 2]
    opt = torch.optim.AdamW([{"params": decay, "weight_decay": CFG["weight_decay"]},
                             {"params": nodecay, "weight_decay": 0.0}],
                            lr=CFG["lr"], betas=(CFG["beta1"], CFG["beta2"]), fused=True)
    step, best = 0, float("inf")
    last = CKPT / "last.pt"
    if last.exists():
        ck = torch.load(last, map_location=device, weights_only=False)
        model.load_state_dict(ck["model"])
        opt.load_state_dict(ck["opt"])
        step, best = ck["step"], ck["best"]
        print(f"resumed at step {step}, best val {best:.4f}")
    else:
        LOG.write_text("")
        print(f"fresh run: {model.num_params():,} parameters")
    model.train()

    def save():
        tmp = CKPT / "last.tmp"
        torch.save({"model": model.state_dict(), "opt": opt.state_dict(), "step": step, "best": best,
                    "cfg": CFG}, tmp)
        os.replace(tmp, last)

    def log(rec):
        with LOG.open("a") as f:
            f.write(json.dumps(rec) + "\n")

    acc, acc_n, t_log = torch.zeros((), device=device), 0, time.time()
    while step < CFG["max_steps"] and time.time() - t_start < args.minutes * 60:
        for g in opt.param_groups:
            g["lr"] = lr_at(step)
        torch.manual_seed(CFG["seed"] * 100003 + step)
        x, y = batch_at(train, step, device)
        with torch.autocast("cuda", dtype=torch.bfloat16):
            loss = model(x, y)
        opt.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), CFG["clip"])
        opt.step()
        step += 1
        acc += loss.detach()
        acc_n += 1
        if step % 100 == 0:
            mean = (acc / acc_n).item()
            dt = time.time() - t_log
            log({"step": step, "lr": lr_at(step - 1), "train_loss": mean, "sec_per_100": dt * 100 / acc_n})
            print(f"step {step:6d}  train {mean:.4f}  {acc_n/dt:.1f} steps/s", flush=True)
            acc.zero_()
            acc_n, t_log = 0, time.time()
        if step % CFG["eval_every"] == 0 or step == CFG["max_steps"]:
            vl = val_loss(model, val, device)
            log({"step": step, "val_loss": vl, "val_ppl": math.exp(vl)})
            print(f"step {step:6d}  VAL {vl:.4f}  ppl {math.exp(vl):.2f}", flush=True)
            if vl < best:
                best = vl
                torch.save({"model": model.state_dict(), "step": step, "val_loss": vl, "cfg": CFG},
                           CKPT / "best.pt")
            save()
            t_log = time.time()
    save()
    done = step >= CFG["max_steps"]
    print(f"{'DONE' if done else 'PAUSED'} at step {step}, best val {best:.4f} (ppl {math.exp(best):.2f}), "
          f"peak VRAM {torch.cuda.max_memory_reserved()/1e9:.2f} GB, vocab {VOCAB}")


if __name__ == "__main__":
    main()
