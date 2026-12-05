"""Lay the narration onto the bar grid and write build/plan.json + build/voice.wav.

Everything that has to agree between picture and sound is decided here.
"""
import json
import re
import subprocess
import wave

import numpy as np

from eleven import ROOT
from poem import BAR, BEAT, DROP, DUM, DURATION, LINES, bar_start
from voice import line_spans

SR = 48000
BUILD = ROOT / "build"

# chosen takes (all transcribe word-perfect with a local recogniser)
TAKES = {"q1": 0, "q2": 1, "q3": 0, "c": 0, "tag": 0}

QUESTION = "what if a poem could be a universe?"


def decode(path) -> np.ndarray:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1",
                          "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def words_of(chars):
    words, cur = [], []
    for c, a, b in chars:
        if c.isspace():
            if cur:
                words.append(cur)
            cur = []
        else:
            cur.append((c, a, b))
    if cur:
        words.append(cur)
    out = []
    for w in words:
        spoken = [x for x in w if x[0].isalnum()] or w
        out.append({"w": "".join(x[0] for x in w), "t0": spoken[0][1], "t1": spoken[-1][2]})
    return out


def cut(audio, a, b):
    seg = audio[max(int(a * SR), 0):int(b * SR)].copy()
    fi, fo = int(0.012 * SR), int(0.09 * SR)
    seg[:fi] *= np.linspace(0, 1, fi)
    seg[-fo:] *= np.linspace(1, 0, fo)
    return seg


def main():
    track = np.zeros(int(DURATION * SR), dtype=np.float32)
    groups = {}
    for name, take in TAKES.items():
        meta = json.loads((BUILD / "voice" / f"{name}_{take}.json").read_text(encoding="utf-8"))
        groups[name] = (line_spans(meta), decode(BUILD / "voice" / f"{name}_{take}.mp3"))

    def place(name, idx, words, at, tail=0.35):
        """Put words[...] of a spoken line so its first word begins at `at`."""
        spans, audio = groups[name]
        t0, t1 = words[0]["t0"], words[-1]["t1"]
        limit = t1 + tail
        if idx + 1 < len(spans):
            limit = min(limit, spans[idx + 1]["t0"] - 0.02)
        seg = cut(audio, t0 - 0.035, max(limit, t1 + 0.03))
        s = int((at - 0.035) * SR)
        n = min(len(seg), len(track) - s)
        track[s:s + n] += seg[:n]
        return [{"w": w["w"], "t0": at + w["t0"] - t0, "t1": at + w["t1"] - t0} for w in words]

    lines = []
    layout = [("q1", 0), ("q1", 1), ("q1", 2), ("q1", 3), ("q2", 0), ("q2", 1), ("q2", 2), ("q2", 3),
              ("q3", 0), ("q3", 1), ("q3", 2), ("q3", 3), ("c", 0)]
    for i, (name, idx) in enumerate(layout, start=1):
        ws = words_of(groups[name][0][idx]["chars"])
        placed = place(name, idx, ws, bar_start(i) + 0.08)
        lines.append({"i": i, "text": LINES[i - 1], "words": placed})

    # line XIV: the last word has to straddle the sixth beat
    ws = words_of(groups["c"][0][1]["chars"])
    split = next(k for k, w in enumerate(ws) if w["w"].lower().startswith("now"))
    nxt = next(k for k, w in enumerate(ws) if w["w"].lower().startswith("next"))
    first = place("c", 1, ws[:split], bar_start(14) + 0.06, tail=0.20)
    lead = ws[nxt]["t0"] - ws[split]["t0"]
    second = place("c", 1, ws[split:], DROP - 0.20 - lead, tail=0.9)
    lines.append({"i": 14, "text": LINES[13], "words": first + second})

    tag_words = words_of(groups["tag"][0][0]["chars"])
    tag = place("tag", 0, tag_words, DROP + 2.35, tail=0.8)

    def word(line, prefix):
        for w in lines[line - 1]["words"]:
            if re.sub(r"[^a-z]", "", w["w"].lower()).startswith(prefix):
                return w["t0"]
        raise KeyError((line, prefix))

    cues = {
        "answered": word(4, "answered"),
        "everything": word(5, "everything"),
        "love": word(6, "love") - 0.18,          # cut: proofs -> love notes
        "midnight": word(6, "and") - 0.04,       # cut: love notes -> code
        "built": word(10, "built"),
        "looking": word(10, "looking"),
        "turn": word(9, "turn"),
        "flips": word(9, "flips"),
        "strange": word(12, "strange"),
        "fit": word(13, "fit"),
        "five": word(14, "five"),
        "next": word(14, "next"),
    }

    # typing of the question in line III
    rng = np.random.default_rng(56)
    steps = rng.uniform(0.6, 1.4, len(QUESTION))
    steps[[i for i, c in enumerate(QUESTION) if c == " "]] *= 1.5
    times = np.concatenate([[0.0], np.cumsum(steps)[:-1]])
    type_start, type_dur = bar_start(3) + 0.05, 1.45
    times = type_start + times / times[-1] * type_dur
    burst = bar_start(3) + 1.72

    # the heartbeat: (time, strength, is_stressed)
    beats = []

    def foot(bar, k, strength):
        t = bar * BAR + k * BEAT
        beats.append((t, strength * 0.55, 0))
        beats.append((t + DUM * BEAT, strength, 1))

    strength = {0: 0.55, 1: 0.65, 2: 0.7, 3: 0.75, 4: 0.85, 5: 1.0, 6: 1.0, 7: 1.0, 8: 1.0,
                9: 0.5, 10: 0.85, 11: 0.55, 12: 0.7, 13: 1.0, 14: 1.0}
    for b in range(0, 15):
        for k in range(5):
            foot(b, k, strength[b])
    beats.append((DROP - DUM * BEAT, 0.5, 0))
    beats.append((DROP, 1.6, 1))
    # after the drop every bar has all six
    for k in range(1, 6):
        t = DROP + k * BEAT
        beats.append((t - DUM * BEAT, 0.3, 0))
        beats.append((t, 0.62 if k < 5 else 0.8, 1))
    for k in range(6, 15):
        t = DROP + k * BEAT
        if t < DURATION - 2.6:
            beats.append((t - DUM * BEAT, 0.18, 0))
            beats.append((t, 0.36, 1))
    beats.append((70.35 - DUM * BEAT, 0.35, 0))
    beats.append((70.35, 0.55, 1))
    beats.sort()

    plan = {
        "lines": lines, "tag": tag, "cues": cues, "beats": beats,
        "question": QUESTION, "type_times": [float(x) for x in times], "burst": burst,
    }
    (BUILD / "plan.json").write_text(json.dumps(plan, indent=1), encoding="utf-8")

    with wave.open(str(BUILD / "voice.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(track, -1, 1) * 32767).astype(np.int16).tobytes())

    for ln in lines:
        ws = ln["words"]
        print(f"{ln['i']:2d}  {ws[0]['t0']:6.2f} - {ws[-1]['t1']:6.2f}  {ln['text']}")
    print("tag", round(tag[0]["t0"], 2), "-", round(tag[-1]["t1"], 2))
    print("cues", {k: round(v, 2) for k, v in cues.items()})


if __name__ == "__main__":
    main()
