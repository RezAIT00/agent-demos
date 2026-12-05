"""Generate the narration with ElevenLabs (cached in build/voice).

Each take stores <name>.mp3 and <name>.json (character timestamps).
Usage:  python src/voice.py [--takes 2] [--force]
"""
import argparse
import base64
import json
from pathlib import Path

from eleven import ROOT, call
from poem import LINES, TAG

VOICE_ID = "JBFqnCBsd6RMkjVDRZzb"   # "George", a premade ElevenLabs voice
MODEL = "eleven_v4"
OUT = ROOT / "build" / "voice"

# Groups are spoken in one request so the intonation flows across lines.
GROUPS = {
    "q1": LINES[0:4],
    "q2": LINES[4:8],
    "q3": LINES[8:12],
    "c": LINES[12:14],
    "tag": [TAG],
}


def generate(name: str, lines: list[str], take: int, force: bool) -> None:
    stem = OUT / f"{name}_{take}"
    if stem.with_suffix(".json").exists() and not force:
        return
    text = "\n".join(lines)
    j = call(
        "POST",
        f"/v1/text-to-speech/{VOICE_ID}/with-timestamps",
        params={"output_format": "mp3_44100_192"},
        json={"text": text, "model_id": MODEL, "seed": 560 + take},
    ).json()
    stem.with_suffix(".mp3").write_bytes(base64.b64decode(j["audio_base64"]))
    a = j["alignment"]
    stem.with_suffix(".json").write_text(json.dumps({
        "text": text,
        "chars": a["characters"],
        "start": a["character_start_times_seconds"],
        "end": a["character_end_times_seconds"],
    }), encoding="utf-8")


def line_spans(meta: dict) -> list[dict]:
    """Split a take into lines: {text, t0, t1, chars:[(char, t0, t1)]}."""
    chars, s, e = meta["chars"], meta["start"], meta["end"]
    spans, cur = [], []
    for c, a, b in zip(chars, s, e):
        if c == "\n":
            spans.append(cur)
            cur = []
        else:
            cur.append((c, a, b))
    spans.append(cur)
    out = []
    for sp in spans:
        voiced = [x for x in sp if x[0].isalpha()]
        out.append({
            "text": "".join(x[0] for x in sp),
            "t0": voiced[0][1],
            "t1": voiced[-1][2],
            "chars": sp,
        })
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--takes", type=int, default=2)
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    for name, lines in GROUPS.items():
        for take in range(args.takes):
            generate(name, lines, take, args.force)
            meta = json.loads((OUT / f"{name}_{take}.json").read_text(encoding="utf-8"))
            durs = " ".join(f"{sp['t1'] - sp['t0']:.2f}" for sp in line_spans(meta))
            print(f"{name} take {take}: line seconds {durs}  (total {meta['end'][-1]:.2f})")
