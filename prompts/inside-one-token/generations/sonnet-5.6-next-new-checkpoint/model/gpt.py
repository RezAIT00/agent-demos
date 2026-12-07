"""The model: a decoder-only transformer, pre-LayerNorm, GELU MLPs (tanh form),
causal mask, learned positions, tied input/output embeddings, no linear biases.

8 layers x 8 heads, d_model 256 (32 per head), d_ff 1024, context 256, vocab 4,096.
"""
import math

import torch
import torch.nn as nn
import torch.nn.functional as F

VOCAB, CTX, D, N_LAYER, N_HEAD, D_FF = 4096, 256, 256, 8, 8, 1024
D_HEAD = D // N_HEAD
LN_EPS = 1e-5


class Block(nn.Module):
    def __init__(self, drop: float):
        super().__init__()
        self.ln1 = nn.LayerNorm(D, eps=LN_EPS)
        self.qkv = nn.Linear(D, 3 * D, bias=False)
        self.proj = nn.Linear(D, D, bias=False)
        self.ln2 = nn.LayerNorm(D, eps=LN_EPS)
        self.fc1 = nn.Linear(D, D_FF, bias=False)
        self.fc2 = nn.Linear(D_FF, D, bias=False)
        self.drop = drop

    def forward(self, x):
        b, t, _ = x.shape
        q, k, v = self.qkv(self.ln1(x)).split(D, dim=-1)
        q = q.view(b, t, N_HEAD, D_HEAD).transpose(1, 2)
        k = k.view(b, t, N_HEAD, D_HEAD).transpose(1, 2)
        v = v.view(b, t, N_HEAD, D_HEAD).transpose(1, 2)
        y = F.scaled_dot_product_attention(q, k, v, is_causal=True,
                                           dropout_p=self.drop if self.training else 0.0)
        y = y.transpose(1, 2).reshape(b, t, D)
        x = x + F.dropout(self.proj(y), self.drop, self.training)
        h = F.gelu(self.fc1(self.ln2(x)), approximate="tanh")
        x = x + F.dropout(self.fc2(h), self.drop, self.training)
        return x


class GPT(nn.Module):
    def __init__(self, drop: float = 0.0):
        super().__init__()
        self.tok = nn.Embedding(VOCAB, D)
        self.pos = nn.Embedding(CTX, D)
        self.blocks = nn.ModuleList([Block(drop) for _ in range(N_LAYER)])
        self.ln_f = nn.LayerNorm(D, eps=LN_EPS)
        self.drop = drop
        self.apply(self._init)
        for name, p in self.named_parameters():
            if name.endswith("proj.weight") or name.endswith("fc2.weight"):
                nn.init.normal_(p, 0.0, 0.02 / math.sqrt(2 * N_LAYER))

    @staticmethod
    def _init(m):
        if isinstance(m, nn.Linear):
            nn.init.normal_(m.weight, 0.0, 0.02)
        elif isinstance(m, nn.Embedding):
            nn.init.normal_(m.weight, 0.0, 0.02)

    def forward(self, idx, targets=None):
        t = idx.shape[1]
        x = self.tok(idx) + self.pos.weight[:t]
        x = F.dropout(x, self.drop, self.training)
        for blk in self.blocks:
            x = blk(x)
        x = self.ln_f(x)
        logits = x @ self.tok.weight.T
        if targets is None:
            return logits
        return F.cross_entropy(logits.flatten(0, 1).float(), targets.flatten())

    def num_params(self) -> int:
        return sum(p.numel() for p in self.parameters())


@torch.no_grad()
def trace(model: GPT, idx: torch.Tensor):
    """Full explicit forward pass for one sequence, keeping every intermediate
    (used to cross-check the page's JavaScript engine)."""
    assert idx.dim() == 1
    t = idx.shape[0]
    x = model.tok.weight[idx] + model.pos.weight[:t]
    resid = [x.clone()]
    attns, mlps = [], []
    mask = torch.triu(torch.ones(t, t, dtype=torch.bool, device=idx.device), 1)
    for blk in model.blocks:
        q, k, v = blk.qkv(blk.ln1(x)).split(D, dim=-1)
        q = q.view(t, N_HEAD, D_HEAD).transpose(0, 1)
        k = k.view(t, N_HEAD, D_HEAD).transpose(0, 1)
        v = v.view(t, N_HEAD, D_HEAD).transpose(0, 1)
        a = (q @ k.transpose(1, 2)) / math.sqrt(D_HEAD)
        a = a.masked_fill(mask, float("-inf")).softmax(-1)
        y = (a @ v).transpose(0, 1).reshape(t, D)
        x = x + blk.proj(y)
        resid.append(x.clone())
        h = F.gelu(blk.fc1(blk.ln2(x)), approximate="tanh")
        x = x + blk.fc2(h)
        resid.append(x.clone())
        attns.append(a)
        mlps.append(h)
    logits = model.ln_f(x) @ model.tok.weight.T
    return {"logits": logits, "attn": torch.stack(attns), "mlp": torch.stack(mlps),
            "resid": torch.stack(resid)}
