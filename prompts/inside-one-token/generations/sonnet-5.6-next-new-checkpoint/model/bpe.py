"""Byte-level BPE, written from scratch (no tokenizer library).

Vocabulary: 256 raw bytes + 3,840 merges = 4,096 tokens, no special tokens.
Pre-tokenisation follows the GPT-2 word pattern so that " happily" can become one token.
The page's JavaScript tokenizer (src/model/engine.js) mirrors encode() exactly.

  python bpe.py train     -> tokenizer.json, tokens.npz (train/val ids), freq.json
"""
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import regex

HERE = Path(__file__).resolve().parent
VOCAB = 4096
N_MERGES = VOCAB - 256
PATTERN = r"'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+"
WORD_RE = regex.compile(PATTERN)
SEED = 1234
VAL_FRACTION = 0.04
SEGMENT_TOKENS = 3000
REQUIRED = [" happily", " ever", " after"]


def train_merges(word_counts: Counter, n_merges: int) -> list[tuple[int, int]]:
    words = [list(w.encode("utf-8")) for w in word_counts]
    counts = [word_counts[w] for w in word_counts]
    pair_counts: dict = defaultdict(int)
    where: dict = defaultdict(set)
    for i, w in enumerate(words):
        for a, b in zip(w, w[1:]):
            pair_counts[(a, b)] += counts[i]
            where[(a, b)].add(i)

    # lazy max-heap over (count, pair); ties broken by the smaller pair for determinism
    import heapq
    heap = [(-c, p) for p, c in pair_counts.items()]
    heapq.heapify(heap)
    merges: list[tuple[int, int]] = []
    while len(merges) < n_merges and heap:
        negc, pair = heapq.heappop(heap)
        cur = pair_counts.get(pair, 0)
        if cur <= 0:
            continue
        if cur != -negc:
            heapq.heappush(heap, (-cur, pair))
            continue
        new_id = 256 + len(merges)
        merges.append(pair)
        a, b = pair
        touched = set()
        for i in list(where[pair]):
            w, c = words[i], counts[i]
            j, changed, out = 0, False, []
            while j < len(w):
                if j + 1 < len(w) and w[j] == a and w[j + 1] == b:
                    out.append(new_id)
                    j += 2
                    changed = True
                else:
                    out.append(w[j])
                    j += 1
            if not changed:
                continue
            for p in zip(w, w[1:]):
                pair_counts[p] -= c
                touched.add(p)
            for p in zip(out, out[1:]):
                pair_counts[p] += c
                where[p].add(i)
                touched.add(p)
            words[i] = out
        pair_counts[pair] = 0
        where.pop(pair, None)
        for p in touched:
            if pair_counts.get(p, 0) > 0:
                heapq.heappush(heap, (-pair_counts[p], p))
        if len(merges) % 500 == 0:
            print(f"  merge {len(merges)}: count {cur}")
    return merges


class Tokenizer:
    def __init__(self, merges):
        self.merges = [tuple(m) for m in merges]
        self.ranks = {p: i for i, p in enumerate(self.merges)}
        self.bytes_of = [bytes([i]) for i in range(256)]
        for a, b in self.merges:
            self.bytes_of.append(self.bytes_of[a] + self.bytes_of[b])
        self.cache: dict = {}

    def encode_word(self, word: str) -> list[int]:
        got = self.cache.get(word)
        if got is not None:
            return got
        ids = list(word.encode("utf-8"))
        while len(ids) > 1:
            best_rank, best_pair = None, None
            for p in zip(ids, ids[1:]):
                r = self.ranks.get(p)
                if r is not None and (best_rank is None or r < best_rank):
                    best_rank, best_pair = r, p
            if best_pair is None:
                break
            a, b = best_pair
            new_id, out, j = 256 + best_rank, [], 0
            while j < len(ids):
                if j + 1 < len(ids) and ids[j] == a and ids[j + 1] == b:
                    out.append(new_id)
                    j += 2
                else:
                    out.append(ids[j])
                    j += 1
            ids = out
        self.cache[word] = ids
        return ids

    def encode(self, text: str) -> list[int]:
        out: list[int] = []
        for m in WORD_RE.finditer(text):
            out.extend(self.encode_word(m.group(0)))
        return out

    def decode(self, ids) -> str:
        return b"".join(self.bytes_of[i] for i in ids).decode("utf-8", errors="replace")


def load() -> Tokenizer:
    return Tokenizer(json.loads((HERE / "tokenizer.json").read_text())["merges"])


def main() -> None:
    text = (HERE / "corpus.txt").read_text(encoding="utf-8")
    word_counts = Counter(WORD_RE.findall(text))
    print(f"{len(text):,} chars, {len(word_counts):,} distinct words")
    merges = train_merges(word_counts, N_MERGES)
    tok = Tokenizer(merges)
    for w in REQUIRED:
        ids = tok.encode(w)
        print(f"  {w!r} -> {ids} {[tok.decode([i]) for i in ids]}")
        if len(ids) != 1:
            raise SystemExit(f"{w!r} is not a single token; adjust merges")
    assert tok.decode(tok.encode(text[:200000])) == text[:200000], "round trip failed"

    (HERE / "tokenizer.json").write_text(json.dumps({
        "type": "byte-level BPE", "vocab_size": VOCAB, "pattern": PATTERN,
        "merges": [list(m) for m in merges]}))

    # encode the corpus word by word, then cut it into segments and hold some out
    ids: list[int] = tok.encode(text)
    ids_arr = np.array(ids, dtype=np.uint16)
    newline_ids = {i for i in range(VOCAB) if tok.bytes_of[i].endswith(b"\n")}
    cuts, last = [0], 0
    is_nl = np.isin(ids_arr, np.array(sorted(newline_ids)))
    for pos in np.nonzero(is_nl)[0]:
        if pos - last >= SEGMENT_TOKENS:
            cuts.append(int(pos) + 1)
            last = int(pos) + 1
    cuts.append(len(ids_arr))
    segs = [(a, b) for a, b in zip(cuts, cuts[1:]) if b - a > 0]
    rng = np.random.default_rng(SEED)
    val_idx = set(rng.choice(len(segs), size=max(1, int(round(len(segs) * VAL_FRACTION))), replace=False).tolist())
    train = np.concatenate([ids_arr[a:b] for k, (a, b) in enumerate(segs) if k not in val_idx])
    val = np.concatenate([ids_arr[a:b] for k, (a, b) in enumerate(segs) if k in val_idx])
    np.savez(HERE / "tokens.npz", train=train, val=val, all=ids_arr)
    freq = np.bincount(ids_arr, minlength=VOCAB)
    (HERE / "freq.json").write_text(json.dumps(freq.tolist()))
    print(f"tokens: all {len(ids_arr):,}  train {len(train):,}  val {len(val):,} "
          f"({len(val_idx)} of {len(segs)} held-out segments)  {len(text.encode())/len(ids_arr):.2f} bytes/token")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "train":
        main()
    else:
        print(__doc__)
