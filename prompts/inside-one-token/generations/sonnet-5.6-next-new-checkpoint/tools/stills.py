"""Pull the stills out of the finished film (decode only), and a contact sheet for review.

    .venv/Scripts/python.exe tools/stills.py
"""
import subprocess
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
FILM = ROOT / "inside-one-token.mp4"
OUT = ROOT / "stills"
SHOTS = [
    (0.0, "frame-0_the-stone-splits"),
    (3.8, "rising-into-the-tower"),
    (9.8, "the-avenue-revealed"),
    (14.2, "layer-1_since"),
    (18.8, "layer-2_after-it-gets-it"),
    (21.55, "neuron-forest_lanterns"),
    (22.4, "layer-3_it-changes-its-mind"),
    (31.6, "attention-hall_the-strongest-beam"),
    (38.9, "layer-8_after-84-percent"),
    (46.0, "the-crown_candidates"),
    (50.0, "the-crown_after-84-percent"),
    (54.2, "after-lifts-off"),
    (3599 / 60, "final-frame"),
]


def main():
    OUT.mkdir(exist_ok=True)
    for old in OUT.glob("*.png"):
        old.unlink()
    paths = []
    for i, (t, name) in enumerate(SHOTS, 1):
        frame = int(round(t * 60))
        path = OUT / f"{i:02d}_{name}.png"
        # seek to just before the frame, then take it
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-threads", "4", "-ss", f"{max(0.0, (frame - 0.5) / 60):.4f}",
                        "-i", str(FILM), "-frames:v", "1",
                        # the film is tagged BT.709, video range: convert it as that, without rounding drift
                        "-vf", "scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int+full_chroma_inp,format=rgb24",
                        "-threads", "4", str(path)], check=True)
        paths.append(path)
    sheet = Image.new("RGB", (3 * 640, -(-len(paths) // 3) * 360))
    for i, p in enumerate(paths):
        sheet.paste(Image.open(p).convert("RGB").resize((640, 360), Image.LANCZOS), ((i % 3) * 640, (i // 3) * 360))
    sheet.save(ROOT / ".cache" / "stills_sheet.png")
    print(len(paths), "stills in", OUT)


if __name__ == "__main__":
    main()
