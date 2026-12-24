"""How far is the film? Three pictures of every shot on one sheet, as the shots are built now, with C1 to C4 as the measure.

  python tools/state.py --bg                    all 17 shot files; assembles what is out of date first, renders only shots that have changed since the last state
  python tools/state.py --shots SH080,SH090     only these are made new, the others come from the last state
  python tools/state.py --all                   render everything again
  python tools/state.py --sheet                 only draw the sheets again from the pictures that are there
  python tools/state.py --rebuild               first build assets whose source is newer than their file (their owners may be in the middle of something: normally they land them themselves)

review/state/state.jpg         all shots, frame and numbers under each picture; red where it is outside the goals of look_check.py
review/state/state_C.jpg       the same with C1 to C4 at the top
review/state/moved.jpg         before | now for everything that differs from the last state (only then)
review/state/<day_time>/       the pictures and numbers.json of each state; the last twelve stay
Half size, draft, no motion blur: good for light, colour and content, not for grain and smear. The frames are the same every time (FRAMES below). One job per shot, so urgent jobs get in between.

Numbers: p10 = brightness (Rec. 709, 0 to 255) below which the darkest tenth lies, mean = mean brightness, col = colour families, br = brown in %, bri = bright and saturated in %."""
import argparse
import json
import shutil
import sys
import time
from pathlib import Path

import _jobs
import _film as F

DIR = F.ROOT / "review" / "state"
GATES = F.ROOT / "review" / "gates"
# first, middle and last third; where the notes for phase C name a frame, that one
FRAMES = {"SH010": (150, 318, 440), "SH020": (501, 584, 610), "SH030": (652, 720, 780), "SH040": (850, 881, 953), "SH050": (1027, 1080, 1145), "SH060": (1190, 1240, 1290), "SH070": (1330, 1380, 1417),
          "SH080": (1490, 1590, 1602), "SH090": (1700, 1777, 1815), "SH100": (1832, 1907, 1984), "SH110": (2045, 2120, 2183), "SH120": (2241, 2353, 2474), "SH130": (2560, 2593, 2640),
          "SH140": (2740, 2850, 2940), "SH150": (2985, 3010, 3050), "SH150B": (3090, 3120, 3164), "SH160": (3240, 3290, 3330)}
MEASURE = [("C1  SH010 f318", "C1_SH010_f318_after.jpg"), ("C2  SH020 f584", "C2_SH020_f584_after.jpg"), ("C3  SH120 f2353", "C3_SH120_f2353_after.jpg"), ("C4  SH140 f2940", "C4_SH140_f2940_after.jpg")]
DARK = (1201, 1824)                                      # the dark act has other goals
KEEP = 12
INK, SOFT, RED, BACK = (236, 238, 245), (168, 174, 190), (255, 120, 110), (18, 20, 28)


def numbers(path):
    """The figures under a picture."""
    import numpy as np
    from PIL import Image
    import look_check
    with Image.open(path) as im:
        y = np.asarray(im.convert("RGB"), np.float32) @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        m = look_check.measure(im)
    return {k: (round(float(v), 1) if isinstance(v, (float, int)) and not isinstance(v, bool) else v) for k, v in m.items()} | dict(p10=round(float(np.percentile(y, 10))), mean=round(float(y.mean())))


def states():
    return sorted(p for p in DIR.glob("*_*") if (p / "numbers.json").exists()) if DIR.is_dir() else []


# ------------------------------------------------------------------ drawing
def tile(path, w, title, n, dark, note=None):
    """One picture with two lines of text below it."""
    from PIL import Image, ImageDraw
    import look_check
    h = round(w * 402 / 960)
    out = Image.new("RGB", (w, h + 40), BACK)
    d = ImageDraw.Draw(out)
    big, small = F.font(16), F.font(13)
    if path and Path(path).exists():
        with Image.open(path) as im:
            out.paste(im.convert("RGB").resize((w, h), Image.LANCZOS), (0, 0))
    else:
        d.rectangle((0, 0, w - 1, h - 1), outline=(90, 40, 40))
        d.text((12, h // 2 - 10), (note or "no picture")[:w // 9], font=small, fill=RED)
    d.text((2, h + 3), title, font=big, fill=INK)
    if n:
        why = look_check.dull(n, dark)
        d.text((2 + d.textlength(title, font=big) + 14, h + 5), f"p10 {n['p10']}  mean {n['mean']}  col {n['families']}  br {n['mud']:.0f}  bri {n['bright']:.0f}", font=small, fill=SOFT)
        text, ink = (note, RED) if note else (why, RED) if why else (f"main colour {n['main']}", SOFT)
        d.text((2, h + 22), text[:w // 7], font=small, fill=ink)
    return out


def paste_all(tiles, cols, w, gap=8, top=0):
    from PIL import Image
    h = tiles[0].height
    rows = -(-len(tiles) // cols)
    im = Image.new("RGB", (cols * (w + gap) + gap, top + rows * (h + gap) + gap), BACK)
    for i, t in enumerate(tiles):
        im.paste(t, (gap + (i % cols) * (w + gap), top + gap + (i // cols) * (h + gap)))
    return im


def sheets(folder, data):
    """state.jpg and state_C.jpg. Two shots in a row, so that the whole film fits on one screen."""
    from PIL import Image, ImageDraw
    W = 480
    tiles = []
    for sid, fs in FRAMES.items():
        s = data["shots"].get(sid, {})
        for f in fs:
            n = s.get("numbers", {}).get(str(f))
            tiles.append(tile(folder / f"{sid}_f{f:04d}.jpg", W, f"{sid} f{f}", n, DARK[0] <= f <= DARK[1], s.get("problem")))
    gap = 8
    body = paste_all(tiles, 6, W, gap, 34)
    good = sum(1 for sid, s in data["shots"].items() for f, n in s.get("numbers", {}).items() if not _dull(n, int(f)))
    count = sum(len(s.get("numbers", {})) for s in data["shots"].values())
    text = f"State of the film, {data['when']}: {count} of {3 * len(FRAMES)} pictures, {good} inside the colour goals. Half size, draft, no motion blur"
    ImageDraw.Draw(body).text((gap, 10), text, font=F.font(18), fill=INK)
    F.save_picture(body, folder / "state.jpg")
    w = (body.width - gap * 5) // 4
    ref = [tile(GATES / p, w, t, numbers(GATES / p) if (GATES / p).exists() else None, False) for t, p in MEASURE]
    head = paste_all(ref, 4, w, gap, 34)
    ImageDraw.Draw(head).text((gap, 10), "The measure: C1 to C4 as accepted", font=F.font(18), fill=INK)
    both = Image.new("RGB", (body.width, head.height + body.height), BACK)
    both.paste(head, (0, 0))
    both.paste(body, (0, head.height))
    F.save_picture(both, folder / "state_C.jpg")
    for n in ("state.jpg", "state_C.jpg"):
        shutil.copyfile(folder / n, DIR / f"tmp_{n}")
        F._win.replace_retry(DIR / f"tmp_{n}", DIR / n)


def _dull(n, f):
    import look_check
    return look_check.dull(n, DARK[0] <= f <= DARK[1])


def moved(old, new, data, before):
    """before | now of every picture that is visibly another one. Returns how many."""
    import numpy as np
    from PIL import Image
    pairs = []
    for sid, fs in FRAMES.items():
        for f in fs:
            a, b = old / f"{sid}_f{f:04d}.jpg", new / f"{sid}_f{f:04d}.jpg"
            if not (a.exists() and b.exists()) or a.read_bytes() == b.read_bytes():
                continue
            with Image.open(a) as x, Image.open(b) as y:
                d = np.abs(np.asarray(x.convert("RGB"), np.int16) - np.asarray(y.convert("RGB").resize(x.size), np.int16)).mean()
            if d < 1.0:                                  # noise of 16 samples
                continue
            dark = DARK[0] <= f <= DARK[1]
            for p, t, src in ((a, before["when"][-5:], before), (b, data["when"][-5:], data)):
                pairs.append(tile(p, 640, f"{sid} f{f}  {t}", src["shots"].get(sid, {}).get("numbers", {}).get(str(f)), dark))
    if pairs:
        F.save_picture(paste_all(pairs, 4, 640), new / "moved.jpg")
        shutil.copyfile(new / "moved.jpg", DIR / "moved.jpg")
    else:
        (DIR / "moved.jpg").unlink(missing_ok=True)      # an old one would tell a wrong story
    return len(pairs) // 2


# ------------------------------------------------------------------ the shots
def one(sid, folder, last, old, a):
    """Bring one shot up to date. Returns its entry for numbers.json."""
    ok, blend, rep = F.assemble(sid, rebuild=a.rebuild)
    if not ok:
        return dict(problem=f"does not assemble: {rep.get('reason')}")
    broken = rep.get("broken") or {}
    note = "; ".join(f"BROKEN {k}: {v}" for k, v in broken.items()) or None
    before = (old or {}).get("shots", {}).get(sid) or {}
    names = [f"{sid}_f{f:04d}.jpg" for f in FRAMES[sid]]
    if not a.all and last and before.get("deps") == rep["deps"] and all((last / n).exists() for n in names):
        for n in names:
            shutil.copyfile(last / n, folder / n)
        return before | dict(problem=note, taken_from=before.get("taken_from") or last.name)
    if F.incomplete(rep):
        return dict(problem=f"INCOMPLETE: {F.incomplete(rep)}. {note or rep.get('grade')}")
    hold = (F._deps.SHOTS / f"{sid}.hold{F.os.getpid()}.blend")
    hold.unlink(missing_ok=True)
    F.os.link(blend, hold)
    try:
        stats, err = F.render_frames(hold, FRAMES[sid], folder / f"{sid}_f{{f:04d}}.jpg", "draft", group=1, budget_s=60, label=f"state-{sid}", quality="table")
    finally:
        hold.unlink(missing_ok=True)
    got = {str(f): numbers(folder / f"{sid}_f{f:04d}.jpg") for f in FRAMES[sid] if (folder / f"{sid}_f{f:04d}.jpg").exists()}
    return dict(deps=rep["deps"], assembled=F._rides.clock(blend.stat().st_mtime) if blend.exists() else None, problem=note or (f"not rendered: {err}" if err else None), numbers=got)


def main():
    _jobs.handle_bg(__file__, sys.argv[1:])
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--shots", default="all")
    ap.add_argument("--all", action="store_true", help="render again even what has not changed")
    ap.add_argument("--sheet", action="store_true", help="only draw the sheets of the last state again")
    ap.add_argument("--rebuild", action="store_true", help="build out-of-date assets first")
    ap.add_argument("--bg", action="store_true")
    a = ap.parse_args()
    old = states()
    last = old[-1] if old else None
    before = json.loads((last / "numbers.json").read_text("utf-8")) if last else None
    if a.sheet:
        if not last:
            raise SystemExit("there is no state yet")
        sheets(last, before)
        F.show_paths(DIR / "state.jpg", DIR / "state_C.jpg")
        return 0
    lock = F.file_lock("state", "making a state sheet")
    try:
        when = time.strftime("%Y-%m-%d %H:%M")
        folder = DIR / time.strftime("%m%d_%H%M%S")
        folder.mkdir(parents=True)
        data = dict(when=when, shots={})
        todo = F.parse_shots(a.shots)
        for sid in FRAMES:
            if sid in todo:
                try:
                    data["shots"][sid] = one(sid, folder, last, before, a)
                except Exception as e:                   # one shot must not cost the sheet
                    data["shots"][sid] = dict(problem=f"{type(e).__name__}: {e}")
            elif before and sid in before["shots"]:
                data["shots"][sid] = before["shots"][sid] | dict(taken_from=before["shots"][sid].get("taken_from") or last.name)
                for f in FRAMES[sid]:
                    p = last / f"{sid}_f{f:04d}.jpg"
                    if p.exists():
                        shutil.copyfile(p, folder / p.name)
            s = data["shots"].get(sid) or {}
            F.say(f"{sid}: " + (s.get("problem") or ("unchanged since " + s["taken_from"] if s.get("taken_from") else "new")))
            F._deps.write(folder / "numbers.json.part", data)
        F._win.replace_retry(folder / "numbers.json.part", folder / "numbers.json")
        sheets(folder, data)
        table(data, before)
        n = moved(last, folder, data, before) if last else 0
        for p in states()[:-KEEP]:
            shutil.rmtree(p, ignore_errors=True)
        F.show_paths(DIR / "state.jpg", DIR / "state_C.jpg", *([DIR / "moved.jpg"] if n else []))
        bad = [s for s, v in data["shots"].items() if v.get("problem")]
        if bad:
            F.say(f"LOOK: {', '.join(f'{s}: ' + data['shots'][s]['problem'] for s in bad)}")
        return 1 if bad else 0
    finally:
        lock.release()


def table(data, before):
    """The numbers as text, with what they were in the last state."""
    F.say(f"{'':14}{'p10':>9}{'mean':>10}{'colours':>9}{'brown':>8}{'bright':>8}   outside the goals")
    for sid, s in data["shots"].items():
        for f, n in s.get("numbers", {}).items():
            o = ((before or {}).get("shots", {}).get(sid) or {}).get("numbers", {}).get(f)
            was = lambda k: f"{n[k]:.0f}" + (f"({o[k]:.0f})" if o and round(o[k]) != round(n[k]) else "")            # noqa: E731
            F.say(f"{sid:7}f{f:<6}{was('p10'):>9}{was('mean'):>10}{was('families'):>9}{was('mud'):>8}{was('bright'):>8}   {_dull(n, int(f)) or ''}")


if __name__ == "__main__":
    F.friendly(main)
