"""Parity, step 1 (training framework side): run PyTorch in float32 on the dequantised
weights for 20 test sentences and save every logit. Step 2 is parity.mjs, which runs the
page's JavaScript engine on the same token ids and compares.
"""
import json
from pathlib import Path

import numpy as np
import torch

import bpe
from gpt import GPT, trace

HERE = Path(__file__).resolve().parent

SENTENCES = [
    "Once upon a time there was a poor miller who had three sons.",
    "The princess sat by the well and wept bitterly.",
    "\"Who are you?\" said the wolf, and he opened his great mouth.",
    "In the middle of the night the youngest brother heard a strange noise in the garden.",
    "Dorothy and the Scarecrow walked along the road of yellow brick.",
    "The old woman gave him a golden key and said, \"Do not lose it.\"",
    "Alice looked down the rabbit-hole and wondered what would happen next.",
    "So the king called all his wise men together.",
    "There lived in a little cottage by the sea a fisherman and his wife.",
    "\"I am very hungry,\" said the little fox to the crow.",
    "When the morning came, the castle had vanished.",
    "He rode for seven days and seven nights until he reached the glass mountain.",
    "The fairy waved her wand, and the pumpkin became a coach.",
    "Jack climbed up the beanstalk higher and higher.",
    "At last the witch fell asleep beside the fire.",
    "\"Please,\" she said, \"let me go home to my mother.\"",
    "The three bears came back from their walk in the forest.",
    "Gerda searched for little Kay through the whole wide world.",
    "A giant lived on the other side of the river, and nobody dared to cross it.",
    "And they were married, and there was great rejoicing in all the land, and they lived happily ever",
]


def main() -> None:
    tok = bpe.load()
    model = GPT()
    model.load_state_dict(torch.load(HERE / "quantized.pt", map_location="cpu", weights_only=True))
    model.eval()
    torch.set_num_threads(4)
    meta, chunks = [], []
    for s in SENTENCES:
        ids = tok.encode(s)
        out = trace(model, torch.tensor(ids))
        logits = out["logits"].numpy().astype(np.float32)
        meta.append({"text": s, "ids": ids, "mlp_abs_max": float(out["mlp"].abs().max())})
        chunks.append(logits.ravel())
    (HERE / "parity_torch.json").write_text(json.dumps(meta, indent=1))
    np.concatenate(chunks).tofile(HERE / "parity_torch.bin")
    print(f"{len(SENTENCES)} sentences, {sum(len(m['ids']) for m in meta)} positions")


if __name__ == "__main__":
    main()
