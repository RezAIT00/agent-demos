"""Contact sheet: many frames in one picture, with their frame numbers. Open the result with the Read tool.

  python tools/sheet.py SH030                               24 frames from the latest playblast frames of the shot
  python tools/sheet.py SH030 --every 8                     every 8th frame
  python tools/sheet.py SH030 --frames 640-664:2 --cols 4   exactly these, larger
  python tools/sheet.py renders/playblast/film.mp4 --every 48
  python tools/sheet.py renders/final --every 24            finished film frames
  python tools/sheet.py a.png b.png c.png --out compare     any pictures side by side

More than 60 pictures become several sheets (_1, _2 ...). They go to review/sheets/.
"""
import argparse
import glob
import re
import sys
from pathlib import Path

import _film as F


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("source", nargs="+", help="a shot, an .mp4, a folder of frames, or picture files")
    ap.add_argument("--every", type=int, help="every Nth frame")
    ap.add_argument("--count", type=int, default=24, help="how many, evenly spread (default 24)")
    ap.add_argument("--frames", help="640-664:2 or 640,650 (film frame numbers)")
    ap.add_argument("--first", type=int, help="film frame number of an .mp4's first frame (guessed from its name)")
    ap.add_argument("--look", choices=["lit", "solid"], help="for a shot: which playblast")
    ap.add_argument("--cols", type=int)
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--out", help="name without folder and extension")
    a = ap.parse_args()
    from PIL import Image
    src = a.source[0]
    p = Path(src)
    pics = {}                                                    # frame number or name -> path or image
    if len(a.source) == 1 and not p.exists() and re.fullmatch(r"(?i)(sh|tst)?\d+b?", src):
        sid = F.shots.shot(src).id
        dirs = [d for d in glob.glob(str(F.ROOT / "renders" / "playblast" / "frames" / f"{sid}_*")) if not a.look or f"_{a.look}" in d]
        if not dirs:
            raise SystemExit(f"no playblast frames of {sid} yet: python tools/playblast.py {sid} --step 4")
        d = max(dirs, key=lambda x: max([Path(x).stat().st_mtime] + [q.stat().st_mtime for q in Path(x).glob("f_*.jpg")]))
        pics, name = {int(q.stem[2:]): q for q in Path(d).glob("f_*.jpg")}, Path(d).name
    elif p.is_dir():
        for q in sorted(p.glob("*")):
            m = re.search(r"(\d+)$", q.stem)
            if q.suffix.lower() in (".png", ".jpg") and m and not q.stem.startswith("tmp"):
                pics[int(m.group(1))] = q
        name = p.name if p.name != "frames" else p.parent.name
    elif p.suffix.lower() in (".mp4", ".mov", ".mkv"):
        import _video as V
        info = next(s for s in V.probe(p)["streams"] if s["codec_type"] == "video")
        n = int(info.get("nb_frames") or round(float(info["duration"]) * 24))
        m = re.search(r"SH\d+B?", p.stem)
        first = a.first or (F.shots.shot(m.group(0)).first if m else 1)
        pics, name = {first + i: None for i in range(n)}, p.stem
    else:
        files = [Path(x) for s in a.source for x in (sorted(glob.glob(s)) or [s])]
        gone = [str(f) for f in files if not f.exists()]
        if gone:
            raise SystemExit(f"no such file: {gone[0]}")
        pics, name = {f.stem: f for f in files}, "compare"
        a.count = max(a.count, len(pics))
    if not pics:
        raise SystemExit(f"no frames found in {src}")
    keys = list(pics) if isinstance(next(iter(pics)), str) else sorted(pics)
    if a.frames:
        want = F.parse_frames(a.frames)
        keys = [k for k in want if k in pics]
        if not keys:
            raise SystemExit(f"none of the frames {a.frames} are there; available: {min(pics)}-{max(pics)}")
    elif a.every:
        keys = keys[::1] if len(keys) < 2 else [k for k in keys if (k - keys[0]) % a.every == 0]
    elif len(keys) > a.count:
        keys = [keys[round(i * (len(keys) - 1) / (a.count - 1))] for i in range(a.count)]
    if p.suffix.lower() in (".mp4", ".mov", ".mkv"):
        got = V.read_frames(p, [k - first for k in keys])
        pics = {k: got.get(k - first) for k in keys}
        keys = [k for k in keys if pics[k] is not None]
    out = a.out or name
    pages = [keys[i:i + 60] for i in range(0, len(keys), 60)]
    done = []
    for i, ks in enumerate(pages, 1):
        ims = [pics[k] if hasattr(pics[k], "size") and not isinstance(pics[k], Path) else Image.open(pics[k]) for k in ks]
        done.append(F.save_picture(F.grid(ims, [k if isinstance(k, str) else f"f{k}" for k in ks], a.cols, a.width, bottom="playblast" in str(p.resolve())), F.ROOT / "review" / "sheets" / f"{out}{f'_{i}' if len(pages) > 1 else ''}.jpg"))
    F.show_paths(*done)
    return 0


if __name__ == "__main__":
    F.friendly(main)
